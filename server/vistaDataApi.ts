import { createHash, randomBytes } from 'node:crypto';

/* -------------------------------------------------------------------------- */
/* VISTA24 V5.2 — B2B Data API Key Manager & Licensing Guard                  */
/* - Stores ONLY SHA-256 hashes of API keys (raw key returned once on create).*/
/* - Strict tenant isolation by ownerUid.                                     */
/* - Per-key daily usage quotas & redistribution licensing enforcement.       */
/* -------------------------------------------------------------------------- */

export type DataApiScope =
  | 'intelligence:read'
  | 'industries:read'
  | 'market:status'
  | 'sources:read';

export const ALLOWED_DATA_API_SCOPES: DataApiScope[] = [
  'intelligence:read',
  'industries:read',
  'market:status',
  'sources:read',
];

export interface DataApiKeyRecord {
  id: string;
  ownerUid: string;
  label: string;
  keyPrefix: string;
  keyHash: string;
  scopes: DataApiScope[];
  dailyQuota: number;
  requestsToday: number;
  dayKey: string;
  totalRequests: number;
  revoked: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

const apiKeys = new Map<string, DataApiKeyRecord>();
const MAX_KEYS_PER_TENANT = 5;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function hashKey(rawKey: string): string {
  return createHash('sha256').update(rawKey).digest('hex');
}

export function sanitizePublicKey(rec: DataApiKeyRecord): Omit<DataApiKeyRecord, 'keyHash'> {
  const { keyHash: _omit, ...rest } = rec;
  return rest;
}

export function createDataApiKey(input: {
  ownerUid: string;
  label: string;
  scopes?: string[];
  dailyQuota?: number;
}): { ok: boolean; status: number; error?: string; apiKey?: string; record?: Omit<DataApiKeyRecord, 'keyHash'> } {
  const ownerUid = String(input.ownerUid || '').trim();
  if (!ownerUid) return { ok: false, status: 401, error: 'Cần đăng nhập.' };

  const existingCount = Array.from(apiKeys.values()).filter((k) => k.ownerUid === ownerUid && !k.revoked).length;
  if (existingCount >= MAX_KEYS_PER_TENANT) {
    return { ok: false, status: 400, error: `Tối đa ${MAX_KEYS_PER_TENANT} API key hoạt động trên mỗi tài khoản.` };
  }

  const label = String(input.label || 'Production Key').trim().slice(0, 80);
  if (label.length < 2) return { ok: false, status: 400, error: 'Tên API key cần tối thiểu 2 ký tự.' };

  const requestedScopes = Array.isArray(input.scopes) ? input.scopes : ALLOWED_DATA_API_SCOPES;
  const scopes = requestedScopes.filter((s): s is DataApiScope =>
    ALLOWED_DATA_API_SCOPES.includes(s as DataApiScope),
  );
  if (scopes.length === 0) {
    return { ok: false, status: 400, error: 'Chọn ít nhất một scope hợp lệ.' };
  }

  const secret = randomBytes(24).toString('base64url');
  const prefix = `v24_${randomBytes(4).toString('hex')}`;
  const rawKey = `${prefix}_${secret}`;
  const id = `key_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();

  const record: DataApiKeyRecord = {
    id,
    ownerUid,
    label,
    keyPrefix: prefix,
    keyHash: hashKey(rawKey),
    scopes,
    dailyQuota: Math.max(10, Math.min(5000, Math.round(Number(input.dailyQuota) || 250))),
    requestsToday: 0,
    dayKey: todayKey(),
    totalRequests: 0,
    revoked: false,
    lastUsedAt: null,
    createdAt: now,
  };
  apiKeys.set(id, record);
  return { ok: true, status: 201, apiKey: rawKey, record: sanitizePublicKey(record) };
}

export function listDataApiKeys(ownerUid: string, isStaff = false): Omit<DataApiKeyRecord, 'keyHash'>[] {
  const rows = Array.from(apiKeys.values());
  const filtered = isStaff ? rows : rows.filter((k) => k.ownerUid === ownerUid);
  return filtered
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(sanitizePublicKey);
}

export function revokeDataApiKey(
  id: string,
  ownerUid: string,
  isStaff = false,
): { ok: boolean; status: number; error?: string } {
  const existing = apiKeys.get(id);
  if (!existing) return { ok: false, status: 404, error: 'Không tìm thấy API key.' };
  if (!isStaff && existing.ownerUid !== ownerUid) {
    return { ok: false, status: 403, error: 'Không có quyền thu hồi API key của tài khoản khác.' };
  }
  existing.revoked = true;
  return { ok: true, status: 200 };
}

export function verifyAndConsumeDataApiKey(
  rawKey: string,
  requiredScope: DataApiScope,
): { ok: boolean; status: number; error?: string; record?: Omit<DataApiKeyRecord, 'keyHash'> } {
  const clean = String(rawKey || '').trim();
  if (!clean.startsWith('v24_') || clean.length < 24) {
    return { ok: false, status: 401, error: 'API key không hợp lệ hoặc bị thiếu (dùng header X-Vista-API-Key).' };
  }
  const hashed = hashKey(clean);
  const found = Array.from(apiKeys.values()).find((k) => k.keyHash === hashed);
  if (!found || found.revoked) {
    return { ok: false, status: 401, error: 'API key không tồn tại hoặc đã bị thu hồi.' };
  }
  if (!found.scopes.includes(requiredScope)) {
    return { ok: false, status: 403, error: `API key thiếu quyền scope "${requiredScope}".` };
  }
  const today = todayKey();
  if (found.dayKey !== today) {
    found.dayKey = today;
    found.requestsToday = 0;
  }
  if (found.requestsToday >= found.dailyQuota) {
    return { ok: false, status: 429, error: 'API key đã vượt hạn mức truy vấn trong ngày.' };
  }
  found.requestsToday += 1;
  found.totalRequests += 1;
  found.lastUsedAt = new Date().toISOString();
  return { ok: true, status: 200, record: sanitizePublicKey(found) };
}

export function resetDataApiKeysForTests(): void {
  apiKeys.clear();
}
