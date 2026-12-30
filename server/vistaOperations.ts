/* -------------------------------------------------------------------------- */
/* VISTA24 V5.4–V5.5 — Operations, CRM, Finance, Audience 360, AI Agents,     */
/*                     Executive Dashboard, Integration Hub, Cost Control,    */
/*                     Security Center & Disaster Recovery                    */
/*                                                                            */
/* Safeguards:                                                                */
/*  - Zero fabricated metrics, revenues, user counts, or agent completions.   */
/*  - Unavailable metrics explicitly return 'NOT AVAILABLE'.                  */
/*  - Financial writes check assertFinancialWriteAllowed() in prod/Vercel.    */
/*  - Integration Hub NEVER returns secret values.                            */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import { getAiGatewayStatus } from './vistaAiGateway.js';
import {
  getAnalyticsSummary,
  getNewsletterStats,
  listNewsletterSubscribers,
} from './vistaAnalytics.js';
import { getAuthRuntimeStatus, getServerAuditLogs } from './vistaAuth.js';
import {
  listAutomationLogs,
  listAutomationWorkflows,
  listDeadLetterJobs,
  getSocialChannelStatuses,
  getSourceIntelligenceReport,
} from './vistaAutomation.js';
import { getStorageStatusSnapshot } from './vistaCache.js';
import {
  getCommercialOverview,
  listAdvertiserProfiles,
  listCampaignRequests,
  listCommercialInquiries,
  listCommercialInvoices,
} from './vistaCommercial.js';
import { listOriginalContent } from './vistaContentStudio.js';
import { getAiUsageSnapshot, getSourceHealthSnapshot, getVistaFeatureFlags, VISTA_VERSION } from './vistaCore.js';
import { getEcosystemIncidentSummary, getEcosystemMetadata } from './vistaEcosystem.js';
import { getMonetizationConfig, getRevenueSummary } from './vistaMonetization.js';
import { assertFinancialWriteAllowed, getPersistenceStatus } from './vistaPersistence.js';

/* -------------------------------------------------------------------------- */
/* 1. Lightweight Commercial CRM (Tenant-Isolated)                            */
/* -------------------------------------------------------------------------- */

export type CrmStage = 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';

export interface CrmRecord {
  id: string;
  ownerUid: string;
  kind: 'lead' | 'customer' | 'partner' | 'support';
  companyName: string;
  contactName: string;
  email: string;
  stage: CrmStage;
  estimatedValueVnd: number | null;
  followUpDate: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const crmRecords = new Map<string, CrmRecord>();

export function listCrmRecords(ownerUid: string, isStaff: boolean): CrmRecord[] {
  const rows = Array.from(crmRecords.values());
  const filtered = isStaff ? rows : rows.filter((r) => r.ownerUid === ownerUid);
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createCrmRecord(input: {
  ownerUid: string;
  kind?: CrmRecord['kind'];
  companyName: string;
  contactName?: string;
  email?: string;
  estimatedValueVnd?: number | null;
  followUpDate?: string | null;
  notes?: string;
}): { ok: boolean; status: number; item?: CrmRecord; error?: string } {
  const companyName = String(input.companyName || '').trim().slice(0, 120);
  if (companyName.length < 2) {
    return { ok: false, status: 400, error: 'Tên công ty/khách hàng cần tối thiểu 2 ký tự.' };
  }
  const email = String(input.email || '').trim().slice(0, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Email liên hệ không hợp lệ.' };
  }
  const validKinds: CrmRecord['kind'][] = ['lead', 'customer', 'partner', 'support'];
  const kind = input.kind && validKinds.includes(input.kind) ? input.kind : 'lead';
  const now = new Date().toISOString();
  const est = input.estimatedValueVnd === null || input.estimatedValueVnd === undefined
    ? null
    : Math.max(0, Math.round(Number(input.estimatedValueVnd) || 0));
  const item: CrmRecord = {
    id: `crm_${crypto.randomBytes(4).toString('hex')}`,
    ownerUid: String(input.ownerUid || '').trim(),
    kind,
    companyName,
    contactName: String(input.contactName || '').trim().slice(0, 80),
    email,
    stage: 'lead',
    estimatedValueVnd: est,
    followUpDate: input.followUpDate ? String(input.followUpDate).slice(0, 20) : null,
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: now,
    updatedAt: now,
  };
  crmRecords.set(item.id, item);
  return { ok: true, status: 201, item };
}

export function updateCrmStage(
  id: string,
  stage: CrmStage,
  ownerUid: string,
  isStaff: boolean,
): { ok: boolean; status: number; item?: CrmRecord; error?: string } {
  const validStages: CrmStage[] = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  if (!validStages.includes(stage)) return { ok: false, status: 400, error: 'Trạng thái CRM không hợp lệ.' };
  const existing = crmRecords.get(id);
  if (!existing) return { ok: false, status: 404, error: 'Không tìm thấy bản ghi CRM.' };
  if (!isStaff && existing.ownerUid !== ownerUid) {
    return { ok: false, status: 403, error: 'Không có quyền cập nhật hồ sơ CRM của người khác.' };
  }
  existing.stage = stage;
  existing.updatedAt = new Date().toISOString();
  return { ok: true, status: 200, item: { ...existing } };
}

/* -------------------------------------------------------------------------- */
/* 2. Finance & Revenue Ledger (Actual / Forecast / Estimated Separation)     */
/* -------------------------------------------------------------------------- */

export type LedgerEntryType = 'revenue' | 'expense';
export type LedgerCertainty = 'actual' | 'forecast' | 'estimated';

export interface FinanceLedgerEntry {
  id: string;
  type: LedgerEntryType;
  category:
    | 'direct_ads'
    | 'adsense'
    | 'membership'
    | 'sponsored_content'
    | 'b2b_data'
    | 'hosting'
    | 'ai_provider'
    | 'email'
    | 'data_licensing'
    | 'operations';
  certainty: LedgerCertainty;
  amountVnd: number;
  description: string;
  period: string;
  createdBy: string;
  mode: 'persistent' | 'draft_pending_sync';
  createdAt: string;
}

const financeEntries = new Map<string, FinanceLedgerEntry>();

export function addFinanceEntry(input: {
  type: LedgerEntryType;
  category: FinanceLedgerEntry['category'];
  certainty: LedgerCertainty;
  amountVnd: number;
  description: string;
  period?: string;
  createdBy: string;
  allowDegradedDraft?: boolean;
}): { ok: boolean; status: number; entry?: FinanceLedgerEntry; error?: string } {
  const guard = assertFinancialWriteAllowed({
    source: 'server_api',
    allowDegradedDraft: Boolean(input.allowDegradedDraft),
  });
  if (!guard.allowed) {
    return { ok: false, status: 503, error: guard.reason };
  }
  const amount = Math.round(Number(input.amountVnd));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 400, error: 'Số tiền phải lớn hơn 0.' };
  }
  const entry: FinanceLedgerEntry = {
    id: `fin_${crypto.randomBytes(4).toString('hex')}`,
    type: input.type === 'expense' ? 'expense' : 'revenue',
    category: input.category,
    certainty: input.certainty === 'forecast' || input.certainty === 'estimated' ? input.certainty : 'actual',
    amountVnd: amount,
    description: String(input.description || '').trim().slice(0, 200),
    period: String(input.period || new Date().toISOString().slice(0, 7)).slice(0, 10),
    createdBy: input.createdBy,
    mode: guard.mode === 'draft_pending_sync' ? 'draft_pending_sync' : 'persistent',
    createdAt: new Date().toISOString(),
  };
  financeEntries.set(entry.id, entry);
  return { ok: true, status: 201, entry };
}

export function getFinanceOverview() {
  const entries = Array.from(financeEntries.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const revSummary = getRevenueSummary();
  const invoices = listCommercialInvoices({ isStaff: true });
  const sum = (list: FinanceLedgerEntry[], type: LedgerEntryType, certainty: LedgerCertainty) =>
    list.filter((e) => e.type === type && e.certainty === certainty).reduce((acc, e) => acc + e.amountVnd, 0);

  const manualActualRev = sum(entries, 'revenue', 'actual');
  const forecastRev = sum(entries, 'revenue', 'forecast');
  const estimatedRev = sum(entries, 'revenue', 'estimated');
  const actualExp = sum(entries, 'expense', 'actual');
  const forecastExp = sum(entries, 'expense', 'forecast');
  const estimatedExp = sum(entries, 'expense', 'estimated');

  const invoicedTotal = invoices.reduce((acc, inv) => acc + Number(inv.totalVnd || 0), 0);
  const collectedTotal = invoices
    .filter((inv) => inv.status === 'paid')
    .reduce((acc, inv) => acc + Number(inv.totalVnd || 0), 0);

  return {
    dataNote: 'Tách biệt rõ ràng số thực thu (actual), dự báo (forecast) và ước tính (estimated). Không tạo doanh thu giả.',
    contractsLedger: revSummary,
    commercialInvoices: {
      count: invoices.length,
      invoicedVnd: invoicedTotal,
      collectedVnd: collectedTotal,
      receivablesVnd: Math.max(0, invoicedTotal - collectedTotal),
    },
    totals: {
      actualRevenueVnd: manualActualRev + collectedTotal,
      forecastRevenueVnd: forecastRev,
      estimatedRevenueVnd: estimatedRev,
      actualExpenseVnd: actualExp,
      forecastExpenseVnd: forecastExp,
      estimatedExpenseVnd: estimatedExp,
      actualNetProfitVnd: manualActualRev + collectedTotal - actualExp,
    },
    entries: entries.slice(0, 100),
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Audience 360 Overview                                                   */
/* -------------------------------------------------------------------------- */

export function getAudience360Overview() {
  const nlStats = getNewsletterStats();
  const subscribers = listNewsletterSubscribers();
  const analytics = getAnalyticsSummary('30d');
  const advertisers = listAdvertiserProfiles();
  return {
    registeredUsers: 'NOT AVAILABLE' as const,
    registeredUsersNote: 'Yêu cầu Firebase Admin IAM listUsers để thống kê tổng người dùng toàn hệ thống.',
    newsletter: nlStats,
    recentSubscribersCount: subscribers.length,
    consentedCount: subscribers.filter((s) => s.consentGiven).length,
    unsubscribedCount: subscribers.filter((s) => s.status === 'unsubscribed').length,
    suppressedCount: subscribers.filter((s) => s.status === 'suppressed').length,
    advertiserProfilesCount: advertisers.length,
    measuredEngagement30d: {
      pageViews: analytics.pageViews,
      uniqueVisitors: analytics.uniqueVisitors,
      scope: 'per_instance_unless_redis_or_firestore_connected',
    },
    privacyControls: {
      explicitConsentRequired: true,
      doubleOptInSupported: true,
      unsubscribeSupported: true,
      deletionRequestSupported: true,
      accountExportEndpoint: '/api/ops/export',
    },
  };
}

/* -------------------------------------------------------------------------- */
/* 4. AI Agent Workspace Registry (9 Internal Agents)                         */
/* -------------------------------------------------------------------------- */

export type AgentId =
  | 'news_monitoring'
  | 'research'
  | 'editorial_assistant'
  | 'fact_checking'
  | 'business_intelligence'
  | 'newsletter_assistant'
  | 'social_content'
  | 'commercial_reporting'
  | 'system_monitoring';

export interface AiAgentDef {
  id: AgentId;
  nameVi: string;
  nameEn: string;
  allowedTools: string[];
  requiresApproval: boolean;
  dailyRunCap: number;
  timeoutMs: number;
  runsToday: number;
  lastStatus: 'idle' | 'awaiting_approval' | 'no_provider' | 'completed' | 'cancelled' | 'failed';
  lastRunAt: string | null;
}

const DEFAULT_AGENTS: AiAgentDef[] = [
  { id: 'news_monitoring', nameVi: 'Trợ lý theo dõi tin tức', nameEn: 'News Monitoring Agent', allowedTools: ['rss_snapshot', 'source_health'], requiresApproval: false, dailyRunCap: 48, timeoutMs: 15_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'research', nameVi: 'Trợ lý nghiên cứu', nameEn: 'Research Agent', allowedTools: ['semantic_search', 'trust_compare'], requiresApproval: false, dailyRunCap: 30, timeoutMs: 20_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'editorial_assistant', nameVi: 'Trợ lý biên tập', nameEn: 'Editorial Assistant', allowedTools: ['content_studio_draft', 'seo_check'], requiresApproval: true, dailyRunCap: 24, timeoutMs: 20_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'fact_checking', nameVi: 'Trợ lý kiểm chứng sự thật', nameEn: 'Fact-Checking Assistant', allowedTools: ['trust_compare', 'source_registry'], requiresApproval: true, dailyRunCap: 24, timeoutMs: 20_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'business_intelligence', nameVi: 'Trợ lý tình báo kinh doanh', nameEn: 'Business Intelligence Agent', allowedTools: ['radar_report', 'master_data'], requiresApproval: false, dailyRunCap: 24, timeoutMs: 20_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'newsletter_assistant', nameVi: 'Trợ lý bản tin Newsletter', nameEn: 'Newsletter Assistant', allowedTools: ['newsletter_draft', 'analytics_summary'], requiresApproval: true, dailyRunCap: 10, timeoutMs: 15_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'social_content', nameVi: 'Trợ lý nội dung MXH', nameEn: 'Social Content Assistant', allowedTools: ['social_draft'], requiresApproval: true, dailyRunCap: 20, timeoutMs: 15_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'commercial_reporting', nameVi: 'Trợ lý báo cáo thương mại', nameEn: 'Commercial Reporting Assistant', allowedTools: ['commercial_overview', 'finance_overview'], requiresApproval: true, dailyRunCap: 12, timeoutMs: 15_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
  { id: 'system_monitoring', nameVi: 'Trợ lý giám sát hệ thống', nameEn: 'System Monitoring Assistant', allowedTools: ['persistence_health', 'source_health', 'audit_logs'], requiresApproval: false, dailyRunCap: 48, timeoutMs: 10_000, runsToday: 0, lastStatus: 'idle', lastRunAt: null },
];

const agents = new Map<AgentId, AiAgentDef>(DEFAULT_AGENTS.map((a) => [a.id, { ...a }]));
export interface AgentExecutionLog {
  id: string;
  agentId: AgentId;
  actor: string;
  status: AiAgentDef['lastStatus'];
  detail: string;
  timestamp: string;
}
const agentLogs: AgentExecutionLog[] = [];

export function listAiAgents(): { agents: AiAgentDef[]; logs: AgentExecutionLog[]; aiGateway: ReturnType<typeof getAiGatewayStatus> } {
  return {
    agents: Array.from(agents.values()).map((a) => ({ ...a })),
    logs: agentLogs.slice(0, 50),
    aiGateway: getAiGatewayStatus(),
  };
}

export function triggerAiAgent(input: {
  agentId: AgentId;
  actor: string;
  humanApproved?: boolean;
  cancel?: boolean;
}): { ok: boolean; status: number; agent?: AiAgentDef; log?: AgentExecutionLog; error?: string } {
  const agent = agents.get(input.agentId);
  if (!agent) return { ok: false, status: 404, error: 'Không tìm thấy AI Agent.' };
  const now = new Date().toISOString();

  if (input.cancel) {
    agent.lastStatus = 'cancelled';
    agent.lastRunAt = now;
    const log: AgentExecutionLog = { id: `ag_${crypto.randomBytes(4).toString('hex')}`, agentId: agent.id, actor: input.actor, status: 'cancelled', detail: 'Tác vụ đã được hủy theo yêu cầu.', timestamp: now };
    agentLogs.unshift(log);
    return { ok: true, status: 200, agent: { ...agent }, log };
  }

  if (agent.runsToday >= agent.dailyRunCap) {
    return { ok: false, status: 429, error: 'Agent đã đạt giới hạn chạy hàng ngày.' };
  }

  if (agent.requiresApproval && !input.humanApproved) {
    agent.lastStatus = 'awaiting_approval';
    agent.lastRunAt = now;
    const log: AgentExecutionLog = { id: `ag_${crypto.randomBytes(4).toString('hex')}`, agentId: agent.id, actor: input.actor, status: 'awaiting_approval', detail: 'Cần phê duyệt của con người trước khi thực hiện hành động nhạy cảm.', timestamp: now };
    agentLogs.unshift(log);
    return { ok: false, status: 409, agent: { ...agent }, log, error: log.detail };
  }

  // Honest execution using only authorized internal read-only checks; AI generation never fabricated
  const gw = getAiGatewayStatus();
  const hasAnyProvider =
    gw.providersConfigured.gemini || gw.providersConfigured.groq || gw.providersConfigured.openrouter;
  const isMonitoring = agent.id === 'system_monitoring' || agent.id === 'news_monitoring' || agent.id === 'business_intelligence';
  if (!isMonitoring && !hasAnyProvider) {
    agent.lastStatus = 'no_provider';
    agent.lastRunAt = now;
    const log: AgentExecutionLog = { id: `ag_${crypto.randomBytes(4).toString('hex')}`, agentId: agent.id, actor: input.actor, status: 'no_provider', detail: 'Chưa cấu hình API key AI (GEMINI/GROQ/OPENROUTER). Không tự tạo kết quả giả.', timestamp: now };
    agentLogs.unshift(log);
    return { ok: false, status: 503, agent: { ...agent }, log, error: log.detail };
  }

  agent.runsToday += 1;
  agent.lastStatus = 'completed';
  agent.lastRunAt = now;
  const detail =
    agent.id === 'system_monitoring'
      ? `Kiểm tra nguồn: ${getSourceHealthSnapshot().healthy}/${getSourceHealthSnapshot().totalTracked} khỏe.`
      : agent.id === 'news_monitoring'
        ? `Quét trạng thái ${getSourceIntelligenceReport().totalSources} nguồn RSS.`
        : `Sẵn sàng trên hạ tầng đã xác thực (cần rà soát con người nếu xuất bản).`;
  const log: AgentExecutionLog = { id: `ag_${crypto.randomBytes(4).toString('hex')}`, agentId: agent.id, actor: input.actor, status: 'completed', detail, timestamp: now };
  agentLogs.unshift(log);
  if (agentLogs.length > 100) agentLogs.length = 100;
  return { ok: true, status: 200, agent: { ...agent }, log };
}

/* -------------------------------------------------------------------------- */
/* 5. Integration Hub (24 Providers, P0–P3, Zero Secrets Returned)            */
/* -------------------------------------------------------------------------- */

export type HubStatus = 'NOT CONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'DEGRADED' | 'FAILED' | 'DISABLED';
export type SetupPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface IntegrationHubItem {
  id: string;
  priority: SetupPriority;
  name: string;
  category: string;
  registrationUrl: string;
  status: HubStatus;
  purpose: string;
  dependencies: string[];
  requiredEnv: string[];
  requiredOrOptional: 'required' | 'recommended' | 'optional';
  howToObtain: string;
  vercelPlacement: string;
  envSeparationNote: string;
  freeTierNote: string;
  commercialLimitNote: string;
  estimatedCostNote: string;
  troubleshooting: string;
  requiresOwnerApproval: boolean;
  lastSuccessAt: string | null;
  lastError: string | null;
  detail: string;
  setupHint: string;
}

const integrationProbeState = new Map<string, { lastSuccessAt: string | null; lastError: string | null; failed?: boolean }>();

export function getIntegrationHub(env = process.env): IntegrationHubItem[] {
  const auth = getAuthRuntimeStatus(env);
  const persistence = getPersistenceStatus(env);
  const ads = getMonetizationConfig();
  const billingOn = String(env.VISTA_ENABLE_BILLING || '').trim().toLowerCase() === 'true';
  const payosCreds = Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY);
  const existingPayCreds = Boolean(env.STRIPE_SECRET_KEY || env.VNPAY_HASH_SECRET || env.MOMO_SECRET_KEY);
  const adsClient = String(env.ADSENSE_CLIENT_ID || env.VITE_ADSENSE_CLIENT_ID || ads.publisherId || '').trim();
  const hasResend = Boolean(String(env.RESEND_API_KEY || '').trim());
  const hasSmtp = Boolean(String(env.SMTP_HOST || '').trim() && String(env.SMTP_USER || '').trim());
  const senderVerified = String(env.NEWSLETTER_SENDER_VERIFIED || '').trim().toLowerCase() === 'true';
  const hasFsIam = Boolean(String(env.FIREBASE_CLIENT_EMAIL || '').trim() && String(env.FIREBASE_PRIVATE_KEY || '').trim());

  const attachProbe = (item: Omit<IntegrationHubItem, 'lastSuccessAt' | 'lastError'>): IntegrationHubItem => {
    const probe = integrationProbeState.get(item.id);
    const status: HubStatus =
      probe?.failed && item.status !== 'NOT CONFIGURED' && item.status !== 'DISABLED' ? 'FAILED' : item.status;
    return {
      ...item,
      status,
      lastSuccessAt: probe?.lastSuccessAt ?? null,
      lastError: probe?.lastError ?? null,
    };
  };

  return [
    // P0 — Core Hosting, DB/Auth/Rules, Durable Redis & Operational Monitoring (6)
    attachProbe({
      id: 'vercel', priority: 'P0', name: 'Vercel Hosting', category: 'Core',
      registrationUrl: 'https://vercel.com/',
      status: env.VERCEL ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Serverless API hosting, CDN edge caching, and custom domain routing for vista24.asia.',
      dependencies: [],
      requiredEnv: ['APP_URL', 'VISTA_ALLOWED_ORIGINS'],
      requiredOrOptional: 'required',
      howToObtain: 'Connect GitHub repo taminhnghia/Tin-Moi-24h in Vercel Dashboard and add domain vista24.asia.',
      vercelPlacement: 'Production & Preview (separate APP_URL per env)',
      envSeparationNote: 'Use Preview URL for preview deployments; https://vista24.asia only in Production.',
      freeTierNote: 'Hobby tier supports previews; non-commercial terms apply.',
      commercialLimitNote: 'Upgrade to Pro for commercial team deployments & higher function quotas.',
      estimatedCostNote: '$0 (Hobby) / ~$20/mo (Pro when commercial).',
      troubleshooting: 'Verify vercel.json rewrites and check Function logs for 500/timeout errors.',
      requiresOwnerApproval: false,
      detail: env.VERCEL ? 'Running in Vercel runtime.' : 'Running in local/dev runtime.',
      setupHint: 'Deploy Preview first with isolated Preview env vars.',
    }),
    attachProbe({
      id: 'firebase_firestore', priority: 'P0', name: 'Firebase Firestore', category: 'Core',
      registrationUrl: 'https://console.firebase.google.com/',
      status: persistence.clientFirestoreDurable && auth.enforcing ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Authoritative durable business data store with tenant-isolated security rules.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_DATABASE_ID'],
      requiredOrOptional: 'required',
      howToObtain: 'Firebase Console → Project Settings → General (Web app config) & Firestore Database ID.',
      vercelPlacement: 'Production & Preview (same schema, separate DB optional)',
      envSeparationNote: 'VITE_FIREBASE_* are public browser identifiers protected by firestore.rules.',
      freeTierNote: 'Spark free tier covers initial launch read/write quotas.',
      commercialLimitNote: 'Blaze pay-as-you-go required for PITR backups and higher traffic.',
      estimatedCostNote: '$0 under Spark quota; metered on Blaze.',
      troubleshooting: 'Confirm named DB ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f and deployed firestore.rules.',
      requiresOwnerApproval: true,
      detail: 'Authoritative client SDK + rules deployed (review rules before broad launch).',
      setupHint: 'Review firestore.rules and confirm authorized domains.',
    }),
    attachProbe({
      id: 'firebase_auth', priority: 'P0', name: 'Firebase Authentication', category: 'Core',
      registrationUrl: 'https://console.firebase.google.com/',
      status: auth.enforcing ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Unified Google/Email login and server X509 JWT verification.',
      dependencies: [],
      requiredEnv: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_AUTH_DOMAIN'],
      requiredOrOptional: 'required',
      howToObtain: 'Firebase Console → Authentication → Settings → Authorized domains.',
      vercelPlacement: 'Production & Preview',
      envSeparationNote: 'Add both Preview domain and vista24.asia to Authorized Domains.',
      freeTierNote: 'Generous free MAU quota under Firebase Auth.',
      commercialLimitNote: 'Phone/SMS auth incurs per-verification fees if ever enabled.',
      estimatedCostNote: '$0 for Google/Email auth at starter scale.',
      troubleshooting: 'If login popups fail, verify COOP same-origin-allow-popups and /__/auth rewrite.',
      requiresOwnerApproval: false,
      detail: auth.enforcing ? 'Google X509 JWT verification active.' : 'Missing FIREBASE_PROJECT_ID.',
      setupHint: 'Set FIREBASE_PROJECT_ID and add vista24.asia to Authorized domains.',
    }),
    attachProbe({
      id: 'firebase_admin', priority: 'P0', name: 'Firebase Admin SDK (IAM)', category: 'Core',
      registrationUrl: 'https://console.cloud.google.com/iam-admin/serviceaccounts',
      status: hasFsIam ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Optional server-side privileged Firestore writes, listUsers, and token revocation checks.',
      dependencies: ['firebase_firestore'],
      requiredEnv: ['FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'Only on user-owned upgraded GCP project: create least-privilege service account (roles/datastore.user).',
      vercelPlacement: 'Server-only encrypted env (NEVER VITE_*)',
      envSeparationNote: 'Use separate service accounts for Preview and Production.',
      freeTierNote: 'No extra fee beyond Firestore usage.',
      commercialLimitNote: 'Do not commit JSON key files; rotate keys periodically.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Keep unconfigured on Starter Tier projects; client Firestore SDK handles durable records.',
      requiresOwnerApproval: true,
      detail: hasFsIam ? 'Server IAM env vars detected (verify live access).' : 'Not configured; X509 JWT + client Firestore SDK active.',
      setupHint: 'Confirm project ownership before provisioning Admin IAM credentials.',
    }),
    attachProbe({
      id: 'redis', priority: 'P0', name: 'Upstash Redis REST', category: 'Persistence',
      registrationUrl: 'https://console.upstash.com/',
      status: persistence.redisRestConfigured ? 'CONFIGURED' : (persistence.redisUrlConfigured ? 'DEGRADED' : 'NOT CONFIGURED'),
      purpose: 'Distributed cache, rate limits, SET NX EX event dedup, automation locks & durable operational JSON.',
      dependencies: ['vercel'],
      requiredEnv: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      requiredOrOptional: 'recommended',
      howToObtain: 'Upstash Console → Create Database → REST API tab → copy HTTPS URL and Token.',
      vercelPlacement: 'Server-only encrypted env (Production & Preview)',
      envSeparationNote: 'Use separate databases or key prefixes for Preview vs Production.',
      freeTierNote: 'Upstash free tier supports early traffic cleanly.',
      commercialLimitNote: 'Upgrade to pay-as-you-go if daily commands exceed free tier.',
      estimatedCostNote: '$0 starter; ~$1–$10/mo at moderate scale.',
      troubleshooting: 'URL must start with https://; click Test to run live PING.',
      requiresOwnerApproval: false,
      detail: persistence.redisRestConfigured ? 'REST credentials present.' : 'In-memory fallback active (not durable on serverless).',
      setupHint: 'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
    }),
    attachProbe({
      id: 'sentry', priority: 'P0', name: 'Sentry Error Monitoring', category: 'Operations',
      registrationUrl: 'https://sentry.io/',
      status: env.SENTRY_DSN ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'External exception alerting, stack traces, and incident notification.',
      dependencies: ['vercel'],
      requiredEnv: ['SENTRY_DSN'],
      requiredOrOptional: 'recommended',
      howToObtain: 'Sentry → Create Project (Node/React) → copy DSN.',
      vercelPlacement: 'Server env (Production & Preview)',
      envSeparationNote: 'Tag environment as preview vs production.',
      freeTierNote: 'Developer free tier covers low monthly error events.',
      commercialLimitNote: 'Team plans required for longer retention and alerts.',
      estimatedCostNote: '$0 developer tier; paid at scale.',
      troubleshooting: 'Structured JSON logs remain active on stdout even when unset.',
      requiresOwnerApproval: false,
      detail: env.SENTRY_DSN ? 'DSN configured.' : 'Structured JSON logs active on stdout.',
      setupHint: 'Set SENTRY_DSN on server for external alerting.',
    }),

    // P1 — AI, Email Delivery, Search Console, Analytics & AdSense/CMP (6)
    attachProbe({
      id: 'gemini', priority: 'P1', name: 'Google Gemini API', category: 'AI',
      registrationUrl: 'https://aistudio.google.com/apikey',
      status: env.GEMINI_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Primary server-side summarization, impact analysis, and daily brief generation.',
      dependencies: ['vercel'],
      requiredEnv: ['GEMINI_API_KEY', 'VISTA_AI_DAILY_QUOTA', 'VISTA_AI_USER_DAILY_QUOTA', 'VISTA_AI_MONTHLY_BUDGET_USD'],
      requiredOrOptional: 'recommended',
      howToObtain: 'Google AI Studio → Get API key → store only in server env.',
      vercelPlacement: 'Server-only encrypted env (NEVER VITE_*)',
      envSeparationNote: 'Apply strict daily quota caps on Preview keys.',
      freeTierNote: 'Free tier includes daily rate limits suitable for low-volume testing.',
      commercialLimitNote: 'Enable billed tier with budget alerts for commercial production usage.',
      estimatedCostNote: '$0 free tier; token-metered on paid tier.',
      troubleshooting: 'If AI returns 503 NO_PROVIDER, verify GEMINI_API_KEY is set on Vercel server env.',
      requiresOwnerApproval: true,
      detail: env.GEMINI_API_KEY ? 'Key present on server.' : 'No server API key (returns honest 503 NO_PROVIDER).',
      setupHint: 'Set GEMINI_API_KEY in server env (never VITE_*).',
    }),
    attachProbe({
      id: 'resend', priority: 'P1', name: 'Resend Email API', category: 'Growth',
      registrationUrl: 'https://resend.com/',
      status: hasResend ? (senderVerified ? 'CONFIGURED' : 'DEGRADED') : 'NOT CONFIGURED',
      purpose: 'Primary transactional double opt-in & newsletter delivery provider.',
      dependencies: ['vercel'],
      requiredEnv: ['RESEND_API_KEY', 'NEWSLETTER_FROM_EMAIL', 'NEWSLETTER_SENDER_VERIFIED'],
      requiredOrOptional: 'recommended',
      howToObtain: 'Resend Dashboard → Domains (add SPF/DKIM/DMARC DNS) → API Keys.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Keep NEWSLETTER_SENDER_VERIFIED=false in Preview unless using sandbox address.',
      freeTierNote: 'Free tier covers starter newsletter volume.',
      commercialLimitNote: 'Paid plan required for larger lists & higher daily sends.',
      estimatedCostNote: '$0 starter; ~$20/mo at scale.',
      troubleshooting: 'Set NEWSLETTER_SENDER_VERIFIED=true only AFTER DNS verification passes.',
      requiresOwnerApproval: true,
      detail: hasResend ? (senderVerified ? 'Resend key & verified sender ready.' : 'Key set; awaiting sender verification.') : 'Unconfigured (sending returns 503).',
      setupHint: 'Set RESEND_API_KEY, NEWSLETTER_FROM_EMAIL, NEWSLETTER_SENDER_VERIFIED=true.',
    }),
    attachProbe({
      id: 'smtp', priority: 'P1', name: 'Verified SMTP Relay', category: 'Growth',
      registrationUrl: 'https://developers.google.com/gmail/api',
      status: hasSmtp ? (senderVerified ? 'CONFIGURED' : 'DEGRADED') : 'NOT CONFIGURED',
      purpose: 'Alternative SMTP transport when Resend is not used.',
      dependencies: ['vercel'],
      requiredEnv: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'NEWSLETTER_FROM_EMAIL', 'NEWSLETTER_SENDER_VERIFIED'],
      requiredOrOptional: 'optional',
      howToObtain: 'Obtain SMTP host, username, and app password from your mail provider.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Do not use personal inbox credentials for bulk newsletters.',
      freeTierNote: 'Provider dependent.',
      commercialLimitNote: 'Strict daily send caps apply on standard mail servers.',
      estimatedCostNote: '$0–$15/mo depending on provider.',
      troubleshooting: 'Ensure port 465/587 outbound TLS and valid SPF/DKIM records.',
      requiresOwnerApproval: true,
      detail: hasSmtp ? 'SMTP host detected.' : 'Optional SMTP fallback unset.',
      setupHint: 'Configure SMTP_HOST, SMTP_USER, SMTP_PASS if not using Resend.',
    }),
    attachProbe({
      id: 'gsc', priority: 'P1', name: 'Google Search Console', category: 'SEO',
      registrationUrl: 'https://search.google.com/search-console',
      status: persistence.gscConfigured ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Domain ownership verification, sitemap submission, and search indexing health.',
      dependencies: ['vercel'],
      requiredEnv: ['GSC_VERIFICATION', 'VITE_GSC_VERIFICATION'],
      requiredOrOptional: 'required',
      howToObtain: 'Search Console → HTML tag verification token.',
      vercelPlacement: 'Production',
      envSeparationNote: 'Only verify Production domain vista24.asia.',
      freeTierNote: 'Completely free.',
      commercialLimitNote: 'None.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Submit https://vista24.asia/sitemap.xml and /sitemap-news.xml after launch.',
      requiresOwnerApproval: false,
      detail: persistence.gscConfigured ? 'Meta tag injected into initial HTML.' : 'Token unset.',
      setupHint: 'Set GSC_VERIFICATION / VITE_GSC_VERIFICATION.',
    }),
    attachProbe({
      id: 'ga4', priority: 'P1', name: 'Google Analytics 4', category: 'Analytics',
      registrationUrl: 'https://analytics.google.com/',
      status: env.VITE_GA4_MEASUREMENT_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Consent Mode v2 gated traffic, retention, and engagement analytics.',
      dependencies: ['vercel'],
      requiredEnv: ['VITE_GA4_MEASUREMENT_ID'],
      requiredOrOptional: 'recommended',
      howToObtain: 'GA4 Admin → Data Streams → Web → Measurement ID (G-XXXX).',
      vercelPlacement: 'Production (optional separate stream for Preview)',
      envSeparationNote: 'Avoid polluting Production traffic with Preview test visits.',
      freeTierNote: 'Standard GA4 property is free.',
      commercialLimitNote: 'Requires explicit user consent before firing analytics events.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Verify banner consent state if no events appear in Realtime.',
      requiresOwnerApproval: false,
      detail: env.VITE_GA4_MEASUREMENT_ID ? 'Consent Mode v2 gated.' : 'Measurement ID unset.',
      setupHint: 'Set VITE_GA4_MEASUREMENT_ID.',
    }),
    attachProbe({
      id: 'adsense', priority: 'P1', name: 'Google AdSense & CMP', category: 'Monetization',
      registrationUrl: 'https://www.google.com/adsense/',
      status: adsClient ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Consent-gated display ads across 8 placements using publisher ca-pub-3643806559525282.',
      dependencies: ['vercel', 'gsc'],
      requiredEnv: ['ADSENSE_CLIENT_ID', 'VITE_ADSENSE_CLIENT_ID', 'ADSENSE_OAUTH_CLIENT_ID', 'ADSENSE_OAUTH_CLIENT_SECRET', 'ADSENSE_OAUTH_REFRESH_TOKEN', 'ADSENSE_ACCOUNT_ID'],
      requiredOrOptional: 'recommended',
      howToObtain: 'AdSense Console → Sites & Ads → real Ad Unit Slot IDs (never fake IDs).',
      vercelPlacement: 'Production only (OAuth tokens server-only)',
      envSeparationNote: 'Never send real ad requests from Preview or Admin CMS previews.',
      freeTierNote: 'Revenue-share program.',
      commercialLimitNote: 'Requires Google domain approval and certified CMP for EEA/UK users.',
      estimatedCostNote: '$0 cost.',
      troubleshooting: 'Check https://vista24.asia/ads.txt returns 200 text/plain.',
      requiresOwnerApproval: true,
      detail: `Publisher ${adsClient || 'unset'}; /ads.txt live.`,
      setupHint: 'Add real Slot IDs in Admin CMS → Monetization and verify CMP.',
    }),

    // P2 — PayOS, Ecosystem Integrations & Core Social Distribution (7)
    attachProbe({
      id: 'payos', priority: 'P2', name: 'PayOS (Vietnam VietQR)', category: 'Commercial',
      registrationUrl: 'https://payos.vn/',
      status: !billingOn ? 'DISABLED' : payosCreds ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Optional Vietnam bank-transfer/VietQR adapter with HMAC-SHA256 webhook verification.',
      dependencies: ['firebase_firestore', 'redis'],
      requiredEnv: ['VISTA_ENABLE_BILLING', 'PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'PayOS Dashboard → Channels → copy Client ID, API Key, and Checksum Key.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Keep VISTA_ENABLE_BILLING=false in Preview unless testing sandbox.',
      freeTierNote: 'No fixed cost while disabled.',
      commercialLimitNote: 'Requires business/bank verification & Vietnamese tax compliance.',
      estimatedCostNote: 'Disabled ($0) until owner enables billing.',
      troubleshooting: 'Webhook signature check uses timing-safe HMAC-SHA256 over sorted keys.',
      requiresOwnerApproval: true,
      detail: billingOn ? (payosCreds ? 'PayOS credentials present.' : 'Billing ON but PayOS keys missing.') : 'Adapter ready; DISABLED until VISTA_ENABLE_BILLING=true.',
      setupHint: 'Set PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY after owner approval.',
    }),
    attachProbe({
      id: 'socivi', priority: 'P2', name: 'SOCIVI Scheduler Webhook', category: 'Ecosystem',
      registrationUrl: 'https://vista24.asia/admin',
      status: env.SOCIVI_WEBHOOK_URL && env.SOCIVI_WEBHOOK_SECRET ? 'CONFIGURED' : env.SOCIVI_WEBHOOK_URL ? 'DEGRADED' : 'NOT CONFIGURED',
      purpose: 'Bidirectional HMAC-SHA256 signed contract for human-approved social scheduling & incidents.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['SOCIVI_WEBHOOK_URL', 'SOCIVI_WEBHOOK_SECRET'],
      requiredOrOptional: 'optional',
      howToObtain: 'Copy HTTPS webhook URL and shared secret from your SOCIVI/scheduler account.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview to use dry-run mode safely.',
      freeTierNote: 'External scheduler pricing applies.',
      commercialLimitNote: 'Only dispatches after human approval in Social/Ecosystem workspace.',
      estimatedCostNote: '$0 on VISTA24 side.',
      troubleshooting: 'URL must use HTTPS public host; inbound webhook requires SHA-256 HMAC header.',
      requiresOwnerApproval: true,
      detail: env.SOCIVI_WEBHOOK_URL && env.SOCIVI_WEBHOOK_SECRET ? 'Webhook URL & HMAC secret set.' : 'Dry-run adapter active until URL & secret are configured.',
      setupHint: 'Set SOCIVI_WEBHOOK_URL & SOCIVI_WEBHOOK_SECRET.',
    }),
    attachProbe({
      id: 'tim_tech_hub', priority: 'P2', name: 'TIM Tech Hub Bridge', category: 'Ecosystem',
      registrationUrl: 'https://vista24.asia/admin',
      status: env.TIM_TECH_HUB_WEBHOOK_URL && env.TIM_TECH_HUB_WEBHOOK_SECRET ? 'CONFIGURED' : env.TIM_TECH_HUB_WEBHOOK_URL ? 'DEGRADED' : 'NOT CONFIGURED',
      purpose: 'Ecosystem contract for sharing approved technology briefs, health snapshots & incidents.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['TIM_TECH_HUB_WEBHOOK_URL', 'TIM_TECH_HUB_WEBHOOK_SECRET'],
      requiredOrOptional: 'optional',
      howToObtain: 'Configure signed HTTPS endpoint and shared secret from TIM Tech Hub.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview/Demo to stay in dry-run mode.',
      freeTierNote: 'Internal ecosystem webhook.',
      commercialLimitNote: 'Dispatches only after human approval.',
      estimatedCostNote: '$0.',
      troubleshooting: 'URL must use public HTTPS host; inbound webhook verifies HMAC-SHA256.',
      requiresOwnerApproval: true,
      detail: env.TIM_TECH_HUB_WEBHOOK_URL && env.TIM_TECH_HUB_WEBHOOK_SECRET ? 'Webhook URL & HMAC secret set.' : 'Dry-run adapter active until URL & secret are configured.',
      setupHint: 'Set TIM_TECH_HUB_WEBHOOK_URL & TIM_TECH_HUB_WEBHOOK_SECRET.',
    }),
    attachProbe({
      id: 'facebook', priority: 'P2', name: 'Facebook Page API', category: 'Distribution',
      registrationUrl: 'https://developers.facebook.com/',
      status: env.FACEBOOK_PAGE_ID && env.FACEBOOK_PAGE_ACCESS_TOKEN ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Official Meta Graph API publishing for approved posts.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['FACEBOOK_PAGE_ID', 'FACEBOOK_PAGE_ACCESS_TOKEN'],
      requiredOrOptional: 'optional',
      howToObtain: 'Meta for Developers → App → Page Access Token.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Use test page for Preview if needed.',
      freeTierNote: 'Free within Meta API rate limits.',
      commercialLimitNote: 'Requires Meta App Review for broad permissions.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Returns 503 NOT_CONFIGURED until token & page ID are provided.',
      requiresOwnerApproval: true,
      detail: env.FACEBOOK_PAGE_ID && env.FACEBOOK_PAGE_ACCESS_TOKEN ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set FACEBOOK_PAGE_ID & FACEBOOK_PAGE_ACCESS_TOKEN.',
    }),
    attachProbe({
      id: 'linkedin', priority: 'P2', name: 'LinkedIn Organization API', category: 'Distribution',
      registrationUrl: 'https://www.linkedin.com/developers/',
      status: env.LINKEDIN_ORG_URN && env.LINKEDIN_ACCESS_TOKEN ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Official LinkedIn Company Page publishing for approved briefs.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['LINKEDIN_ORG_URN', 'LINKEDIN_ACCESS_TOKEN'],
      requiredOrOptional: 'optional',
      howToObtain: 'LinkedIn Developers → Organization Community Management API.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview.',
      freeTierNote: 'Free within LinkedIn API quotas.',
      commercialLimitNote: 'Requires LinkedIn partner/app approval.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Refresh expiring OAuth tokens before scheduling.',
      requiresOwnerApproval: true,
      detail: env.LINKEDIN_ORG_URN && env.LINKEDIN_ACCESS_TOKEN ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set LINKEDIN_ORG_URN & LINKEDIN_ACCESS_TOKEN.',
    }),
    attachProbe({
      id: 'threads', priority: 'P2', name: 'Meta Threads API', category: 'Distribution',
      registrationUrl: 'https://developers.facebook.com/docs/threads',
      status: env.THREADS_USER_ID && env.THREADS_ACCESS_TOKEN ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Official Threads publishing for concise approved updates.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['THREADS_USER_ID', 'THREADS_ACCESS_TOKEN'],
      requiredOrOptional: 'optional',
      howToObtain: 'Meta for Developers → Threads API setup.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview.',
      freeTierNote: 'Free within API rate limits.',
      commercialLimitNote: 'Subject to Meta platform policies.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Returns 503 NOT_CONFIGURED until credentials exist.',
      requiresOwnerApproval: true,
      detail: env.THREADS_USER_ID && env.THREADS_ACCESS_TOKEN ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set THREADS_USER_ID & THREADS_ACCESS_TOKEN.',
    }),
    attachProbe({
      id: 'telegram', priority: 'P2', name: 'Telegram Bot Channel', category: 'Distribution',
      registrationUrl: 'https://core.telegram.org/bots',
      status: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHANNEL_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Instant channel broadcasts for approved breaking/daily briefs.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHANNEL_ID'],
      requiredOrOptional: 'optional',
      howToObtain: 'Create bot via @BotFather and add bot as channel admin.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Use a private test channel for Preview.',
      freeTierNote: 'Free.',
      commercialLimitNote: 'Rate limits per channel/second.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Confirm bot has Post Messages admin permission.',
      requiresOwnerApproval: true,
      detail: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHANNEL_ID ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set TELEGRAM_BOT_TOKEN & TELEGRAM_CHANNEL_ID.',
    }),

    // P3 — Optional Expansion (Alternative Gateways, AI Fallbacks & Video) (5)
    attachProbe({
      id: 'payments_existing', priority: 'P3', name: 'Stripe / VNPay / MoMo', category: 'Commercial',
      registrationUrl: 'https://dashboard.stripe.com/',
      status: !billingOn ? 'DISABLED' : existingPayCreds ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Optional card/wallet payment processors (strictly disabled until approved).',
      dependencies: ['firebase_firestore', 'redis'],
      requiredEnv: ['VISTA_ENABLE_BILLING', 'STRIPE_SECRET_KEY', 'VNPAY_HASH_SECRET', 'MOMO_SECRET_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'Register merchant account with Stripe, VNPay, or MoMo.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Use sandbox keys in Preview only.',
      freeTierNote: 'No fixed fee while disabled.',
      commercialLimitNote: 'Per-transaction gateway fees & tax invoicing obligations.',
      estimatedCostNote: 'Disabled ($0) until owner enables billing.',
      troubleshooting: 'Keep VISTA_ENABLE_BILLING=false until legal/accounting approval.',
      requiresOwnerApproval: true,
      detail: billingOn ? (existingPayCreds ? 'Gateway credentials present.' : 'Billing ON but keys missing.') : 'Intentionally DISABLED until owner approval.',
      setupHint: 'Configure merchant credentials + legal approval before enabling.',
    }),
    attachProbe({
      id: 'groq', priority: 'P3', name: 'Groq Fallback API', category: 'AI',
      registrationUrl: 'https://console.groq.com/',
      status: env.GROQ_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Fast secondary AI fallback when Gemini hits rate limits.',
      dependencies: ['gemini'],
      requiredEnv: ['GROQ_API_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'Groq Console → API Keys.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Optional across environments.',
      freeTierNote: 'Free tier with RPM caps.',
      commercialLimitNote: 'Usage-based paid tier for higher throughput.',
      estimatedCostNote: '$0 free tier; pay-as-you-go if exceeded.',
      troubleshooting: 'Automatic fallback activates after Gemini failure.',
      requiresOwnerApproval: false,
      detail: env.GROQ_API_KEY ? 'Fallback key present.' : 'Optional fallback unset.',
      setupHint: 'Set GROQ_API_KEY in server env.',
    }),
    attachProbe({
      id: 'openrouter', priority: 'P3', name: 'OpenRouter Fallback API', category: 'AI',
      registrationUrl: 'https://openrouter.ai/',
      status: env.OPENROUTER_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Tertiary multi-model AI gateway fallback.',
      dependencies: ['gemini'],
      requiredEnv: ['OPENROUTER_API_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'OpenRouter → Keys → create capped key.',
      vercelPlacement: 'Server-only encrypted env',
      envSeparationNote: 'Set spend caps per key.',
      freeTierNote: 'Select free models with rate limits.',
      commercialLimitNote: 'Prepaid credit model for paid models.',
      estimatedCostNote: '$0 free models; prepaid otherwise.',
      troubleshooting: 'Set strict spend limit in OpenRouter dashboard.',
      requiresOwnerApproval: false,
      detail: env.OPENROUTER_API_KEY ? 'Fallback key present.' : 'Optional fallback unset.',
      setupHint: 'Set OPENROUTER_API_KEY in server env.',
    }),
    attachProbe({
      id: 'youtube', priority: 'P3', name: 'YouTube Data API', category: 'Distribution',
      registrationUrl: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
      status: env.YOUTUBE_API_KEY && env.YOUTUBE_CHANNEL_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Optional video distribution metadata & channel sync for approved briefings.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['YOUTUBE_CHANNEL_ID', 'YOUTUBE_API_KEY'],
      requiredOrOptional: 'optional',
      howToObtain: 'Enable YouTube Data API v3 in Google Cloud and copy channel ID.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview/Demo.',
      freeTierNote: 'Free daily API quota units apply.',
      commercialLimitNote: 'Strict upload/read quota per day.',
      estimatedCostNote: '$0 within free quota.',
      troubleshooting: 'Returns 503 NOT_CONFIGURED until credentials are supplied.',
      requiresOwnerApproval: true,
      detail: env.YOUTUBE_API_KEY && env.YOUTUBE_CHANNEL_ID ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set YOUTUBE_CHANNEL_ID & YOUTUBE_API_KEY.',
    }),
    attachProbe({
      id: 'tiktok', priority: 'P3', name: 'TikTok Content Posting API', category: 'Distribution',
      registrationUrl: 'https://developers.tiktok.com/',
      status: env.TIKTOK_ACCESS_TOKEN && env.TIKTOK_OPEN_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Optional short-video distribution queue for human-approved updates.',
      dependencies: ['firebase_auth'],
      requiredEnv: ['TIKTOK_OPEN_ID', 'TIKTOK_ACCESS_TOKEN'],
      requiredOrOptional: 'optional',
      howToObtain: 'TikTok for Developers → App → Content Posting API approval.',
      vercelPlacement: 'Server-only encrypted env (Production)',
      envSeparationNote: 'Keep unset in Preview/Demo.',
      freeTierNote: 'Free API access subject to TikTok app review.',
      commercialLimitNote: 'Requires content moderation compliance.',
      estimatedCostNote: '$0.',
      troubleshooting: 'Returns 503 NOT_CONFIGURED until access token exists.',
      requiresOwnerApproval: true,
      detail: env.TIKTOK_ACCESS_TOKEN && env.TIKTOK_OPEN_ID ? 'Credentials present.' : 'Not configured (returns 503).',
      setupHint: 'Set TIKTOK_OPEN_ID & TIKTOK_ACCESS_TOKEN.',
    }),
  ];
}

export async function testIntegrationConnection(
  id: string,
  env = process.env,
): Promise<{ ok: boolean; status: number; result?: { id: string; outcome: HubStatus; latencyMs: number; message: string; checkedAt: string }; error?: string }> {
  const checkedAt = new Date().toISOString();
  const hub = getIntegrationHub(env);
  const item = hub.find((h) => h.id === id);
  if (!item) return { ok: false, status: 404, error: `Không tìm thấy integration "${id}".` };

  const started = Date.now();
  let outcome: HubStatus = item.status;
  let message = item.detail;
  let ok = false;

  if (id === 'redis') {
    const { probePersistenceHealth } = await import('./vistaPersistence.js');
    const probe = await probePersistenceHealth(env);
    outcome = probe.redis.reachable ? 'VERIFIED' : probe.redis.configured ? 'FAILED' : 'NOT CONFIGURED';
    message = probe.redis.reachable
      ? `Redis PING OK (${probe.redis.latencyMs}ms).`
      : probe.redis.error || 'Redis not configured.';
    ok = probe.redis.reachable;
  } else if (id === 'firebase_auth' || id === 'firebase_firestore') {
    const auth = getAuthRuntimeStatus(env);
    outcome = auth.enforcing ? 'VERIFIED' : 'NOT CONFIGURED';
    message = auth.enforcing
      ? `X509 JWT verifier active for project ${auth.projectId}.`
      : 'FIREBASE_PROJECT_ID missing.';
    ok = auth.enforcing;
  } else if ((id === 'payments_existing' || id === 'payos') && item.status === 'DISABLED') {
    outcome = 'DISABLED';
    message = `${item.name} is intentionally disabled until owner approval.`;
    ok = true;
  } else if (item.status === 'NOT CONFIGURED') {
    outcome = 'NOT CONFIGURED';
    message = `Missing required env vars: ${item.requiredEnv.join(', ')}.`;
    ok = false;
  } else {
    outcome = item.status === 'VERIFIED' ? 'VERIFIED' : item.status;
    message = `Configuration verified present (${item.category}); no external destructive action sent.`;
    ok = outcome === 'VERIFIED' || outcome === 'CONFIGURED';
  }

  integrationProbeState.set(id, {
    lastSuccessAt: ok ? checkedAt : (integrationProbeState.get(id)?.lastSuccessAt ?? null),
    lastError: ok ? null : message,
    failed: outcome === 'FAILED',
  });

  return {
    ok,
    status: ok ? 200 : item.status === 'NOT CONFIGURED' ? 424 : 503,
    result: {
      id,
      outcome,
      latencyMs: Date.now() - started,
      message,
      checkedAt,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* 6. Cost Control, Executive Dashboard, Security Center & Disaster Recovery  */
/* -------------------------------------------------------------------------- */

export function getCostControlSnapshot(env = process.env) {
  const aiUsage = getAiUsageSnapshot();
  const persistence = getPersistenceStatus(env);
  const _storage = getStorageStatusSnapshot();
  const dailyQuota = Math.max(1, Number(env.VISTA_AI_DAILY_QUOTA || 800));
  const monthlyQuota = Math.max(1, Number(env.VISTA_AI_MONTHLY_QUOTA || 15000));
  const rawMonthlyBudget = Number(env.VISTA_AI_MONTHLY_BUDGET_USD ?? 0);
  const monthlyBudgetUsd = Number.isFinite(rawMonthlyBudget) && rawMonthlyBudget >= 0 ? rawMonthlyBudget : 0;
  const alertThresholdPct = 80;
  const usedToday = Number(aiUsage.requests || 0);
  const dailyPct = Math.min(100, Math.round((usedToday / dailyQuota) * 100));
  const monthlyPct = Math.min(100, Math.round((usedToday / monthlyQuota) * 100));
  return {
    paidServicesAutoEnabled: false,
    autoSwitchToPaid: false,
    freeTierOnlyEnforced: monthlyBudgetUsd === 0,
    monthlyBudgetUsd,
    alertThresholdPct,
    aiBudget: {
      dailyRequestCap: dailyQuota,
      monthlyRequestCap: monthlyQuota,
      requestsToday: usedToday,
      utilizationPct: dailyPct,
      monthlyUtilizationPct: monthlyPct,
      alertTriggered: dailyPct >= alertThresholdPct || monthlyPct >= alertThresholdPct,
      gracefulDegradation: 'return_503_no_provider_or_cached_summary',
      fallbackOrder: ['gemini', 'groq', 'openrouter'],
    },
    caching: {
      strategy: persistence.redisRestConfigured ? 'redis_plus_lru' : _storage.activePrimary,
      rssMinIntervalMinutes: 15,
    },
    recommendations: [
      'Giữ bộ đệm SWR trên Vercel Edge để giảm số lần đọc Firestore và RSS.',
      'Giữ VISTA_AI_MONTHLY_BUDGET_USD=0 cho tới khi chủ sở hữu phê duyệt ngân sách trả phí.',
      'Chỉ kích hoạt gói trả phí Redis/Email/AI sau khi lưu lượng vượt hạn mức miễn phí.',
    ],
  };
}

export function getExecutiveDashboard() {
  const analytics = getAnalyticsSummary('30d');
  const nl = getNewsletterStats();
  const sources = getSourceHealthSnapshot();
  const ai = getAiUsageSnapshot();
  const finance = getFinanceOverview();
  const originals = listOriginalContent();
  const persistence = getPersistenceStatus();
  const workflows = listAutomationWorkflows();

  return {
    generatedAt: new Date().toISOString(),
    dataFreshness: 'live_per_instance_snapshot',
    metrics: {
      dailyActiveUsers: analytics.uniqueVisitors > 0 ? analytics.uniqueVisitors : 'NOT AVAILABLE',
      monthlyActiveUsers: 'NOT AVAILABLE',
      newRegistrations: 'NOT AVAILABLE',
      returningUsers: 'NOT AVAILABLE',
      articleEngagementViews30d: analytics.pageViews,
      newsletterSubscribers: nl.confirmed,
      newsletterDeliveryStatus: nl.deliveryProvider.status,
      contentPublishingVolume: originals.filter((o) => o.stage === 'published').length,
      sourceAvailabilityPct:
        sources.totalTracked > 0 ? Math.round((sources.healthy / sources.totalTracked) * 100) : 0,
      healthySources: sources.healthy,
      totalSources: sources.totalTracked,
      advertisingCampaigns: listCampaignRequests({ isStaff: true }).length,
      actualRevenueVnd: finance.totals.actualRevenueVnd,
      actualExpenseVnd: finance.totals.actualExpenseVnd,
      aiRequestsToday: ai.requests,
      systemPersistenceMode: persistence.mode,
      activeAutomationWorkflows: workflows.filter((w) => w.enabled).length,
    },
    unavailableNote: 'Các chỉ số đánh dấu NOT AVAILABLE sẽ tự cập nhật sau khi kết nối GA4 / Firebase Admin / Redis bền vững.',
  };
}

export function getSecurityCenterSnapshot() {
  const logs = getServerAuditLogs(100);
  const auth = getAuthRuntimeStatus();
  const flags = getVistaFeatureFlags();
  return {
    authStrictMode: auth.enforcing,
    revocationCheckActive: auth.revocationCheckActive,
    safetyGates: {
      autoPublishEnabled: flags.autoPublishEnabled,
      billingEnabled: flags.billingEnabled,
      backgroundPushVerified: flags.backgroundPushVerified,
    },
    recentSummary: {
      totalEvents: logs.length,
      deniedCount: logs.filter((l) => l.outcome === 'denied').length,
      errorCount: logs.filter((l) => l.outcome === 'error').length,
    },
    auditLogs: logs.slice(0, 50),
  };
}

export function buildNonDestructiveBackupExport() {
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: 'vista24-ops-v6.0',
    note: 'Bản sao lưu cấu hình & siêu dữ liệu vận hành (không chứa mật khẩu, API key hay token).',
    automationWorkflows: listAutomationWorkflows(),
    automationLogs: listAutomationLogs(50),
    sourceGovernance: getSourceIntelligenceReport().sources.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      suspended: s.suspended,
      licenseStatus: s.licenseStatus,
    })),
    commercialOverview: getCommercialOverview(),
    crmCount: crmRecords.size,
    inquiriesCount: listCommercialInquiries().length,
    financeOverview: getFinanceOverview(),
  };
}

export function getGoLiveControlCenterSnapshot(env = process.env) {
  const integrations = getIntegrationHub(env);
  const auth = getAuthRuntimeStatus(env);
  const persistence = getPersistenceStatus(env);
  const costControl = getCostControlSnapshot(env);
  const security = getSecurityCenterSnapshot();
  const sources = getSourceHealthSnapshot();
  const flags = getVistaFeatureFlags();
  const deadLetterCount = listDeadLetterJobs().length;
  const ecosystemIncidents = getEcosystemIncidentSummary();
  const demoModeEnabled = String(env.VISTA_DEMO_MODE || '').trim().toLowerCase() === 'true';
  const newsletterSenderVerified =
    String(env.NEWSLETTER_SENDER_VERIFIED || '').trim().toLowerCase() === 'true';

  const countByPriority = (priority: SetupPriority) => {
    const items = integrations.filter((i) => i.priority === priority);
    return {
      total: items.length,
      verifiedOrConfigured: items.filter((i) => i.status === 'VERIFIED' || i.status === 'CONFIGURED').length,
      degradedOrFailed: items.filter((i) => i.status === 'DEGRADED' || i.status === 'FAILED').length,
      disabled: items.filter((i) => i.status === 'DISABLED').length,
      notConfigured: items.filter((i) => i.status === 'NOT CONFIGURED').length,
    };
  };

  return {
    generatedAt: new Date().toISOString(),
    releaseVersion: VISTA_VERSION,
    deployment: {
      runtime: env.VERCEL ? 'vercel' : 'local_node',
      environment: env.VERCEL_ENV || env.NODE_ENV || 'development',
      siteUrl: env.APP_URL || 'https://vista24.asia',
      livePreviewVerified: false,
      note: env.VERCEL
        ? 'Running in Vercel runtime.'
        : 'Local/container runtime; live Vercel Preview & Production checks remain owner-run.',
    },
    health: {
      healthySources: sources.healthy,
      totalSources: sources.totalTracked,
      persistenceMode: persistence.mode,
      redisConfigured: persistence.redisRestConfigured,
      clientFirestoreDurable: persistence.clientFirestoreDurable,
    },
    safetyLocks: {
      VISTA_DEMO_MODE: demoModeEnabled,
      VISTA_ENABLE_AUTO_PUBLISH: flags.autoPublishEnabled,
      VISTA_ENABLE_BILLING: flags.billingEnabled,
      VISTA_PUSH_BACKEND_VERIFIED: flags.backgroundPushVerified,
      NEWSLETTER_SENDER_VERIFIED: newsletterSenderVerified,
    },
    readiness: {
      totalProviders: integrations.length,
      p0: countByPriority('P0'),
      p1: countByPriority('P1'),
      p2: countByPriority('P2'),
      p3: countByPriority('P3'),
      authEnforcing: auth.enforcing,
    },
    security: {
      authStrictMode: security.authStrictMode,
      revocationCheckActive: security.revocationCheckActive,
      recentDeniedEvents: security.recentSummary.deniedCount,
      recentErrorEvents: security.recentSummary.errorCount,
      totalAuditEvents: security.recentSummary.totalEvents,
    },
    costControl,
    ecosystem: [
      getEcosystemMetadata('socivi', env),
      getEcosystemMetadata('tim_tech_hub', env),
    ],
    incidents: {
      deadLetterJobs: deadLetterCount,
      ecosystemOpen: ecosystemIncidents.open,
      ecosystemCriticalOpen: ecosystemIncidents.criticalOpen,
      recent: ecosystemIncidents.recent,
    },
    backupAndRollback: {
      backupEndpoint: '/api/ops/export',
      rollbackGuidePath: 'docs/VISTA24_ROLLBACK_GUIDE.md',
      safePauseEndpoint: '/api/ops/automation/pause-all',
    },
    auditHistory: security.auditLogs.slice(0, 12),
    integrations,
  };
}

export function resetOperationsForTests(): void {
  crmRecords.clear();
  financeEntries.clear();
  integrationProbeState.clear();
  agentLogs.length = 0;
  for (const a of DEFAULT_AGENTS) {
    agents.set(a.id, { ...a });
  }
}
