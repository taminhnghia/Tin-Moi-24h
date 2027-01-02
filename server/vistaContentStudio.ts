import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isSafeExternalUrl } from '../src/lib/monetization.js';
import { runAiGatewayJson } from './vistaAiGateway.js';
import { getVistaFeatureFlags } from './vistaCore.js';
import {
  isRedisRestConfigured,
  loadDurableJson,
  persistDurableJson,
} from './vistaPersistence.js';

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

export type EditorialCountryCode = 'VN' | 'TH' | 'ID';
export type EditorialLanguageCode = 'vi' | 'th' | 'id' | 'en';
export type SourceRightsStatus =
  | 'verified_rss'
  | 'licensed'
  | 'pending_review'
  | 'paywalled_blocked';
export type ImageRightsKind =
  | 'original'
  | 'licensed'
  | 'ai_generated'
  | 'pending_review'
  | 'none';

export interface NativeCountryConfig {
  code: EditorialCountryCode;
  nameNative: string;
  nameEn: string;
  defaultLanguage: EditorialLanguageCode;
  defaultByline: string;
  status: 'active_primary' | 'registry_ready';
  feedIngestionEnabled: boolean;
  note: string;
}

export interface LocalSourceRegistryEntry {
  id: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  outlet: string;
  domain: string;
  rightsStatus: SourceRightsStatus;
  tier: 'official' | 'established' | 'specialist';
  feedEnabled: boolean;
}

export interface NativeSourceSnapshot {
  id: string;
  outlet: string;
  title: string;
  url: string;
  publishedAt: string;
  author: string;
  excerptWithinRights: string;
  rightsStatus: SourceRightsStatus;
  countryCode: EditorialCountryCode;
  retracted?: boolean;
  correctionNote?: string;
}

export interface NativeImageRights {
  url: string;
  credit: string;
  rightsKind: ImageRightsKind;
}

export interface NativeEditionFactSeparation {
  verifiedFacts: string[];
  commentary: string[];
  projections: string[];
}

export interface NativeEditionStructure {
  lead: string;
  keyPoints: string[];
  context: string;
  readerImpact: string;
  watchNext: string;
  factVsOpinion: NativeEditionFactSeparation;
}

export interface EditorialQcIssue {
  code:
    | 'missing_citation'
    | 'cross_country_mismatch'
    | 'paywalled_source'
    | 'unverified_source_rights'
    | 'retracted_source'
    | 'duplicate_content'
    | 'verbatim_copy'
    | 'near_copy_warning'
    | 'invalid_source_date'
    | 'future_source_date'
    | 'stale_source'
    | 'unverified_number'
    | 'unverified_entity'
    | 'unverified_image_rights'
    | 'missing_native_sections'
    | 'missing_human_reviewer';
  severity: 'blocker' | 'warning';
  message: string;
  evidence?: string;
}

export interface EditorialQcReport {
  checkedAt: string;
  status: 'pass' | 'warn' | 'blocked';
  maxSourceSimilarity: number;
  maxInternalSimilarity: number;
  blockers: EditorialQcIssue[];
  warnings: EditorialQcIssue[];
}

export const NATIVE_COUNTRIES: NativeCountryConfig[] = [
  {
    code: 'VN',
    nameNative: 'Việt Nam',
    nameEn: 'Vietnam',
    defaultLanguage: 'vi',
    defaultByline: 'VISTA24 biên tập',
    status: 'active_primary',
    feedIngestionEnabled: true,
    note: 'Thị trường chính đang hoạt động với RSS Việt Nam đã xác minh (toàn quốc & địa phương).',
  },
  {
    code: 'TH',
    nameNative: 'ประเทศไทย',
    nameEn: 'Thailand',
    defaultLanguage: 'th',
    defaultByline: 'กองบรรณาธิการ VISTA24',
    status: 'active_primary',
    feedIngestionEnabled: true,
    note: 'Đã kích hoạt nguồn RSS tiếng Thái đã kiểm chứng HTTP 200 (toàn quốc & Chiang Mai News địa phương). Tách biệt hoàn toàn khỏi nguồn VN.',
  },
  {
    code: 'ID',
    nameNative: 'Indonesia',
    nameEn: 'Indonesia',
    defaultLanguage: 'id',
    defaultByline: 'Redaksi VISTA24',
    status: 'active_primary',
    feedIngestionEnabled: true,
    note: 'Đã kích hoạt nguồn RSS Bahasa Indonesia đã kiểm chứng HTTP 200 (ANTARA toàn quốc/5 tỉnh, Tempo, CNN Indonesia). Tách biệt hoàn toàn khỏi nguồn VN.',
  },
];

export const DEFAULT_BYLINE_BY_COUNTRY: Record<EditorialCountryCode, string> = {
  VN: 'VISTA24 biên tập',
  TH: 'กองบรรณาธิการ VISTA24',
  ID: 'Redaksi VISTA24',
};

export const COUNTRY_DEFAULT_LANGUAGE: Record<EditorialCountryCode, EditorialLanguageCode> = {
  VN: 'vi',
  TH: 'th',
  ID: 'id',
};

export const LOCAL_SOURCE_REGISTRY: LocalSourceRegistryEntry[] = [
  { id: 'vn-vnexpress', countryCode: 'VN', language: 'vi', outlet: 'VnExpress', domain: 'vnexpress.net', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'vn-tuoitre', countryCode: 'VN', language: 'vi', outlet: 'Tuổi Trẻ', domain: 'tuoitre.vn', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'vn-thanhnien', countryCode: 'VN', language: 'vi', outlet: 'Thanh Niên', domain: 'thanhnien.vn', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'vn-dantri', countryCode: 'VN', language: 'vi', outlet: 'Dân Trí', domain: 'dantri.com.vn', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'vn-laodong', countryCode: 'VN', language: 'vi', outlet: 'Lao Động', domain: 'laodong.vn', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'vn-vietnamplus', countryCode: 'VN', language: 'vi', outlet: 'VietnamPlus', domain: 'vietnamplus.vn', rightsStatus: 'verified_rss', tier: 'official', feedEnabled: true },
  { id: 'vn-sbv', countryCode: 'VN', language: 'vi', outlet: 'Ngân hàng Nhà nước VN', domain: 'sbv.gov.vn', rightsStatus: 'verified_rss', tier: 'official', feedEnabled: false },
  { id: 'th-matichon', countryCode: 'TH', language: 'th', outlet: 'Matichon', domain: 'matichon.co.th', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'th-khaosod', countryCode: 'TH', language: 'th', outlet: 'Khaosod', domain: 'khaosod.co.th', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'th-prachachat', countryCode: 'TH', language: 'th', outlet: 'Prachachat', domain: 'prachachat.net', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'th-thestandard', countryCode: 'TH', language: 'th', outlet: 'The Standard', domain: 'thestandard.co', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'th-chiangmainews', countryCode: 'TH', language: 'th', outlet: 'Chiang Mai News', domain: 'chiangmainews.co.th', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'th-thaipbsworld', countryCode: 'TH', language: 'th', outlet: 'Thai PBS World', domain: 'world.thaipbs.or.th', rightsStatus: 'pending_review', tier: 'official', feedEnabled: false },
  { id: 'th-bangkokpost', countryCode: 'TH', language: 'en', outlet: 'Bangkok Post', domain: 'bangkokpost.com', rightsStatus: 'pending_review', tier: 'established', feedEnabled: false },
  { id: 'id-antara', countryCode: 'ID', language: 'id', outlet: 'ANTARA News', domain: 'antaranews.com', rightsStatus: 'verified_rss', tier: 'official', feedEnabled: true },
  { id: 'id-antara-local', countryCode: 'ID', language: 'id', outlet: 'ANTARA Regional (Jakarta/Jatim/Bali/Jabar/Sumut)', domain: 'antaranews.com', rightsStatus: 'verified_rss', tier: 'official', feedEnabled: true },
  { id: 'id-tempo', countryCode: 'ID', language: 'id', outlet: 'Tempo', domain: 'tempo.co', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'id-cnnindonesia', countryCode: 'ID', language: 'id', outlet: 'CNN Indonesia', domain: 'cnnindonesia.com', rightsStatus: 'verified_rss', tier: 'established', feedEnabled: true },
  { id: 'id-kompas', countryCode: 'ID', language: 'id', outlet: 'Kompas', domain: 'kompas.com', rightsStatus: 'pending_review', tier: 'established', feedEnabled: false },
  { id: 'id-jakartapost', countryCode: 'ID', language: 'en', outlet: 'The Jakarta Post', domain: 'thejakartapost.com', rightsStatus: 'pending_review', tier: 'established', feedEnabled: false },
];

export const VALID_COUNTRY_CODES = new Set<EditorialCountryCode>(['VN', 'TH', 'ID']);
export const VALID_LANGUAGE_CODES = new Set<EditorialLanguageCode>(['vi', 'th', 'id', 'en']);
export const VALID_RIGHTS_STATUSES = new Set<SourceRightsStatus>([
  'verified_rss',
  'licensed',
  'pending_review',
  'paywalled_blocked',
]);
export const VALID_IMAGE_RIGHTS = new Set<ImageRightsKind>([
  'original',
  'licensed',
  'ai_generated',
  'pending_review',
  'none',
]);

export function normalizeCountryCode(raw: unknown): EditorialCountryCode {
  const upper = String(raw || 'VN').trim().toUpperCase();
  if (upper === 'TH' || upper === 'ID') return upper;
  return 'VN';
}

export function canActorAccessCountry(
  actor: { role?: string; countryScope?: 'ALL' | EditorialCountryCode | EditorialCountryCode[] } | null | undefined,
  countryCode: EditorialCountryCode,
): boolean {
  if (!actor) return false;
  if (actor.role === 'super_admin' || actor.role === 'administrator') return true;
  const scope = actor.countryScope;
  // Backward-compatible: legacy staff accounts without explicit countryScope default to VN-only
  // when accessing non-VN desks? Wait: allow 'ALL' only when explicitly granted or VN default.
  if (!scope) return countryCode === 'VN';
  if (scope === 'ALL') return true;
  if (Array.isArray(scope)) return scope.includes(countryCode);
  return scope === countryCode;
}

export interface ContentCitation {
  id: string;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
  publishedAt?: string;
  author?: string;
  countryCode?: EditorialCountryCode;
  rightsStatus?: SourceRightsStatus;
}

export interface ContentRevision {
  version: number;
  actor: string;
  note: string;
  stage: EditorialWorkflowStage;
  titleVi: string;
  summaryVi?: string;
  correctionNotice?: string;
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
  // V6.0.0-rc.5 Native Editorial Engine Extensions
  countryCode?: EditorialCountryCode;
  language?: EditorialLanguageCode;
  locality?: string;
  byline?: string;
  nativeEdition?: NativeEditionStructure;
  sourceSnapshots?: NativeSourceSnapshot[];
  imageRights?: NativeImageRights;
  qcReport?: EditorialQcReport;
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
const DURABLE_STUDIO_NAMESPACE = 'native_editorial_items_v1';
const DURABLE_STUDIO_TTL_SEC = 180 * 86400;
let hydratedFromDurableOnce = false;
let lastDurableSyncAt: string | null = null;
let lastDurableSyncOk = false;
let lastDurableSyncError: string | null = null;
let customStorePathForTests: string | null | undefined = undefined;

export interface EditorialPersistenceStatus {
  mode: 'redis_rest' | 'local_file_store' | 'in_memory_only';
  durable: boolean;
  durableAcrossRestarts: boolean;
  durableAcrossInstances: boolean;
  itemCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  note: string;
}

export interface EditorialPersistAck {
  mode: EditorialPersistenceStatus['mode'];
  persisted: boolean;
  durableAcrossRestarts: boolean;
  durableAcrossInstances: boolean;
  error?: string;
}

let localWriteQueue: Promise<void> = Promise.resolve();

export function setEditorialStorePathForTests(filePath: string | null | undefined): void {
  customStorePathForTests = filePath;
}

function isServerlessRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

function getLocalStorePath(): string | null {
  if (customStorePathForTests === null) return null;
  if (typeof customStorePathForTests === 'string' && customStorePathForTests.trim()) {
    return path.resolve(customStorePathForTests);
  }
  if (isServerlessRuntime()) return null;
  // Keep automated node --test runs isolated from live curated editions unless explicitly overridden
  if (process.env.VISTA_EDITORIAL_STORE_PATH) {
    return path.resolve(process.env.VISTA_EDITORIAL_STORE_PATH);
  }
  if (process.execArgv.includes('--test') || process.env.NODE_TEST_CONTEXT) {
    return null;
  }
  return path.join(process.cwd(), '.vista-data', 'native-editorial.json');
}

export function getEditorialPersistenceStatus(): EditorialPersistenceStatus {
  const redisConfigured = isRedisRestConfigured();
  const localPath = getLocalStorePath();
  if (redisConfigured) {
    return {
      mode: 'redis_rest',
      durable: lastDurableSyncOk,
      durableAcrossRestarts: lastDurableSyncOk,
      durableAcrossInstances: lastDurableSyncOk,
      itemCount: items.size,
      lastSyncedAt: lastDurableSyncAt,
      lastError: lastDurableSyncError,
      note: lastDurableSyncOk
        ? 'Đã xác nhận lưu bền vững đa instance qua Upstash Redis REST.'
        : 'Đã cấu hình Redis REST nhưng chưa có ghi/đọc xác nhận thành công.',
    };
  }
  if (localPath) {
    return {
      mode: 'local_file_store',
      durable: lastDurableSyncOk,
      durableAcrossRestarts: lastDurableSyncOk,
      durableAcrossInstances: false,
      itemCount: items.size,
      lastSyncedAt: lastDurableSyncAt,
      lastError: lastDurableSyncError,
      note:
        'Lưu bền vững qua tệp JSON ghi nguyên tử (tmp+rename) trên máy chủ đơn instance. Để đồng bộ đa instance trên Vercel serverless cần UPSTASH_REDIS_REST_URL/TOKEN hoặc FIREBASE_CLIENT_EMAIL/PRIVATE_KEY.',
    };
  }
  return {
    mode: 'in_memory_only',
    durable: false,
    durableAcrossRestarts: false,
    durableAcrossInstances: false,
    itemCount: items.size,
    lastSyncedAt: lastDurableSyncAt,
    lastError: lastDurableSyncError,
    note: 'Chưa cấu hình kho lưu trữ bền vững (UPSTASH_REDIS_REST_URL/TOKEN hoặc tệp máy chủ) — dữ liệu RAM sẽ mất khi khởi động lại.',
  };
}

/**
 * Awaited durable write with explicit acknowledgement.
 * Never claims persistence succeeded when Redis rejects or RAM-only mode is active.
 */
export async function persistOriginalContentDurable(): Promise<EditorialPersistAck> {
  const snapshot = Array.from(items.values()).slice(0, MAX_ITEMS);

  if (isRedisRestConfigured()) {
    try {
      const ok = await persistDurableJson(
        DURABLE_STUDIO_NAMESPACE,
        snapshot,
        DURABLE_STUDIO_TTL_SEC,
      );
      lastDurableSyncOk = ok;
      lastDurableSyncError = ok ? null : 'redis_write_unconfirmed';
      if (ok) lastDurableSyncAt = new Date().toISOString();
      return {
        mode: 'redis_rest',
        persisted: ok,
        durableAcrossRestarts: ok,
        durableAcrossInstances: ok,
        ...(ok ? {} : { error: 'Redis REST did not acknowledge write (OK)' }),
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 120) : 'redis_write_error';
      lastDurableSyncOk = false;
      lastDurableSyncError = msg;
      return {
        mode: 'redis_rest',
        persisted: false,
        durableAcrossRestarts: false,
        durableAcrossInstances: false,
        error: msg,
      };
    }
  }

  const localPath = getLocalStorePath();
  if (localPath) {
    const payload = JSON.stringify(
      { schemaVersion: 1, savedAt: new Date().toISOString(), items: snapshot },
      null,
      2,
    );
    const writeTask = async (): Promise<EditorialPersistAck> => {
      try {
        const dir = path.dirname(localPath);
        await fs.mkdir(dir, { recursive: true });
        const unique = `${process.pid}.${Date.now()}.${crypto.randomBytes(6).toString('hex')}`;
        const tmpPath = `${localPath}.${unique}.tmp`;
        await fs.writeFile(tmpPath, payload, 'utf8');
        await fs.rename(tmpPath, localPath);
        lastDurableSyncOk = true;
        lastDurableSyncError = null;
        lastDurableSyncAt = new Date().toISOString();
        return {
          mode: 'local_file_store',
          persisted: true,
          durableAcrossRestarts: true,
          durableAcrossInstances: false,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message.slice(0, 120) : 'local_write_error';
        lastDurableSyncOk = false;
        lastDurableSyncError = msg;
        return {
          mode: 'local_file_store',
          persisted: false,
          durableAcrossRestarts: false,
          durableAcrossInstances: false,
          error: msg,
        };
      }
    };
    const next = localWriteQueue.then(writeTask, writeTask);
    localWriteQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  lastDurableSyncOk = false;
  lastDurableSyncError = 'no_durable_store_configured';
  return {
    mode: 'in_memory_only',
    persisted: false,
    durableAcrossRestarts: false,
    durableAcrossInstances: false,
    error: 'No durable store configured on this runtime.',
  };
}

function scheduleDurablePersist(): void {
  void persistOriginalContentDurable().catch(() => {
    lastDurableSyncOk = false;
  });
}

export async function hydrateOriginalContentFromDurableStore(force = false): Promise<boolean> {
  if (hydratedFromDurableOnce && !force) return lastDurableSyncOk;
  hydratedFromDurableOnce = true;

  if (isRedisRestConfigured()) {
    const loaded = await loadDurableJson<OriginalContentItem[]>(DURABLE_STUDIO_NAMESPACE);
    if (!Array.isArray(loaded)) {
      lastDurableSyncOk = false;
      return false;
    }
    if (force) items.clear();
    for (const raw of loaded.slice(0, MAX_ITEMS)) {
      if (raw && typeof raw.id === 'string' && typeof raw.titleVi === 'string') {
        items.set(raw.id, raw);
      }
    }
    lastDurableSyncOk = true;
    lastDurableSyncError = null;
    lastDurableSyncAt = new Date().toISOString();
    return true;
  }

  const localPath = getLocalStorePath();
  if (localPath) {
    try {
      const rawText = await fs.readFile(localPath, 'utf8');
      const parsed = JSON.parse(rawText) as
        | OriginalContentItem[]
        | { items?: OriginalContentItem[]; savedAt?: string };
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : null;
      if (!list) return false;
      if (force) items.clear();
      for (const raw of list.slice(0, MAX_ITEMS)) {
        if (raw && typeof raw.id === 'string' && typeof raw.titleVi === 'string') {
          items.set(raw.id, raw);
        }
      }
      lastDurableSyncOk = true;
      lastDurableSyncError = null;
      lastDurableSyncAt =
        !Array.isArray(parsed) && typeof parsed?.savedAt === 'string'
          ? parsed.savedAt
          : new Date().toISOString();
      return true;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        lastDurableSyncOk = false;
        lastDurableSyncError = null;
        return false;
      }
      lastDurableSyncOk = false;
      lastDurableSyncError = err instanceof Error ? err.message.slice(0, 120) : 'local_read_error';
      return false;
    }
  }

  return false;
}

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
      const rightsStatus: SourceRightsStatus | undefined =
        obj.rightsStatus && VALID_RIGHTS_STATUSES.has(obj.rightsStatus)
          ? obj.rightsStatus
          : undefined;
      const countryCode: EditorialCountryCode | undefined =
        obj.countryCode && VALID_COUNTRY_CODES.has(obj.countryCode)
          ? obj.countryCode
          : undefined;
      return {
        id: String(obj.id || `cit-${idx + 1}`).slice(0, 40),
        title: String(obj.title || obj.publisher || url).trim().slice(0, 160),
        publisher: String(obj.publisher || 'Nguồn tham chiếu').trim().slice(0, 80),
        url: url.slice(0, 500),
        accessedAt: String(obj.accessedAt || new Date().toISOString()).slice(0, 32),
        ...(obj.publishedAt ? { publishedAt: String(obj.publishedAt).trim().slice(0, 40) } : {}),
        ...(obj.author ? { author: String(obj.author).trim().slice(0, 100) } : {}),
        ...(countryCode ? { countryCode } : {}),
        ...(rightsStatus ? { rightsStatus } : {}),
      };
    })
    .filter((c): c is ContentCitation => c !== null);
}

function sanitizeSourceSnapshots(
  raw: unknown,
  fallbackCountry: EditorialCountryCode,
): NativeSourceSnapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 12)
    .map((s, idx): NativeSourceSnapshot | null => {
      const obj = s as Partial<NativeSourceSnapshot>;
      const url = String(obj.url || '').trim();
      if (!url || !isSafeExternalUrl(url)) return null;
      const rightsStatus: SourceRightsStatus =
        obj.rightsStatus && VALID_RIGHTS_STATUSES.has(obj.rightsStatus)
          ? obj.rightsStatus
          : 'pending_review';
      const countryCode: EditorialCountryCode =
        obj.countryCode && VALID_COUNTRY_CODES.has(obj.countryCode)
          ? obj.countryCode
          : fallbackCountry;
      let host = 'Nguồn tham chiếu';
      try {
        host = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        host = 'Nguồn tham chiếu';
      }
      return {
        id: String(obj.id || `src-${idx + 1}`).slice(0, 48),
        outlet: String(obj.outlet || host).trim().slice(0, 80),
        title: String(obj.title || '').trim().slice(0, 220),
        url: url.slice(0, 500),
        publishedAt: String(obj.publishedAt || '').trim().slice(0, 40),
        author: String(obj.author || '').trim().slice(0, 100),
        excerptWithinRights: String(obj.excerptWithinRights || '').trim().slice(0, 1200),
        rightsStatus,
        countryCode,
        retracted: Boolean(obj.retracted),
        ...(obj.correctionNote ? { correctionNote: String(obj.correctionNote).trim().slice(0, 300) } : {}),
      };
    })
    .filter((s): s is NativeSourceSnapshot => s !== null);
}

function sanitizeNativeEdition(raw: unknown): NativeEditionStructure | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<NativeEditionStructure>;
  const fv = obj.factVsOpinion || { verifiedFacts: [], commentary: [], projections: [] };
  const cleanArr = (arr: unknown, maxLen: number, maxItemLen: number): string[] =>
    Array.isArray(arr)
      ? arr
          .map((x) => String(x || '').trim().slice(0, maxItemLen))
          .filter(Boolean)
          .slice(0, maxLen)
      : [];
  return {
    lead: String(obj.lead || '').trim().slice(0, 600),
    keyPoints: cleanArr(obj.keyPoints, 8, 280),
    context: String(obj.context || '').trim().slice(0, 2500),
    readerImpact: String(obj.readerImpact || '').trim().slice(0, 1500),
    watchNext: String(obj.watchNext || '').trim().slice(0, 1200),
    factVsOpinion: {
      verifiedFacts: cleanArr(fv.verifiedFacts, 12, 320),
      commentary: cleanArr(fv.commentary, 8, 320),
      projections: cleanArr(fv.projections, 8, 320),
    },
  };
}

function sanitizeImageRights(raw: unknown, fallbackOgUrl: string): NativeImageRights {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<NativeImageRights>;
    const rawUrl = String(obj.url || fallbackOgUrl || '').trim();
    const safeUrl = rawUrl && isSafeExternalUrl(rawUrl) ? rawUrl.slice(0, 500) : '';
    const rightsKind: ImageRightsKind =
      obj.rightsKind && VALID_IMAGE_RIGHTS.has(obj.rightsKind)
        ? obj.rightsKind
        : safeUrl
          ? 'pending_review'
          : 'none';
    return {
      url: safeUrl,
      credit: String(obj.credit || '').trim().slice(0, 160),
      rightsKind,
    };
  }
  return {
    url: fallbackOgUrl,
    credit: '',
    rightsKind: fallbackOgUrl ? 'licensed' : 'none',
  };
}

function tokenizeNormalized(text: string): string[] {
  return normalizeRiskText(text)
    .replace(/[^a-z0-9\s\u0E00-\u0E7F]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function buildShingles(tokens: string[], k = 3): Set<string> {
  const set = new Set<string>();
  if (tokens.length < k) {
    for (const t of tokens) set.add(t);
    return set;
  }
  for (let i = 0; i <= tokens.length - k; i += 1) {
    const gram = tokens.slice(i, i + k).join(' ');
    set.add(gram);
  }
  // Thai has no spaces between words — add character 4-grams for accurate overlap/duplicate detection
  for (const t of tokens) {
    if (/[\u0E00-\u0E7F]{4,}/.test(t)) {
      for (let i = 0; i <= t.length - 4; i += 1) {
        set.add(t.slice(i, i + 4));
      }
    }
  }
  return set;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersect = 0;
  for (const item of a) {
    if (b.has(item)) intersect += 1;
  }
  const union = a.size + b.size - intersect;
  return union > 0 ? intersect / union : 0;
}

function extractNumbersForCheck(text: string): string[] {
  const cleaned = String(text || '').replace(/\bQ[1-4]\b/gi, ' ');
  const matches = cleaned.match(/\b\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?\s*%?|\b\d+(?:[.,]\d+)?%/g) || [];
  const normalized = new Set<string>();
  for (const m of matches) {
    const compact = m.replace(/\s+/g, '');
    // Ignore isolated single digits 0-9 (e.g., list numbering) unless percentage
    if (!compact.includes('%') && /^\d$/.test(compact)) continue;
    // Ignore years 1990-2035 unless explicitly compared elsewhere
    if (/^(19|20)\d{2}$/.test(compact)) continue;
    normalized.add(compact);
  }
  return Array.from(normalized);
}

function extractProperEntities(text: string): string[] {
  // Match multi-word capitalized sequences (proper names / orgs) inside prose, ignoring sentence starts
  const results = new Set<string>();
  const re = /(?:[^\.\!\?\n]\s+)([A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]+(?:\s+[A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]+)+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const entity = m[1].trim();
    const norm = normalizeRiskText(entity);
    if (entity.length >= 5 && norm !== 'vista24' && !norm.startsWith('ban tin')) {
      results.add(entity);
    }
  }
  return Array.from(results).slice(0, 12);
}

export function detectEditorialQcIssues(
  candidate: Partial<OriginalContentItem> & {
    id?: string;
    titleVi?: string;
    summaryVi?: string;
    bodyVi?: string;
    countryCode?: EditorialCountryCode;
    originKind?: OriginalContentItem['originKind'];
    citations?: ContentCitation[];
    sourceSnapshots?: NativeSourceSnapshot[];
    nativeEdition?: NativeEditionStructure;
    imageRights?: NativeImageRights;
    reviewerName?: string;
    aiRiskLevel?: 'low' | 'medium' | 'high';
    requiresHumanApproval?: boolean;
  },
  existingItems: OriginalContentItem[] = Array.from(items.values()),
): EditorialQcReport {
  const blockers: EditorialQcIssue[] = [];
  const warnings: EditorialQcIssue[] = [];
  const countryCode = normalizeCountryCode(candidate.countryCode);
  const citations = candidate.citations || [];
  const snapshots = candidate.sourceSnapshots || [];
  const draftText = [
    candidate.titleVi || '',
    candidate.summaryVi || '',
    candidate.bodyVi || '',
    candidate.nativeEdition?.lead || '',
    ...(candidate.nativeEdition?.keyPoints || []),
    candidate.nativeEdition?.context || '',
    candidate.nativeEdition?.readerImpact || '',
    candidate.nativeEdition?.watchNext || '',
    ...(candidate.nativeEdition?.factVsOpinion?.verifiedFacts || []),
  ]
    .join(' ')
    .trim();

  // 1. Citation presence check
  if (candidate.originKind !== 'sponsored' && citations.length === 0 && snapshots.length === 0) {
    blockers.push({
      code: 'missing_citation',
      severity: 'blocker',
      message: 'Cần ít nhất 1 nguồn/trích dẫn đã kiểm chứng trước khi xuất bản.',
    });
  }

  // 2. Source rights, cross-country isolation, retraction & dates
  const nowMs = Date.now();
  const maxFutureMs = nowMs + 24 * 60 * 60 * 1000;
  const staleThresholdMs = nowMs - 30 * 24 * 60 * 60 * 1000;
  let maxSourceSimilarity = 0;

  const draftShingles = buildShingles(tokenizeNormalized(`${candidate.summaryVi || ''} ${candidate.bodyVi || ''} ${candidate.nativeEdition?.lead || ''}`), 3);

  for (const snap of snapshots) {
    if (snap.countryCode && snap.countryCode !== countryCode) {
      blockers.push({
        code: 'cross_country_mismatch',
        severity: 'blocker',
        message: `Nguồn "${snap.outlet}" thuộc thị trường ${snap.countryCode}, không được gắn làm tin địa phương cho ${countryCode}.`,
        evidence: `${snap.countryCode} -> ${countryCode}`,
      });
    }
    if (snap.rightsStatus === 'paywalled_blocked') {
      blockers.push({
        code: 'paywalled_source',
        severity: 'blocker',
        message: `Nguồn "${snap.outlet}" đang nằm sau tường phí (paywall) — bị chặn khai thác nội dung.`,
        evidence: snap.url,
      });
    } else if (snap.rightsStatus === 'pending_review') {
      blockers.push({
        code: 'unverified_source_rights',
        severity: 'blocker',
        message: `Nguồn "${snap.outlet}" chưa xác minh quyền sử dụng — giữ ở bản nháp chờ rà soát.`,
        evidence: snap.url,
      });
    }
    if (snap.retracted) {
      blockers.push({
        code: 'retracted_source',
        severity: 'blocker',
        message: `Nguồn "${snap.outlet}" đã bị rút bài hoặc đính chính nghiêm trọng.`,
        evidence: snap.correctionNote || snap.title,
      });
    }
    if (snap.publishedAt) {
      const parsed = Date.parse(snap.publishedAt);
      if (Number.isNaN(parsed)) {
        blockers.push({
          code: 'invalid_source_date',
          severity: 'blocker',
          message: `Ngày xuất bản của nguồn "${snap.outlet}" không hợp lệ (${snap.publishedAt}).`,
        });
      } else if (parsed > maxFutureMs) {
        blockers.push({
          code: 'future_source_date',
          severity: 'blocker',
          message: `Ngày xuất bản của nguồn "${snap.outlet}" ở tương lai (${snap.publishedAt}).`,
        });
      } else if (parsed < staleThresholdMs) {
        warnings.push({
          code: 'stale_source',
          severity: 'warning',
          message: `Nguồn "${snap.outlet}" đã cũ hơn 30 ngày (${snap.publishedAt}).`,
        });
      }
    }

    if (snap.excerptWithinRights) {
      const srcShingles = buildShingles(tokenizeNormalized(`${snap.title} ${snap.excerptWithinRights}`), 3);
      const sim = jaccardSimilarity(draftShingles, srcShingles);
      if (sim > maxSourceSimilarity) maxSourceSimilarity = sim;
    }
  }

  // Also enforce country match on citations when tagged
  for (const cit of citations) {
    if (cit.countryCode && cit.countryCode !== countryCode) {
      blockers.push({
        code: 'cross_country_mismatch',
        severity: 'blocker',
        message: `Trích dẫn "${cit.publisher}" thuộc ${cit.countryCode}, không khớp quốc gia bản tin ${countryCode}.`,
      });
    }
    if (cit.rightsStatus === 'paywalled_blocked') {
      blockers.push({
        code: 'paywalled_source',
        severity: 'blocker',
        message: `Trích dẫn "${cit.publisher}" nằm sau tường phí (paywall).`,
      });
    }
  }

  // 3. Verbatim copy / plagiarism detection against source excerpt
  if (maxSourceSimilarity >= 0.72) {
    blockers.push({
      code: 'verbatim_copy',
      severity: 'blocker',
      message: `Mức trùng lặp với văn bản nguồn quá cao (${Math.round(maxSourceSimilarity * 100)}%). Cần biên tập lại theo giọng văn VISTA24.`,
      evidence: `${Math.round(maxSourceSimilarity * 100)}%`,
    });
  } else if (maxSourceSimilarity >= 0.45) {
    warnings.push({
      code: 'near_copy_warning',
      severity: 'warning',
      message: `Nội dung còn tương đồng khá cao với nguồn (${Math.round(maxSourceSimilarity * 100)}%). Nên diễn giải và bổ sung bối cảnh riêng.`,
      evidence: `${Math.round(maxSourceSimilarity * 100)}%`,
    });
  }

  // 4. Duplicate check against existing Content Studio items
  const candidateTitleNorm = normalizeRiskText(candidate.titleVi || '');
  const candidateTitleTokens = buildShingles(tokenizeNormalized(candidate.titleVi || ''), 2);
  const candidateUrls = new Set([
    ...snapshots.map((s) => s.url.toLowerCase()),
    ...citations.map((c) => c.url.toLowerCase()),
  ]);
  let maxInternalSimilarity = 0;
  for (const other of existingItems) {
    if (candidate.id && other.id === candidate.id) continue;
    if (other.stage === 'archived' || other.retracted) continue;
    // Never let a newer draft block an already-published article from being edited/corrected
    if (
      candidate.stage === 'published' &&
      other.stage !== 'published' &&
      other.stage !== 'approved' &&
      other.stage !== 'scheduled'
    ) {
      continue;
    }
    const otherTitleNorm = normalizeRiskText(other.titleVi);
    if (candidateTitleNorm && otherTitleNorm === candidateTitleNorm) {
      maxInternalSimilarity = 1;
      blockers.push({
        code: 'duplicate_content',
        severity: 'blocker',
        message: `Trùng tiêu đề với bản tin đã có: "${other.titleVi}".`,
        evidence: other.id,
      });
      break;
    }
    const otherTitleTokens = buildShingles(tokenizeNormalized(other.titleVi), 2);
    const titleSim = jaccardSimilarity(candidateTitleTokens, otherTitleTokens);
    if (titleSim > maxInternalSimilarity) maxInternalSimilarity = titleSim;
    const sharedUrl = [
      ...(other.sourceSnapshots || []).map((s) => s.url.toLowerCase()),
      ...(other.citations || []).map((c) => c.url.toLowerCase()),
    ].find((u) => candidateUrls.has(u));
    if (titleSim >= 0.72 || (sharedUrl && titleSim >= 0.4)) {
      blockers.push({
        code: 'duplicate_content',
        severity: 'blocker',
        message: `Phát hiện bản tin trùng lặp nguồn/nội dung với "${other.titleVi}".`,
        evidence: sharedUrl || other.id,
      });
      break;
    }
  }

  // 5. Numeric & proper-entity grounding check against source snapshots (when snapshots exist)
  if (snapshots.length > 0) {
    const sourceCorpus = snapshots
      .map((s) => `${s.title} ${s.excerptWithinRights} ${s.outlet} ${s.author} ${s.publishedAt}`)
      .join(' ');
    const sourceCorpusLower = normalizeRiskText(sourceCorpus);
    const sourceNumbers = new Set(extractNumbersForCheck(sourceCorpus));
    const draftNumbers = extractNumbersForCheck(
      [
        candidate.titleVi || '',
        candidate.summaryVi || '',
        candidate.nativeEdition?.lead || '',
        ...(candidate.nativeEdition?.factVsOpinion?.verifiedFacts || []),
      ].join(' '),
    );
    const unverifiedNums = draftNumbers.filter((n) => !sourceNumbers.has(n));
    if (unverifiedNums.length > 0) {
      warnings.push({
        code: 'unverified_number',
        severity: 'warning',
        message: `Số liệu chưa thấy khớp trong dữ liệu nguồn: ${unverifiedNums.slice(0, 5).join(', ')}. Cần biên tập viên đối chiếu trước khi duyệt.`,
        evidence: unverifiedNums.slice(0, 5).join(', '),
      });
    }

    const draftEntities = extractProperEntities(
      `${candidate.summaryVi || ''} ${candidate.nativeEdition?.lead || ''} ${candidate.bodyVi || ''}`,
    );
    const unverifiedEntities = draftEntities.filter(
      (e) => !sourceCorpusLower.includes(normalizeRiskText(e)),
    );
    if (unverifiedEntities.length > 0) {
      warnings.push({
        code: 'unverified_entity',
        severity: 'warning',
        message: `Tên riêng/đơn vị chưa xuất hiện trong nguồn: ${unverifiedEntities.slice(0, 4).join(', ')}.`,
        evidence: unverifiedEntities.slice(0, 4).join(', '),
      });
    }
  }

  // 6. Image rights check (never copy unverified press images)
  if (candidate.imageRights?.url && candidate.imageRights.rightsKind === 'pending_review') {
    blockers.push({
      code: 'unverified_image_rights',
      severity: 'blocker',
      message: 'Ảnh minh họa chưa xác minh bản quyền. Chỉ dùng ảnh gốc, ảnh có phép hoặc ảnh minh họa AI đã gắn nhãn.',
      evidence: candidate.imageRights.url,
    });
  }

  // 7. Native edition completeness reminder
  if (candidate.nativeEdition) {
    const ne = candidate.nativeEdition;
    if (!ne.lead || ne.keyPoints.length === 0 || !ne.readerImpact) {
      warnings.push({
        code: 'missing_native_sections',
        severity: 'warning',
        message: 'Bản tin VISTA24 nên có đủ mở đầu, các điểm đáng chú ý và tác động đến người dân.',
      });
    }
  }

  // 8. High-risk / sensitive topic human reviewer check
  if (
    (candidate.aiRiskLevel === 'high' || candidate.requiresHumanApproval) &&
    !String(candidate.reviewerName || '').trim()
  ) {
    warnings.push({
      code: 'missing_human_reviewer',
      severity: 'warning',
      message: 'Chủ đề nhạy cảm hoặc có hỗ trợ AI bắt buộc phải có biên tập viên duyệt xác nhận.',
    });
  }

  // Silence unused var warning for draftText if needed
  void draftText;

  const status: EditorialQcReport['status'] =
    blockers.length > 0 ? 'blocked' : warnings.length > 0 ? 'warn' : 'pass';

  return {
    checkedAt: new Date().toISOString(),
    status,
    maxSourceSimilarity: Number(maxSourceSimilarity.toFixed(3)),
    maxInternalSimilarity: Number(maxInternalSimilarity.toFixed(3)),
    blockers,
    warnings,
  };
}

export function listOriginalContent(opts?: {
  publishedOnly?: boolean;
  stage?: string;
  contentType?: string;
  countryCode?: string;
  language?: string;
}): OriginalContentItem[] {
  let list = Array.from(items.values());
  if (opts?.publishedOnly) {
    list = list.filter((it) => it.stage === 'published' && !it.retracted);
  }
  if (opts?.stage && VALID_STAGES.has(opts.stage)) {
    list = list.filter((it) => it.stage === opts.stage);
  }
  if (opts?.contentType && VALID_TYPES.has(opts.contentType)) {
    list = list.filter((it) => it.contentType === opts.contentType);
  }
  if (opts?.countryCode) {
    const cc = String(opts.countryCode).trim().toUpperCase();
    if (cc === 'VN' || cc === 'TH' || cc === 'ID') {
      list = list.filter((it) => (it.countryCode || 'VN') === cc);
    }
  }
  if (opts?.language) {
    const lg = String(opts.language).trim().toLowerCase();
    if (lg === 'vi' || lg === 'th' || lg === 'id' || lg === 'en') {
      list = list.filter((it) => (it.language || COUNTRY_DEFAULT_LANGUAGE[it.countryCode || 'VN']) === lg);
    }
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

  const countryCode = normalizeCountryCode(input.countryCode);
  const language: EditorialLanguageCode =
    input.language && VALID_LANGUAGE_CODES.has(input.language)
      ? input.language
      : COUNTRY_DEFAULT_LANGUAGE[countryCode];
  const locality = String(input.locality || '').trim().slice(0, 100);
  const byline =
    String(input.byline || '').trim().slice(0, 100) || DEFAULT_BYLINE_BY_COUNTRY[countryCode];
  const citations = sanitizeCitations(input.citations);
  const sourceSnapshots = sanitizeSourceSnapshots(input.sourceSnapshots, countryCode);
  const nativeEdition = sanitizeNativeEdition(input.nativeEdition);
  const imageRights = sanitizeImageRights(input.imageRights, ogImageUrl);
  const risk = assessEditorialAiRisk({
    titleVi,
    summaryVi: input.summaryVi,
    category: input.category,
    aiAssisted: Boolean(input.aiAssisted),
    originKind,
    citationsCount: citations.length + sourceSnapshots.length,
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
    authorName: String(input.authorName || actor.name || byline).trim().slice(0, 100),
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
    ogImageUrl: imageRights.url || ogImageUrl,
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
        summaryVi: String(input.summaryVi || '').trim().slice(0, 300),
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
          { label: 'Phân biệt rõ dữ kiện thực tế, nhận định và dự báo', checked: false },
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
    countryCode,
    language,
    locality,
    byline,
    ...(nativeEdition ? { nativeEdition } : {}),
    sourceSnapshots,
    imageRights,
    createdAt: now,
    updatedAt: now,
  };
  item.qcReport = detectEditorialQcIssues(item);
  items.set(id, item);
  scheduleDurablePersist();
  return { ok: true, item };
}

export function updateOriginalContent(
  id: string,
  patch: Partial<OriginalContentItem> & { revisionNote?: string },
  actor: {
    uid: string;
    name: string;
    role: string;
    countryScope?: 'ALL' | EditorialCountryCode | EditorialCountryCode[];
  },
): { ok: boolean; error?: string; item?: OriginalContentItem; qcReport?: EditorialQcReport } {
  const existing = items.get(id);
  if (!existing) return { ok: false, error: 'Không tìm thấy bài viết Content Studio.' };

  const existingCountry = existing.countryCode || 'VN';
  if (!canActorAccessCountry(actor, existingCountry)) {
    return { ok: false, error: `Bạn không có quyền biên tập thị trường ${existingCountry}.` };
  }

  const nextCountry =
    patch.countryCode !== undefined ? normalizeCountryCode(patch.countryCode) : existingCountry;
  if (!canActorAccessCountry(actor, nextCountry)) {
    return { ok: false, error: `Bạn không có quyền chuyển bài sang thị trường ${nextCountry}.` };
  }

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
    nextStage = patch.stage;
  }

  const now = new Date().toISOString();
  const nextTitleVi = patch.titleVi !== undefined ? String(patch.titleVi).trim().slice(0, 220) : existing.titleVi;
  const nextOg = patch.ogImageUrl !== undefined ? String(patch.ogImageUrl).trim() : existing.ogImageUrl;
  const nextCitations = patch.citations !== undefined ? sanitizeCitations(patch.citations) : existing.citations;
  const nextSourceSnapshots =
    patch.sourceSnapshots !== undefined
      ? sanitizeSourceSnapshots(patch.sourceSnapshots, nextCountry)
      : existing.sourceSnapshots || [];
  const nextNativeEdition =
    patch.nativeEdition !== undefined
      ? sanitizeNativeEdition(patch.nativeEdition)
      : existing.nativeEdition;
  const nextImageRights =
    patch.imageRights !== undefined
      ? sanitizeImageRights(patch.imageRights, nextOg)
      : existing.imageRights || sanitizeImageRights(undefined, nextOg);
  const nextAiAssisted = patch.aiAssisted !== undefined ? Boolean(patch.aiAssisted) : existing.aiAssisted;
  const nextOriginKind: OriginalContentItem['originKind'] =
    patch.originKind === 'original' ||
    patch.originKind === 'aggregated_synthesis' ||
    patch.originKind === 'sponsored'
      ? patch.originKind
      : existing.originKind;

  const risk = assessEditorialAiRisk({
    titleVi: nextTitleVi.length >= 4 ? nextTitleVi : existing.titleVi,
    summaryVi: patch.summaryVi !== undefined ? String(patch.summaryVi) : existing.summaryVi,
    category: patch.category !== undefined ? String(patch.category) : existing.category,
    aiAssisted: nextAiAssisted,
    originKind: nextOriginKind,
    citationsCount: nextCitations.length + nextSourceSnapshots.length,
  });

  const resolvedReviewer =
    patch.reviewerName !== undefined
      ? String(patch.reviewerName).trim().slice(0, 100)
      : nextStage === 'approved' || nextStage === 'published'
        ? actor.name
        : existing.reviewerName;

  const nextLanguage: EditorialLanguageCode =
    patch.language && VALID_LANGUAGE_CODES.has(patch.language)
      ? patch.language
      : existing.language || COUNTRY_DEFAULT_LANGUAGE[nextCountry];

  const updated: OriginalContentItem = {
    ...existing,
    slug: patch.slug ? slugify(patch.slug) : existing.slug,
    contentType:
      patch.contentType && VALID_TYPES.has(patch.contentType)
        ? patch.contentType
        : existing.contentType,
    originKind: nextOriginKind,
    stage: nextStage,
    titleVi: nextTitleVi.length >= 4 ? nextTitleVi : existing.titleVi,
    titleEn: patch.titleEn !== undefined ? String(patch.titleEn).trim().slice(0, 220) : existing.titleEn,
    summaryVi: patch.summaryVi !== undefined ? String(patch.summaryVi).trim().slice(0, 600) : existing.summaryVi,
    summaryEn: patch.summaryEn !== undefined ? String(patch.summaryEn).trim().slice(0, 600) : existing.summaryEn,
    bodyVi: patch.bodyVi !== undefined ? String(patch.bodyVi).trim().slice(0, 40000) : existing.bodyVi,
    bodyEn: patch.bodyEn !== undefined ? String(patch.bodyEn).trim().slice(0, 40000) : existing.bodyEn,
    category: patch.category !== undefined ? String(patch.category).trim().slice(0, 40) : existing.category,
    reviewerName: resolvedReviewer,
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
    ogImageUrl:
      nextImageRights.url ||
      (nextOg && isSafeExternalUrl(nextOg) ? nextOg.slice(0, 500) : nextOg === '' ? '' : existing.ogImageUrl),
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
        summaryVi:
          (patch.summaryVi !== undefined ? String(patch.summaryVi).trim() : existing.summaryVi).slice(0, 300),
        ...(patch.correctionNotice ? { correctionNotice: String(patch.correctionNotice).trim().slice(0, 200) } : {}),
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
    ...risk,
    countryCode: nextCountry,
    language: nextLanguage,
    locality: patch.locality !== undefined ? String(patch.locality).trim().slice(0, 100) : existing.locality || '',
    byline:
      patch.byline !== undefined
        ? String(patch.byline).trim().slice(0, 100) || DEFAULT_BYLINE_BY_COUNTRY[nextCountry]
        : existing.byline || DEFAULT_BYLINE_BY_COUNTRY[nextCountry],
    ...(nextNativeEdition ? { nativeEdition: nextNativeEdition } : {}),
    sourceSnapshots: nextSourceSnapshots,
    imageRights: nextImageRights,
    updatedAt: now,
  };

  const qcReport = detectEditorialQcIssues(updated);
  updated.qcReport = qcReport;

  // Enforce controlled revisions for already-published articles:
  // core content edits must either carry a correction notice or return to editorial_review.
  const coreContentChanged =
    (patch.titleVi !== undefined && nextTitleVi !== existing.titleVi) ||
    (patch.summaryVi !== undefined && String(patch.summaryVi).trim() !== existing.summaryVi) ||
    (patch.bodyVi !== undefined && String(patch.bodyVi).trim() !== existing.bodyVi) ||
    (patch.nativeEdition !== undefined &&
      JSON.stringify(nextNativeEdition) !== JSON.stringify(existing.nativeEdition));
  const hasCorrectionNotice =
    patch.correctionNotice !== undefined && String(patch.correctionNotice).trim().length >= 8;
  const returningToReview =
    nextStage === 'editorial_review' || nextStage === 'draft' || nextStage === 'fact_check';

  if (
    existing.stage === 'published' &&
    patch.retracted !== true &&
    coreContentChanged &&
    !hasCorrectionNotice &&
    !returningToReview
  ) {
    return {
      ok: false,
      error:
        'Bài đã xuất bản không được sửa nội dung âm thầm. Hãy thêm thông báo đính chính (tối thiểu 8 ký tự) hoặc chuyển trạng thái về editorial_review để duyệt lại.',
      qcReport,
    };
  }

  // Fail closed when transitioning to published with any QC blocker or retracted status.
  // Never block issuing a correction notice or retracting an already-published piece.
  const isExplicitPublish = patch.stage === 'published' && patch.retracted !== true;
  const isTransitioningToPublish = nextStage === 'published' && existing.stage !== 'published';
  if (isExplicitPublish && updated.retracted) {
    return {
      ok: false,
      error: 'Bài viết đã bị thu hồi (retracted), không thể xuất bản lại.',
      qcReport,
    };
  }
  if (isTransitioningToPublish) {
    if (qcReport.blockers.length > 0) {
      return {
        ok: false,
        error: qcReport.blockers[0].message,
        qcReport,
      };
    }
    if (updated.aiRiskLevel === 'high' && !updated.reviewerName.trim()) {
      return {
        ok: false,
        error: 'Chủ đề nhạy cảm/rủi ro cao cần biên tập viên xác nhận trước khi xuất bản.',
        qcReport,
      };
    }
  }

  items.set(id, updated);
  scheduleDurablePersist();
  return { ok: true, item: updated, qcReport };
}

export interface DraftFromSourcesInput {
  countryCode?: EditorialCountryCode;
  language?: EditorialLanguageCode;
  locality?: string;
  category?: string;
  contentType?: OriginalContentType;
  headlineOverride?: string;
  sources: Partial<NativeSourceSnapshot>[];
}

/**
 * Deterministic, strictly grounded draft generator.
 * - Reuses verified source facts (never invents numbers, dates, quotes, or claims).
 * - Rejects cross-country mixing (never translates VN news into TH/ID local news).
 * - Always creates stage: 'draft' — never auto-publishes.
 */
export function draftNativeEditionFromSources(
  input: DraftFromSourcesInput,
  actor: {
    uid: string;
    name: string;
    role: string;
    countryScope?: 'ALL' | EditorialCountryCode | EditorialCountryCode[];
  },
): { ok: boolean; error?: string; item?: OriginalContentItem; qcReport?: EditorialQcReport } {
  const countryCode = normalizeCountryCode(input.countryCode);
  if (!canActorAccessCountry(actor, countryCode)) {
    return { ok: false, error: `Bạn không có quyền khởi tạo bản tin cho thị trường ${countryCode}.` };
  }
  const snapshots = sanitizeSourceSnapshots(input.sources, countryCode);
  if (snapshots.length === 0) {
    return { ok: false, error: 'Cần ít nhất 1 nguồn hợp lệ (URL https/http) để tạo bản nháp.' };
  }

  // Block cross-country source mixing immediately
  const mismatch = snapshots.find((s) => s.countryCode !== countryCode);
  if (mismatch) {
    return {
      ok: false,
      error: `Không được dùng nguồn thuộc ${mismatch.countryCode} ("${mismatch.outlet}") để biên tập thành tin địa phương cho ${countryCode}.`,
    };
  }

  const language: EditorialLanguageCode =
    input.language && VALID_LANGUAGE_CODES.has(input.language)
      ? input.language
      : COUNTRY_DEFAULT_LANGUAGE[countryCode];
  const byline = DEFAULT_BYLINE_BY_COUNTRY[countryCode];
  const primary = snapshots[0];
  const outlets = Array.from(new Set(snapshots.map((s) => s.outlet))).join(', ');
  const locality = String(input.locality || '').trim().slice(0, 100);

  const verifiedFacts = snapshots.map((s) => {
    const datePart = s.publishedAt ? ` (${s.publishedAt.slice(0, 10)})` : '';
    const factText = s.title || s.excerptWithinRights.slice(0, 180);
    return `Theo ${s.outlet}${datePart}: ${factText}`.slice(0, 320);
  });

  const lead =
    countryCode === 'TH'
      ? `สรุปข้อมูลจาก ${outlets}${locality ? ` (${locality})` : ''}: ${primary.title}. รอการตรวจสอบและเรียบเรียงเพิ่มเติมโดยกองบรรณาธิการ VISTA24.`
      : countryCode === 'ID'
        ? `Ringkasan fakta dari ${outlets}${locality ? ` (${locality})` : ''}: ${primary.title}. Menunggu verifikasi dan penyuntingan akhir oleh Redaksi VISTA24.`
        : `Ghi nhận từ ${outlets}${locality ? ` tại ${locality}` : ''}: ${primary.title}. Đây là bản nháp tổng hợp dữ kiện gốc, cần biên tập viên VISTA24 diễn giải lại và kiểm chứng trước khi xuất bản.`;

  const keyPoints = verifiedFacts.slice(0, 5);
  const contextNote =
    countryCode === 'VN'
      ? `[Chờ biên tập] Bổ sung bối cảnh sự kiện từ ${outlets} và đối chiếu thêm nguồn chính thống trước khi duyệt.`
      : countryCode === 'TH'
        ? `[Draft] Add verified local Thailand context from ${outlets}.`
        : `[Draf] Tambahkan konteks lokal Indonesia yang terverifikasi dari ${outlets}.`;
  const readerImpactNote =
    countryCode === 'VN'
      ? `[Chờ biên tập] Nêu rõ tác động trực tiếp đến người dân/doanh nghiệp${locality ? ` tại ${locality}` : ''} dựa trên dữ kiện đã xác minh.`
      : countryCode === 'TH'
        ? `[Draft] Describe direct impact on local readers${locality ? ` in ${locality}` : ''}.`
        : `[Draf] Jelaskan dampak langsung bagi masyarakat${locality ? ` di ${locality}` : ''}.`;
  const watchNextNote =
    countryCode === 'VN'
      ? '[Chờ biên tập] Theo dõi thông báo tiếp theo từ cơ quan chức năng hoặc nguồn báo gốc.'
      : countryCode === 'TH'
        ? '[Draft] Monitor official follow-up announcements.'
        : '[Draf] Pantau perkembangan resmi berikutnya.';

  const draftTitle =
    String(input.headlineOverride || '').trim().slice(0, 220) ||
    `[Bản nháp] ${primary.title}`.slice(0, 220);

  const citations: ContentCitation[] = snapshots.map((s, idx) => ({
    id: `cit-${idx + 1}`,
    title: s.title || s.outlet,
    publisher: s.outlet,
    url: s.url,
    accessedAt: new Date().toISOString(),
    publishedAt: s.publishedAt || undefined,
    author: s.author || undefined,
    countryCode: s.countryCode,
    rightsStatus: s.rightsStatus,
  }));

  const bodyLines = [
    lead,
    '',
    'Điểm đáng chú ý (dữ kiện từ nguồn):',
    ...keyPoints.map((p) => `- ${p}`),
    '',
    `Bối cảnh: ${contextNote}`,
    `Tác động: ${readerImpactNote}`,
    `Cần theo dõi: ${watchNextNote}`,
  ];

  const created = createOriginalContent(
    {
      titleVi: draftTitle,
      summaryVi: lead.slice(0, 600),
      bodyVi: bodyLines.join('\n'),
      contentType: input.contentType || 'daily_briefing',
      originKind: 'aggregated_synthesis',
      stage: 'draft', // NEVER auto-publish!
      category: input.category || 'thoi-su',
      authorName: byline,
      byline,
      countryCode,
      language,
      locality,
      aiAssisted: false,
      citations,
      sourceSnapshots: snapshots,
      nativeEdition: {
        lead,
        keyPoints,
        context: contextNote,
        readerImpact: readerImpactNote,
        watchNext: watchNextNote,
        factVsOpinion: {
          verifiedFacts,
          commentary: [],
          projections: [],
        },
      },
      imageRights: { url: '', credit: '', rightsKind: 'none' },
    },
    actor,
  );
  if (!created.ok || !created.item) return created;
  return { ok: true, item: created.item, qcReport: created.item.qcReport };
}

export interface AiDraftResponsePayload {
  headline: string;
  lead: string;
  keyPoints: string[];
  context: string;
  readerImpact: string;
  watchNext: string;
  verifiedFacts: string[];
  commentary: string[];
  projections: string[];
  bodyParagraphs: string[];
}

const AI_DISCLOSURE_BY_COUNTRY: Record<EditorialCountryCode, string> = {
  VN: 'Bản tin do VISTA24 biên tập với sự hỗ trợ rút dữ kiện từ AI, bắt buộc rà soát và duyệt thủ công trước khi xuất bản.',
  TH: 'เรียบเรียงโดยกองบรรณาธิการ VISTA24 โดยมี AI ช่วยสกัดข้อเท็จจริงจากแหล่งข่าวที่ยืนยันแล้ว และต้องผ่านการตรวจทานก่อนเผยแพร่',
  ID: 'Disusun oleh Redaksi VISTA24 dengan bantuan AI untuk merangkum fakta dari sumber terverifikasi dan wajib melalui peninjauan editor sebelum diterbitkan.',
};

/**
 * Real server-side AI native editorial drafter via unified Gemini gateway (`store: false`).
 * - Strictly grounded in verified same-country source snapshots.
 * - Never fabricates missing provider responses (fails honestly with NO_PROVIDER).
 * - Always creates `stage: 'draft'` — never auto-publishes.
 */
export async function draftNativeEditionWithAi(
  input: DraftFromSourcesInput,
  actor: {
    uid: string;
    name: string;
    role: string;
    countryScope?: 'ALL' | EditorialCountryCode | EditorialCountryCode[];
  },
): Promise<{
  ok: boolean;
  error?: string;
  errorCode?: string;
  status?: number;
  engine?: string;
  provider?: string;
  item?: OriginalContentItem;
  qcReport?: EditorialQcReport;
  persistence?: EditorialPersistAck;
}> {
  const countryCode = normalizeCountryCode(input.countryCode);
  if (!canActorAccessCountry(actor, countryCode)) {
    return {
      ok: false,
      status: 403,
      error: `Bạn không có quyền khởi tạo bản tin AI cho thị trường ${countryCode}.`,
    };
  }
  const snapshots = sanitizeSourceSnapshots(input.sources, countryCode);
  if (snapshots.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Cần ít nhất 1 nguồn hợp lệ (URL https/http) để tạo bản nháp AI.',
    };
  }
  const mismatch = snapshots.find((s) => s.countryCode !== countryCode);
  if (mismatch) {
    return {
      ok: false,
      status: 400,
      error: `Không được dùng nguồn thuộc ${mismatch.countryCode} ("${mismatch.outlet}") để biên tập thành tin ${countryCode}.`,
    };
  }
  const blockedSource = snapshots.find(
    (s) => s.rightsStatus === 'paywalled_blocked' || s.rightsStatus === 'pending_review',
  );
  if (blockedSource) {
    return {
      ok: false,
      status: 400,
      error: `Nguồn "${blockedSource.outlet}" chưa xác minh quyền sử dụng (${blockedSource.rightsStatus}), không thể đưa vào AI biên tập.`,
    };
  }

  const language: EditorialLanguageCode = COUNTRY_DEFAULT_LANGUAGE[countryCode];
  const byline = DEFAULT_BYLINE_BY_COUNTRY[countryCode];
  const locality = String(input.locality || '').trim().slice(0, 100);
  const langInstruction =
    countryCode === 'TH'
      ? 'Write ALL JSON string values strictly in natural, fluent Thai (ภาษาไทย). Zero Vietnamese, zero English filler.'
      : countryCode === 'ID'
        ? 'Write ALL JSON string values strictly in natural, journalistic Bahasa Indonesia. Zero Vietnamese, zero English filler.'
        : 'Write ALL JSON string values strictly in natural, journalistic Vietnamese (Tiếng Việt). Zero English filler.';

  const systemInstruction = [
    `You are the senior desk editor for ${byline} (${countryCode}).`,
    langInstruction,
    'TASK: Synthesize ONLY verified facts from the provided source snapshots into an independent, original news briefing.',
    'STRICT RULES:',
    '1. NEVER copy sentences verbatim or merely swap synonyms — restructure and rewrite cleanly with original journalistic framing.',
    '2. NEVER invent numbers, percentages, dates, quotes, officials, or unstated claims. If a detail is not in the sources, omit it.',
    '3. Separate verified facts from editorial context/commentary and projections.',
    '4. Attribute facts naturally to the outlet names provided.',
    '5. Return STRICT JSON only with keys: headline (string, <= 120 chars), lead (string, 1-2 sentences), keyPoints (array of 3-5 concise strings), context (string, 2-3 sentences), readerImpact (string, 2 sentences), watchNext (string, 1-2 sentences), verifiedFacts (array of 2-5 strings citing outlet name), commentary (array of 0-2 strings), projections (array of 0-2 strings), bodyParagraphs (array of 2-3 short original paragraphs).',
  ].join('\n');

  const sourcePacket = snapshots
    .map(
      (s, i) =>
        `Source ${i + 1}:\n- Outlet: ${s.outlet}\n- Date: ${s.publishedAt || 'unspecified'}\n- Author: ${s.author || 'unspecified'}\n- URL: ${s.url}\n- Headline: ${s.title}\n- Excerpt: ${s.excerptWithinRights}`,
    )
    .join('\n\n');

  const aiRes = await runAiGatewayJson<AiDraftResponsePayload>({
    route: '/api/content-studio/ai-draft',
    userId: actor.uid,
    systemInstruction,
    untrustedLabel: 'VERIFIED_RSS_SOURCES',
    untrustedData: `Country: ${countryCode}\nLocality: ${locality || 'National'}\n\n${sourcePacket}`,
    modelTier: 'fast',
    maxInputChars: 8000,
    maxOutputChars: 10000,
    cacheTtlMs: 5 * 60 * 1000,
    timeoutMs: 22000,
  });

  if (!aiRes.ok || !aiRes.data || !aiRes.data.headline || !aiRes.data.lead) {
    return {
      ok: false,
      status: aiRes.errorCode === 'NO_PROVIDER' ? 503 : aiRes.errorCode === 'QUOTA_EXCEEDED' ? 429 : 502,
      errorCode: aiRes.errorCode || 'PROVIDER_ERROR',
      error:
        aiRes.errorMessage ||
        'Không thể tạo bản nháp AI lúc này. Kiểm tra cấu hình GEMINI_API_KEY phía máy chủ.',
    };
  }

  const d = aiRes.data;
  const cleanStr = (v: unknown, max: number) => String(v || '').trim().slice(0, max);
  const cleanList = (v: unknown, maxItems: number, maxLen: number) =>
    Array.isArray(v)
      ? v.map((x) => cleanStr(x, maxLen)).filter(Boolean).slice(0, maxItems)
      : [];

  const headline = cleanStr(input.headlineOverride || d.headline, 220);
  const lead = cleanStr(d.lead, 600);
  const keyPoints = cleanList(d.keyPoints, 6, 280);
  const context = cleanStr(d.context, 2500);
  const readerImpact = cleanStr(d.readerImpact, 1500);
  const watchNext = cleanStr(d.watchNext, 1200);
  const verifiedFacts = cleanList(d.verifiedFacts, 10, 320);
  const commentary = cleanList(d.commentary, 6, 320);
  const projections = cleanList(d.projections, 6, 320);
  const bodyParagraphs = cleanList(d.bodyParagraphs, 6, 1200);

  const citations: ContentCitation[] = snapshots.map((s, idx) => ({
    id: `cit-${idx + 1}`,
    title: s.title || s.outlet,
    publisher: s.outlet,
    url: s.url,
    accessedAt: new Date().toISOString(),
    publishedAt: s.publishedAt || undefined,
    author: s.author || undefined,
    countryCode: s.countryCode,
    rightsStatus: s.rightsStatus,
  }));

  const bodyVi = (
    bodyParagraphs.length > 0 ? bodyParagraphs : [lead, context, readerImpact, watchNext]
  )
    .filter(Boolean)
    .join('\n\n');

  const created = createOriginalContent(
    {
      titleVi: headline,
      summaryVi: lead,
      bodyVi,
      contentType: input.contentType || 'daily_briefing',
      originKind: 'aggregated_synthesis',
      stage: 'draft', // NEVER auto-publish!
      category: input.category || 'thoi-su',
      authorName: byline,
      byline,
      countryCode,
      language,
      locality,
      aiAssisted: true,
      aiDisclosureVi: AI_DISCLOSURE_BY_COUNTRY[countryCode],
      aiDisclosureEn:
        'Edited by VISTA24 with AI fact-extraction assistance from verified sources; mandatory editorial review before publication.',
      citations,
      sourceSnapshots: snapshots,
      nativeEdition: {
        lead,
        keyPoints,
        context,
        readerImpact,
        watchNext,
        factVsOpinion: { verifiedFacts, commentary, projections },
      },
      imageRights: { url: '', credit: '', rightsKind: 'none' },
    },
    actor,
  );
  if (!created.ok || !created.item) return created;
  const persistence = await persistOriginalContentDurable();
  return {
    ok: true,
    engine: aiRes.engine,
    provider: aiRes.provider,
    item: created.item,
    qcReport: created.item.qcReport,
    persistence,
  };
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
  const deleted = items.delete(id);
  if (deleted) scheduleDurablePersist();
  return deleted;
}

export function resetOriginalContentForTests(): void {
  items.clear();
  hydratedFromDurableOnce = false;
  lastDurableSyncAt = null;
  lastDurableSyncOk = false;
  lastDurableSyncError = null;
}
