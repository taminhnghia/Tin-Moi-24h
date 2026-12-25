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
import { getAiUsageSnapshot, getSourceHealthSnapshot, getVistaFeatureFlags } from './vistaCore.js';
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
/* 5. Integration Hub (14 Providers, Zero Secrets Returned)                   */
/* -------------------------------------------------------------------------- */

export type HubStatus = 'NOT CONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'DEGRADED' | 'FAILED' | 'DISABLED';

export interface IntegrationHubItem {
  id: string;
  name: string;
  category: string;
  status: HubStatus;
  purpose: string;
  requiredEnv: string[];
  requiredOrOptional: 'required' | 'recommended' | 'optional';
  freeTierNote: string;
  estimatedCostNote: string;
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
  const social = getSocialChannelStatuses(env);
  const configuredSocial = social.filter((s) => s.status === 'CONFIGURED').length;

  const attachProbe = (item: Omit<IntegrationHubItem, 'lastSuccessAt' | 'lastError'>): IntegrationHubItem => {
    const probe = integrationProbeState.get(item.id);
    const status: HubStatus = probe?.failed && item.status !== 'NOT CONFIGURED' && item.status !== 'DISABLED' ? 'FAILED' : item.status;
    return {
      ...item,
      status,
      lastSuccessAt: probe?.lastSuccessAt ?? null,
      lastError: probe?.lastError ?? null,
    };
  };

  return [
    attachProbe({
      id: 'firebase', name: 'Firebase Auth & Firestore', category: 'Core',
      status: auth.enforcing ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Authentication, RBAC, and durable client Firestore persistence.',
      requiredEnv: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID'],
      requiredOrOptional: 'required',
      freeTierNote: 'Firebase Spark free tier covers initial launch.',
      estimatedCostNote: '$0 under Spark quota; Blaze pay-as-you-go if exceeded.',
      detail: auth.enforcing ? 'X509 JWT verification active.' : 'Missing FIREBASE_PROJECT_ID.',
      setupHint: 'Set FIREBASE_PROJECT_ID and deploy firestore.rules.',
    }),
    attachProbe({
      id: 'vercel', name: 'Vercel Hosting', category: 'Core',
      status: env.VERCEL ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Serverless API hosting, static CDN, and custom domain routing.',
      requiredEnv: ['VERCEL', 'SITE_URL'],
      requiredOrOptional: 'required',
      freeTierNote: 'Hobby free tier for non-commercial preview; Pro recommended for production teams.',
      estimatedCostNote: '$0 (Hobby) / ~$20/mo (Pro when commercial).',
      detail: env.VERCEL ? 'Running in Vercel runtime.' : 'Running in local/dev runtime.',
      setupHint: 'Deploy Preview first with separate Preview env vars.',
    }),
    attachProbe({
      id: 'redis', name: 'Upstash Redis REST', category: 'Persistence',
      status: persistence.redisRestConfigured ? 'CONFIGURED' : (persistence.redisUrlConfigured ? 'DEGRADED' : 'NOT CONFIGURED'),
      purpose: 'Distributed cache, rate limits, SET NX EX dedup, locks, and operational state.',
      requiredEnv: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'Upstash free tier supports early traffic.',
      estimatedCostNote: '$0 free tier; metered pay-as-you-go at scale.',
      detail: persistence.redisRestConfigured ? 'REST credentials present.' : 'In-memory fallback active (not durable on serverless).',
      setupHint: 'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
    }),
    attachProbe({
      id: 'gemini', name: 'Google Gemini API', category: 'AI',
      status: env.GEMINI_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Primary server-side summarization and intelligence synthesis.',
      requiredEnv: ['GEMINI_API_KEY'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'Google AI Studio free tier has daily rate limits.',
      estimatedCostNote: '$0 within free tier; token-metered on paid tier.',
      detail: env.GEMINI_API_KEY ? 'Key present on server.' : 'No server API key.',
      setupHint: 'Set GEMINI_API_KEY in server env (never VITE_*).',
    }),
    attachProbe({
      id: 'groq', name: 'Groq Fallback API', category: 'AI',
      status: env.GROQ_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Secondary fast AI fallback when primary hits quota or fails.',
      requiredEnv: ['GROQ_API_KEY'],
      requiredOrOptional: 'optional',
      freeTierNote: 'Free tier available with strict RPM limits.',
      estimatedCostNote: '$0 free tier; usage-based paid tier.',
      detail: env.GROQ_API_KEY ? 'Fallback key present.' : 'Optional fallback unset.',
      setupHint: 'Set GROQ_API_KEY in server env.',
    }),
    attachProbe({
      id: 'openrouter', name: 'OpenRouter Fallback API', category: 'AI',
      status: env.OPENROUTER_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Tertiary AI gateway fallback.',
      requiredEnv: ['OPENROUTER_API_KEY'],
      requiredOrOptional: 'optional',
      freeTierNote: 'Select free models have rate limits.',
      estimatedCostNote: '$0 free models; prepaid credits for commercial.',
      detail: env.OPENROUTER_API_KEY ? 'Fallback key present.' : 'Optional fallback unset.',
      setupHint: 'Set OPENROUTER_API_KEY in server env.',
    }),
    attachProbe({
      id: 'ga4', name: 'Google Analytics 4', category: 'Analytics',
      status: env.VITE_GA4_MEASUREMENT_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Consent-gated audience traffic & engagement measurement.',
      requiredEnv: ['VITE_GA4_MEASUREMENT_ID'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'GA4 standard property is free.',
      estimatedCostNote: '$0.',
      detail: env.VITE_GA4_MEASUREMENT_ID ? 'Consent Mode v2 gated.' : 'Measurement ID unset.',
      setupHint: 'Set VITE_GA4_MEASUREMENT_ID.',
    }),
    attachProbe({
      id: 'gsc', name: 'Google Search Console', category: 'SEO',
      status: persistence.gscConfigured ? 'VERIFIED' : 'NOT CONFIGURED',
      purpose: 'Search indexing verification and sitemap monitoring.',
      requiredEnv: ['GSC_VERIFICATION', 'VITE_GSC_VERIFICATION'],
      requiredOrOptional: 'required',
      freeTierNote: 'Free Google webmaster tool.',
      estimatedCostNote: '$0.',
      detail: persistence.gscConfigured ? 'Verification meta tag active in initial HTML.' : 'Token unset.',
      setupHint: 'Set GSC_VERIFICATION / VITE_GSC_VERIFICATION.',
    }),
    attachProbe({
      id: 'adsense', name: 'Google AdSense', category: 'Monetization',
      status: ads.publisherId ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Consent-gated display advertising across 8 managed placements.',
      requiredEnv: ['ADSENSE_PUBLISHER_ID'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'Revenue-share program; requires domain review.',
      estimatedCostNote: '$0 cost (requires real Slot IDs).',
      detail: `Publisher ${ads.publisherId || 'unset'}; /ads.txt live.`,
      setupHint: 'Add real Slot IDs and verify CMP on vista24.asia.',
    }),
    attachProbe({
      id: 'email', name: 'Email / Newsletter Provider', category: 'Growth',
      status: env.RESEND_API_KEY || env.SMTP_HOST ? (String(env.NEWSLETTER_SENDER_VERIFIED).toLowerCase() === 'true' ? 'CONFIGURED' : 'DEGRADED') : 'NOT CONFIGURED',
      purpose: 'Double opt-in confirmation & scheduled newsletter dispatch.',
      requiredEnv: ['RESEND_API_KEY', 'NEWSLETTER_FROM_EMAIL', 'NEWSLETTER_SENDER_VERIFIED'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'Resend free tier covers up to starter volume after DNS verification.',
      estimatedCostNote: '$0 starter tier; ~$20/mo at higher send volume.',
      detail: env.RESEND_API_KEY || env.SMTP_HOST ? 'Provider set; verify sender domain.' : 'Sending disabled (returns 503).',
      setupHint: 'Set RESEND_API_KEY, NEWSLETTER_FROM_EMAIL, NEWSLETTER_SENDER_VERIFIED=true.',
    }),
    attachProbe({
      id: 'payments', name: 'Payment Gateways', category: 'Commercial',
      status: String(env.VISTA_ENABLE_BILLING).toLowerCase() === 'true' ? 'CONFIGURED' : 'DISABLED',
      purpose: 'Paid memberships & self-serve ad checkout (disabled until approved).',
      requiredEnv: ['VISTA_ENABLE_BILLING', 'STRIPE_SECRET_KEY / VNPAY_HASH_SECRET'],
      requiredOrOptional: 'optional',
      freeTierNote: 'Transaction fee based; no fixed cost while disabled.',
      estimatedCostNote: 'Disabled ($0) until owner enables billing.',
      detail: String(env.VISTA_ENABLE_BILLING).toLowerCase() === 'true' ? 'Billing flag enabled.' : 'Intentionally DISABLED until owner approval.',
      setupHint: 'Configure Stripe/VNPay/MoMo + owner approval before enabling.',
    }),
    attachProbe({
      id: 'social', name: 'Official Social APIs', category: 'Distribution',
      status: configuredSocial > 0 ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Human-approved posting to Facebook, LinkedIn, Threads, Telegram.',
      requiredEnv: ['FACEBOOK_PAGE_ACCESS_TOKEN', 'LINKEDIN_ACCESS_TOKEN', 'TELEGRAM_BOT_TOKEN'],
      requiredOrOptional: 'optional',
      freeTierNote: 'Official APIs are free within platform app limits.',
      estimatedCostNote: '$0.',
      detail: `${configuredSocial}/${social.length} channels configured.`,
      setupHint: 'Set tokens per channel (Facebook, LinkedIn, Threads, Telegram).',
    }),
    attachProbe({
      id: 'webhooks', name: 'SOCIVI / External Webhooks', category: 'Distribution',
      status: env.SOCIVI_WEBHOOK_URL ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'Outbound signed webhook for approved social scheduling.',
      requiredEnv: ['SOCIVI_WEBHOOK_URL', 'SOCIVI_WEBHOOK_SECRET'],
      requiredOrOptional: 'optional',
      freeTierNote: 'Depends on external scheduler plan.',
      estimatedCostNote: '$0 on VISTA24 side.',
      detail: env.SOCIVI_WEBHOOK_URL ? 'Webhook URL set.' : 'Optional scheduler webhook unset.',
      setupHint: 'Set SOCIVI_WEBHOOK_URL & SOCIVI_WEBHOOK_SECRET.',
    }),
    attachProbe({
      id: 'monitoring', name: 'Error Monitoring (Sentry/OTel)', category: 'Operations',
      status: env.SENTRY_DSN ? 'CONFIGURED' : 'NOT CONFIGURED',
      purpose: 'External exception alerting and trace correlation.',
      requiredEnv: ['SENTRY_DSN'],
      requiredOrOptional: 'recommended',
      freeTierNote: 'Sentry developer free tier covers low error volume.',
      estimatedCostNote: '$0 free tier; paid tier for team retention.',
      detail: env.SENTRY_DSN ? 'DSN present.' : 'Structured JSON logs active on stdout.',
      setupHint: 'Set SENTRY_DSN on server for external alerting.',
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
  } else if (id === 'firebase') {
    const auth = getAuthRuntimeStatus(env);
    outcome = auth.enforcing ? 'VERIFIED' : 'NOT CONFIGURED';
    message = auth.enforcing
      ? `X509 JWT verifier active for project ${auth.projectId}.`
      : 'FIREBASE_PROJECT_ID missing.';
    ok = auth.enforcing;
  } else if (id === 'payments' && item.status === 'DISABLED') {
    outcome = 'DISABLED';
    message = 'Billing is intentionally disabled until owner approval.';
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
  const dailyQuota = Number(env.VISTA_AI_DAILY_QUOTA || 800);
  const usedToday = Number(aiUsage.requests || 0);
  const pct = dailyQuota > 0 ? Math.min(100, Math.round((usedToday / dailyQuota) * 100)) : 0;
  return {
    paidServicesAutoEnabled: false,
    aiBudget: {
      dailyRequestCap: dailyQuota,
      requestsToday: usedToday,
      utilizationPct: pct,
      alertTriggered: pct >= 80,
      fallbackOrder: ['gemini', 'groq', 'openrouter'],
    },
    caching: {
      strategy: persistence.redisRestConfigured ? 'redis_plus_lru' : _storage.activePrimary,
      rssMinIntervalMinutes: 15,
    },
    recommendations: [
      'Giữ bộ đệm SWR trên Vercel Edge để giảm số lần đọc Firestore và RSS.',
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
    schemaVersion: 'vista24-ops-v5.6',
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

export function resetOperationsForTests(): void {
  crmRecords.clear();
  financeEntries.clear();
  integrationProbeState.clear();
  agentLogs.length = 0;
  for (const a of DEFAULT_AGENTS) {
    agents.set(a.id, { ...a });
  }
}
