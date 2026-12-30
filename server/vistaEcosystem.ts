/* -------------------------------------------------------------------------- */
/* VISTA24 V6.0.0-RC.5 — Ecosystem Integration Contracts                      */
/*                       (SOCIVI & TIM Tech Hub)                              */
/*                                                                            */
/* Safeguards:                                                                */
/*  - Zero hardcoded secrets; reads only server env vars.                     */
/*  - Inbound webhooks fail closed (503 if secret unset, 401 on bad HMAC).    */
/*  - Timing-safe HMAC-SHA256 verification via crypto.timingSafeEqual.        */
/*  - Outbound dispatch supports explicit dry-run / mock mode when unset;     */
/*    never claims a real external publish occurred.                          */
/*  - Bounded in-memory integration logs and incident records.                */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import { getSourceHealthSnapshot, VISTA_VERSION } from './vistaCore.js';
import { getPersistenceStatus } from './vistaPersistence.js';

export type EcosystemPlatform = 'socivi' | 'tim_tech_hub';

export type EcosystemDeliveryMode = 'live_configured' | 'dry_run_unconfigured';

export interface EcosystemProjectMetadata {
  platform: EcosystemPlatform;
  displayName: string;
  role: string;
  sourceProject: string;
  releaseVersion: string;
  webhookUrlConfigured: boolean;
  webhookSecretConfigured: boolean;
  deliveryMode: EcosystemDeliveryMode;
  envVars: string[];
  contractVersion: '1.0';
}

export interface EcosystemQueueItem {
  id: string;
  platform: EcosystemPlatform;
  title: string;
  summary: string;
  approvalStatus: 'pending_approval' | 'approved' | 'rejected';
  distributionStatus: 'queued' | 'dry_run_recorded' | 'dispatched' | 'failed';
  attempts: number;
  maxAttempts: number;
  approvedBy: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EcosystemIncident {
  id: string;
  platform: EcosystemPlatform;
  severity: 'info' | 'warning' | 'critical';
  summary: string;
  source: 'internal' | 'inbound_webhook';
  reportedBy: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export interface EcosystemLogEntry {
  id: string;
  platform: EcosystemPlatform;
  direction: 'outbound' | 'inbound' | 'incident' | 'system';
  event: string;
  outcome: 'ok' | 'dry_run' | 'denied' | 'error';
  detail: string;
  timestamp: string;
}

const MAX_ITEMS = 120;
const ecosystemQueue: EcosystemQueueItem[] = [];
const ecosystemIncidents: EcosystemIncident[] = [];
const ecosystemLogs: EcosystemLogEntry[] = [];

const PLATFORM_META: Record<
  EcosystemPlatform,
  {
    displayName: string;
    role: string;
    urlEnv: string;
    secretEnv: string;
  }
> = {
  socivi: {
    displayName: 'SOCIVI Scheduler & Social Distribution',
    role: 'Human-approved social scheduling, distribution status sync, and campaign alerts.',
    urlEnv: 'SOCIVI_WEBHOOK_URL',
    secretEnv: 'SOCIVI_WEBHOOK_SECRET',
  },
  tim_tech_hub: {
    displayName: 'TIM Tech Hub Ecosystem Bridge',
    role: 'Cross-ecosystem technology briefing syndication, health snapshots, and incident relay.',
    urlEnv: 'TIM_TECH_HUB_WEBHOOK_URL',
    secretEnv: 'TIM_TECH_HUB_WEBHOOK_SECRET',
  },
};

export function isEcosystemPlatform(value: string): value is EcosystemPlatform {
  return value === 'socivi' || value === 'tim_tech_hub';
}

function pushLog(entry: Omit<EcosystemLogEntry, 'id' | 'timestamp'>): EcosystemLogEntry {
  const row: EcosystemLogEntry = {
    id: `ecolog_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  ecosystemLogs.unshift(row);
  if (ecosystemLogs.length > MAX_ITEMS) ecosystemLogs.length = MAX_ITEMS;
  return row;
}

export function getEcosystemSecret(platform: EcosystemPlatform, env = process.env): string {
  const key = PLATFORM_META[platform].secretEnv;
  return String(env[key] || '').trim();
}

export function getEcosystemWebhookUrl(platform: EcosystemPlatform, env = process.env): string {
  const key = PLATFORM_META[platform].urlEnv;
  return String(env[key] || '').trim();
}

export function signEcosystemPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

export function verifyEcosystemSignature(
  rawPayload: string,
  providedSignature: string,
  secret: string,
): boolean {
  const trimmedSecret = String(secret || '').trim();
  if (!trimmedSecret) return false;
  const cleaned = String(providedSignature || '').trim().replace(/^sha256=/i, '');
  if (!/^[0-9a-f]{64}$/i.test(cleaned)) return false;
  const expectedHex = signEcosystemPayload(rawPayload, trimmedSecret);
  const expected = Buffer.from(expectedHex, 'hex');
  const received = Buffer.from(cleaned.toLowerCase(), 'hex');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

export function getEcosystemMetadata(
  platform: EcosystemPlatform,
  env = process.env,
): EcosystemProjectMetadata {
  const meta = PLATFORM_META[platform];
  const urlSet = Boolean(getEcosystemWebhookUrl(platform, env));
  const secretSet = Boolean(getEcosystemSecret(platform, env));
  return {
    platform,
    displayName: meta.displayName,
    role: meta.role,
    sourceProject: 'VISTA24',
    releaseVersion: VISTA_VERSION,
    webhookUrlConfigured: urlSet,
    webhookSecretConfigured: secretSet,
    deliveryMode: urlSet && secretSet ? 'live_configured' : 'dry_run_unconfigured',
    envVars: [meta.urlEnv, meta.secretEnv],
    contractVersion: '1.0',
  };
}

export function getEcosystemSnapshot(platform: EcosystemPlatform, env = process.env) {
  const sources = getSourceHealthSnapshot();
  const persistence = getPersistenceStatus(env);
  const queue = ecosystemQueue.filter((q) => q.platform === platform);
  const incidents = ecosystemIncidents.filter((i) => i.platform === platform);
  const logs = ecosystemLogs.filter((l) => l.platform === platform).slice(0, 40);

  return {
    project: getEcosystemMetadata(platform, env),
    health: {
      releaseVersion: VISTA_VERSION,
      healthySources: sources.healthy,
      totalSources: sources.totalTracked,
      persistenceMode: persistence.mode,
      checkedAt: new Date().toISOString(),
    },
    publishingQueue: queue,
    incidents,
    integrationLogs: logs,
  };
}

export function getEcosystemIncidentSummary() {
  const open = ecosystemIncidents.filter((i) => i.status === 'open');
  return {
    total: ecosystemIncidents.length,
    open: open.length,
    criticalOpen: open.filter((i) => i.severity === 'critical').length,
    recent: ecosystemIncidents.slice(0, 10),
  };
}

export async function runWithBoundedRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 25,
): Promise<{ ok: true; value: T; attempts: number } | { ok: false; error: string; attempts: number }> {
  let attempts = 0;
  let lastError = 'Unknown error';
  while (attempts < Math.max(1, maxAttempts)) {
    attempts += 1;
    try {
      const value = await fn();
      return { ok: true, value, attempts };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempts < maxAttempts) {
        const delay = baseDelayMs * Math.pow(2, attempts - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  return { ok: false, error: lastError, attempts };
}

export async function dispatchEcosystemItem(input: {
  platform: EcosystemPlatform;
  title: string;
  summary: string;
  humanApproved: boolean;
  actor: string;
  env?: NodeJS.ProcessEnv;
}): Promise<{
  ok: boolean;
  status: number;
  mode: EcosystemDeliveryMode;
  item?: EcosystemQueueItem;
  error?: string;
}> {
  const env = input.env || process.env;
  const title = String(input.title || '').trim().slice(0, 180);
  const summary = String(input.summary || '').trim().slice(0, 600);
  if (title.length < 3) {
    return {
      ok: false,
      status: 400,
      mode: getEcosystemMetadata(input.platform, env).deliveryMode,
      error: 'Tiêu đề bản tin cần tối thiểu 3 ký tự.',
    };
  }

  const now = new Date().toISOString();
  const meta = getEcosystemMetadata(input.platform, env);

  const item: EcosystemQueueItem = {
    id: `eco_${crypto.randomBytes(4).toString('hex')}`,
    platform: input.platform,
    title,
    summary,
    approvalStatus: input.humanApproved ? 'approved' : 'pending_approval',
    distributionStatus: 'queued',
    attempts: 0,
    maxAttempts: 3,
    approvedBy: input.humanApproved ? input.actor : null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };

  ecosystemQueue.unshift(item);
  if (ecosystemQueue.length > MAX_ITEMS) ecosystemQueue.length = MAX_ITEMS;

  if (!input.humanApproved) {
    pushLog({
      platform: input.platform,
      direction: 'outbound',
      event: 'queue.awaiting_approval',
      outcome: 'denied',
      detail: `Blocked outbound dispatch pending human approval for "${title}".`,
    });
    return {
      ok: false,
      status: 409,
      mode: meta.deliveryMode,
      item,
      error: 'Cần phê duyệt của con người trước khi gửi sang hệ sinh thái ngoài.',
    };
  }

  // Dry-run / mock adapter mode when external credentials are not configured
  if (meta.deliveryMode === 'dry_run_unconfigured') {
    item.distributionStatus = 'dry_run_recorded';
    item.attempts = 1;
    item.updatedAt = new Date().toISOString();
    pushLog({
      platform: input.platform,
      direction: 'outbound',
      event: 'dispatch.dry_run',
      outcome: 'dry_run',
      detail: `Recorded dry-run payload for "${title}" (external webhook not configured; nothing sent).`,
    });
    return {
      ok: true,
      status: 202,
      mode: 'dry_run_unconfigured',
      item,
    };
  }

  // Live configured webhook requires explicit HTTPS public URL check done before calling fetch
  const targetUrl = getEcosystemWebhookUrl(input.platform, env);
  const secret = getEcosystemSecret(input.platform, env);
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    item.distributionStatus = 'failed';
    item.lastError = 'Invalid webhook URL format.';
    pushLog({
      platform: input.platform,
      direction: 'outbound',
      event: 'dispatch.invalid_url',
      outcome: 'error',
      detail: item.lastError,
    });
    return { ok: false, status: 502, mode: 'live_configured', item, error: item.lastError };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== 'https:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    item.distributionStatus = 'failed';
    item.lastError = 'Blocked non-HTTPS or private webhook destination.';
    pushLog({
      platform: input.platform,
      direction: 'outbound',
      event: 'dispatch.blocked_destination',
      outcome: 'denied',
      detail: item.lastError,
    });
    return { ok: false, status: 400, mode: 'live_configured', item, error: item.lastError };
  }

  const payload = JSON.stringify({
    contractVersion: '1.0',
    sourceProject: 'VISTA24',
    releaseVersion: VISTA_VERSION,
    platform: input.platform,
    id: item.id,
    title: item.title,
    summary: item.summary,
    approvedBy: item.approvedBy,
    timestamp: new Date().toISOString(),
  });
  const signature = signEcosystemPayload(payload, secret);

  const retryResult = await runWithBoundedRetry(async () => {
    const resp = await fetch(parsed.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Vista24-Signature': `sha256=${signature}`,
        'X-Vista24-Event': 'content.dispatch',
      },
      body: payload,
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return resp.status;
  }, 3, 25);

  item.attempts = retryResult.attempts;
  item.updatedAt = new Date().toISOString();

  if (retryResult.ok) {
    item.distributionStatus = 'dispatched';
    pushLog({
      platform: input.platform,
      direction: 'outbound',
      event: 'dispatch.sent',
      outcome: 'ok',
      detail: `Delivered "${title}" in ${retryResult.attempts} attempt(s).`,
    });
    return { ok: true, status: 200, mode: 'live_configured', item };
  }

  item.distributionStatus = 'failed';
  item.lastError = retryResult.error;
  pushLog({
    platform: input.platform,
    direction: 'outbound',
    event: 'dispatch.failed',
    outcome: 'error',
    detail: `Failed "${title}" after ${retryResult.attempts} attempt(s): ${retryResult.error}`,
  });
  return { ok: false, status: 502, mode: 'live_configured', item, error: retryResult.error };
}

export function reportEcosystemIncident(input: {
  platform: EcosystemPlatform;
  severity?: EcosystemIncident['severity'];
  summary: string;
  source?: EcosystemIncident['source'];
  reportedBy: string;
}): { ok: boolean; status: number; incident?: EcosystemIncident; error?: string } {
  const summary = String(input.summary || '').trim().slice(0, 400);
  if (summary.length < 4) {
    return { ok: false, status: 400, error: 'Mô tả sự cố cần tối thiểu 4 ký tự.' };
  }
  const severity: EcosystemIncident['severity'] =
    input.severity === 'critical' || input.severity === 'warning' ? input.severity : 'info';
  const incident: EcosystemIncident = {
    id: `inc_${crypto.randomBytes(4).toString('hex')}`,
    platform: input.platform,
    severity,
    summary,
    source: input.source === 'inbound_webhook' ? 'inbound_webhook' : 'internal',
    reportedBy: String(input.reportedBy || 'system').slice(0, 80),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  ecosystemIncidents.unshift(incident);
  if (ecosystemIncidents.length > MAX_ITEMS) ecosystemIncidents.length = MAX_ITEMS;
  pushLog({
    platform: input.platform,
    direction: 'incident',
    event: `incident.${severity}`,
    outcome: severity === 'critical' ? 'error' : 'ok',
    detail: summary,
  });
  return { ok: true, status: 201, incident };
}

export function handleEcosystemInboundWebhook(input: {
  platform: EcosystemPlatform;
  rawBody: string;
  signatureHeader: string;
  eventHeader?: string;
  parsedBody: Record<string, unknown>;
  env?: NodeJS.ProcessEnv;
}): { ok: boolean; status: number; error?: string; event?: string; incident?: EcosystemIncident } {
  const env = input.env || process.env;
  const secret = getEcosystemSecret(input.platform, env);
  if (!secret) {
    pushLog({
      platform: input.platform,
      direction: 'inbound',
      event: 'webhook.unconfigured',
      outcome: 'denied',
      detail: 'Rejected inbound webhook because shared secret is not configured.',
    });
    return {
      ok: false,
      status: 503,
      error: `${PLATFORM_META[input.platform].secretEnv} is not configured.`,
    };
  }

  if (!verifyEcosystemSignature(input.rawBody, input.signatureHeader, secret)) {
    pushLog({
      platform: input.platform,
      direction: 'inbound',
      event: 'webhook.invalid_signature',
      outcome: 'denied',
      detail: 'Rejected inbound webhook with missing or invalid HMAC-SHA256 signature.',
    });
    return {
      ok: false,
      status: 401,
      error: 'Invalid HMAC-SHA256 webhook signature.',
    };
  }

  const eventName = String(input.eventHeader || input.parsedBody.event || 'status.update')
    .trim()
    .slice(0, 64);

  if (eventName === 'incident.report') {
    const inc = reportEcosystemIncident({
      platform: input.platform,
      severity:
        input.parsedBody.severity === 'critical' || input.parsedBody.severity === 'warning'
          ? input.parsedBody.severity
          : 'warning',
      summary: String(input.parsedBody.summary || 'External ecosystem incident'),
      source: 'inbound_webhook',
      reportedBy: input.platform,
    });
    return { ok: true, status: 200, event: eventName, incident: inc.incident };
  }

  pushLog({
    platform: input.platform,
    direction: 'inbound',
    event: eventName,
    outcome: 'ok',
    detail: `Verified inbound webhook event "${eventName}".`,
  });
  return { ok: true, status: 200, event: eventName };
}

export function resetEcosystemForTests(): void {
  ecosystemQueue.length = 0;
  ecosystemIncidents.length = 0;
  ecosystemLogs.length = 0;
}
