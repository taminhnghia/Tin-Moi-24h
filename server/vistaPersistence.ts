/* -------------------------------------------------------------------------- */
/* VISTA24 V4.7 — Honest Durable Persistence & Optional Redis REST Adapter     */
/* Reports real runtime capability; never fakes durability or substitutes mock.*/
/* -------------------------------------------------------------------------- */

export type PersistenceBackend =
  | 'firestore_rest'
  | 'redis_rest'
  | 'degraded_in_memory';

export interface PersistenceStatus {
  mode: PersistenceBackend;
  durableAcrossInstances: boolean;
  firestoreServerConfigured: boolean;
  redisRestConfigured: boolean;
  redisUrlConfigured: boolean;
  clientFirestoreDurable: true;
  degradedReason: string | null;
  retentionPolicy: {
    analyticsDailyDays: number;
    dedupKeysTtlMinutes: number;
    pendingNewsletterDays: number;
    deletionTombstoneDays: number;
  };
  deliveryProvider: {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    status: 'ready' | 'disabled_missing_credentials';
    reason: string;
  };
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

export function getEmailDeliveryStatus(env = process.env): PersistenceStatus['deliveryProvider'] {
  if (String(env.RESEND_API_KEY || '').trim().length > 8) {
    return {
      configured: true,
      provider: 'resend',
      status: 'ready',
      reason: 'RESEND_API_KEY detected; transactional newsletter emails require sender domain verification.',
    };
  }
  if (String(env.SMTP_HOST || '').trim().length > 3 && String(env.SMTP_USER || '').trim().length > 1) {
    return {
      configured: true,
      provider: 'smtp',
      status: 'ready',
      reason: 'SMTP credentials detected; verify SPF/DKIM before enabling automated sends.',
    };
  }
  return {
    configured: false,
    provider: 'none',
    status: 'disabled_missing_credentials',
    reason:
      'No RESEND_API_KEY or SMTP_HOST configured. Subscriptions are stored with double-opt-in state, and email dispatch stays disabled.',
  };
}

export function getPersistenceStatus(env = process.env): PersistenceStatus {
  const firestoreServerConfigured = isFirestoreServerConfigured(env);
  const redisRestConfigured = isRedisRestConfigured(env);
  const redisUrlConfigured = Boolean(String(env.REDIS_URL || '').trim());

  let mode: PersistenceBackend = 'degraded_in_memory';
  let degradedReason: string | null =
    'Server-side IAM Firestore credentials and Upstash Redis REST credentials are not configured on this runtime. Server counters/events operate in bounded per-instance memory (reset on cold start). Durable cross-device records use client-authenticated Firestore directly.';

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
    degradedReason,
    retentionPolicy: {
      analyticsDailyDays: 90,
      dedupKeysTtlMinutes: 30,
      pendingNewsletterDays: 30,
      deletionTombstoneDays: 90,
    },
    deliveryProvider: getEmailDeliveryStatus(env),
  };
}

async function redisRestCommand(command: (string | number)[]): Promise<unknown | null> {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url.startsWith('https://') || token.length <= 10) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  if (typeof timer.unref === 'function') timer.unref();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: unknown };
    return json.result ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Atomic cross-instance event deduplication via Redis SET NX EX.
 * Returns `true` if the event is NEW, `false` if already seen, or `null` if Redis is inactive/unavailable.
 */
export async function checkRedisEventDedup(key: string, ttlSec: number): Promise<boolean | null> {
  if (!isRedisRestConfigured()) return null;
  const safeKey = `vista24:dedup:${String(key).slice(0, 120)}`;
  const res = await redisRestCommand(['SET', safeKey, '1', 'NX', 'EX', Math.max(10, Math.min(86400, Math.round(ttlSec)))]);
  if (res === null) return null;
  return res === 'OK';
}

export async function incrRedisMetric(key: string, amount = 1): Promise<number | null> {
  if (!isRedisRestConfigured()) return null;
  const safeKey = `vista24:metric:${String(key).slice(0, 120)}`;
  const res = await redisRestCommand(['INCRBY', safeKey, Math.max(1, Math.round(amount))]);
  return typeof res === 'number' ? res : null;
}

export async function getRedisJson<T>(key: string): Promise<T | null> {
  if (!isRedisRestConfigured()) return null;
  const raw = await redisRestCommand(['GET', `vista24:cache:${String(key).slice(0, 120)}`]);
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setRedisJson(key: string, value: unknown, ttlSec = 300): Promise<boolean> {
  if (!isRedisRestConfigured()) return false;
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length > 256_000) return false;
    const res = await redisRestCommand([
      'SET',
      `vista24:cache:${String(key).slice(0, 120)}`,
      serialized,
      'EX',
      Math.max(5, Math.min(86400, Math.round(ttlSec))),
    ]);
    return res === 'OK';
  } catch {
    return false;
  }
}
