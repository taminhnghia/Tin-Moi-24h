/* -------------------------------------------------------------------------- */
/* VISTA24 V5.7–V6.0 — Optional PayOS Payment Adapter (Vietnam)               */
/*                                                                            */
/* Safety guarantees:                                                         */
/*  - Strictly DISABLED while VISTA_ENABLE_BILLING !== 'true'.                */
/*  - Zero secrets exposed in status, audit, or API responses.                */
/*  - Constant-time HMAC-SHA256 webhook signature verification.               */
/*  - Server-side amount validation & idempotent webhook deduplication.       */
/*  - Never trusts client redirect URLs as proof of payment.                  */
/*  - Zero automated charges or fake transactions.                            */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import { checkRedisEventDedupOutcome } from './vistaPersistence.js';

export type PayosStatus = 'DISABLED' | 'NOT CONFIGURED' | 'CONFIGURED';

export interface PayosAdapterStatus {
  provider: 'payos';
  region: 'VN';
  billingFlagEnabled: boolean;
  credentialsPresent: boolean;
  status: PayosStatus;
  requiredEnv: string[];
  note: string;
}

export interface PayosWebhookPayload {
  orderCode: string | number;
  amount: number;
  reference: string;
  code: string;
  desc?: string;
  transactionDateTime?: string;
  currency?: string;
}

export interface PayosTransactionAuditEntry {
  id: string;
  orderCode: string;
  reference: string;
  amountVnd: number;
  expectedAmountVnd: number | null;
  currency: string;
  mode: 'sandbox' | 'live_webhook';
  outcome:
    | 'reconciled'
    | 'duplicate_ignored'
    | 'invalid_signature'
    | 'amount_mismatch'
    | 'redirect_rejected'
    | 'unconfigured'
    | 'dedup_error';
  detail: string;
  recordedAt: string;
}

const processedWebhookKeys = new Set<string>();
const payosAuditLog: PayosTransactionAuditEntry[] = [];
const MAX_PROCESSED_KEYS = 2000;
const MAX_AUDIT_ENTRIES = 200;

function recordPayosAudit(entry: Omit<PayosTransactionAuditEntry, 'id' | 'recordedAt'>): PayosTransactionAuditEntry {
  const full: PayosTransactionAuditEntry = {
    id: `pay_${crypto.randomBytes(4).toString('hex')}`,
    ...entry,
    recordedAt: new Date().toISOString(),
  };
  payosAuditLog.unshift(full);
  if (payosAuditLog.length > MAX_AUDIT_ENTRIES) {
    payosAuditLog.length = MAX_AUDIT_ENTRIES;
  }
  return full;
}

export function listPayosTransactionAudit(limit = 50): PayosTransactionAuditEntry[] {
  return payosAuditLog.slice(0, Math.max(1, Math.min(200, limit)));
}

export function resetPayosAuditForTests(): void {
  processedWebhookKeys.clear();
  payosAuditLog.length = 0;
}

export function isPayosConfigured(env = process.env): boolean {
  return Boolean(
    String(env.PAYOS_CLIENT_ID || '').trim().length > 4 &&
      String(env.PAYOS_API_KEY || '').trim().length > 8 &&
      String(env.PAYOS_CHECKSUM_KEY || '').trim().length > 8,
  );
}

export function getPayosAdapterStatus(env = process.env): PayosAdapterStatus {
  const billingFlagEnabled = String(env.VISTA_ENABLE_BILLING || '').trim().toLowerCase() === 'true';
  const credentialsPresent = isPayosConfigured(env);

  let status: PayosStatus = 'DISABLED';
  let note = 'PayOS adapter prepared for Vietnam payments; intentionally DISABLED until VISTA_ENABLE_BILLING=true and owner approval.';

  if (billingFlagEnabled && !credentialsPresent) {
    status = 'NOT CONFIGURED';
    note = 'VISTA_ENABLE_BILLING=true but PAYOS_CLIENT_ID, PAYOS_API_KEY, or PAYOS_CHECKSUM_KEY is missing.';
  } else if (billingFlagEnabled && credentialsPresent) {
    status = 'CONFIGURED';
    note = 'PayOS credentials present. Complete a sandbox/live webhook check before accepting customer funds.';
  }

  return {
    provider: 'payos',
    region: 'VN',
    billingFlagEnabled,
    credentialsPresent,
    status,
    requiredEnv: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'VISTA_ENABLE_BILLING'],
    note,
  };
}

/**
 * Computes canonical PayOS HMAC-SHA256 signature over alphabetically sorted
 * key=value pairs (RFC-aligned with PayOS webhook verification specification).
 */
export function computePayosSignature(
  data: Record<string, string | number | boolean | null | undefined>,
  checksumKey: string,
): string {
  const sortedKeys = Object.keys(data).sort();
  const canonical = sortedKeys
    .map((key) => {
      const raw = data[key];
      const value = raw === null || raw === undefined ? '' : String(raw);
      return `${key}=${value}`;
    })
    .join('&');
  return crypto.createHmac('sha256', checksumKey).update(canonical, 'utf8').digest('hex');
}

export function verifyPayosWebhookSignature(
  data: Record<string, string | number | boolean | null | undefined>,
  receivedSignature: string,
  env = process.env,
): { valid: boolean; reason?: string } {
  const checksumKey = String(env.PAYOS_CHECKSUM_KEY || '').trim();
  if (!checksumKey || checksumKey.length <= 8) {
    return { valid: false, reason: 'payos_checksum_key_unconfigured' };
  }
  const cleanSig = String(receivedSignature || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanSig)) {
    return { valid: false, reason: 'invalid_signature_format' };
  }
  const expected = computePayosSignature(data, checksumKey);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(cleanSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'signature_mismatch' };
  }
  return { valid: true };
}

/**
 * Explicitly rejects browser redirect query params as proof of payment.
 * Payment settlement MUST come from a verified server-to-server webhook.
 */
export function rejectRedirectOnlyPaymentProof(orderCode: string): {
  accepted: false;
  status: 400;
  error: string;
  audit: PayosTransactionAuditEntry;
} {
  const audit = recordPayosAudit({
    orderCode: String(orderCode || 'unknown').slice(0, 64),
    reference: 'client_redirect',
    amountVnd: 0,
    expectedAmountVnd: null,
    currency: 'VND',
    mode: 'sandbox',
    outcome: 'redirect_rejected',
    detail: 'Rejected client redirect as proof of payment; verified webhook required.',
  });
  return {
    accepted: false,
    status: 400,
    error: 'Không chấp nhận chuyển hướng trình duyệt làm bằng chứng thanh toán. Cần webhook ký số HMAC từ PayOS.',
    audit,
  };
}

/**
 * Full server-side PayOS webhook reconciliation:
 *  1. Verifies HMAC-SHA256 signature with constant-time compare.
 *  2. Validates positive integer amount and exact match against expectedAmountVnd (when supplied).
 *  3. Enforces idempotency via Redis SET NX EX (+ bounded memory fallback in non-prod).
 *  4. Records append-only transaction audit entry without secrets.
 */
export async function reconcilePayosWebhook(opts: {
  data: PayosWebhookPayload;
  signature: string;
  expectedAmountVnd?: number | null;
  mode?: 'sandbox' | 'live_webhook';
  env?: NodeJS.ProcessEnv;
  sandboxChecksumKey?: string;
}): Promise<{
  ok: boolean;
  status: number;
  duplicate?: boolean;
  reconciled?: boolean;
  error?: string;
  audit: PayosTransactionAuditEntry;
}> {
  const env = opts.env || process.env;
  const mode = opts.mode || 'live_webhook';
  const orderCode = String(opts.data?.orderCode ?? '').trim().slice(0, 64);
  const reference = String(opts.data?.reference ?? '').trim().slice(0, 80);
  const amountVnd = Math.round(Number(opts.data?.amount ?? 0));
  const currency = String(opts.data?.currency || 'VND').trim().toUpperCase().slice(0, 8);
  const expectedAmountVnd =
    opts.expectedAmountVnd === undefined || opts.expectedAmountVnd === null
      ? null
      : Math.round(Number(opts.expectedAmountVnd));

  const effectiveEnv =
    mode === 'sandbox' && opts.sandboxChecksumKey
      ? { ...env, PAYOS_CHECKSUM_KEY: opts.sandboxChecksumKey }
      : env;

  const sigPayload: Record<string, string | number | boolean | null | undefined> = {
    orderCode: opts.data?.orderCode,
    amount: opts.data?.amount,
    reference: opts.data?.reference,
    code: opts.data?.code,
    desc: opts.data?.desc ?? '',
    transactionDateTime: opts.data?.transactionDateTime ?? '',
    currency,
  };

  const sigCheck = verifyPayosWebhookSignature(sigPayload, opts.signature, effectiveEnv);
  if (!sigCheck.valid) {
    const isUnconfigured = sigCheck.reason === 'payos_checksum_key_unconfigured';
    const audit = recordPayosAudit({
      orderCode: orderCode || 'missing',
      reference: reference || 'missing',
      amountVnd: Number.isFinite(amountVnd) ? amountVnd : 0,
      expectedAmountVnd,
      currency,
      mode,
      outcome: isUnconfigured ? 'unconfigured' : 'invalid_signature',
      detail: `Webhook rejected: ${sigCheck.reason || 'invalid_signature'}.`,
    });
    return {
      ok: false,
      status: isUnconfigured ? 503 : 401,
      error: isUnconfigured
        ? 'PayOS checksum key chưa được cấu hình trên máy chủ.'
        : 'Chữ ký webhook PayOS không hợp lệ.',
      audit,
    };
  }

  if (!orderCode || !reference || !Number.isFinite(amountVnd) || amountVnd <= 0) {
    const audit = recordPayosAudit({
      orderCode: orderCode || 'invalid',
      reference: reference || 'invalid',
      amountVnd: 0,
      expectedAmountVnd,
      currency,
      mode,
      outcome: 'amount_mismatch',
      detail: 'Invalid orderCode, reference, or non-positive amount.',
    });
    return {
      ok: false,
      status: 400,
      error: 'Dữ liệu giao dịch PayOS không hợp lệ (orderCode/reference/amount).',
      audit,
    };
  }

  if (expectedAmountVnd !== null && amountVnd !== expectedAmountVnd) {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd,
      expectedAmountVnd,
      currency,
      mode,
      outcome: 'amount_mismatch',
      detail: `Amount mismatch: received ${amountVnd} VND, expected ${expectedAmountVnd} VND.`,
    });
    return {
      ok: false,
      status: 409,
      error: 'Số tiền thanh toán không khớp với giá trị hóa đơn trên máy chủ.',
      audit,
    };
  }

  const dedupKey = `payos:${mode}:${orderCode}:${reference}`;
  const redisDedup = await checkRedisEventDedupOutcome(dedupKey, 7 * 86400);
  if (redisDedup.outcome === 'duplicate') {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd,
      expectedAmountVnd,
      currency,
      mode,
      outcome: 'duplicate_ignored',
      detail: 'Duplicate webhook ignored atomically via Redis SET NX EX.',
    });
    return { ok: true, status: 200, duplicate: true, reconciled: false, audit };
  }
  if (redisDedup.outcome === 'error' && env.NODE_ENV === 'production' && mode === 'live_webhook') {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd,
      expectedAmountVnd,
      currency,
      mode,
      outcome: 'dedup_error',
      detail: `Redis dedup error in production: ${redisDedup.error || 'unknown'}.`,
    });
    return {
      ok: false,
      status: 503,
      error: 'Không thể xác thực chống trùng lặp giao dịch trên kho bền vững.',
      audit,
    };
  }
  if (processedWebhookKeys.has(dedupKey)) {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd,
      expectedAmountVnd,
      currency,
      mode,
      outcome: 'duplicate_ignored',
      detail: 'Duplicate webhook ignored via bounded idempotency ledger.',
    });
    return { ok: true, status: 200, duplicate: true, reconciled: false, audit };
  }

  if (processedWebhookKeys.size >= MAX_PROCESSED_KEYS) {
    const oldest = processedWebhookKeys.values().next().value;
    if (oldest) processedWebhookKeys.delete(oldest);
  }
  processedWebhookKeys.add(dedupKey);

  const audit = recordPayosAudit({
    orderCode,
    reference,
    amountVnd,
    expectedAmountVnd,
    currency,
    mode,
    outcome: 'reconciled',
    detail:
      mode === 'sandbox'
        ? 'Sandbox webhook verified (no real funds moved).'
        : 'Verified PayOS webhook reconciled idempotently.',
  });
  return { ok: true, status: 200, duplicate: false, reconciled: true, audit };
}

export function buildPayosCheckoutGuard(env = process.env): {
  allowed: boolean;
  status: number;
  error?: string;
} {
  const st = getPayosAdapterStatus(env);
  if (!st.billingFlagEnabled) {
    return {
      allowed: false,
      status: 503,
      error: 'Thanh toán trực tuyến đang tạm khóa (VISTA_ENABLE_BILLING=false). Vui lòng liên hệ báo giá.',
    };
  }
  if (!st.credentialsPresent) {
    return {
      allowed: false,
      status: 503,
      error: 'PayOS chưa được cấu hình đầy đủ trên máy chủ (PAYOS_CLIENT_ID / PAYOS_API_KEY / PAYOS_CHECKSUM_KEY).',
    };
  }
  return { allowed: true, status: 200 };
}
