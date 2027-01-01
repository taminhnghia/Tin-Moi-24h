/**
 * VISTA24 V4.0 — Server Authentication, RBAC, CORS, SSRF DNS Guard & Security Audit
 *
 * Firebase ID token verification uses Google's public x509 certificates for
 * `securetoken@system.gserviceaccount.com` with Node `crypto` RSA-SHA256 verification.
 * This requires NO IAM role and works on both Starter Tier and upgraded Firebase
 * projects as well as Vercel serverless functions without heavy native SDK cold starts.
 *
 * Note on revocation: Checking token revocation (`checkRevoked: true`) requires
 * IAM-backed Firebase Admin Auth access and is honestly reported as inactive when
 * not configured.
 */

import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import type express from 'express';
import { isRedisRestConfigured, redisRestExecute } from './vistaPersistence.js';

export type VistaRole =
  | 'guest'
  | 'reader'
  | 'user'
  | 'subscriber'
  | 'advertiser'
  | 'contributor'
  | 'support'
  | 'journalist'
  | 'moderator'
  | 'analyst'
  | 'editor'
  | 'advertising_manager'
  | 'finance_manager'
  | 'commercial_manager'
  | 'editor_in_chief'
  | 'administrator'
  | 'super_admin'
  | 'workspace_member'
  | 'workspace_admin';

export const ROLE_RANK: Record<VistaRole, number> = {
  guest: 0,
  reader: 10,
  user: 10,
  subscriber: 11,
  advertiser: 12,
  workspace_member: 15,
  contributor: 20,
  support: 22,
  journalist: 24,
  workspace_admin: 25,
  moderator: 28,
  analyst: 30,
  editor: 40,
  advertising_manager: 48,
  finance_manager: 49,
  commercial_manager: 50,
  editor_in_chief: 60,
  administrator: 70,
  super_admin: 100,
};

export interface VerifiedVistaUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  role: VistaRole;
  workspaceId: string | null;
  workspaceRole: 'member' | 'admin' | null;
  countryScope?: 'ALL' | 'VN' | 'TH' | 'ID' | ('VN' | 'TH' | 'ID')[];
  authTime: number;
  issuedAt: number;
  expiresAt: number;
  source: 'firebase_jwt' | 'test_verifier';
}

export interface AuthRuntimeStatus {
  initialized: boolean;
  enforcing: boolean;
  serverAuthStrictMode: boolean;
  revocationCheckActive: boolean;
  revocationDenyListActive: boolean;
  revocationMode: 'iam_revocation' | 'redis_denylist_only' | 'inactive';
  mode: 'google_x509_jwt' | 'unconfigured';
  projectId: string | null;
  certCacheLoaded: boolean;
  certCount: number;
  note: string;
}

export interface ServerAuditEntry {
  id: string;
  event: string;
  outcome: 'allowed' | 'denied' | 'error' | 'info';
  actorUid: string | null;
  actorRole: VistaRole;
  route: string;
  method: string;
  ip: string;
  detail: string;
  timestamp: string;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const BOOTSTRAP_SUPER_ADMINS = new Set([
  'taminhnghia.com@gmail.com',
  'keita2610.vn@gmail.com',
]);

const PLACEHOLDER_PROJECT_IDS = new Set([
  '',
  'remixed-project-id',
  'your-project-id',
  'demo-project',
]);

/* -------------------------------------------------------------------------- */
/* Secret Redaction                                                           */
/* -------------------------------------------------------------------------- */

const SECRET_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /sk-[0-9A-Za-z_-]{16,}/g,
  /gsk_[0-9A-Za-z_-]{16,}/g,
  /eyJ[0-9A-Za-z_-]{6,}\.[0-9A-Za-z_-]{6,}\.[0-9A-Za-z_-]{4,}/g,
  /("?(?:apiKey|api_key|token|authorization|secret|password|private_key|serviceAccount)"?\s*[:=]\s*"?)[^"\s,&}]{6,}/gi,
];

export function redactSecrets(input: unknown): string {
  let str =
    typeof input === 'string'
      ? input
      : input instanceof Error
        ? input.message
        : String(input ?? '');
  for (const re of SECRET_PATTERNS) {
    str = str.replace(re, (match, prefix?: string) =>
      prefix && match.startsWith(prefix) ? `${prefix}[REDACTED]` : '[REDACTED]',
    );
  }
  return str.slice(0, 600);
}

/* -------------------------------------------------------------------------- */
/* Server-Side Bounded Security Audit Log                                     */
/* -------------------------------------------------------------------------- */

const MAX_AUDIT_ENTRIES = 250;
const serverAuditLog: ServerAuditEntry[] = [];

export function appendServerAuditLog(
  entry: Omit<ServerAuditEntry, 'id' | 'timestamp'>,
): ServerAuditEntry {
  const full: ServerAuditEntry = {
    ...entry,
    detail: redactSecrets(entry.detail).slice(0, 280),
    id: `srv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  serverAuditLog.unshift(full);
  if (serverAuditLog.length > MAX_AUDIT_ENTRIES) {
    serverAuditLog.length = MAX_AUDIT_ENTRIES;
  }
  return full;
}

export function getServerAuditLogs(limit = 80): ServerAuditEntry[] {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit) || 80));
  return serverAuditLog.slice(0, safeLimit);
}

/* -------------------------------------------------------------------------- */
/* Project ID & Public Cert Cache                                             */
/* -------------------------------------------------------------------------- */

let cachedProjectId: string | null | undefined = undefined;
let certMap: Record<string, string> = {};
let certExpiresAt = 0;
let inFlightCertFetch: Promise<Record<string, string>> | null = null;

// Injectable verifier & revocation checker strictly for automated unit/integration tests
type TokenVerifierFn = (token: string) => Promise<VerifiedVistaUser | null>;
type RevocationCheckerFn = (uid: string, issuedAtSec: number) => Promise<boolean>;
let customVerifierForTests: TokenVerifierFn | null = null;
let customRevocationCheckerForTests: RevocationCheckerFn | null = null;

export function setCustomTokenVerifierForTests(fn: TokenVerifierFn | null): void {
  customVerifierForTests = fn;
}

export function setRevocationCheckerForTests(fn: RevocationCheckerFn | null): void {
  customRevocationCheckerForTests = fn;
}

/**
 * Bounded session revocation deny-list backed by Upstash Redis REST.
 * Note: This is NOT a substitute for IAM-backed Firebase Admin Auth `checkRevoked: true`,
 * which requires a service account on the owner's project. We report both states honestly.
 */
export async function revokeUserSessionsInDenyList(
  uid: string,
  revokedAfterSec = Math.floor(Date.now() / 1000),
  ttlSec = 3600,
): Promise<boolean> {
  const safeUid = String(uid || '').trim().slice(0, 128);
  if (!safeUid || !isRedisRestConfigured()) return false;
  const key = `vista24:revoked:uid:${safeUid}`;
  const exec = await redisRestExecute<string>([
    'SET',
    key,
    String(Math.max(1, Math.floor(revokedAfterSec))),
    'EX',
    Math.max(60, Math.min(86400, Math.floor(ttlSec))),
  ]);
  return exec.ok && exec.result === 'OK';
}

export async function isTokenRevokedViaDenyList(uid: string, issuedAtSec: number): Promise<boolean> {
  if (!uid) return false;
  if (customRevocationCheckerForTests) {
    return customRevocationCheckerForTests(uid, issuedAtSec);
  }
  if (!isRedisRestConfigured()) return false;
  const key = `vista24:revoked:uid:${uid.slice(0, 128)}`;
  const exec = await redisRestExecute<string | null>(['GET', key], 1500);
  if (!exec.ok || !exec.result) return false;
  if (exec.result === '1') return true;
  const revokedAfter = Number(exec.result);
  if (!Number.isFinite(revokedAfter) || revokedAfter <= 0) return false;
  return issuedAtSec <= revokedAfter;
}

export function resolveFirebaseProjectId(env: NodeJS.ProcessEnv = process.env): string | null {
  const envId = String(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (envId && !PLACEHOLDER_PROJECT_IDS.has(envId)) return envId;

  if (cachedProjectId !== undefined) return cachedProjectId;

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
      const pid = String(raw?.projectId || '').trim();
      cachedProjectId = pid && !PLACEHOLDER_PROJECT_IDS.has(pid) ? pid : null;
      return cachedProjectId;
    }
  } catch {
    // ignore malformed config
  }
  cachedProjectId = null;
  return null;
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(certMap).length > 0 && now < certExpiresAt) {
    return certMap;
  }
  if (inFlightCertFetch) return inFlightCertFetch;

  inFlightCertFetch = (async () => {
    try {
      const resp = await fetch(GOOGLE_CERTS_URL, {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json' },
      });
      if (!resp.ok) {
        throw new Error(`Cert fetch HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as Record<string, string>;
      const cacheControl = resp.headers.get('cache-control') || '';
      const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
      const maxAgeSec = maxAgeMatch ? Math.min(21600, Math.max(300, Number(maxAgeMatch[1]))) : 3600;
      if (data && typeof data === 'object' && Object.keys(data).length > 0) {
        certMap = data;
        certExpiresAt = Date.now() + maxAgeSec * 1000;
      }
      return certMap;
    } finally {
      inFlightCertFetch = null;
    }
  })();

  return inFlightCertFetch;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

function parseCountryScope(raw: unknown): VerifiedVistaUser['countryScope'] {
  if (raw === 'ALL' || raw === 'VN' || raw === 'TH' || raw === 'ID') return raw;
  if (Array.isArray(raw)) {
    const valid = raw.filter(
      (c): c is 'VN' | 'TH' | 'ID' => c === 'VN' || c === 'TH' || c === 'ID',
    );
    if (valid.length > 0) return Array.from(new Set(valid));
  }
  return undefined;
}

function resolveUserRole(payload: Record<string, unknown>): {
  role: VistaRole;
  workspaceId: string | null;
  workspaceRole: 'member' | 'admin' | null;
  countryScope?: VerifiedVistaUser['countryScope'];
} {
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase().trim() : '';
  const emailVerified = payload.email_verified === true;
  const claimRole = typeof payload.role === 'string' ? payload.role.trim() : '';
  const workspaceId = typeof payload.workspaceId === 'string' ? payload.workspaceId.slice(0, 80) : null;
  const wsRole =
    payload.workspaceRole === 'admin' || payload.workspaceRole === 'member'
      ? payload.workspaceRole
      : null;
  const claimCountryScope = emailVerified ? parseCountryScope(payload.countryScope) : undefined;

  if (emailVerified && email && BOOTSTRAP_SUPER_ADMINS.has(email)) {
    return { role: 'super_admin', workspaceId, workspaceRole: wsRole, countryScope: 'ALL' };
  }

  if (emailVerified && claimRole in ROLE_RANK && claimRole !== 'guest') {
    const role = claimRole as VistaRole;
    const countryScope =
      role === 'super_admin' || role === 'administrator' ? 'ALL' : claimCountryScope;
    return { role, workspaceId, workspaceRole: wsRole, countryScope };
  }

  return { role: 'user', workspaceId, workspaceRole: wsRole };
}

export function getAuthRuntimeStatus(env: NodeJS.ProcessEnv = process.env): AuthRuntimeStatus {
  const projectId = resolveFirebaseProjectId(env);
  const configured = Boolean(projectId) || Boolean(customVerifierForTests);
  const denyListActive = isRedisRestConfigured(env) || Boolean(customRevocationCheckerForTests);
  return {
    initialized: configured,
    enforcing: configured,
    serverAuthStrictMode: configured,
    // IAM-backed Firebase Admin Auth checkRevoked requires a service account; always report honestly.
    revocationCheckActive: false,
    revocationDenyListActive: denyListActive,
    revocationMode: denyListActive ? 'redis_denylist_only' : 'inactive',
    mode: configured ? 'google_x509_jwt' : 'unconfigured',
    projectId,
    certCacheLoaded: Object.keys(certMap).length > 0,
    certCount: Object.keys(certMap).length,
    note: configured
      ? denyListActive
        ? 'Firebase ID tokens are verified against Google public x509 certificates with Redis deny-list revocation active. IAM-backed Firebase Admin checkRevoked remains inactive.'
        : 'Firebase ID tokens are cryptographically verified against Google public x509 certificates. Token revocation checks require IAM-backed Admin Auth or Upstash Redis deny-list (neither active).'
      : 'Firebase projectId is not configured; protected endpoints fail closed with HTTP 503 while public reading stays online.',
  };
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedVistaUser | null> {
  if (!token || typeof token !== 'string' || token.length > 8192) return null;

  if (customVerifierForTests) {
    return customVerifierForTests(token);
  }

  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const issExpected = `https://securetoken.google.com/${projectId}`;
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;

  const nbf = typeof payload.nbf === 'number' ? payload.nbf : 0;

  if (
    payload.iss !== issExpected ||
    payload.aud !== projectId ||
    !sub ||
    sub.length > 128 ||
    exp <= nowSec ||
    iat > nowSec + 60 ||
    authTime > nowSec + 60 ||
    (nbf > 0 && nbf > nowSec + 60)
  ) {
    return null;
  }

  let certs: Record<string, string>;
  try {
    certs = await fetchGooglePublicCerts();
  } catch {
    return null;
  }

  let pem = certs[header.kid];
  // Handle Google public certificate key rotation cleanly if kid is missing from cached map
  if (!pem && Date.now() > certExpiresAt - 3000000) {
    certExpiresAt = 0;
    try {
      certs = await fetchGooglePublicCerts();
      pem = certs[header.kid];
    } catch {
      return null;
    }
  }
  if (!pem) return null;

  try {
    // Reject expired or not-yet-valid public certificates
    const x509 = new crypto.X509Certificate(pem);
    const nowMs = Date.now();
    if (nowMs < new Date(x509.validFrom).getTime() || nowMs > new Date(x509.validTo).getTime()) {
      return null;
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = base64UrlDecode(parts[2]);
    const valid = verifier.verify(pem, signature);
    if (!valid) return null;
  } catch {
    return null;
  }

  const { role, workspaceId, workspaceRole, countryScope } = resolveUserRole(payload);
  return {
    uid: sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name.slice(0, 100) : null,
    role,
    workspaceId,
    workspaceRole,
    ...(countryScope ? { countryScope } : {}),
    authTime,
    issuedAt: iat,
    expiresAt: exp,
    source: 'firebase_jwt',
  };
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const m = header.match(/^Bearer\s+([^\s]+)$/i);
  return m ? m[1] : null;
}

export function getAuthenticatedUser(req: express.Request): VerifiedVistaUser | null {
  return ((req as express.Request & { vistaUser?: VerifiedVistaUser }).vistaUser) || null;
}

export function hasRoleOrHigher(user: VerifiedVistaUser | null, minimum: VistaRole): boolean {
  if (!user) return false;
  return ROLE_RANK[user.role] >= ROLE_RANK[minimum];
}

export const optionalAuth: express.RequestHandler = async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (token) {
    try {
      const user = await verifyFirebaseIdToken(token);
      if (user) {
        (req as express.Request & { vistaUser?: VerifiedVistaUser }).vistaUser = user;
      }
    } catch {
      // Optional auth ignores invalid tokens and treats caller as guest
    }
  }
  return next();
};

export const requireAuth: express.RequestHandler = async (req, res, next) => {
  const status = getAuthRuntimeStatus();
  if (!status.enforcing) {
    appendServerAuditLog({
      event: 'auth_unavailable',
      outcome: 'denied',
      actorUid: null,
      actorRole: 'guest',
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: 'Protected endpoint failed closed: auth verifier not configured',
    });
    return res.status(503).json({
      error: 'Xác thực máy chủ chưa sẵn sàng. Yêu cầu được từ chối an toàn (fail-closed).',
      code: 'AUTH_UNCONFIGURED',
    });
  }

  const token = extractBearerToken(req);
  if (!token) {
    appendServerAuditLog({
      event: 'auth_missing_token',
      outcome: 'denied',
      actorUid: null,
      actorRole: 'guest',
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: 'Missing Bearer token on protected route',
    });
    return res.status(401).json({
      error: 'Cần đăng nhập bằng tài khoản đã xác minh để thực hiện thao tác này.',
      code: 'AUTH_REQUIRED',
    });
  }

  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    appendServerAuditLog({
      event: 'auth_invalid_token',
      outcome: 'denied',
      actorUid: null,
      actorRole: 'guest',
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: 'Invalid or expired Firebase ID token',
    });
    return res.status(401).json({
      error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      code: 'AUTH_INVALID_TOKEN',
    });
  }

  const revoked = await isTokenRevokedViaDenyList(user.uid, user.issuedAt);
  if (revoked) {
    appendServerAuditLog({
      event: 'auth_revoked_token',
      outcome: 'denied',
      actorUid: user.uid,
      actorRole: user.role,
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: 'Token rejected by server revocation deny-list',
    });
    return res.status(401).json({
      error: 'Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.',
      code: 'AUTH_REVOKED',
    });
  }

  (req as express.Request & { vistaUser?: VerifiedVistaUser }).vistaUser = user;
  return next();
};

export function requireRole(allowedRoles: VistaRole[]): express.RequestHandler {
  const allowedSet = new Set(allowedRoles);
  return async (req, res, next) => {
    const proceedAfterAuth = () => {
      const user = getAuthenticatedUser(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
      }
      const permitted =
        allowedSet.has(user.role) ||
        user.role === 'super_admin' ||
        (allowedSet.has('editor') && ROLE_RANK[user.role] >= ROLE_RANK.editor) ||
        (allowedSet.has('administrator') && ROLE_RANK[user.role] >= ROLE_RANK.administrator);

      if (!permitted) {
        appendServerAuditLog({
          event: 'rbac_denied',
          outcome: 'denied',
          actorUid: user.uid,
          actorRole: user.role,
          route: req.path,
          method: req.method,
          ip: req.ip || 'unknown',
          detail: `Role "${user.role}" denied; requires one of [${allowedRoles.join(', ')}]`,
        });
        return res.status(403).json({
          error: 'Bạn không có đủ quyền hạn để thực hiện thao tác này.',
          code: 'FORBIDDEN_ROLE',
          requiredRoles: allowedRoles,
        });
      }

      appendServerAuditLog({
        event: 'rbac_allowed',
        outcome: 'allowed',
        actorUid: user.uid,
        actorRole: user.role,
        route: req.path,
        method: req.method,
        ip: req.ip || 'unknown',
        detail: 'Authorized protected API call',
      });
      return next();
    };

    return requireAuth(req, res, proceedAfterAuth);
  };
}

/* -------------------------------------------------------------------------- */
/* Secure CORS Allowlist Middleware                                           */
/* -------------------------------------------------------------------------- */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://vista24.asia',
  'https://www.vista24.asia',
];

export function isOriginAllowed(origin: string | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!origin) return true; // Same-origin or server-to-server requests omit Origin
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const normalized = parsed.origin;
  const configured = String(env.VISTA_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (DEFAULT_ALLOWED_ORIGINS.includes(normalized) || configured.includes(normalized)) {
    return true;
  }
  const envHosts = [env.VERCEL_URL, env.VERCEL_BRANCH_URL, env.APP_URL]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => {
      try {
        return new URL(v.startsWith('http') ? v : `https://${v}`).hostname.toLowerCase();
      } catch {
        return v.trim().toLowerCase();
      }
    });

  const host = parsed.hostname.toLowerCase();
  // Allow localhost in dev/test, exact configured deployment hosts, and project preview hosts
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    envHosts.includes(host) ||
    ((host.startsWith('vista24') || host.startsWith('tin-moi-24h')) && host.endsWith('.vercel.app')) ||
    ((host.startsWith('ais-dev-') || host.startsWith('ais-pre-')) && host.endsWith('.run.app'))
  ) {
    return true;
  }
  return false;
}

export function createCorsMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!isOriginAllowed(origin)) {
        return res.status(403).json({ error: 'Origin not permitted by CORS policy.' });
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-AdSense-Access-Token');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

/* -------------------------------------------------------------------------- */
/* DNS-Resolving SSRF Guard (Blocks Private, Loopback, Link-Local, Metadata)  */
/* -------------------------------------------------------------------------- */

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }
  if (version === 6) {
    const low = ip.toLowerCase();
    if (low === '::' || low === '::1') return true;
    if (low.startsWith('fc') || low.startsWith('fd')) return true; // Unique local
    if (low.startsWith('fe80:')) return true; // Link-local
    if (low.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(low.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

export async function assertSafeResolvedHost(hostname: string): Promise<{ ok: boolean; reason?: string }> {
  const clean = hostname.trim().toLowerCase();
  if (!clean || clean === 'localhost' || clean.endsWith('.local') || clean.endsWith('.internal')) {
    return { ok: false, reason: 'Blocked local hostname' };
  }
  if (net.isIP(clean)) {
    return isPrivateOrReservedIp(clean)
      ? { ok: false, reason: 'Blocked reserved IP literal' }
      : { ok: true };
  }
  try {
    const records = await dns.lookup(clean, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, reason: 'Hostname failed DNS resolution' };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, reason: `Resolved to non-public address` };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'DNS lookup failed' };
  }
}
