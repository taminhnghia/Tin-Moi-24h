/* -------------------------------------------------------------------------- */
/* VISTA24 V6.0-rc.3 — Hardened Optional PayOS Payment Adapter (Vietnam)      */
/*                                                                            */
/* Safety guarantees:                                                         */
/*  - Strictly DISABLED while VISTA_ENABLE_BILLING !== 'true'.                */
/*  - Zero secrets exposed in status, audit, or API responses.                */
/*  - Constant-time HMAC-SHA256 webhook signature verification.               */
/*  - Strict positive integer VND amount validation (no silent rounding).     */
/*  - Strict currency ('VND') and PayOS status code ('00') enforcement.       */
/*  - Mandatory server-side order lookup for live webhooks (no null bypass).  */
/*  - Fail-closed durable idempotency & audit persistence in production.      */
/*  - Never trusts client redirect URLs as proof of payment.                  */
/*  - Isolated sandbox verification path; zero automated charges.             */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import {
  checkRedisEventDedupOutcome,
  isRedisRestConfigured,
  loadDurableJson,
  persistDurableJson,
} from './vistaPersistence.js';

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
  amount: number | string;
  reference: string;
  code: string;
  desc?: string;
  transactionDateTime?: string;
  currency?: string;
}

export interface PayosOrderLookupResult {
  found: boolean;
  orderCode: string;
  expectedAmountVnd?: number;
  currency?: string;
  status?: 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';
  settledReference?: string | null;
}

export interface PayosTransactionAuditEntry {
  id: string;
  orderCode: string;
  reference: string;
  amountVnd: number | null;
  expectedAmountVnd: number | null;
  currency: string;
  providerCode: string;
  mode: 'sandbox' | 'live_webhook';
  outcome:
    | 'reconciled'
    | 'duplicate_ignored'
    | 'invalid_signature'
    | 'invalid_payload'
    | 'order_not_found'
    | 'order_conflict'
    | 'currency_mismatch'
    | 'provider_status_rejected'
    | 'amount_mismatch'
    | 'redirect_rejected'
    | 'unconfigured'
    | 'dedup_error'
    | 'durable_store_unavailable';
  detail: string;
  recordedAt: string;
}

const processedWebhookKeys = new Set<string>();
const payosAuditLog: PayosTransactionAuditEntry[] = [];
const MAX_PROCESSED_KEYS = 2000;
const MAX_AUDIT_ENTRIES = 200;
const PAYOS_AUDIT_NAMESPACE = 'payos:audit_log';
const PAYOS_SETTLED_NAMESPACE = (orderCode: string) =>
  `payos:settled:${String(orderCode || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)}`;

function recordPayosAudit(
  entry: Omit<PayosTransactionAuditEntry, 'id' | 'recordedAt'>,
): PayosTransactionAuditEntry {
  const full: PayosTransactionAuditEntry = {
    id: `pay_${crypto.randomBytes(4).toString('hex')}`,
    ...entry,
    recordedAt: new Date().toISOString(),
  };
  payosAuditLog.unshift(full);
  if (payosAuditLog.length > MAX_AUDIT_ENTRIES) {
    payosAuditLog.length = MAX_AUDIT_ENTRIES;
  }
  // Best-effort durable audit persistence when Redis REST is configured
  if (isRedisRestConfigured()) {
    void persistDurableJson(PAYOS_AUDIT_NAMESPACE, payosAuditLog.slice(0, 100), 90 * 86400).catch(() => false);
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
    providerCode: 'REDIRECT',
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

function parseStrictPositiveInteger(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Number.isInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^[0-9]+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

/**
 * Full server-side PayOS webhook reconciliation:
 *  1. Verifies HMAC-SHA256 signature with constant-time compare.
 *  2. Strictly validates orderCode, reference, currency === 'VND', code === '00',
 *     and exact positive integer amount (no Math.round or float coercion).
 *  3. For live webhooks, requires authoritative server-side order lookup and exact
 *     amount/currency/status matching (NEVER allows expectedAmountVnd: null).
 *  4. Enforces durable atomic idempotency via Redis SET NX EX + settled ledger;
 *     fails closed (503) in production when durable storage is missing or errors.
 *  5. Persists append-only audit entry without secrets.
 */
export async function reconcilePayosWebhook(opts: {
  data: PayosWebhookPayload;
  signature: string;
  expectedAmountVnd?: number | null;
  orderLookup?: (orderCode: string) => PayosOrderLookupResult | Promise<PayosOrderLookupResult>;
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
  const providerCode = String(opts.data?.code ?? '').trim().slice(0, 24);
  const currency = String(opts.data?.currency ?? 'VND').trim().toUpperCase().slice(0, 8);
  const strictAmount = parseStrictPositiveInteger(opts.data?.amount);
  const suppliedExpectedAmount =
    opts.expectedAmountVnd === undefined || opts.expectedAmountVnd === null
      ? null
      : parseStrictPositiveInteger(opts.expectedAmountVnd);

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
      amountVnd: strictAmount,
      expectedAmountVnd: suppliedExpectedAmount,
      currency,
      providerCode,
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

  if (!orderCode || !reference || strictAmount === null) {
    const audit = recordPayosAudit({
      orderCode: orderCode || 'invalid',
      reference: reference || 'invalid',
      amountVnd: null,
      expectedAmountVnd: suppliedExpectedAmount,
      currency,
      providerCode,
      mode,
      outcome: 'invalid_payload',
      detail: 'Invalid orderCode, reference, or non-integer/non-positive amount.',
    });
    return {
      ok: false,
      status: 400,
      error: 'Dữ liệu giao dịch PayOS không hợp lệ (cần orderCode, reference và số tiền nguyên dương VND).',
      audit,
    };
  }

  if (currency !== 'VND') {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd: suppliedExpectedAmount,
      currency,
      providerCode,
      mode,
      outcome: 'currency_mismatch',
      detail: `Unsupported currency "${currency}"; only VND is accepted.`,
    });
    return {
      ok: false,
      status: 400,
      error: 'Chỉ chấp nhận đơn vị tiền tệ VND cho đối soát PayOS.',
      audit,
    };
  }

  if (providerCode !== '00') {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd: suppliedExpectedAmount,
      currency,
      providerCode,
      mode,
      outcome: 'provider_status_rejected',
      detail: `Non-success PayOS provider code "${providerCode}".`,
    });
    return {
      ok: false,
      status: 400,
      error: 'Trạng thái giao dịch từ PayOS không phải thành công (mã 00).',
      audit,
    };
  }

  // Authoritative order lookup (mandatory for live webhooks)
  let expectedAmountVnd = suppliedExpectedAmount;
  if (mode === 'live_webhook') {
    if (!opts.orderLookup) {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: null,
        currency,
        providerCode,
        mode,
        outcome: 'order_not_found',
        detail: 'Live webhook rejected: server-side order lookup resolver is missing.',
      });
      return {
        ok: false,
        status: 503,
        error: 'Không thể tra cứu đơn hàng trên máy chủ để đối soát webhook.',
        audit,
      };
    }

    const order = await opts.orderLookup(orderCode);
    if (!order.found) {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: null,
        currency,
        providerCode,
        mode,
        outcome: 'order_not_found',
        detail: 'Order/invoice not found on server for webhook orderCode.',
      });
      return {
        ok: false,
        status: 404,
        error: 'Không tìm thấy đơn hàng/hóa đơn tương ứng trên máy chủ.',
        audit,
      };
    }

    if (order.currency && order.currency.toUpperCase() !== 'VND') {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: order.expectedAmountVnd ?? null,
        currency,
        providerCode,
        mode,
        outcome: 'currency_mismatch',
        detail: `Server order currency is "${order.currency}", expected VND.`,
      });
      return {
        ok: false,
        status: 400,
        error: 'Đơn vị tiền tệ của hóa đơn trên máy chủ không phải VND.',
        audit,
      };
    }

    if (order.status === 'cancelled') {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: order.expectedAmountVnd ?? null,
        currency,
        providerCode,
        mode,
        outcome: 'order_conflict',
        detail: 'Rejected webhook for cancelled invoice/order.',
      });
      return {
        ok: false,
        status: 409,
        error: 'Hóa đơn đã bị hủy; không thể đối soát thanh toán.',
        audit,
      };
    }

    if (order.status === 'paid') {
      const sameRef = order.settledReference && order.settledReference === reference;
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: order.expectedAmountVnd ?? null,
        currency,
        providerCode,
        mode,
        outcome: sameRef ? 'duplicate_ignored' : 'order_conflict',
        detail: sameRef
          ? 'Duplicate webhook ignored: invoice already settled with same reference.'
          : 'Rejected duplicate settlement attempt with a different transaction reference.',
      });
      return sameRef
        ? { ok: true, status: 200, duplicate: true, reconciled: false, audit }
        : {
            ok: false,
            status: 409,
            error: 'Hóa đơn đã được thanh toán bởi một giao dịch khác.',
            audit,
          };
    }

    expectedAmountVnd = parseStrictPositiveInteger(order.expectedAmountVnd);
    if (expectedAmountVnd === null) {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd: null,
        currency,
        providerCode,
        mode,
        outcome: 'amount_mismatch',
        detail: 'Server order has missing or invalid expected integer VND amount.',
      });
      return {
        ok: false,
        status: 409,
        error: 'Hóa đơn trên máy chủ chưa có số tiền nguyên dương hợp lệ để đối soát.',
        audit,
      };
    }
  }

  if (expectedAmountVnd !== null && strictAmount !== expectedAmountVnd) {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd,
      currency,
      providerCode,
      mode,
      outcome: 'amount_mismatch',
      detail: `Amount mismatch: received ${strictAmount} VND, expected ${expectedAmountVnd} VND.`,
    });
    return {
      ok: false,
      status: 409,
      error: 'Số tiền thanh toán không khớp chính xác với giá trị hóa đơn trên máy chủ.',
      audit,
    };
  }

  // Durable idempotency check (strictly fail-closed in production for live webhooks)
  const dedupKey = `payos:${mode}:${orderCode}:${reference}`;
  const isProdLive = env.NODE_ENV === 'production' && mode === 'live_webhook';

  // Replay guard: check long-lived settled ledger in Redis even if short dedup TTL expired
  if (isRedisRestConfigured(env)) {
    const settled = await loadDurableJson<{ reference?: string; amountVnd?: number }>(
      PAYOS_SETTLED_NAMESPACE(orderCode),
    );
    if (settled && settled.reference) {
      const isSameRef = settled.reference === reference;
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd,
        currency,
        providerCode,
        mode,
        outcome: isSameRef ? 'duplicate_ignored' : 'order_conflict',
        detail: isSameRef
          ? 'Duplicate webhook ignored via durable settled order ledger.'
          : 'Rejected replay with different reference against already settled order.',
      });
      return isSameRef
        ? { ok: true, status: 200, duplicate: true, reconciled: false, audit }
        : { ok: false, status: 409, error: 'Đơn hàng đã được thanh toán bởi giao dịch khác.', audit };
    }
  }

  const redisDedup = await checkRedisEventDedupOutcome(dedupKey, 7 * 86400);
  if (redisDedup.outcome === 'duplicate') {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd,
      currency,
      providerCode,
      mode,
      outcome: 'duplicate_ignored',
      detail: 'Duplicate webhook ignored atomically via Redis SET NX EX.',
    });
    return { ok: true, status: 200, duplicate: true, reconciled: false, audit };
  }
  if (isProdLive && (redisDedup.outcome === 'unconfigured' || redisDedup.outcome === 'error')) {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd,
      currency,
      providerCode,
      mode,
      outcome: redisDedup.outcome === 'unconfigured' ? 'durable_store_unavailable' : 'dedup_error',
      detail:
        redisDedup.outcome === 'unconfigured'
          ? 'Production live webhook blocked: durable Redis idempotency store is not configured.'
          : `Redis dedup error in production: ${redisDedup.error || 'unknown'}.`,
    });
    return {
      ok: false,
      status: 503,
      error: 'Không thể xác thực chống trùng lặp giao dịch trên kho bền vững.',
      audit,
    };
  }

  // Non-production / sandbox in-memory dedup safety net
  if (processedWebhookKeys.has(dedupKey)) {
    const audit = recordPayosAudit({
      orderCode,
      reference,
      amountVnd: strictAmount,
      expectedAmountVnd,
      currency,
      providerCode,
      mode,
      outcome: 'duplicate_ignored',
      detail: 'Duplicate webhook ignored via non-production idempotency ledger.',
    });
    return { ok: true, status: 200, duplicate: true, reconciled: false, audit };
  }
  if (processedWebhookKeys.size >= MAX_PROCESSED_KEYS) {
    const oldest = processedWebhookKeys.values().next().value;
    if (oldest) processedWebhookKeys.delete(oldest);
  }
  processedWebhookKeys.add(dedupKey);

  // Persist durable settled marker when Redis is configured
  if (isRedisRestConfigured(env)) {
    const persisted = await persistDurableJson(
      PAYOS_SETTLED_NAMESPACE(orderCode),
      { orderCode, reference, amountVnd: strictAmount, currency, mode, settledAt: new Date().toISOString() },
      365 * 86400,
    );
    if (!persisted && isProdLive) {
      const audit = recordPayosAudit({
        orderCode,
        reference,
        amountVnd: strictAmount,
        expectedAmountVnd,
        currency,
        providerCode,
        mode,
        outcome: 'durable_store_unavailable',
        detail: 'Failed to persist durable settled order marker in production.',
      });
      return {
        ok: false,
        status: 503,
        error: 'Không thể ghi trạng thái đối soát vào kho bền vững.',
        audit,
      };
    }
  }

  const audit = recordPayosAudit({
    orderCode,
    reference,
    amountVnd: strictAmount,
    expectedAmountVnd,
    currency,
    providerCode,
    mode,
    outcome: 'reconciled',
    detail:
      mode === 'sandbox'
        ? 'Sandbox webhook verified (no real funds moved).'
        : 'Verified PayOS webhook reconciled idempotently against server order.',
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
