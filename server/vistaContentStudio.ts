import { isSafeExternalUrl } from '../src/lib/monetization.js';
import { getVistaFeatureFlags } from './vistaCore.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 V4.7 — Original Content Studio & Editorial Workflow Engine         */
/* Starts cleanly empty (zero fabricated articles). Auto-publish stays OFF.   */
/* -------------------------------------------------------------------------- */

export type OriginalContentType =
  | 'daily_briefing'
  | 'market_intelligence'
  | 'business_analysis'
  | 'industry_report'
  | 'technology_insight'
  | 'educational_explainer'
  | 'data_story'
  | 'weekly_review'
  | 'research_article'
  | 'sponsored_content';

export type EditorialWorkflowStage =
  | 'research'
  | 'draft'
  | 'fact_check'
  | 'editorial_review'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'archived';

export interface ContentCitation {
  id: string;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
}

export interface ContentRevision {
  version: number;
  actor: string;
  note: string;
  stage: EditorialWorkflowStage;
  titleVi: string;
  updatedAt: string;
}

export interface OriginalContentItem {
  id: string;
  slug: string;
  contentType: OriginalContentType;
  originKind: 'original' | 'aggregated_synthesis' | 'sponsored';
  stage: EditorialWorkflowStage;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  bodyVi: string;
  bodyEn: string;
  category: string;
  authorId: string;
  authorName: string;
  reviewerName: string;
  citations: ContentCitation[];
  aiAssisted: boolean;
  aiDisclosureVi: string;
  aiDisclosureEn: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  correctionNotice: string;
  revisions: ContentRevision[];
  // V4.8 Editorial Extensions
  assigneeName?: string;
  factCheckPassed?: boolean;
  factCheckItems?: { label: string; checked: boolean }[];
  sourceCredibilityNote?: string;
  sponsorName?: string;
  sponsorDisclosureText?: string;
  sponsorApprovalStatus?: 'not_required' | 'pending_sponsor' | 'approved' | 'changes_requested';
  retracted?: boolean;
  retractionReason?: string;
  viewsCount?: number;
  // V6.0.0-rc.4 AI Editorial Risk & Human Oversight Metadata
  aiRiskLevel?: 'low' | 'medium' | 'high';
  aiRiskNote?: string;
  requiresHumanApproval?: boolean;
  createdAt: string;
  updatedAt: string;
}

const HIGH_RISK_TOPIC_RE =
  /\b(y te|benh vien|vac xin|thuoc|phap luat|toa an|khoi to|an ninh|tai chinh|chung khoan|trai phieu|ngan hang|lai suat|thue|thien tai|bao lu|bau cu|chinh sach|suc khoe|health|medical|vaccine|law|court|finance|banking|tax|security|disaster|election)\b/i;

function normalizeRiskText(text: string): string {
  return String(text || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function assessEditorialAiRisk(input: {
  titleVi?: string;
  summaryVi?: string;
  category?: string;
  aiAssisted?: boolean;
  originKind?: OriginalContentItem['originKind'];
  citationsCount?: number;
}): { aiRiskLevel: 'low' | 'medium' | 'high'; aiRiskNote: string; requiresHumanApproval: boolean } {
  const combined = normalizeRiskText(`${input.titleVi || ''} ${input.summaryVi || ''} ${input.category || ''}`);
  const isSensitiveTopic =
    HIGH_RISK_TOPIC_RE.test(combined) ||
    ['phap-luat', 'suc-khoe', 'kinh-doanh', 'thoi-su'].includes(String(input.category || '').toLowerCase());
  const citations = Math.max(0, Number(input.citationsCount || 0));

  if (input.aiAssisted && citations === 0) {
    return {
      aiRiskLevel: 'high',
      aiRiskNote:
        'Nội dung có hỗ trợ AI nhưng chưa có nguồn dẫn đã xác minh. Chỉ số rủi ro chỉ mang tính cảnh báo biên tập, không chứng minh độ chính xác thực tế.',
      requiresHumanApproval: true,
    };
  }
  if (input.originKind === 'sponsored' || (input.aiAssisted && isSensitiveTopic)) {
    return {
      aiRiskLevel: 'high',
      aiRiskNote:
        'Chủ đề nhạy cảm hoặc nội dung tài trợ cần biên tập viên kiểm chứng nguồn trước khi xuất bản. Cảnh báo AI không thay thế kiểm duyệt con người.',
      requiresHumanApproval: true,
    };
  }
  if (input.aiAssisted || isSensitiveTopic) {
    return {
      aiRiskLevel: 'medium',
      aiRiskNote:
        'Cần rà soát trích dẫn và giọng văn biên tập trước khi xuất bản. Điểm rủi ro AI không phải chứng nhận xác thực.',
      requiresHumanApproval: true,
    };
  }
  return {
    aiRiskLevel: 'low',
    aiRiskNote:
      'Không phát hiện tín hiệu rủi ro cao tự động; vẫn cần biên tập viên duyệt trước khi xuất bản.',
    requiresHumanApproval: false,
  };
}

export const ORIGINAL_CONTENT_TYPES: {
  id: OriginalContentType;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'daily_briefing', labelVi: 'Điểm tin mỗi ngày (Daily Briefing)', labelEn: 'Daily Briefing' },
  { id: 'market_intelligence', labelVi: 'Tình báo thị trường (Market Intelligence)', labelEn: 'Market Intelligence' },
  { id: 'business_analysis', labelVi: 'Phân tích kinh doanh (Business Analysis)', labelEn: 'Business Analysis' },
  { id: 'industry_report', labelVi: 'Báo cáo ngành (Industry Report)', labelEn: 'Industry Report' },
  { id: 'technology_insight', labelVi: 'Góc nhìn công nghệ (Technology Insights)', labelEn: 'Technology Insights' },
  { id: 'educational_explainer', labelVi: 'Giải thích chuyên sâu (Educational Explainer)', labelEn: 'Educational Explainers' },
  { id: 'data_story', labelVi: 'Câu chuyện dữ liệu (Data Story)', labelEn: 'Data Stories' },
  { id: 'weekly_review', labelVi: 'Tổng kết tuần (Weekly Review)', labelEn: 'Weekly Review' },
  { id: 'research_article', labelVi: 'Bài nghiên cứu (Research Article)', labelEn: 'Research Articles' },
  { id: 'sponsored_content', labelVi: 'Nội dung tài trợ (Sponsored Content)', labelEn: 'Sponsored Content' },
];

export const WORKFLOW_STAGES: EditorialWorkflowStage[] = [
  'research',
  'draft',
  'fact_check',
  'editorial_review',
  'approved',
  'scheduled',
  'published',
  'archived',
];

const VALID_TYPES = new Set<string>(ORIGINAL_CONTENT_TYPES.map((t) => t.id));
const VALID_STAGES = new Set<string>(WORKFLOW_STAGES);

const items = new Map<string, OriginalContentItem>();
const MAX_ITEMS = 500;

function slugify(input: string): string {
  return (
    String(input || '')
      .replace(/[đĐ]/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `vista-piece-${Date.now().toString(36)}`
  );
}

function sanitizeCitations(raw: unknown): ContentCitation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 20)
    .map((c, idx): ContentCitation | null => {
      const obj = c as Partial<ContentCitation>;
      const url = String(obj.url || '').trim();
      if (!url || !isSafeExternalUrl(url)) return null;
      return {
        id: String(obj.id || `cit-${idx + 1}`).slice(0, 40),
        title: String(obj.title || obj.publisher || url).trim().slice(0, 160),
        publisher: String(obj.publisher || 'Nguồn tham chiếu').trim().slice(0, 80),
        url: url.slice(0, 500),
        accessedAt: String(obj.accessedAt || new Date().toISOString()).slice(0, 32),
      };
    })
    .filter((c): c is ContentCitation => c !== null);
}

export function listOriginalContent(opts?: {
  publishedOnly?: boolean;
  stage?: string;
  contentType?: string;
}): OriginalContentItem[] {
  let list = Array.from(items.values());
  if (opts?.publishedOnly) {
    list = list.filter((it) => it.stage === 'published');
  }
  if (opts?.stage && VALID_STAGES.has(opts.stage)) {
    list = list.filter((it) => it.stage === opts.stage);
  }
  if (opts?.contentType && VALID_TYPES.has(opts.contentType)) {
    list = list.filter((it) => it.contentType === opts.contentType);
  }
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getOriginalContentByIdOrSlug(key: string): OriginalContentItem | null {
  const clean = String(key || '').trim();
  if (!clean) return null;
  if (items.has(clean)) return items.get(clean) || null;
  for (const item of items.values()) {
    if (item.slug === clean) return item;
  }
  return null;
}

export function createOriginalContent(
  input: Partial<OriginalContentItem>,
  actor: { uid: string; name: string },
): { ok: boolean; error?: string; item?: OriginalContentItem } {
  if (items.size >= MAX_ITEMS) {
    return { ok: false, error: 'Kho Content Studio tạm đạt giới hạn 500 bài trên instance hiện tại.' };
  }
  const titleVi = String(input.titleVi || '').trim().slice(0, 220);
  if (titleVi.length < 4) {
    return { ok: false, error: 'Tiêu đề tiếng Việt cần ít nhất 4 ký tự.' };
  }
  const contentType: OriginalContentType = VALID_TYPES.has(String(input.contentType))
    ? (input.contentType as OriginalContentType)
    : 'business_analysis';
  const flags = getVistaFeatureFlags();
  // Auto-publish is strictly disabled unless explicitly enabled via env
  const requestedStage = VALID_STAGES.has(String(input.stage))
    ? (input.stage as EditorialWorkflowStage)
    : 'draft';
  const stage: EditorialWorkflowStage =
    requestedStage === 'published' && !flags.autoPublishEnabled ? 'editorial_review' : requestedStage;

  const now = new Date().toISOString();
  const id = `oc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const rawOg = String(input.ogImageUrl || '').trim();
  const ogImageUrl = rawOg && isSafeExternalUrl(rawOg) ? rawOg.slice(0, 500) : '';
  const originKind: OriginalContentItem['originKind'] =
    contentType === 'sponsored_content'
      ? 'sponsored'
      : input.originKind === 'aggregated_synthesis'
        ? 'aggregated_synthesis'
        : 'original';

  const citations = sanitizeCitations(input.citations);
  const risk = assessEditorialAiRisk({
    titleVi,
    summaryVi: input.summaryVi,
    category: input.category,
    aiAssisted: Boolean(input.aiAssisted),
    originKind,
    citationsCount: citations.length,
  });

  const item: OriginalContentItem = {
    id,
    slug: slugify(input.slug || titleVi),
    contentType,
    originKind,
    stage,
    titleVi,
    titleEn: String(input.titleEn || '').trim().slice(0, 220),
    summaryVi: String(input.summaryVi || '').trim().slice(0, 600),
    summaryEn: String(input.summaryEn || '').trim().slice(0, 600),
    bodyVi: String(input.bodyVi || '').trim().slice(0, 40000),
    bodyEn: String(input.bodyEn || '').trim().slice(0, 40000),
    category: String(input.category || 'kinh-doanh').trim().slice(0, 40),
    authorId: actor.uid,
    authorName: String(input.authorName || actor.name || 'Biên tập viên VISTA24').trim().slice(0, 100),
    reviewerName: String(input.reviewerName || '').trim().slice(0, 100),
    citations,
    aiAssisted: Boolean(input.aiAssisted),
    aiDisclosureVi: input.aiAssisted
      ? String(
          input.aiDisclosureVi ||
            'Bài viết có sự hỗ trợ tổng hợp/phác thảo từ AI và đã qua kiểm duyệt của biên tập viên VISTA24.',
        ).slice(0, 280)
      : '',
    aiDisclosureEn: input.aiAssisted
      ? String(
          input.aiDisclosureEn ||
            'Drafted or synthesized with AI assistance and reviewed by a VISTA24 editor.',
        ).slice(0, 280)
      : '',
    seoTitle: String(input.seoTitle || titleVi).trim().slice(0, 120),
    seoDescription: String(input.seoDescription || input.summaryVi || '').trim().slice(0, 200),
    ogImageUrl,
    scheduledAt: input.scheduledAt ? String(input.scheduledAt).slice(0, 32) : null,
    publishedAt: stage === 'published' ? now : null,
    correctionNotice: String(input.correctionNotice || '').trim().slice(0, 400),
    revisions: [
      {
        version: 1,
        actor: actor.name,
        note: 'Khởi tạo bản thảo trong Content Studio',
        stage,
        titleVi,
        updatedAt: now,
      },
    ],
    assigneeName: String(input.assigneeName || '').trim().slice(0, 100),
    factCheckPassed: false,
    factCheckItems: Array.isArray(input.factCheckItems)
      ? input.factCheckItems.slice(0, 12).map((it) => ({
          label: String(it.label || '').trim().slice(0, 120),
          checked: Boolean(it.checked),
        }))
      : [
          { label: 'Đã đối chiếu nguồn gốc (tối thiểu 1 URL uy tín)', checked: false },
          { label: 'Không sao chép nguyên văn bài viết bên thứ ba', checked: false },
          { label: 'Phân biệt rõ dữ kiện thực tế và nhận định AI', checked: false },
        ],
    sourceCredibilityNote: String(input.sourceCredibilityNote || '').trim().slice(0, 300),
    sponsorName: originKind === 'sponsored' ? String(input.sponsorName || '').trim().slice(0, 120) : '',
    sponsorDisclosureText:
      originKind === 'sponsored'
        ? String(
            input.sponsorDisclosureText ||
              'Nội dung tài trợ hợp tác thương hiệu — Độc lập biên tập và minh bạch thông tin theo chính sách VISTA24.',
          ).slice(0, 280)
        : '',
    sponsorApprovalStatus: originKind === 'sponsored' ? 'pending_sponsor' : 'not_required',
    retracted: false,
    retractionReason: '',
    viewsCount: 0,
    aiRiskLevel: risk.aiRiskLevel,
    aiRiskNote: risk.aiRiskNote,
    requiresHumanApproval: risk.requiresHumanApproval,
    createdAt: now,
    updatedAt: now,
  };
  items.set(id, item);
  return { ok: true, item };
}

export function updateOriginalContent(
  id: string,
  patch: Partial<OriginalContentItem> & { revisionNote?: string },
  actor: { uid: string; name: string; role: string },
): { ok: boolean; error?: string; item?: OriginalContentItem } {
  const existing = items.get(id);
  if (!existing) return { ok: false, error: 'Không tìm thấy bài viết Content Studio.' };

  const canApproveOrPublish =
    actor.role === 'editor' ||
    actor.role === 'editor_in_chief' ||
    actor.role === 'administrator' ||
    actor.role === 'super_admin';

  let nextStage = existing.stage;
  if (patch.stage && VALID_STAGES.has(patch.stage)) {
    if (
      (patch.stage === 'approved' || patch.stage === 'scheduled' || patch.stage === 'published') &&
      !canApproveOrPublish
    ) {
      return { ok: false, error: 'Cần quyền Biên tập viên hoặc Quản trị viên để duyệt/xuất bản.' };
    }
    if (patch.stage === 'published' && existing.citations.length === 0 && (!patch.citations || patch.citations.length === 0) && existing.originKind !== 'sponsored') {
      return { ok: false, error: 'Cần ít nhất 1 nguồn/trích dẫn đã kiểm chứng trước khi xuất bản.' };
    }
    nextStage = patch.stage;
  }

  const now = new Date().toISOString();
  const nextTitleVi = patch.titleVi !== undefined ? String(patch.titleVi).trim().slice(0, 220) : existing.titleVi;
  const nextOg = patch.ogImageUrl !== undefined ? String(patch.ogImageUrl).trim() : existing.ogImageUrl;
  const nextCitations = patch.citations !== undefined ? sanitizeCitations(patch.citations) : existing.citations;
  const nextAiAssisted = patch.aiAssisted !== undefined ? Boolean(patch.aiAssisted) : existing.aiAssisted;

  const updated: OriginalContentItem = {
    ...existing,
    slug: patch.slug ? slugify(patch.slug) : existing.slug,
    contentType:
      patch.contentType && VALID_TYPES.has(patch.contentType)
        ? patch.contentType
        : existing.contentType,
    originKind:
      patch.originKind === 'original' ||
      patch.originKind === 'aggregated_synthesis' ||
      patch.originKind === 'sponsored'
        ? patch.originKind
        : existing.originKind,
    stage: nextStage,
    titleVi: nextTitleVi.length >= 4 ? nextTitleVi : existing.titleVi,
    titleEn: patch.titleEn !== undefined ? String(patch.titleEn).trim().slice(0, 220) : existing.titleEn,
    summaryVi: patch.summaryVi !== undefined ? String(patch.summaryVi).trim().slice(0, 600) : existing.summaryVi,
    summaryEn: patch.summaryEn !== undefined ? String(patch.summaryEn).trim().slice(0, 600) : existing.summaryEn,
    bodyVi: patch.bodyVi !== undefined ? String(patch.bodyVi).trim().slice(0, 40000) : existing.bodyVi,
    bodyEn: patch.bodyEn !== undefined ? String(patch.bodyEn).trim().slice(0, 40000) : existing.bodyEn,
    category: patch.category !== undefined ? String(patch.category).trim().slice(0, 40) : existing.category,
    reviewerName:
      patch.reviewerName !== undefined
        ? String(patch.reviewerName).trim().slice(0, 100)
        : nextStage === 'approved' || nextStage === 'published'
          ? actor.name
          : existing.reviewerName,
    citations: nextCitations,
    aiAssisted: nextAiAssisted,
    aiDisclosureVi: nextAiAssisted
      ? String(
          patch.aiDisclosureVi ??
            (existing.aiDisclosureVi ||
              'Bài viết có sự hỗ trợ tổng hợp/phác thảo từ AI và đã qua kiểm duyệt của biên tập viên VISTA24.'),
        ).slice(0, 280)
      : '',
    aiDisclosureEn: nextAiAssisted
      ? String(
          patch.aiDisclosureEn ??
            (existing.aiDisclosureEn ||
              'Drafted or synthesized with AI assistance and reviewed by a VISTA24 editor.'),
        ).slice(0, 280)
      : '',
    seoTitle: patch.seoTitle !== undefined ? String(patch.seoTitle).trim().slice(0, 120) : existing.seoTitle,
    seoDescription:
      patch.seoDescription !== undefined
        ? String(patch.seoDescription).trim().slice(0, 200)
        : existing.seoDescription,
    ogImageUrl: nextOg && isSafeExternalUrl(nextOg) ? nextOg.slice(0, 500) : nextOg === '' ? '' : existing.ogImageUrl,
    scheduledAt: patch.scheduledAt !== undefined ? (patch.scheduledAt ? String(patch.scheduledAt).slice(0, 32) : null) : existing.scheduledAt,
    publishedAt:
      nextStage === 'published'
        ? existing.publishedAt || now
        : existing.publishedAt,
    correctionNotice:
      patch.correctionNotice !== undefined
        ? String(patch.correctionNotice).trim().slice(0, 400)
        : existing.correctionNotice,
    revisions: [
      {
        version: (existing.revisions[0]?.version || 1) + 1,
        actor: actor.name,
        note: String(patch.revisionNote || `Cập nhật trạng thái: ${nextStage}`).slice(0, 160),
        stage: nextStage,
        titleVi: nextTitleVi.length >= 4 ? nextTitleVi : existing.titleVi,
        updatedAt: now,
      },
      ...existing.revisions,
    ].slice(0, 30),
    assigneeName: patch.assigneeName !== undefined ? String(patch.assigneeName).trim().slice(0, 100) : existing.assigneeName,
    factCheckPassed: patch.factCheckPassed !== undefined ? Boolean(patch.factCheckPassed) : existing.factCheckPassed,
    factCheckItems: Array.isArray(patch.factCheckItems)
      ? patch.factCheckItems.slice(0, 12).map((it) => ({
          label: String(it.label || '').trim().slice(0, 120),
          checked: Boolean(it.checked),
        }))
      : existing.factCheckItems,
    sourceCredibilityNote:
      patch.sourceCredibilityNote !== undefined
        ? String(patch.sourceCredibilityNote).trim().slice(0, 300)
        : existing.sourceCredibilityNote,
    sponsorName: patch.sponsorName !== undefined ? String(patch.sponsorName).trim().slice(0, 120) : existing.sponsorName,
    sponsorDisclosureText:
      patch.sponsorDisclosureText !== undefined
        ? String(patch.sponsorDisclosureText).trim().slice(0, 280)
        : existing.sponsorDisclosureText,
    sponsorApprovalStatus:
      patch.sponsorApprovalStatus &&
      ['not_required', 'pending_sponsor', 'approved', 'changes_requested'].includes(patch.sponsorApprovalStatus)
        ? patch.sponsorApprovalStatus
        : existing.sponsorApprovalStatus,
    retracted: patch.retracted !== undefined ? Boolean(patch.retracted) : existing.retracted,
    retractionReason:
      patch.retractionReason !== undefined ? String(patch.retractionReason).trim().slice(0, 300) : existing.retractionReason,
    ...assessEditorialAiRisk({
      titleVi: nextTitleVi.length >= 4 ? nextTitleVi : existing.titleVi,
      summaryVi: patch.summaryVi !== undefined ? String(patch.summaryVi) : existing.summaryVi,
      category: patch.category !== undefined ? String(patch.category) : existing.category,
      aiAssisted: nextAiAssisted,
      originKind:
        patch.originKind === 'original' ||
        patch.originKind === 'aggregated_synthesis' ||
        patch.originKind === 'sponsored'
          ? patch.originKind
          : existing.originKind,
      citationsCount: nextCitations.length,
    }),
    updatedAt: now,
  };
  items.set(id, updated);
  return { ok: true, item: updated };
}

export function getEditorialCalendar(): {
  scheduled: OriginalContentItem[];
  pendingReview: OriginalContentItem[];
  retractedCount: number;
} {
  const all = Array.from(items.values());
  return {
    scheduled: all
      .filter((i) => i.scheduledAt || i.stage === 'scheduled')
      .sort((a, b) => String(a.scheduledAt || a.updatedAt).localeCompare(String(b.scheduledAt || b.updatedAt))),
    pendingReview: all
      .filter((i) => i.stage === 'fact_check' || i.stage === 'editorial_review')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    retractedCount: all.filter((i) => i.retracted).length,
  };
}

export function recordOriginalContentView(idOrSlug: string): void {
  const item = getOriginalContentByIdOrSlug(idOrSlug);
  if (item && item.stage === 'published') {
    item.viewsCount = (item.viewsCount || 0) + 1;
  }
}

export function deleteOriginalContent(id: string): boolean {
  return items.delete(id);
}

export function resetOriginalContentForTests(): void {
  items.clear();
}
