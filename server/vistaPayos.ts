/* -------------------------------------------------------------------------- */
/* VISTA24 V5.7–V6.0 — Optional PayOS Payment Adapter (Vietnam)               */
/*                                                                            */
/* Safety guarantees:                                                         */
/*  - Strictly DISABLED while VISTA_ENABLE_BILLING !== 'true'.                */
/*  - Zero secrets exposed in status or API responses.                        */
/*  - Constant-time HMAC-SHA256 webhook signature verification.               */
/*  - Zero automated charges or fake transactions.                            */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';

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
