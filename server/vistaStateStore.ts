/* -------------------------------------------------------------------------- */
/* VISTA24 V5.7–V6.0 — Durable Operational State Coordinator                  */
/*                                                                            */
/* Architecture:                                                              */
/*  - Authoritative business data: Client-authenticated Firestore (with       */
/*    tenant-isolated firestore.rules).                                       */
/*  - Distributed server operational state: Upstash Redis REST (SET NX EX     */
/*    locks, JSON state namespaces, rate limits, dedup keys).                 */
/*  - Critical production writes FAIL CLOSED when durable storage is absent   */
/*    unless explicitly flagged as draft awaiting client Firestore sync.      */
/*  - Firebase Admin IAM adapter remains strictly opt-in until project        */
/*    ownership and least-privilege credentials are explicitly confirmed.     */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import {
  acquireRedisLock,
  deleteDurableJson,
  isFirestoreServerConfigured,
  isRedisRestConfigured,
  loadDurableJson,
  persistDurableJson,
  releaseRedisLock,
} from './vistaPersistence.js';

export type DurableDomain =
  | 'automation_workflows'
  | 'automation_logs'
  | 'dead_letter_jobs'
  | 'editorial_drafts'
  | 'crm_records'
  | 'advertising_campaigns'
  | 'finance_records'
  | 'api_key_metadata'
  | 'user_preferences'
  | 'audit_records';

const CRITICAL_DURABLE_DOMAINS = new Set<DurableDomain>([
  'finance_records',
  'advertising_campaigns',
  'api_key_metadata',
  'audit_records',
]);

export interface AdminSdkAdapterReadiness {
  status: 'not_configured_opt_in' | 'credentials_present_unverified';
  iamCredentialsPresent: boolean;
  requiredEnv: string[];
  recommendedLeastPrivilegeRole: 'roles/datastore.user';
  transactionStrategy: 'firestore_client_transactions_plus_redis_locks';
  idempotencyStrategy: 'redis_set_nx_ex_plus_deterministic_doc_ids';
  backupEndpoint: '/api/ops/export';
  note: string;
}

export interface DurableStoreReport {
  checkedAt: string;
  authoritativeBusinessStore: 'firestore_client_sdk_with_rules';
  serverRedisConfigured: boolean;
  serverFirestoreIamConfigured: boolean;
  criticalProductionFailClosed: true;
  mode: 'durable_redis_plus_firestore' | 'durable_firestore_iam' | 'degraded_client_firestore_only';
  adminSdkAdapter: AdminSdkAdapterReadiness;
  domains: Record<
    DurableDomain,
    {
      durableStore: string;
      failClosedInProd: boolean;
    }
  >;
}

export function getFirebaseAdminReadiness(env = process.env): AdminSdkAdapterReadiness {
  const iamCredentialsPresent = isFirestoreServerConfigured(env);
  return {
    status: iamCredentialsPresent ? 'credentials_present_unverified' : 'not_configured_opt_in',
    iamCredentialsPresent,
    requiredEnv: ['FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'FIREBASE_PROJECT_ID'],
    recommendedLeastPrivilegeRole: 'roles/datastore.user',
    transactionStrategy: 'firestore_client_transactions_plus_redis_locks',
    idempotencyStrategy: 'redis_set_nx_ex_plus_deterministic_doc_ids',
    backupEndpoint: '/api/ops/export',
    note: iamCredentialsPresent
      ? 'Server IAM credentials detected; run live persistence probe before enabling privileged writes.'
      : 'Admin IAM adapter intentionally unconfigured; client Firestore SDK + X509 JWT verification remain active.',
  };
}

export function getDurableStoreReport(env = process.env): DurableStoreReport {
  const redisOk = isRedisRestConfigured(env);
  const fsIamOk = isFirestoreServerConfigured(env);

  const mode: DurableStoreReport['mode'] = fsIamOk
    ? 'durable_firestore_iam'
    : redisOk
      ? 'durable_redis_plus_firestore'
      : 'degraded_client_firestore_only';

  const makeEntry = (domain: DurableDomain, store: string) => ({
    durableStore: store,
    failClosedInProd: CRITICAL_DURABLE_DOMAINS.has(domain),
  });

  return {
    checkedAt: new Date().toISOString(),
    authoritativeBusinessStore: 'firestore_client_sdk_with_rules',
    serverRedisConfigured: redisOk,
    serverFirestoreIamConfigured: fsIamOk,
    criticalProductionFailClosed: true,
    mode,
    adminSdkAdapter: getFirebaseAdminReadiness(env),
    domains: {
      automation_workflows: makeEntry('automation_workflows', redisOk ? 'upstash_redis_rest' : 'bounded_memory_dev'),
      automation_logs: makeEntry('automation_logs', redisOk ? 'upstash_redis_rest' : 'bounded_memory_dev'),
      dead_letter_jobs: makeEntry('dead_letter_jobs', redisOk ? 'upstash_redis_rest' : 'bounded_memory_dev'),
      editorial_drafts: makeEntry('editorial_drafts', 'firestore_originalContent'),
      crm_records: makeEntry('crm_records', redisOk ? 'upstash_redis_rest_plus_firestore' : 'bounded_memory_dev'),
      advertising_campaigns: makeEntry('advertising_campaigns', 'firestore_commercialCampaigns'),
      finance_records: makeEntry('finance_records', 'firestore_commercialInvoices_adContracts'),
      api_key_metadata: makeEntry('api_key_metadata', redisOk ? 'upstash_redis_rest_hashed' : 'bounded_memory_hashed'),
      user_preferences: makeEntry('user_preferences', 'firestore_readerPreferences'),
      audit_records: makeEntry('audit_records', 'firestore_adAuditLogs_plus_stdout_json'),
    },
  };
}

/**
 * Prevents silent fallback to volatile process memory for critical server
 * writes in production when durable storage credentials are missing.
 */
export function assertDurableStateWriteAllowed(
  domain: DurableDomain,
  opts: { allowDegradedDraft?: boolean; env?: NodeJS.ProcessEnv } = {},
): { allowed: boolean; status: number; mode: 'durable' | 'draft_pending_sync' | 'blocked'; reason?: string } {
  const env = opts.env || process.env;
  if (isFirestoreServerConfigured(env) || (!CRITICAL_DURABLE_DOMAINS.has(domain) && isRedisRestConfigured(env))) {
    return { allowed: true, status: 200, mode: 'durable' };
  }
  if (opts.allowDegradedDraft) {
    return {
      allowed: true,
      status: 200,
      mode: 'draft_pending_sync',
      reason: `Accepted as draft awaiting durable Firestore sync for "${domain}".`,
    };
  }
  if (env.NODE_ENV === 'production' && CRITICAL_DURABLE_DOMAINS.has(domain)) {
    return {
      allowed: false,
      status: 503,
      mode: 'blocked',
      reason: `Critical production write blocked for "${domain}": durable server storage is not configured (no silent memory fallback allowed).`,
    };
  }
  return {
    allowed: true,
    status: 200,
    mode: 'draft_pending_sync',
    reason: `Non-production runtime: "${domain}" kept in bounded memory for local/test use.`,
  };
}

export async function syncDomainSnapshot(
  domain: DurableDomain,
  payload: unknown,
  ownerToken: string,
  ttlSec = 30 * 86400,
): Promise<{ synced: boolean; reason?: string }> {
  if (!isRedisRestConfigured()) {
    return { synced: false, reason: 'redis_unconfigured' };
  }
  const lock = await acquireRedisLock(`sync:${domain}`, ownerToken, 15);
  if (!lock.acquired) {
    return { synced: false, reason: `lock_${lock.outcome}` };
  }
  try {
    const ok = await persistDurableJson(`domain:${domain}`, payload, ttlSec);
    return { synced: ok, reason: ok ? undefined : 'redis_write_failed' };
  } finally {
    await releaseRedisLock(`sync:${domain}`, ownerToken);
  }
}

export async function restoreDomainSnapshot<T>(domain: DurableDomain): Promise<T | null> {
  if (!isRedisRestConfigured()) return null;
  return loadDurableJson<T>(`domain:${domain}`);
}

/**
 * Verifies a lock-protected snapshot write + cold-start read round-trip
 * using an isolated diagnostic namespace (`diag:probe:<domain>:<probeId>`)
 * so real business domain snapshots (`domain:<domain>`) are NEVER overwritten.
 * Always deletes the temporary probe key before returning.
 */
export async function verifyColdStartRoundTrip(
  domain: DurableDomain,
  ownerToken: string,
): Promise<{ verified: boolean; probeKey?: string; cleanedUp?: boolean; reason?: string }> {
  if (!isRedisRestConfigured()) {
    return { verified: false, reason: 'redis_unconfigured' };
  }
  const probeId = crypto.randomBytes(6).toString('hex');
  const probeNamespace = `diag:probe:${domain}:${probeId}`;
  const lockName = `diag:probe:${domain}:${probeId}`;
  const lock = await acquireRedisLock(lockName, ownerToken, 15);
  if (!lock.acquired) {
    return { verified: false, probeKey: probeNamespace, cleanedUp: false, reason: `lock_${lock.outcome}` };
  }

  let verified = false;
  let reason: string | undefined;
  let cleanedUp = false;
  const probePayload = { probe: true, probeId, domain, ts: new Date().toISOString() };

  try {
    const written = await persistDurableJson(probeNamespace, probePayload, 60);
    if (!written) {
      reason = 'redis_write_failed';
    } else {
      const restored = await loadDurableJson<{ probe?: boolean; probeId?: string; domain?: string; ts?: string }>(
        probeNamespace,
      );
      verified = Boolean(
        restored &&
          restored.probe === true &&
          restored.probeId === probeId &&
          restored.domain === domain &&
          restored.ts === probePayload.ts,
      );
      if (!verified) reason = 'restore_mismatch';
    }
  } finally {
    try {
      cleanedUp = await deleteDurableJson(probeNamespace);
    } finally {
      await releaseRedisLock(lockName, ownerToken);
    }
  }

  return { verified, probeKey: probeNamespace, cleanedUp, reason };
}
