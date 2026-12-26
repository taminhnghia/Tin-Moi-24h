/* -------------------------------------------------------------------------- */
/* VISTA24 V5.3 — Automation Engine, Newsroom 360, Source Intelligence        */
/*                & Social Distribution                                       */
/*                                                                            */
/* Safeguards:                                                                */
/*  - Server-side execution only (never relies on browser timers).            */
/*  - Idempotency keys prevent duplicate workflow executions.                 */
/*  - SSRF URL validation on every custom source & outbound webhook URL.      */
/*  - Human approval strictly required before automated public publication.   */
/*  - Social publishing NEVER claims success without provider HTTP 2xx ack.   */
/* -------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import { getSourceHealthSnapshot, isSafeExternalUrl, type SourceHealthRecord } from './vistaCore.js';

export type WorkflowId =
  | 'rss_ingestion'
  | 'source_health_check'
  | 'dedup_classify'
  | 'ai_summarize_queue'
  | 'newsletter_draft'
  | 'social_draft_queue'
  | 'intelligence_digest'
  | 'user_alerts_eval'
  | 'retention_cleanup'
  | 'cost_budget_alert';

export interface AutomationWorkflowDef {
  id: WorkflowId;
  nameVi: string;
  nameEn: string;
  trigger: 'schedule' | 'event' | 'manual';
  scheduleCron: string;
  conditionNote: string;
  actionSummary: string;
  requiresHumanApproval: boolean;
  enabled: boolean;
  timeoutMs: number;
  maxRetries: number;
  lastRunAt: string | null;
  lastStatus: 'idle' | 'running' | 'succeeded' | 'failed' | 'awaiting_approval' | 'skipped';
  lastDurationMs: number | null;
  totalRuns: number;
  totalFailures: number;
}

export interface AutomationLogEntry {
  id: string;
  workflowId: WorkflowId;
  idempotencyKey: string;
  trigger: 'schedule' | 'event' | 'manual';
  actor: string;
  status: 'succeeded' | 'failed' | 'awaiting_approval' | 'skipped';
  attempts: number;
  durationMs: number;
  summary: string;
  error?: string;
  timestamp: string;
}

export interface DeadLetterJob {
  id: string;
  workflowId: WorkflowId;
  idempotencyKey: string;
  actor: string;
  attempts: number;
  error: string;
  failedAt: string;
  retried: boolean;
  retriedAt: string | null;
}

const DEFAULT_WORKFLOWS: AutomationWorkflowDef[] = [
  {
    id: 'rss_ingestion',
    nameVi: 'Thu thập RSS công khai',
    nameEn: 'Scheduled RSS Ingestion',
    trigger: 'schedule',
    scheduleCron: '*/15 * * * *',
    conditionNote: 'Chạy khi không có circuit breaker nào bị kẹt và nguồn chưa tạm ngưng.',
    actionSummary: 'Tải, giải nén gzip/deflate, lọc trùng và cập nhật bộ đệm RSS.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 25_000,
    maxRetries: 2,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'source_health_check',
    nameVi: 'Giám sát sức khỏe nguồn tin',
    nameEn: 'Source Health Monitor',
    trigger: 'schedule',
    scheduleCron: '*/30 * * * *',
    conditionNote: 'Kiểm tra tỷ lệ lỗi và độ trễ của các nguồn đang hoạt động.',
    actionSummary: 'Cập nhật điểm tin cậy và đánh dấu nguồn suy giảm.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 10_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'dedup_classify',
    nameVi: 'Lọc trùng & phân loại chủ đề',
    nameEn: 'Deduplication & Classification',
    trigger: 'event',
    scheduleCron: 'on:rss_ingestion',
    conditionNote: 'Chỉ áp dụng cho bài viết mới chưa có canonical URL trùng.',
    actionSummary: 'Gắn thẻ 10 nhóm ngành Intelligence và 16 ngành Business Radar.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 10_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'ai_summarize_queue',
    nameVi: 'Hàng đợi tóm tắt AI',
    nameEn: 'AI Summarization Queue',
    trigger: 'event',
    scheduleCron: 'on:dedup_classify',
    conditionNote: 'Chỉ chạy khi còn hạn mức AI và có API key hợp lệ.',
    actionSummary: 'Đưa bản tóm tắt vào hàng đợi biên tập kiểm duyệt (không tự xuất bản).',
    requiresHumanApproval: true,
    enabled: false,
    timeoutMs: 20_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'newsletter_draft',
    nameVi: 'Soạn bản tin Newsletter',
    nameEn: 'Newsletter Draft Generation',
    trigger: 'schedule',
    scheduleCron: '0 6,12,18 * * *',
    conditionNote: 'Yêu cầu xác nhận nhà cung cấp Email trước khi gửi thật.',
    actionSummary: 'Tạo bản nháp bản tin sáng/trưa/tối chờ biên tập viên duyệt.',
    requiresHumanApproval: true,
    enabled: false,
    timeoutMs: 15_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'social_draft_queue',
    nameVi: 'Hàng đợi phân phối mạng xã hội',
    nameEn: 'Social Distribution Queue',
    trigger: 'event',
    scheduleCron: 'on:article_approved',
    conditionNote: 'Chỉ gửi khi bài viết đã được con người duyệt và có token kênh.',
    actionSummary: 'Chuẩn bị bài đăng Facebook/LinkedIn/Threads/Telegram/SOCIVI.',
    requiresHumanApproval: true,
    enabled: false,
    timeoutMs: 15_000,
    maxRetries: 2,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'intelligence_digest',
    nameVi: 'Báo cáo Intelligence định kỳ',
    nameEn: 'Intelligence Report Builder',
    trigger: 'schedule',
    scheduleCron: '0 7 * * *',
    conditionNote: 'Chỉ dùng bài viết công khai đã ghi nguồn gốc.',
    actionSummary: 'Tổng hợp tín hiệu ngày/tuần cho 16 ngành Business Radar.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 15_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'user_alerts_eval',
    nameVi: 'Đánh giá cảnh báo từ khóa',
    nameEn: 'User Alert Evaluation',
    trigger: 'schedule',
    scheduleCron: '*/30 * * * *',
    conditionNote: 'Tôn trọng cài đặt nhận thông báo & consent của từng tài khoản.',
    actionSummary: 'Khớp từ khóa theo dõi; không tự gửi email/push khi chưa cấu hình provider.',
    requiresHumanApproval: false,
    enabled: false,
    timeoutMs: 10_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'retention_cleanup',
    nameVi: 'Dọn dẹp dữ liệu hết hạn',
    nameEn: 'Retention Cleanup',
    trigger: 'schedule',
    scheduleCron: '0 */6 * * *',
    conditionNote: 'Không xóa dữ liệu sản xuất hoặc hồ sơ tài chính.',
    actionSummary: 'Xóa cache tạm, idempotency key cũ và log quá hạn lưu trữ.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 10_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
  {
    id: 'cost_budget_alert',
    nameVi: 'Cảnh báo ngân sách & chi phí AI',
    nameEn: 'Cost Budget Alert',
    trigger: 'schedule',
    scheduleCron: '0 * * * *',
    conditionNote: 'So sánh mức tiêu thụ AI trong ngày với ngưỡng cảnh báo.',
    actionSummary: 'Ghi nhận cảnh báo vận hành nội bộ khi vượt 80% hạn mức.',
    requiresHumanApproval: false,
    enabled: true,
    timeoutMs: 5_000,
    maxRetries: 1,
    lastRunAt: null,
    lastStatus: 'idle',
    lastDurationMs: null,
    totalRuns: 0,
    totalFailures: 0,
  },
];

const workflows = new Map<WorkflowId, AutomationWorkflowDef>(
  DEFAULT_WORKFLOWS.map((w) => [w.id, { ...w }]),
);
const executionLogs: AutomationLogEntry[] = [];
const deadLetterQueue: DeadLetterJob[] = [];
const idempotencySeen = new Map<string, string>();
const MAX_LOGS = 200;
const MAX_DEAD_LETTER = 100;
const MAX_IDEMPOTENCY = 500;

export function listAutomationWorkflows(): AutomationWorkflowDef[] {
  return Array.from(workflows.values()).map((w) => ({ ...w }));
}

export function listAutomationLogs(limit = 50): AutomationLogEntry[] {
  return executionLogs.slice(0, Math.max(1, Math.min(200, limit)));
}

export function listDeadLetterJobs(limit = 50): DeadLetterJob[] {
  return deadLetterQueue.slice(0, Math.max(1, Math.min(MAX_DEAD_LETTER, limit))).map((j) => ({ ...j }));
}

export function pauseAllWorkflows(): number {
  let count = 0;
  for (const wf of workflows.values()) {
    if (wf.enabled) {
      wf.enabled = false;
      count += 1;
    }
  }
  return count;
}

export function setWorkflowEnabled(
  id: WorkflowId,
  enabled: boolean,
): { ok: boolean; status: number; workflow?: AutomationWorkflowDef; error?: string } {
  const wf = workflows.get(id);
  if (!wf) return { ok: false, status: 404, error: 'Không tìm thấy workflow.' };
  wf.enabled = Boolean(enabled);
  return { ok: true, status: 200, workflow: { ...wf } };
}

function recordLog(entry: AutomationLogEntry): void {
  executionLogs.unshift(entry);
  if (executionLogs.length > MAX_LOGS) executionLogs.length = MAX_LOGS;
}

export async function runAutomationWorkflow(input: {
  workflowId: WorkflowId;
  trigger: 'schedule' | 'event' | 'manual';
  actor: string;
  idempotencyKey?: string;
  humanApproved?: boolean;
  executor: () => Promise<{ summary: string }>;
}): Promise<{ ok: boolean; status: number; log: AutomationLogEntry; workflow?: AutomationWorkflowDef }> {
  const wf = workflows.get(input.workflowId);
  if (!wf) {
    const missingLog: AutomationLogEntry = {
      id: `run_${crypto.randomBytes(5).toString('hex')}`,
      workflowId: input.workflowId,
      idempotencyKey: input.idempotencyKey || '',
      trigger: input.trigger,
      actor: input.actor,
      status: 'failed',
      attempts: 0,
      durationMs: 0,
      summary: 'Workflow không tồn tại.',
      error: 'workflow_not_found',
      timestamp: new Date().toISOString(),
    };
    return { ok: false, status: 404, log: missingLog };
  }

  const idemKey = String(input.idempotencyKey || '').trim() || `${wf.id}:${Math.floor(Date.now() / 1000)}:${crypto.randomBytes(3).toString('hex')}`;
  if (idempotencySeen.has(idemKey)) {
    const skipped: AutomationLogEntry = {
      id: `run_${crypto.randomBytes(5).toString('hex')}`,
      workflowId: wf.id,
      idempotencyKey: idemKey,
      trigger: input.trigger,
      actor: input.actor,
      status: 'skipped',
      attempts: 0,
      durationMs: 0,
      summary: `Bỏ qua do trùng idempotencyKey "${idemKey}".`,
      timestamp: new Date().toISOString(),
    };
    recordLog(skipped);
    return { ok: true, status: 200, log: skipped, workflow: { ...wf } };
  }

  if (wf.requiresHumanApproval && !input.humanApproved) {
    const pending: AutomationLogEntry = {
      id: `run_${crypto.randomBytes(5).toString('hex')}`,
      workflowId: wf.id,
      idempotencyKey: idemKey,
      trigger: input.trigger,
      actor: input.actor,
      status: 'awaiting_approval',
      attempts: 0,
      durationMs: 0,
      summary: 'Yêu cầu biên tập viên/quản trị viên duyệt trước khi thực thi công khai.',
      timestamp: new Date().toISOString(),
    };
    wf.lastStatus = 'awaiting_approval';
    wf.lastRunAt = pending.timestamp;
    recordLog(pending);
    return { ok: false, status: 409, log: pending, workflow: { ...wf } };
  }

  const startedAt = Date.now();
  wf.lastStatus = 'running';
  let attempts = 0;
  let lastError = '';

  while (attempts <= wf.maxRetries) {
    attempts += 1;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const outcome = await Promise.race([
        input.executor(),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error(`Timeout sau ${wf.timeoutMs}ms`)), wf.timeoutMs);
          if (typeof timer.unref === 'function') timer.unref();
        }),
      ]);
      if (timer) clearTimeout(timer);
      const durationMs = Date.now() - startedAt;
      wf.lastStatus = 'succeeded';
      wf.lastRunAt = new Date().toISOString();
      wf.lastDurationMs = durationMs;
      wf.totalRuns += 1;
      idempotencySeen.set(idemKey, wf.lastRunAt);
      if (idempotencySeen.size > MAX_IDEMPOTENCY) {
        const firstKey = idempotencySeen.keys().next().value;
        if (firstKey) idempotencySeen.delete(firstKey);
      }
      const okLog: AutomationLogEntry = {
        id: `run_${crypto.randomBytes(5).toString('hex')}`,
        workflowId: wf.id,
        idempotencyKey: idemKey,
        trigger: input.trigger,
        actor: input.actor,
        status: 'succeeded',
        attempts,
        durationMs,
        summary: outcome.summary,
        timestamp: wf.lastRunAt,
      };
      recordLog(okLog);
      return { ok: true, status: 200, log: okLog, workflow: { ...wf } };
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err instanceof Error ? err.message : String(err);
      if (attempts <= wf.maxRetries) {
        const backoffMs = Math.min(1000, 60 * 2 ** (attempts - 1));
        await new Promise<void>((resolve) => {
          setTimeout(resolve, backoffMs);
        });
      }
    }
  }

  const durationMs = Date.now() - startedAt;
  wf.lastStatus = 'failed';
  wf.lastRunAt = new Date().toISOString();
  wf.lastDurationMs = durationMs;
  wf.totalRuns += 1;
  wf.totalFailures += 1;
  const failLog: AutomationLogEntry = {
    id: `run_${crypto.randomBytes(5).toString('hex')}`,
    workflowId: wf.id,
    idempotencyKey: idemKey,
    trigger: input.trigger,
    actor: input.actor,
    status: 'failed',
    attempts,
    durationMs,
    summary: `Thất bại sau ${attempts} lần thử (đã đưa vào Dead-Letter Queue).`,
    error: lastError.slice(0, 200),
    timestamp: wf.lastRunAt,
  };
  recordLog(failLog);
  deadLetterQueue.unshift({
    id: `dlq_${crypto.randomBytes(4).toString('hex')}`,
    workflowId: wf.id,
    idempotencyKey: idemKey,
    actor: input.actor,
    attempts,
    error: lastError.slice(0, 200),
    failedAt: wf.lastRunAt,
    retried: false,
    retriedAt: null,
  });
  if (deadLetterQueue.length > MAX_DEAD_LETTER) deadLetterQueue.length = MAX_DEAD_LETTER;
  return { ok: false, status: 500, log: failLog, workflow: { ...wf } };
}

export async function retryDeadLetterJob(
  jobId: string,
  actor: string,
  executor: () => Promise<{ summary: string }>,
  humanApproved = false,
): Promise<{ ok: boolean; status: number; job?: DeadLetterJob; log?: AutomationLogEntry; error?: string }> {
  const job = deadLetterQueue.find((j) => j.id === jobId);
  if (!job) return { ok: false, status: 404, error: 'Không tìm thấy job trong Dead-Letter Queue.' };
  const result = await runAutomationWorkflow({
    workflowId: job.workflowId,
    trigger: 'manual',
    actor,
    idempotencyKey: `${job.idempotencyKey}:retry:${Date.now().toString(36)}`,
    humanApproved,
    executor,
  });
  job.retried = true;
  job.retriedAt = new Date().toISOString();
  return { ok: result.ok, status: result.status, job: { ...job }, log: result.log };
}

/* -------------------------------------------------------------------------- */
/* Newsroom 360 — Assignments & Fact-Check Checklist                          */
/* -------------------------------------------------------------------------- */

export type AssignmentStage = 'todo' | 'in_progress' | 'fact_check' | 'review' | 'approved' | 'done';

export interface NewsroomAssignment {
  id: string;
  title: string;
  category: string;
  assigneeEmail: string;
  dueDate: string;
  stage: AssignmentStage;
  sourcesVerified: boolean;
  factChecked: boolean;
  humanApproved: boolean;
  approvedBy: string | null;
  notes: string;
  updatedAt: string;
  createdAt: string;
}

const assignments = new Map<string, NewsroomAssignment>();

export function listNewsroomAssignments(): NewsroomAssignment[] {
  return Array.from(assignments.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createNewsroomAssignment(input: {
  title: string;
  category?: string;
  assigneeEmail?: string;
  dueDate?: string;
  notes?: string;
}): { ok: boolean; status: number; item?: NewsroomAssignment; error?: string } {
  const title = String(input.title || '').trim().slice(0, 140);
  if (title.length < 4) return { ok: false, status: 400, error: 'Tiêu đề nhiệm vụ cần tối thiểu 4 ký tự.' };
  const now = new Date().toISOString();
  const item: NewsroomAssignment = {
    id: `asg_${crypto.randomBytes(4).toString('hex')}`,
    title,
    category: String(input.category || 'thoi-su').trim().slice(0, 40),
    assigneeEmail: String(input.assigneeEmail || '').trim().slice(0, 120),
    dueDate: String(input.dueDate || '').trim().slice(0, 20),
    stage: 'todo',
    sourcesVerified: false,
    factChecked: false,
    humanApproved: false,
    approvedBy: null,
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: now,
    updatedAt: now,
  };
  assignments.set(item.id, item);
  return { ok: true, status: 201, item };
}

export function updateNewsroomAssignment(
  id: string,
  patch: Partial<Pick<NewsroomAssignment, 'stage' | 'sourcesVerified' | 'factChecked' | 'humanApproved' | 'notes' | 'assigneeEmail'>>,
  actorEmail: string,
): { ok: boolean; status: number; item?: NewsroomAssignment; error?: string } {
  const existing = assignments.get(id);
  if (!existing) return { ok: false, status: 404, error: 'Không tìm thấy nhiệm vụ biên tập.' };

  const nextSources = patch.sourcesVerified ?? existing.sourcesVerified;
  const nextFact = patch.factChecked ?? existing.factChecked;
  const nextApproved = patch.humanApproved ?? existing.humanApproved;
  const nextStage = patch.stage ?? existing.stage;

  if ((nextStage === 'approved' || nextStage === 'done') && (!nextSources || !nextFact || !nextApproved)) {
    return {
      ok: false,
      status: 400,
      error: 'Cần xác minh nguồn, kiểm chứng sự thật và phê duyệt bởi con người trước khi chuyển sang Approved/Done.',
    };
  }

  existing.sourcesVerified = Boolean(nextSources);
  existing.factChecked = Boolean(nextFact);
  if (patch.humanApproved === true && !existing.humanApproved) {
    existing.humanApproved = true;
    existing.approvedBy = actorEmail;
  } else if (patch.humanApproved === false) {
    existing.humanApproved = false;
    existing.approvedBy = null;
  }
  if (patch.notes !== undefined) existing.notes = String(patch.notes).slice(0, 500);
  if (patch.assigneeEmail !== undefined) existing.assigneeEmail = String(patch.assigneeEmail).slice(0, 120);
  existing.stage = nextStage;
  existing.updatedAt = new Date().toISOString();
  return { ok: true, status: 200, item: { ...existing } };
}

/* -------------------------------------------------------------------------- */
/* Source Intelligence Registry                                               */
/* -------------------------------------------------------------------------- */

export interface SourceGovernanceOverride {
  suspended: boolean;
  country: string;
  language: string;
  ownership: string;
  licenseStatus: 'public_rss_excerpt' | 'approved_api' | 'review_required';
}

const sourceOverrides = new Map<string, SourceGovernanceOverride>();
const customSources = new Map<string, SourceHealthRecord & SourceGovernanceOverride>();

export function setSourceGovernance(
  sourceId: string,
  patch: Partial<SourceGovernanceOverride>,
): { ok: boolean; status: number; override: SourceGovernanceOverride } {
  const current: SourceGovernanceOverride = sourceOverrides.get(sourceId) || {
    suspended: false,
    country: 'VN',
    language: 'vi',
    ownership: 'Independent Publisher',
    licenseStatus: 'public_rss_excerpt',
  };
  const updated: SourceGovernanceOverride = {
    suspended: patch.suspended ?? current.suspended,
    country: String(patch.country || current.country).slice(0, 8),
    language: String(patch.language || current.language).slice(0, 8),
    ownership: String(patch.ownership || current.ownership).slice(0, 100),
    licenseStatus: patch.licenseStatus || current.licenseStatus,
  };
  sourceOverrides.set(sourceId, updated);
  return { ok: true, status: 200, override: updated };
}

export function registerApprovedSource(input: {
  name: string;
  url: string;
  category: string;
  country?: string;
  language?: string;
  ownership?: string;
  accessType?: 'public_rss' | 'public_api';
}): { ok: boolean; status: number; source?: SourceHealthRecord & SourceGovernanceOverride; error?: string } {
  const url = String(input.url || '').trim();
  if (!isSafeExternalUrl(url)) {
    return { ok: false, status: 400, error: 'URL nguồn tin không hợp lệ hoặc vi phạm chính sách bảo mật mạng.' };
  }
  const name = String(input.name || '').trim().slice(0, 80);
  if (name.length < 2) return { ok: false, status: 400, error: 'Tên nguồn tin cần tối thiểu 2 ký tự.' };
  const domain = new URL(url).hostname.replace(/^www\./, '');
  const id = `custom:${domain}:${input.category || 'general'}`;
  const liveUrls = new Set(getSourceHealthSnapshot().sources.map((s) => s.url));
  if (liveUrls.has(url) || customSources.has(id)) {
    return { ok: false, status: 409, error: 'Nguồn tin hoặc URL RSS này đã tồn tại trong danh mục.' };
  }
  const record: SourceHealthRecord & SourceGovernanceOverride = {
    id,
    name,
    category: String(input.category || 'thoi-su').slice(0, 40),
    domain,
    url,
    ok: false,
    itemCount: 0,
    latencyMs: 0,
    lastCheckedAt: new Date().toISOString(),
    licenseNote: 'Chờ kiểm tra RSS thực tế và xác nhận quyền sử dụng trích dẫn.',
    attributionRequired: true,
    accessType: input.accessType === 'public_api' ? 'public_api' : 'public_rss',
    suspended: false,
    country: String(input.country || 'VN').slice(0, 8),
    language: String(input.language || 'vi').slice(0, 8),
    ownership: String(input.ownership || name).slice(0, 100),
    licenseStatus: input.accessType === 'public_api' ? 'approved_api' : 'review_required',
  };
  customSources.set(id, record);
  return { ok: true, status: 201, source: record };
}

export function getSourceIntelligenceReport() {
  const snap = getSourceHealthSnapshot();
  const seenDomains = new Map<string, number>();
  const combined = [
    ...snap.sources.map((s) => {
      const gov = sourceOverrides.get(s.id) || {
        suspended: false,
        country: 'VN',
        language: 'vi',
        ownership: s.name,
        licenseStatus: 'public_rss_excerpt' as const,
      };
      seenDomains.set(s.domain, (seenDomains.get(s.domain) || 0) + 1);
      const reliabilityScore = s.ok ? (s.latencyMs <= 1500 ? 95 : s.latencyMs <= 4000 ? 80 : 65) : 20;
      return { ...s, ...gov, reliabilityScore };
    }),
    ...Array.from(customSources.values()).map((c) => {
      const gov = sourceOverrides.get(c.id);
      seenDomains.set(c.domain, (seenDomains.get(c.domain) || 0) + 1);
      return { ...c, ...(gov || {}), reliabilityScore: 0 };
    }),
  ];
  const duplicateDomains = Array.from(seenDomains.entries())
    .filter(([, count]) => count > 1)
    .map(([domain, count]) => ({ domain, feedCount: count }));
  return {
    totalSources: combined.length,
    healthy: combined.filter((s) => s.ok && !s.suspended).length,
    degraded: combined.filter((s) => !s.ok && !s.suspended).length,
    suspended: combined.filter((s) => s.suspended).length,
    duplicateDomains,
    sources: combined,
  };
}

/* -------------------------------------------------------------------------- */
/* Social Distribution Workspace (with SOCIVI & Webhook Support)              */
/* -------------------------------------------------------------------------- */

export type SocialChannel =
  | 'facebook'
  | 'youtube'
  | 'tiktok'
  | 'linkedin'
  | 'threads'
  | 'telegram'
  | 'socivi_webhook'
  | 'tim_tech_hub';

export interface SocialPostDraft {
  id: string;
  channel: SocialChannel;
  articleTitle: string;
  articleUrl: string;
  caption: string;
  imageUrl: string;
  scheduledAt: string | null;
  status: 'draft' | 'approved' | 'failed' | 'published';
  humanApproved: boolean;
  approvedBy: string | null;
  providerStatus: 'NOT_CONFIGURED' | 'PENDING_DISPATCH' | 'PROVIDER_CONFIRMED' | 'FAILED';
  providerNote: string;
  createdAt: string;
  updatedAt: string;
}

const socialPosts = new Map<string, SocialPostDraft>();

export function getSocialChannelStatuses(env = process.env) {
  return [
    {
      channel: 'facebook' as SocialChannel,
      label: 'Facebook Page API',
      status: env.FACEBOOK_PAGE_ACCESS_TOKEN && env.FACEBOOK_PAGE_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['FACEBOOK_PAGE_ID', 'FACEBOOK_PAGE_ACCESS_TOKEN'],
    },
    {
      channel: 'youtube' as SocialChannel,
      label: 'YouTube Data API',
      status: env.YOUTUBE_API_KEY && env.YOUTUBE_CHANNEL_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['YOUTUBE_CHANNEL_ID', 'YOUTUBE_API_KEY'],
    },
    {
      channel: 'tiktok' as SocialChannel,
      label: 'TikTok Content Posting API',
      status: env.TIKTOK_ACCESS_TOKEN && env.TIKTOK_OPEN_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['TIKTOK_OPEN_ID', 'TIKTOK_ACCESS_TOKEN'],
    },
    {
      channel: 'linkedin' as SocialChannel,
      label: 'LinkedIn Organization API',
      status: env.LINKEDIN_ACCESS_TOKEN && env.LINKEDIN_ORG_URN ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_ORG_URN'],
    },
    {
      channel: 'threads' as SocialChannel,
      label: 'Meta Threads API',
      status: env.THREADS_ACCESS_TOKEN && env.THREADS_USER_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['THREADS_USER_ID', 'THREADS_ACCESS_TOKEN'],
    },
    {
      channel: 'telegram' as SocialChannel,
      label: 'Telegram Bot Channel',
      status: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHANNEL_ID ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHANNEL_ID'],
    },
    {
      channel: 'socivi_webhook' as SocialChannel,
      label: 'SOCIVI / External Scheduler Webhook',
      status: env.SOCIVI_WEBHOOK_URL && isSafeExternalUrl(env.SOCIVI_WEBHOOK_URL) ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['SOCIVI_WEBHOOK_URL', 'SOCIVI_WEBHOOK_SECRET'],
    },
    {
      channel: 'tim_tech_hub' as SocialChannel,
      label: 'TIM Tech Hub Webhook',
      status: env.TIM_TECH_HUB_WEBHOOK_URL && isSafeExternalUrl(env.TIM_TECH_HUB_WEBHOOK_URL) ? 'CONFIGURED' : 'NOT CONFIGURED',
      requiredEnv: ['TIM_TECH_HUB_WEBHOOK_URL', 'TIM_TECH_HUB_WEBHOOK_SECRET'],
    },
  ];
}

export function listSocialPosts(): SocialPostDraft[] {
  return Array.from(socialPosts.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createSocialPostDraft(input: {
  channel: SocialChannel;
  articleTitle: string;
  articleUrl?: string;
  caption: string;
  imageUrl?: string;
  scheduledAt?: string;
}): { ok: boolean; status: number; post?: SocialPostDraft; error?: string } {
  const validChannels: SocialChannel[] = [
    'facebook',
    'youtube',
    'tiktok',
    'linkedin',
    'threads',
    'telegram',
    'socivi_webhook',
    'tim_tech_hub',
  ];
  if (!validChannels.includes(input.channel)) {
    return { ok: false, status: 400, error: 'Kênh mạng xã hội không hợp lệ.' };
  }
  const caption = String(input.caption || '').trim().slice(0, 1200);
  if (caption.length < 5) return { ok: false, status: 400, error: 'Nội dung caption cần tối thiểu 5 ký tự.' };
  const articleUrl = String(input.articleUrl || '').trim();
  if (articleUrl && !isSafeExternalUrl(articleUrl)) {
    return { ok: false, status: 400, error: 'URL bài viết không hợp lệ.' };
  }
  const imageUrl = String(input.imageUrl || '').trim();
  if (imageUrl && !isSafeExternalUrl(imageUrl)) {
    return { ok: false, status: 400, error: 'URL hình ảnh không hợp lệ.' };
  }
  const now = new Date().toISOString();
  const post: SocialPostDraft = {
    id: `soc_${crypto.randomBytes(4).toString('hex')}`,
    channel: input.channel,
    articleTitle: String(input.articleTitle || '').trim().slice(0, 180),
    articleUrl,
    caption,
    imageUrl,
    scheduledAt: input.scheduledAt ? String(input.scheduledAt).slice(0, 40) : null,
    status: 'draft',
    humanApproved: false,
    approvedBy: null,
    providerStatus: 'PENDING_DISPATCH',
    providerNote: 'Chờ phê duyệt của biên tập viên trước khi đăng.',
    createdAt: now,
    updatedAt: now,
  };
  socialPosts.set(post.id, post);
  return { ok: true, status: 201, post };
}

export function approveSocialPost(
  id: string,
  actorEmail: string,
): { ok: boolean; status: number; post?: SocialPostDraft; error?: string } {
  const post = socialPosts.get(id);
  if (!post) return { ok: false, status: 404, error: 'Không tìm thấy bài đăng.' };
  post.humanApproved = true;
  post.approvedBy = actorEmail;
  post.status = 'approved';
  post.providerNote = 'Đã duyệt nội bộ. Sẵn sàng gửi khi kết nối provider chính thức.';
  post.updatedAt = new Date().toISOString();
  return { ok: true, status: 200, post: { ...post } };
}

export async function dispatchSocialPost(
  id: string,
  env = process.env,
): Promise<{ ok: boolean; status: number; post?: SocialPostDraft; error?: string }> {
  const post = socialPosts.get(id);
  if (!post) return { ok: false, status: 404, error: 'Không tìm thấy bài đăng.' };
  if (!post.humanApproved) {
    return { ok: false, status: 409, error: 'Cần phê duyệt bởi con người trước khi gửi ra kênh mạng xã hội.' };
  }

  // Only claim published after real HTTP 2xx acknowledgement from configured webhook provider
  const webhookTarget =
    post.channel === 'socivi_webhook'
      ? { url: env.SOCIVI_WEBHOOK_URL, secret: env.SOCIVI_WEBHOOK_SECRET, label: 'SOCIVI' }
      : post.channel === 'tim_tech_hub'
        ? { url: env.TIM_TECH_HUB_WEBHOOK_URL, secret: env.TIM_TECH_HUB_WEBHOOK_SECRET, label: 'TIM Tech Hub' }
        : null;

  if (webhookTarget && webhookTarget.url && isSafeExternalUrl(webhookTarget.url)) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (webhookTarget.secret) headers['X-Vista-Webhook-Secret'] = webhookTarget.secret;
      const resp = await fetch(webhookTarget.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          source: 'VISTA24',
          channel: post.channel,
          postId: post.id,
          title: post.articleTitle,
          url: post.articleUrl,
          caption: post.caption,
          imageUrl: post.imageUrl,
          scheduledAt: post.scheduledAt,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        post.status = 'failed';
        post.providerStatus = 'FAILED';
        post.providerNote = `Webhook ${webhookTarget.label} trả về HTTP ${resp.status}.`;
        post.updatedAt = new Date().toISOString();
        return { ok: false, status: 502, post: { ...post }, error: post.providerNote };
      }
      post.status = 'published';
      post.providerStatus = 'PROVIDER_CONFIRMED';
      post.providerNote = `Đã xác nhận gửi tới ${webhookTarget.label} webhook (HTTP ${resp.status}).`;
      post.updatedAt = new Date().toISOString();
      return { ok: true, status: 200, post: { ...post } };
    } catch (err) {
      post.status = 'failed';
      post.providerStatus = 'FAILED';
      post.providerNote = `Lỗi kết nối webhook: ${err instanceof Error ? err.message : 'unknown'}`.slice(0, 160);
      post.updatedAt = new Date().toISOString();
      return { ok: false, status: 502, post: { ...post }, error: post.providerNote };
    }
  }

  post.providerStatus = 'NOT_CONFIGURED';
  post.providerNote = `Kênh ${post.channel} chưa được cấu hình thông tin xác thực trên máy chủ. Chưa đăng bài.`;
  post.updatedAt = new Date().toISOString();
  return { ok: false, status: 503, post: { ...post }, error: post.providerNote };
}

export function resetAutomationForTests(): void {
  assignments.clear();
  socialPosts.clear();
  executionLogs.length = 0;
  deadLetterQueue.length = 0;
  idempotencySeen.clear();
  customSources.clear();
  sourceOverrides.clear();
  for (const wf of DEFAULT_WORKFLOWS) {
    workflows.set(wf.id, { ...wf });
  }
}
