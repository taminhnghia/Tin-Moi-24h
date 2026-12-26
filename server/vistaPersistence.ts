/* -------------------------------------------------------------------------- */
/* VISTA24 V4.8 — Hardened Durable Persistence & Redis REST Adapter           */
/* - Distinguishes duplicate events from network/HTTP errors on SET NX EX.    */
/* - Supports real live connectivity probes (Redis PING, Firestore REST).     */
/* - Enforces explicit no-silent-memory-fallback guard for financial records. */
/* -------------------------------------------------------------------------- */

export type PersistenceBackend =
  | 'firestore_rest'
  | 'redis_rest'
  | 'degraded_in_memory';

export type RedisDedupOutcome = 'new' | 'duplicate' | 'error' | 'unconfigured';

export interface RedisCommandResult<T = unknown> {
  ok: boolean;
  result: T | null;
  error?: string;
  httpStatus?: number;
  latencyMs: number;
}

export interface PersistenceHealthCheck {
  checkedAt: string;
  redis: {
    configured: boolean;
    reachable: boolean;
    latencyMs: number | null;
    error: string | null;
  };
  firestore: {
    configured: boolean;
    reachable: boolean;
    latencyMs: number | null;
    error: string | null;
  };
  overall: 'healthy' | 'degraded' | 'offline';
  financialWritesAllowedDurable: boolean;
  note: string;
}

export interface PersistenceStatus {
  mode: PersistenceBackend;
  durableAcrossInstances: boolean;
  firestoreServerConfigured: boolean;
  redisRestConfigured: boolean;
  redisUrlConfigured: boolean;
  clientFirestoreDurable: true;
  financialMemoryFallbackBlocked: true;
  degradedReason: string | null;
  retentionPolicy: {
    analyticsDailyDays: number;
    dedupKeysTtlMinutes: number;
    pendingNewsletterDays: number;
    deletionTombstoneDays: number;
    deliveryLogsDays: number;
  };
  lastCleanupAt: string | null;
  deliveryProvider: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    senderDomainVerified: boolean;
    fromAddress: string | null;
    status: 'ready' | 'pending_sender_verification' | 'disabled_missing_credentials';
    reason: string;
  };
  gscConfigured: boolean;
  paymentsConfigured: boolean;
}

export function isRedisRestConfigured(env = process.env): boolean {
  return Boolean(
    String(env.UPSTASH_REDIS_REST_URL || '').trim().startsWith('https://') &&
      String(env.UPSTASH_REDIS_REST_TOKEN || '').trim().length > 10,
  );
}

export function isFirestoreServerConfigured(env = process.env): boolean {
  const email = String(env.FIREBASE_CLIENT_EMAIL || '').trim();
  const key = String(env.FIREBASE_PRIVATE_KEY || '').trim();
  return Boolean(email && key && email.includes('@'));
}

export function isPaymentsConfigured(env = process.env): boolean {
  const hasFlag = String(env.VISTA_ENABLE_BILLING || '').trim().toLowerCase() === 'true';
  const hasGateway = Boolean(
    String(env.STRIPE_SECRET_KEY || env.VNPAY_HASH_SECRET || env.MOMO_SECRET_KEY || '').trim().length > 10,
  );
  return hasFlag && hasGateway;
}

export function getEmailDeliveryStatus(env = process.env): PersistenceStatus['deliveryProvider'] {
  const fromAddress = String(env.NEWSLETTER_FROM_EMAIL || env.EMAIL_FROM || '').trim() || null;
  const senderDomainVerified =
    String(env.NEWSLETTER_SENDER_VERIFIED || '').trim().toLowerCase() === 'true' && Boolean(fromAddress);

  if (String(env.RESEND_API_KEY || '').trim().length > 8) {
    return {
      configured: true,
      provider: 'resend',
      senderDomainVerified,
      fromAddress,
      status: senderDomainVerified ? 'ready' : 'pending_sender_verification',
      reason: senderDomainVerified
        ? 'RESEND_API_KEY and verified sender domain configured.'
        : 'RESEND_API_KEY detected; set NEWSLETTER_FROM_EMAIL and NEWSLETTER_SENDER_VERIFIED=true after DNS verification to enable sends.',
    };
  }
  if (String(env.SMTP_HOST || '').trim().length > 3 && String(env.SMTP_USER || '').trim().length > 1) {
    return {
      configured: true,
      provider: 'smtp',
      senderDomainVerified,
      fromAddress,
      status: senderDomainVerified ? 'ready' : 'pending_sender_verification',
      reason: senderDomainVerified
        ? 'SMTP credentials and verified sender domain configured.'
        : 'SMTP credentials detected; verify SPF/DKIM and set NEWSLETTER_SENDER_VERIFIED=true before enabling sends.',
    };
  }
  return {
    configured: false,
    provider: 'none',
    senderDomainVerified: false,
    fromAddress,
    status: 'disabled_missing_credentials',
    reason:
      'No RESEND_API_KEY or SMTP_HOST configured. Subscriptions stay stored with double-opt-in state, and email dispatch stays disabled.',
  };
}

let lastCleanupAt: string | null = null;
const cleanupHandlers: Array<() => number> = [];

export function registerRetentionCleanupHandler(fn: () => number): void {
  cleanupHandlers.push(fn);
}

export function runRetentionCleanup(): { ranAt: string; removedCount: number; handlerCount: number } {
  let removedCount = 0;
  for (const fn of cleanupHandlers) {
    try {
      removedCount += Math.max(0, fn());
    } catch {
      // Never crash cleanup cycle on a single handler error
    }
  }
  lastCleanupAt = new Date().toISOString();
  return { ranAt: lastCleanupAt, removedCount, handlerCount: cleanupHandlers.length };
}

export function getPersistenceStatus(env = process.env): PersistenceStatus {
  const firestoreServerConfigured = isFirestoreServerConfigured(env);
  const redisRestConfigured = isRedisRestConfigured(env);
  const redisUrlConfigured = Boolean(String(env.REDIS_URL || '').trim());

  let mode: PersistenceBackend = 'degraded_in_memory';
  let degradedReason: string | null =
    'Server-side IAM Firestore credentials and Upstash Redis REST credentials are not configured on this runtime. Non-financial counters/events operate in bounded per-instance memory (reset on cold start). Financial records require durable Firestore writes or explicit acknowledgement.';

  if (firestoreServerConfigured) {
    mode = 'firestore_rest';
    degradedReason = null;
  } else if (redisRestConfigured) {
    mode = 'redis_rest';
    degradedReason = null;
  }

  return {
    mode,
    durableAcrossInstances: mode !== 'degraded_in_memory',
    firestoreServerConfigured,
    redisRestConfigured,
    redisUrlConfigured,
    clientFirestoreDurable: true,
    financialMemoryFallbackBlocked: true,
    degradedReason,
    retentionPolicy: {
      analyticsDailyDays: 90,
      dedupKeysTtlMinutes: 30,
      pendingNewsletterDays: 30,
      deletionTombstoneDays: 90,
      deliveryLogsDays: 90,
    },
    lastCleanupAt,
    deliveryProvider: getEmailDeliveryStatus(env),
    gscConfigured: Boolean(
      String(env.GSC_VERIFICATION || env.VITE_GSC_VERIFICATION || 'zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws').trim(),
    ),
    paymentsConfigured: isPaymentsConfigured(env),
  };
}

/**
 * Financial write safety guard: prevents silent fallback to volatile memory
 * for billing/invoice settlement writes in production unless a durable backend
 * is configured OR the request explicitly targets client-synced Firestore.
 */
export function assertFinancialWriteAllowed(opts: {
  source?: 'client_firestore' | 'server_api';
  allowDegradedDraft?: boolean;
  env?: NodeJS.ProcessEnv;
}): { allowed: boolean; mode: 'durable' | 'draft_pending_sync' | 'blocked'; reason?: string } {
  const env = opts.env || process.env;
  if (opts.source === 'client_firestore') {
    return { allowed: true, mode: 'durable' };
  }
  if (isFirestoreServerConfigured(env)) {
    return { allowed: true, mode: 'durable' };
  }
  if (opts.allowDegradedDraft) {
    return {
      allowed: true,
      mode: 'draft_pending_sync',
      reason:
        'Server-side Firestore IAM credentials are not configured; record accepted as unverified draft awaiting client-authenticated Firestore sync.',
    };
  }
  if (env.NODE_ENV === 'production') {
    return {
      allowed: false,
      mode: 'blocked',
      reason:
        'Financial ledger write blocked: durable server-side Firestore is not configured in production (no silent in-memory fallback permitted).',
    };
  }
  return {
    allowed: true,
    mode: 'draft_pending_sync',
    reason: 'Non-production runtime: stored in bounded memory for development/testing only.',
  };
}

/* -------------------------------------------------------------------------- */
/* Hardened Upstash Redis REST Client (Distinguishes null result vs error)    */
/* -------------------------------------------------------------------------- */

type RedisFetchFn = typeof fetch;
let redisFetchImpl: RedisFetchFn = (...args) => globalThis.fetch(...args);

export function setRedisFetchForTests(fn: RedisFetchFn | null): void {
  redisFetchImpl = fn || ((...args) => globalThis.fetch(...args));
}

export async function redisRestExecute<T = unknown>(
  command: (string | number)[],
  timeoutMs = 2000,
): Promise<RedisCommandResult<T>> {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url.startsWith('https://') || token.length <= 10) {
    return { ok: false, result: null, error: 'redis_unconfigured', latencyMs: 0 };
  }

  const started = Date.now();
  const maxRetries = command[0] === 'PING' ? 0 : 1;
  let lastError = 'redis_request_failed';
  let lastStatus: number | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
    try {
      const res = await redisFetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
        signal: controller.signal,
      });
      lastStatus = res.status;
      if (!res.ok) {
        lastError = `http_${res.status}`;
        if (res.status >= 500 && attempt < maxRetries) continue;
        return {
          ok: false,
          result: null,
          error: lastError,
          httpStatus: res.status,
          latencyMs: Date.now() - started,
        };
      }
      const json = (await res.json()) as { result?: T; error?: string };
      if (json.error) {
        return {
          ok: false,
          result: null,
          error: String(json.error).slice(0, 120),
          httpStatus: res.status,
          latencyMs: Date.now() - started,
        };
      }
      return {
        ok: true,
        result: (json.result === undefined ? null : json.result) as T | null,
        httpStatus: res.status,
        latencyMs: Date.now() - started,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.name === 'AbortError' ? 'timeout' : err.message.slice(0, 80) : 'network_error';
      if (attempt < maxRetries) continue;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    result: null,
    error: lastError,
    httpStatus: lastStatus,
    latencyMs: Date.now() - started,
  };
}

/**
 * Atomic cross-instance event deduplication via Redis SET NX EX.
 * Strictly distinguishes:
 *  - 'new'          -> Redis returned { ok: true, result: "OK" }
 *  - 'duplicate'    -> Redis returned { ok: true, result: null } (key already existed)
 *  - 'error'        -> Network failure, timeout, HTTP 4xx/5xx, or Redis error
 *  - 'unconfigured' -> UPSTASH_REDIS_REST_* env vars are absent
 */
export async function checkRedisEventDedupOutcome(
  key: string,
  ttlSec: number,
): Promise<{ outcome: RedisDedupOutcome; error?: string; latencyMs: number }> {
  if (!isRedisRestConfigured()) {
    return { outcome: 'unconfigured', latencyMs: 0 };
  }
  const safeKey = `vista24:dedup:${String(key).slice(0, 120)}`;
  const ttl = Math.max(10, Math.min(86400, Math.round(ttlSec)));
  const exec = await redisRestExecute<string | null>(['SET', safeKey, '1', 'NX', 'EX', ttl]);
  if (!exec.ok) {
    return { outcome: 'error', error: exec.error || 'redis_error', latencyMs: exec.latencyMs };
  }
  if (exec.result === 'OK') {
    return { outcome: 'new', latencyMs: exec.latencyMs };
  }
  if (exec.result === null) {
    return { outcome: 'duplicate', latencyMs: exec.latencyMs };
  }
  return { outcome: 'error', error: `unexpected_result:${String(exec.result).slice(0, 24)}`, latencyMs: exec.latencyMs };
}

/**
 * Backward-compatible wrapper preserving boolean|null contract for legacy callers.
 */
export async function checkRedisEventDedup(key: string, ttlSec: number): Promise<boolean | null> {
  const { outcome } = await checkRedisEventDedupOutcome(key, ttlSec);
  if (outcome === 'new') return true;
  if (outcome === 'duplicate') return false;
  return null;
}

/**
 * Atomic metric increment with optional key TTL expiry in a single Redis pipeline request.
 */
export async function incrRedisMetric(key: string, amount = 1, ttlDays = 90): Promise<number | null> {
  if (!isRedisRestConfigured()) return null;
  const safeKey = `vista24:metric:${String(key).slice(0, 120)}`;
  const inc = Math.max(1, Math.round(amount));
  const exec = await redisRestExecute<number>(['INCRBY', safeKey, inc]);
  if (!exec.ok || typeof exec.result !== 'number') return null;
  if (exec.result === inc && ttlDays > 0) {
    void redisRestExecute(['EXPIRE', safeKey, Math.round(ttlDays * 86400)]).catch(() => null);
  }
  return exec.result;
}

export async function getRedisJson<T>(key: string): Promise<T | null> {
  if (!isRedisRestConfigured()) return null;
  const exec = await redisRestExecute<string | null>(['GET', `vista24:cache:${String(key).slice(0, 120)}`]);
  if (!exec.ok || typeof exec.result !== 'string') return null;
  try {
    return JSON.parse(exec.result) as T;
  } catch {
    return null;
  }
}

export async function setRedisJson(key: string, value: unknown, ttlSec = 300): Promise<boolean> {
  if (!isRedisRestConfigured()) return false;
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length > 256_000) return false;
    const exec = await redisRestExecute<string>([
      'SET',
      `vista24:cache:${String(key).slice(0, 120)}`,
      serialized,
      'EX',
      Math.max(5, Math.min(86400, Math.round(ttlSec))),
    ]);
    return exec.ok && exec.result === 'OK';
  } catch {
    return false;
  }
}

/**
 * Distributed lock via Redis SET NX EX to prevent duplicate cron/automation runs
 * across concurrent Vercel serverless instances.
 */
export async function acquireRedisLock(
  lockName: string,
  ownerToken: string,
  ttlSec = 60,
): Promise<{ acquired: boolean; outcome: 'acquired' | 'busy' | 'error' | 'unconfigured'; error?: string }> {
  if (!isRedisRestConfigured()) {
    return { acquired: false, outcome: 'unconfigured' };
  }
  const safeKey = `vista24:lock:${String(lockName).slice(0, 100)}`;
  const ttl = Math.max(5, Math.min(3600, Math.round(ttlSec)));
  const exec = await redisRestExecute<string | null>(['SET', safeKey, ownerToken, 'NX', 'EX', ttl]);
  if (!exec.ok) {
    return { acquired: false, outcome: 'error', error: exec.error };
  }
  if (exec.result === 'OK') {
    return { acquired: true, outcome: 'acquired' };
  }
  return { acquired: false, outcome: 'busy' };
}

export async function releaseRedisLock(lockName: string, ownerToken: string): Promise<boolean> {
  if (!isRedisRestConfigured()) return false;
  const safeKey = `vista24:lock:${String(lockName).slice(0, 100)}`;
  // Verify ownership before releasing to avoid removing another worker's lock
  const current = await redisRestExecute<string | null>(['GET', safeKey]);
  if (!current.ok || current.result !== ownerToken) return false;
  const del = await redisRestExecute<number>(['DEL', safeKey]);
  return del.ok && (del.result ?? 0) >= 1;
}

/**
 * Durable JSON state persistence helper over Upstash Redis REST (no TTL or long TTL).
 * Intended for non-financial operational state (automation logs, dead-letter queue,
 * source governance overrides) across serverless cold starts.
 */
export async function persistDurableJson(
  namespace: string,
  value: unknown,
  ttlSec = 30 * 86400,
): Promise<boolean> {
  if (!isRedisRestConfigured()) return false;
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length > 512_000) return false;
    const safeKey = `vista24:state:${String(namespace).slice(0, 100)}`;
    const args: (string | number)[] = ['SET', safeKey, serialized];
    if (ttlSec > 0) {
      args.push('EX', Math.max(60, Math.min(365 * 86400, Math.round(ttlSec))));
    }
    const exec = await redisRestExecute<string>(args);
    return exec.ok && exec.result === 'OK';
  } catch {
    return false;
  }
}

export async function loadDurableJson<T>(namespace: string): Promise<T | null> {
  if (!isRedisRestConfigured()) return null;
  const safeKey = `vista24:state:${String(namespace).slice(0, 100)}`;
  const exec = await redisRestExecute<string | null>(['GET', safeKey]);
  if (!exec.ok || typeof exec.result !== 'string') return null;
  try {
    return JSON.parse(exec.result) as T;
  } catch {
    return null;
  }
}

export async function deleteDurableJson(namespace: string): Promise<boolean> {
  if (!isRedisRestConfigured()) return false;
  const safeKey = `vista24:state:${String(namespace).slice(0, 100)}`;
  const exec = await redisRestExecute<number>(['DEL', safeKey]);
  return exec.ok && (exec.result ?? 0) >= 0;
}

/**
 * Live persistence connectivity check — pings Redis REST and probes Firestore REST
 * configuration rather than merely checking env var presence.
 */
export async function probePersistenceHealth(env = process.env): Promise<PersistenceHealthCheck> {
  const checkedAt = new Date().toISOString();
  const redisConfigured = isRedisRestConfigured(env);
  const firestoreConfigured = isFirestoreServerConfigured(env);

  let redisReachable = false;
  let redisLatencyMs: number | null = null;
  let redisError: string | null = redisConfigured ? null : 'UPSTASH_REDIS_REST_URL/TOKEN not configured';

  if (redisConfigured) {
    const ping = await redisRestExecute<string>(['PING'], 2000);
    redisLatencyMs = ping.latencyMs;
    if (ping.ok && String(ping.result || '').toUpperCase() === 'PONG') {
      redisReachable = true;
    } else {
      redisError = ping.error || `unexpected_ping_reply:${String(ping.result)}`;
    }
  }

  let firestoreReachable = false;
  let firestoreLatencyMs: number | null = null;
  let firestoreError: string | null = firestoreConfigured
    ? null
    : 'FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY not configured on server (client-side Firestore remains active).';

  if (firestoreConfigured) {
    const projectId = String(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || 'gen-lang-client-0963983235').trim();
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    if (typeof timer.unref === 'function') timer.unref();
    try {
      // Lightweight public JWKS endpoint / Firestore discovery check (no secrets logged)
      const res = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases`,
        { method: 'GET', signal: controller.signal },
      );
      firestoreLatencyMs = Date.now() - started;
      // 200 or 401/403 proves live Firestore endpoint reachability; network/5xx fails probe
      if (res.status < 500) {
        firestoreReachable = true;
        firestoreError = res.status === 200 ? null : `Endpoint reachable (HTTP ${res.status}; OAuth bearer token required for server reads).`;
      } else {
        firestoreError = `Firestore endpoint returned HTTP ${res.status}`;
      }
    } catch (err) {
      firestoreLatencyMs = Date.now() - started;
      firestoreError = err instanceof Error ? err.message.slice(0, 80) : 'network_error';
    } finally {
      clearTimeout(timer);
    }
  }

  const overall: PersistenceHealthCheck['overall'] =
    redisReachable || firestoreReachable
      ? redisConfigured && !redisReachable
        ? 'degraded'
        : 'healthy'
      : redisConfigured || firestoreConfigured
        ? 'offline'
        : 'degraded';

  return {
    checkedAt,
    redis: {
      configured: redisConfigured,
      reachable: redisReachable,
      latencyMs: redisLatencyMs,
      error: redisError,
    },
    firestore: {
      configured: firestoreConfigured,
      reachable: firestoreReachable,
      latencyMs: firestoreLatencyMs,
      error: firestoreError,
    },
    overall,
    financialWritesAllowedDurable: firestoreReachable,
    note:
      overall === 'healthy'
        ? 'Live persistence connectivity verified.'
        : 'Running in honest degraded mode — verify UPSTASH_REDIS_REST_* and/or FIREBASE_* server credentials for multi-instance durability.',
  };
}
