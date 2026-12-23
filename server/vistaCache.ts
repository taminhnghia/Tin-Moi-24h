/**
 * VISTA24 V4.0 — Serverless Storage Abstraction, Circuit Breakers & Retry Policy
 *
 * Provides:
 *  - `VistaCacheStore` interface with 3 adapters:
 *      1. `MemoryLruCacheStore` (active, bounded entries & bytes, TTL)
 *      2. `FirestoreCacheAdapter` (guarded optional interface; inactive until IAM Admin Firestore is enabled)
 *      3. `RedisCacheAdapter` (optional production interface; inactive until REDIS_URL driver is wired)
 *  - Per-source `SourceCircuitBreaker` (`closed` -> `open` -> `half-open`)
 *  - Exponential backoff retry helper (`fetchWithRetry`)
 *  - Honest health & storage status snapshot
 */

export interface CacheEntry<T = unknown> {
  value: T;
  storedAt: number;
  expiresAt: number;
  byteSize: number;
  staleAfterMs?: number;
}

export interface CacheStats {
  backend: 'memory-lru' | 'firestore' | 'redis';
  active: boolean;
  entries: number;
  maxEntries: number;
  bytesUsed: number;
  maxBytes: number;
  hits: number;
  misses: number;
  evictions: number;
  note: string;
}

export interface VistaCacheStore {
  readonly backend: 'memory-lru' | 'firestore' | 'redis';
  readonly active: boolean;
  get<T>(key: string): CacheEntry<T> | null;
  set<T>(key: string, value: T, ttlMs: number): void;
  delete(key: string): void;
  clear(): void;
  getStats(): CacheStats;
}

/* -------------------------------------------------------------------------- */
/* 1. Bounded LRU Memory Cache Adapter                                        */
/* -------------------------------------------------------------------------- */

export class MemoryLruCacheStore implements VistaCacheStore {
  readonly backend = 'memory-lru' as const;
  readonly active = true;
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private bytesUsed = 0;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(
    private readonly maxEntries = 180,
    private readonly maxBytes = 12 * 1024 * 1024,
  ) {}

  get<T>(key: string): CacheEntry<T> | null {
    const hit = this.store.get(key);
    if (!hit) {
      this.misses += 1;
      return null;
    }
    if (Date.now() > hit.expiresAt) {
      this.delete(key);
      this.misses += 1;
      return null;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, hit);
    this.hits += 1;
    return hit as CacheEntry<T>;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    let byteSize = 256;
    try {
      byteSize = Buffer.byteLength(JSON.stringify(value), 'utf8');
    } catch {
      byteSize = 512;
    }
    if (byteSize > this.maxBytes * 0.4) {
      return; // Refuse single item that would monopolize cache
    }
    if (this.store.has(key)) {
      this.delete(key);
    }
    while (this.store.size >= this.maxEntries || this.bytesUsed + byteSize > this.maxBytes) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) break;
      this.delete(oldestKey);
      this.evictions += 1;
    }
    const now = Date.now();
    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + Math.max(1000, ttlMs),
      byteSize,
    });
    this.bytesUsed += byteSize;
  }

  delete(key: string): void {
    const prev = this.store.get(key);
    if (!prev) return;
    this.store.delete(key);
    this.bytesUsed = Math.max(0, this.bytesUsed - prev.byteSize);
  }

  clear(): void {
    this.store.clear();
    this.bytesUsed = 0;
  }

  getStats(): CacheStats {
    return {
      backend: this.backend,
      active: this.active,
      entries: this.store.size,
      maxEntries: this.maxEntries,
      bytesUsed: this.bytesUsed,
      maxBytes: this.maxBytes,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      note: 'Per-instance bounded LRU memory cache. Resets on serverless cold start.',
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 2. Optional Firestore Persistent Cache Adapter (requires IAM-backed Admin) */
/* -------------------------------------------------------------------------- */

export class FirestoreCacheAdapter implements VistaCacheStore {
  readonly backend = 'firestore' as const;
  readonly active = false;

  get<T>(_key: string): CacheEntry<T> | null {
    return null;
  }
  set<T>(_key: string, _value: T, _ttlMs: number): void {
    // Inactive unless server-side Firestore IAM access is explicitly enabled on an upgraded project.
  }
  delete(_key: string): void {}
  clear(): void {}

  getStats(): CacheStats {
    return {
      backend: this.backend,
      active: false,
      entries: 0,
      maxEntries: 0,
      bytesUsed: 0,
      maxBytes: 0,
      hits: 0,
      misses: 0,
      evictions: 0,
      note: 'Optional adapter inactive: server-side Firestore persistence requires an IAM-enabled project.',
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Optional Redis Adapter Interface (future production scale)              */
/* -------------------------------------------------------------------------- */

export class RedisCacheAdapter implements VistaCacheStore {
  readonly backend = 'redis' as const;
  readonly active = false;
  private readonly urlConfigured: boolean;

  constructor(redisUrl = process.env.REDIS_URL) {
    this.urlConfigured = Boolean(redisUrl && redisUrl.trim().length > 0);
  }

  get<T>(_key: string): CacheEntry<T> | null {
    return null;
  }
  set<T>(_key: string, _value: T, _ttlMs: number): void {}
  delete(_key: string): void {}
  clear(): void {}

  getStats(): CacheStats {
    return {
      backend: this.backend,
      active: false,
      entries: 0,
      maxEntries: 0,
      bytesUsed: 0,
      maxBytes: 0,
      hits: 0,
      misses: 0,
      evictions: 0,
      note: this.urlConfigured
        ? 'REDIS_URL is present, but no Redis client driver is installed in this lightweight build.'
        : 'Optional adapter inactive (set REDIS_URL and install a Redis client for distributed caching).',
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Per-Source Circuit Breaker                                                 */
/* -------------------------------------------------------------------------- */

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitSnapshot {
  key: string;
  state: CircuitState;
  consecutiveFailures: number;
  openedAt: number | null;
  lastError: string | null;
  lastSuccessAt: number | null;
  cooldownRemainingMs: number;
}

export class CircuitBreakerRegistry {
  private readonly states = new Map<
    string,
    {
      state: CircuitState;
      consecutiveFailures: number;
      openedAt: number | null;
      lastError: string | null;
      lastSuccessAt: number | null;
    }
  >();

  constructor(
    private readonly failureThreshold = 3,
    private readonly cooldownMs = 5 * 60 * 1000,
    private readonly maxKeys = 160,
  ) {}

  canRequest(key: string, now = Date.now()): boolean {
    const rec = this.states.get(key);
    if (!rec) return true;
    if (rec.state === 'closed') return true;
    if (rec.state === 'open' && rec.openedAt !== null) {
      if (now - rec.openedAt >= this.cooldownMs) {
        rec.state = 'half-open';
        return true;
      }
      return false;
    }
    return true; // half-open allows probe
  }

  recordSuccess(key: string, now = Date.now()): void {
    this.ensureBound(key);
    this.states.set(key, {
      state: 'closed',
      consecutiveFailures: 0,
      openedAt: null,
      lastError: null,
      lastSuccessAt: now,
    });
  }

  recordFailure(key: string, errMessage: string, now = Date.now()): void {
    this.ensureBound(key);
    const prev = this.states.get(key) || {
      state: 'closed' as CircuitState,
      consecutiveFailures: 0,
      openedAt: null,
      lastError: null,
      lastSuccessAt: null,
    };
    const nextFailures = prev.consecutiveFailures + 1;
    const shouldOpen = nextFailures >= this.failureThreshold || prev.state === 'half-open';
    this.states.set(key, {
      state: shouldOpen ? 'open' : 'closed',
      consecutiveFailures: nextFailures,
      openedAt: shouldOpen ? now : null,
      lastError: String(errMessage || 'Unknown error').slice(0, 140),
      lastSuccessAt: prev.lastSuccessAt,
    });
  }

  getSnapshots(now = Date.now()): CircuitSnapshot[] {
    const out: CircuitSnapshot[] = [];
    for (const [key, rec] of this.states.entries()) {
      const elapsed = rec.openedAt ? now - rec.openedAt : 0;
      out.push({
        key,
        state: rec.state,
        consecutiveFailures: rec.consecutiveFailures,
        openedAt: rec.openedAt,
        lastError: rec.lastError,
        lastSuccessAt: rec.lastSuccessAt,
        cooldownRemainingMs:
          rec.state === 'open' ? Math.max(0, this.cooldownMs - elapsed) : 0,
      });
    }
    return out.sort((a, b) => b.consecutiveFailures - a.consecutiveFailures);
  }

  reset(key?: string): void {
    if (key) this.states.delete(key);
    else this.states.clear();
  }

  private ensureBound(key: string): void {
    if (!this.states.has(key) && this.states.size >= this.maxKeys) {
      const first = this.states.keys().next().value;
      if (first) this.states.delete(first);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Exponential Backoff Retry Helper                                           */
/* -------------------------------------------------------------------------- */

export async function withExponentialBackoff<T>(
  operation: (attempt: number) => Promise<T>,
  options?: { maxRetries?: number; baseDelayMs?: number; maxDelayMs?: number; jitter?: boolean },
): Promise<T> {
  const maxRetries = Math.max(0, Math.min(3, options?.maxRetries ?? 2));
  const baseDelayMs = Math.max(20, options?.baseDelayMs ?? 150);
  const maxDelayMs = Math.max(baseDelayMs, options?.maxDelayMs ?? 1500);
  const useJitter = options?.jitter !== false;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
        const delay = useJitter
          ? Math.max(15, Math.round(expDelay * (0.65 + Math.random() * 0.7)))
          : expDelay;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

/**
 * Bounded concurrency runner to prevent serverless RSS refresh storms and socket exhaustion.
 */
export async function runWithConcurrencyLimit<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const limit = Math.max(1, Math.min(20, Math.floor(concurrency) || 6));
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let cursor = 0;

  const runWorker = async () => {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;
      try {
        const value = await worker(items[current], current);
        results[current] = { status: 'fulfilled', value };
      } catch (reason) {
        results[current] = { status: 'rejected', reason };
      }
    }
  };

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

/* -------------------------------------------------------------------------- */
/* Shared Singleton Cache & Breaker Registry                                  */
/* -------------------------------------------------------------------------- */

export const vistaMemoryCache = new MemoryLruCacheStore(240, 14 * 1024 * 1024);
export const vistaFirestoreCache = new FirestoreCacheAdapter();
export const vistaRedisCache = new RedisCacheAdapter();
export const rssCircuitBreakers = new CircuitBreakerRegistry(3, 5 * 60 * 1000, 160);

export function getStorageStatusSnapshot() {
  const breakerSnapshots = rssCircuitBreakers.getSnapshots();
  return {
    activePrimary: vistaMemoryCache.backend,
    adapters: [
      vistaMemoryCache.getStats(),
      vistaFirestoreCache.getStats(),
      vistaRedisCache.getStats(),
    ],
    circuitBreakers: {
      totalTracked: breakerSnapshots.length,
      openCount: breakerSnapshots.filter((s) => s.state === 'open').length,
      halfOpenCount: breakerSnapshots.filter((s) => s.state === 'half-open').length,
      items: breakerSnapshots.slice(0, 40),
    },
  };
}
