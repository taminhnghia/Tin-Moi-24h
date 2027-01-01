import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  FilePlus2,
  Globe2,
  History,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Monitor,
  Newspaper,
  RefreshCw,
  Save,
  SearchCheck,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Lang, UserProfile } from '../types';
import { CATEGORIES } from '../types';
import { auth } from '../lib/firebase';
import { MARKET_CONFIGS } from '../lib/market';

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

interface Citation {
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

interface SourceSnapshot {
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

interface NativeEdition {
  lead: string;
  keyPoints: string[];
  context: string;
  readerImpact: string;
  watchNext: string;
  factVsOpinion: {
    verifiedFacts: string[];
    commentary: string[];
    projections: string[];
  };
}

interface QcIssue {
  code: string;
  severity: 'blocker' | 'warning';
  message: string;
  evidence?: string;
}

interface QcReport {
  checkedAt: string;
  status: 'pass' | 'warn' | 'blocked';
  maxSourceSimilarity: number;
  maxInternalSimilarity: number;
  blockers: QcIssue[];
  warnings: QcIssue[];
}

interface PersistenceInfo {
  mode: 'redis_rest' | 'local_file_store' | 'in_memory_only';
  durable?: boolean;
  persisted?: boolean;
  durableAcrossRestarts?: boolean;
  durableAcrossInstances?: boolean;
  itemCount?: number;
  lastSyncedAt?: string | null;
  note?: string;
  error?: string;
}

interface RegionalFeedCluster {
  clusterId: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  headline: string;
  latestPublishedAt: string;
  sourceCount: number;
  outlets: string[];
  articles: {
    id: string;
    outlet: string;
    title: string;
    url: string;
    publishedAt: string;
    author: string;
    excerptWithinRights: string;
    rightsStatus: SourceRightsStatus;
    countryCode: EditorialCountryCode;
    scope: 'national' | 'local';
    locality: string;
    category: string;
  }[];
}

interface DuplicateCheckResult {
  hasDuplicate: boolean;
  studioMatches: { id: string; title: string; stage: string; similarity: number; sharedUrl: string | null }[];
  clusterMatches: { clusterId: string; headline: string; outlets: string[]; locality: string; similarity: number }[];
}

interface StudioItem {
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
  authorName: string;
  reviewerName: string;
  citations: Citation[];
  aiAssisted: boolean;
  aiDisclosureVi: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  correctionNotice: string;
  retracted?: boolean;
  retractionReason?: string;
  countryCode?: EditorialCountryCode;
  language?: EditorialLanguageCode;
  locality?: string;
  byline?: string;
  nativeEdition?: NativeEdition;
  sourceSnapshots?: SourceSnapshot[];
  imageRights?: { url: string; credit: string; rightsKind: ImageRightsKind };
  qcReport?: QcReport;
  revisions: {
    version: number;
    actor: string;
    note: string;
    stage: string;
    titleVi?: string;
    correctionNotice?: string;
    updatedAt: string;
  }[];
  updatedAt: string;
}

const CONTENT_TYPES: { id: OriginalContentType; vi: string; en: string }[] = [
  { id: 'daily_briefing', vi: 'Điểm tin ngày', en: 'Daily Briefing' },
  { id: 'market_intelligence', vi: 'Tình báo thị trường', en: 'Market Intelligence' },
  { id: 'business_analysis', vi: 'Phân tích kinh doanh', en: 'Business Analysis' },
  { id: 'industry_report', vi: 'Báo cáo ngành', en: 'Industry Report' },
  { id: 'technology_insight', vi: 'Góc nhìn công nghệ', en: 'Technology Insights' },
  { id: 'educational_explainer', vi: 'Giải thích chuyên sâu', en: 'Educational Explainer' },
  { id: 'data_story', vi: 'Câu chuyện dữ liệu', en: 'Data Story' },
  { id: 'weekly_review', vi: 'Tổng kết tuần', en: 'Weekly Review' },
  { id: 'research_article', vi: 'Bài nghiên cứu', en: 'Research Article' },
  { id: 'sponsored_content', vi: 'Nội dung tài trợ', en: 'Sponsored Content' },
];

const STAGES: { id: EditorialWorkflowStage; vi: string; en: string }[] = [
  { id: 'research', vi: 'Nghiên cứu', en: 'Research' },
  { id: 'draft', vi: 'Bản thảo', en: 'Draft' },
  { id: 'fact_check', vi: 'Kiểm chứng', en: 'Fact Check' },
  { id: 'editorial_review', vi: 'Chờ duyệt', en: 'Editorial Review' },
  { id: 'approved', vi: 'Đã duyệt', en: 'Approved' },
  { id: 'scheduled', vi: 'Lên lịch', en: 'Scheduled' },
  { id: 'published', vi: 'Đã xuất bản', en: 'Published' },
  { id: 'archived', vi: 'Lưu trữ', en: 'Archived' },
];

const DEFAULT_BYLINE: Record<EditorialCountryCode, string> = {
  VN: 'VISTA24 biên tập',
  TH: 'กองบรรณาธิการ VISTA24',
  ID: 'Redaksi VISTA24',
};

const DEFAULT_LANG: Record<EditorialCountryCode, EditorialLanguageCode> = {
  VN: 'vi',
  TH: 'th',
  ID: 'id',
};

const splitLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

interface ContentStudioViewProps {
  lang: Lang;
  user: UserProfile;
}

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({ lang, user }) => {
  const isVi = lang === 'vi';
  const [items, setItems] = useState<StudioItem[]>([]);
  const [countryFilter, setCountryFilter] = useState<'ALL' | EditorialCountryCode>('ALL');
  const [persistence, setPersistence] = useState<PersistenceInfo | null>(null);
  const [autoPublishEnabled, setAutoPublishEnabled] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [checkingQc, setCheckingQc] = useState(false);
  const [checkingDup, setCheckingDup] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'editor' | 'preview_desktop' | 'preview_mobile'>('editor');
  const [activeRevisions, setActiveRevisions] = useState<StudioItem['revisions']>([]);
  const [qcReport, setQcReport] = useState<QcReport | null>(null);
  const [dupResult, setDupResult] = useState<DuplicateCheckResult | null>(null);

  // Left pane: Verified regional RSS clusters & attached sources
  const [leftTab, setLeftTab] = useState<'sources' | 'feeds' | 'queue'>('sources');
  const [feedScope, setFeedScope] = useState<'all' | 'national' | 'local'>('all');
  const [feedLoading, setFeedLoading] = useState(false);
  const [clusters, setClusters] = useState<RegionalFeedCluster[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);

  // Core metadata
  const [countryCode, setCountryCode] = useState<EditorialCountryCode>('VN');
  const [language, setLanguage] = useState<EditorialLanguageCode>('vi');
  const [locality, setLocality] = useState('');
  const [byline, setByline] = useState(DEFAULT_BYLINE.VN);
  const [titleVi, setTitleVi] = useState('');
  const [summaryVi, setSummaryVi] = useState('');
  const [bodyVi, setBodyVi] = useState('');
  const [contentType, setContentType] = useState<OriginalContentType>('daily_briefing');
  const [originKind, setOriginKind] = useState<'original' | 'aggregated_synthesis' | 'sponsored'>('aggregated_synthesis');
  const [stage, setStage] = useState<EditorialWorkflowStage>('draft');
  const [category, setCategory] = useState('thoi-su');
  const [aiAssisted, setAiAssisted] = useState(false);

  // Native edition structure
  const [lead, setLead] = useState('');
  const [keyPointsText, setKeyPointsText] = useState('');
  const [context, setContext] = useState('');
  const [readerImpact, setReaderImpact] = useState('');
  const [watchNext, setWatchNext] = useState('');
  const [verifiedFactsText, setVerifiedFactsText] = useState('');
  const [commentaryText, setCommentaryText] = useState('');
  const [projectionsText, setProjectionsText] = useState('');

  // Sources & Image Rights
  const [sourceSnapshots, setSourceSnapshots] = useState<SourceSnapshot[]>([]);
  const [newSrcOutlet, setNewSrcOutlet] = useState('');
  const [newSrcAuthor, setNewSrcAuthor] = useState('');
  const [newSrcDate, setNewSrcDate] = useState('');
  const [newSrcUrl, setNewSrcUrl] = useState('');
  const [newSrcTitle, setNewSrcTitle] = useState('');
  const [newSrcExcerpt, setNewSrcExcerpt] = useState('');
  const [newSrcRights, setNewSrcRights] = useState<SourceRightsStatus>('verified_rss');
  const [citations, setCitations] = useState<Citation[]>([]);

  const [imageUrl, setImageUrl] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [imageRightsKind, setImageRightsKind] = useState<ImageRightsKind>('none');
  const [reviewerName, setReviewerName] = useState('');
  const [correctionNotice, setCorrectionNotice] = useState('');
  const [retracted, setRetracted] = useState(false);
  const [retractionReason, setRetractionReason] = useState('');

  const authHeaders = async () => {
    const token = await auth.currentUser?.getIdToken().catch(() => '');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadMetaAndItems = async (filterCountry: 'ALL' | EditorialCountryCode = countryFilter) => {
    setLoading(true);
    setError('');
    try {
      const headers = await authHeaders();
      const qs = filterCountry !== 'ALL' ? `?countryCode=${filterCountry}` : '';
      const [metaRes, itemsRes] = await Promise.all([
        fetch('/api/content-studio/meta'),
        fetch(`/api/content-studio${qs}`, { headers }),
      ]);
      if (metaRes.ok) {
        const metaJson = (await metaRes.json()) as {
          persistence?: PersistenceInfo;
          autoPublishEnabled?: boolean;
        };
        if (metaJson.persistence) setPersistence(metaJson.persistence);
        setAutoPublishEnabled(Boolean(metaJson.autoPublishEnabled));
      }
      if (!itemsRes.ok) throw new Error(`HTTP ${itemsRes.status}`);
      const json = (await itemsRes.json()) as {
        items: StudioItem[];
        persistence?: PersistenceInfo;
        autoPublishEnabled: boolean;
      };
      setItems(Array.isArray(json.items) ? json.items : []);
      if (json.persistence) setPersistence(json.persistence);
      setAutoPublishEnabled(Boolean(json.autoPublishEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Content Studio');
    } finally {
      setLoading(false);
    }
  };

  const loadRegionalClusters = async (
    targetCountry: EditorialCountryCode = countryCode,
    scope: 'all' | 'national' | 'local' = feedScope,
    force = false,
  ) => {
    setFeedLoading(true);
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch(
        `/api/content-studio/regional-feeds?countryCode=${targetCountry}&scope=${scope}${force ? '&force=1' : ''}`,
        { headers },
      );
      const json = (await res.json()) as { clusters?: RegionalFeedCluster[]; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setClusters(Array.isArray(json.clusters) ? json.clusters : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được RSS khu vực.');
    } finally {
      setFeedLoading(false);
    }
  };

  useEffect(() => {
    void loadMetaAndItems(countryFilter);
  }, [countryFilter]);

  const provinceOptions = useMemo(() => {
    return MARKET_CONFIGS[countryCode]?.provinces || [];
  }, [countryCode]);

  const resetForm = (nextCountry: EditorialCountryCode = countryCode) => {
    setEditingId(null);
    setCountryCode(nextCountry);
    setLanguage(DEFAULT_LANG[nextCountry]);
    setLocality('');
    setByline(DEFAULT_BYLINE[nextCountry]);
    setTitleVi('');
    setSummaryVi('');
    setBodyVi('');
    setContentType('daily_briefing');
    setOriginKind('aggregated_synthesis');
    setStage('draft');
    setCategory('thoi-su');
    setAiAssisted(false);
    setLead('');
    setKeyPointsText('');
    setContext('');
    setReaderImpact('');
    setWatchNext('');
    setVerifiedFactsText('');
    setCommentaryText('');
    setProjectionsText('');
    setSourceSnapshots([]);
    setCitations([]);
    setImageUrl('');
    setImageCredit('');
    setImageRightsKind('none');
    setReviewerName('');
    setCorrectionNotice('');
    setRetracted(false);
    setRetractionReason('');
    setActiveRevisions([]);
    setQcReport(null);
    setDupResult(null);
    setRightTab('editor');
  };

  const startEdit = (item: StudioItem) => {
    const cc = item.countryCode || 'VN';
    setEditingId(item.id);
    setCountryCode(cc);
    setLanguage(item.language || DEFAULT_LANG[cc]);
    setLocality(item.locality || '');
    setByline(item.byline || DEFAULT_BYLINE[cc]);
    setTitleVi(item.titleVi);
    setSummaryVi(item.summaryVi || '');
    setBodyVi(item.bodyVi || '');
    setContentType(item.contentType);
    setOriginKind(item.originKind);
    setStage(item.stage);
    setCategory(item.category);
    setAiAssisted(item.aiAssisted);
    setLead(item.nativeEdition?.lead || '');
    setKeyPointsText((item.nativeEdition?.keyPoints || []).join('\n'));
    setContext(item.nativeEdition?.context || '');
    setReaderImpact(item.nativeEdition?.readerImpact || '');
    setWatchNext(item.nativeEdition?.watchNext || '');
    setVerifiedFactsText((item.nativeEdition?.factVsOpinion?.verifiedFacts || []).join('\n'));
    setCommentaryText((item.nativeEdition?.factVsOpinion?.commentary || []).join('\n'));
    setProjectionsText((item.nativeEdition?.factVsOpinion?.projections || []).join('\n'));
    setSourceSnapshots(item.sourceSnapshots || []);
    setCitations(item.citations || []);
    setImageUrl(item.imageRights?.url || item.ogImageUrl || '');
    setImageCredit(item.imageRights?.credit || '');
    setImageRightsKind(item.imageRights?.rightsKind || (item.ogImageUrl ? 'licensed' : 'none'));
    setReviewerName(item.reviewerName || '');
    setCorrectionNotice(item.correctionNotice || '');
    setRetracted(Boolean(item.retracted));
    setRetractionReason(item.retractionReason || '');
    setActiveRevisions(item.revisions || []);
    setQcReport(item.qcReport || null);
    setDupResult(null);
    setRightTab('editor');
    setLeftTab('sources');
  };

  const handleCountryChange = (next: EditorialCountryCode) => {
    setCountryCode(next);
    setLanguage(DEFAULT_LANG[next]);
    if (!editingId) setByline(DEFAULT_BYLINE[next]);
    setClusters([]);
    setSelectedClusterId(null);
    if (leftTab === 'feeds') void loadRegionalClusters(next, feedScope, false);
  };

  const buildPayload = (stageOverride?: EditorialWorkflowStage) => {
    const nativeEdition: NativeEdition = {
      lead: lead.trim(),
      keyPoints: splitLines(keyPointsText),
      context: context.trim(),
      readerImpact: readerImpact.trim(),
      watchNext: watchNext.trim(),
      factVsOpinion: {
        verifiedFacts: splitLines(verifiedFactsText),
        commentary: splitLines(commentaryText),
        projections: splitLines(projectionsText),
      },
    };
    const mergedCitations: Citation[] =
      sourceSnapshots.length > 0
        ? sourceSnapshots.map((s, idx) => ({
            id: `cit-${idx + 1}`,
            title: s.title || s.outlet,
            publisher: s.outlet,
            url: s.url,
            accessedAt: new Date().toISOString(),
            publishedAt: s.publishedAt || undefined,
            author: s.author || undefined,
            countryCode: s.countryCode,
            rightsStatus: s.rightsStatus,
          }))
        : citations;

    return {
      countryCode,
      language,
      locality,
      byline: byline.trim() || DEFAULT_BYLINE[countryCode],
      titleVi,
      summaryVi: summaryVi || lead,
      bodyVi,
      contentType,
      originKind,
      stage: stageOverride || stage,
      category,
      authorName: byline.trim() || DEFAULT_BYLINE[countryCode],
      reviewerName: reviewerName.trim(),
      aiAssisted,
      citations: mergedCitations,
      sourceSnapshots,
      nativeEdition,
      imageRights: {
        url: imageUrl.trim(),
        credit: imageCredit.trim(),
        rightsKind: imageUrl.trim() ? imageRightsKind : 'none',
      },
      ogImageUrl: imageUrl.trim(),
      correctionNotice,
      retracted,
      retractionReason,
      revisionNote:
        stageOverride === 'published'
          ? `Duyệt & xuất bản bởi ${user.displayName}`
          : editingId
            ? `Cập nhật bởi ${user.displayName}`
            : 'Khởi tạo bản tin VISTA24',
    };
  };

  const attachClusterSources = (cluster: RegionalFeedCluster) => {
    setSelectedClusterId(cluster.clusterId);
    const attached: SourceSnapshot[] = cluster.articles.slice(0, 6).map((a, idx) => ({
      id: `src-${idx + 1}-${a.id}`,
      outlet: a.outlet,
      title: a.title,
      url: a.url,
      publishedAt: a.publishedAt,
      author: a.author,
      excerptWithinRights: a.excerptWithinRights,
      rightsStatus: a.rightsStatus,
      countryCode: a.countryCode,
      retracted: false,
    }));
    setSourceSnapshots(attached);
    setLocality(cluster.locality);
    setCategory(cluster.articles[0]?.category || 'thoi-su');
    setLeftTab('sources');
    setNotice(
      `Đã gắn ${attached.length} nguồn từ cụm sự kiện ${cluster.countryCode} (${cluster.outlets.join(', ')}).`,
    );
  };

  const addSourceSnapshot = () => {
    const cleanUrl = newSrcUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError('URL nguồn phải bắt đầu bằng https:// hoặc http://.');
      return;
    }
    let host = 'nguồn-báo';
    try {
      host = new URL(cleanUrl).hostname.replace(/^www\./, '');
    } catch {
      host = 'nguồn-báo';
    }
    setSourceSnapshots((prev) => [
      ...prev,
      {
        id: `src-${Date.now().toString(36)}`,
        outlet: newSrcOutlet.trim() || host,
        author: newSrcAuthor.trim(),
        publishedAt: newSrcDate.trim(),
        url: cleanUrl,
        title: newSrcTitle.trim() || newSrcOutlet.trim() || host,
        excerptWithinRights: newSrcExcerpt.trim(),
        rightsStatus: newSrcRights,
        countryCode,
        retracted: false,
      },
    ]);
    setNewSrcOutlet('');
    setNewSrcAuthor('');
    setNewSrcDate('');
    setNewSrcUrl('');
    setNewSrcTitle('');
    setNewSrcExcerpt('');
    setError('');
  };

  const handleGenerateAiDraft = async () => {
    if (sourceSnapshots.length === 0) {
      setError('Hãy gắn ít nhất 1 nguồn hợp lệ ở khung bên trái trước khi tạo bản nháp AI.');
      return;
    }
    setAiDrafting(true);
    setError('');
    setNotice('');
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/content-studio/ai-draft', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          countryCode,
          language,
          locality,
          category,
          contentType,
          sources: sourceSnapshots,
        }),
      });
      const json = (await res.json()) as {
        item?: StudioItem;
        qcReport?: QcReport;
        engine?: string;
        persistence?: PersistenceInfo;
        error?: string;
      };
      if (json.persistence) setPersistence(json.persistence);
      if (!res.ok || !json.item) throw new Error(json.error || `HTTP ${res.status}`);
      startEdit(json.item);
      setQcReport(json.qcReport || json.item.qcReport || null);
      setNotice(
        `Đã tạo bản nháp AI (${json.engine || 'gemini'}) bằng ngôn ngữ ${countryCode} — trạng thái draft (chưa xuất bản). Lưu bền vững: ${json.persistence?.persisted ? `OK (${json.persistence.mode})` : 'CHƯA XÁC NHẬN'}.`,
      );
      await loadMetaAndItems(countryFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tạo bản nháp AI thất bại.');
    } finally {
      setAiDrafting(false);
    }
  };

  const handleCheckDuplicates = async () => {
    setCheckingDup(true);
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/content-studio/check-duplicates', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: editingId || undefined,
          countryCode,
          title: titleVi || sourceSnapshots[0]?.title || '',
          urls: sourceSnapshots.map((s) => s.url),
        }),
      });
      const json = (await res.json()) as DuplicateCheckResult & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setDupResult(json);
      setNotice(
        json.hasDuplicate
          ? 'Phát hiện khả năng trùng lặp trong kho biên tập!'
          : `Không phát hiện trùng nội bộ (${json.clusterMatches.length} cụm RSS liên quan cùng sự kiện).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiểm trùng thất bại.');
    } finally {
      setCheckingDup(false);
    }
  };

  const runLiveQcCheck = async () => {
    setCheckingQc(true);
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/content-studio/qc-check', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: editingId || undefined, ...buildPayload() }),
      });
      const json = (await res.json()) as { qcReport?: QcReport; error?: string };
      if (!res.ok || !json.qcReport) throw new Error(json.error || `HTTP ${res.status}`);
      setQcReport(json.qcReport);
      setNotice(
        json.qcReport.status === 'blocked'
          ? `QC phát hiện ${json.qcReport.blockers.length} lỗi chặn xuất bản.`
          : json.qcReport.status === 'warn'
            ? `QC có ${json.qcReport.warnings.length} cảnh báo cần rà soát.`
            : 'QC đạt chuẩn — sẵn sàng trình duyệt/xuất bản.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiểm nguồn thất bại.');
    } finally {
      setCheckingQc(false);
    }
  };

  const submitSave = async (stageOverride?: EditorialWorkflowStage) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const headers = await authHeaders();
      const payload = buildPayload(stageOverride);
      const res = await fetch(editingId ? `/api/content-studio/${editingId}` : '/api/content-studio', {
        method: editingId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        item?: StudioItem;
        qcReport?: QcReport;
        persistence?: PersistenceInfo;
        error?: string;
      };
      if (json.qcReport) setQcReport(json.qcReport);
      if (json.persistence) setPersistence(json.persistence);
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.item) startEdit(json.item);
      const persistLabel = json.persistence?.persisted
        ? `Lưu bền vững: ${json.persistence.mode}`
        : `CHƯA LƯU BỀN VỮNG (${json.persistence?.mode || 'in_memory_only'})`;
      setNotice(
        stageOverride === 'published'
          ? `Đã duyệt & xuất bản. ${persistLabel}.`
          : `Đã lưu phiên bản. ${persistLabel}.`,
      );
      await loadMetaAndItems(countryFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch(`/api/content-studio/${id}`, { method: 'DELETE', headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (editingId === id) resetForm();
      await loadMetaAndItems(countryFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa bản thảo.');
    }
  };

  const renderPreview = (mobile: boolean) => {
    const keyPoints = splitLines(keyPointsText);
    const hasImage =
      imageUrl.trim() &&
      /^https?:\/\//i.test(imageUrl.trim()) &&
      ['original', 'licensed', 'ai_generated'].includes(imageRightsKind);
    return (
      <div
        className={`mx-auto border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210] ${
          mobile ? 'max-w-[375px] shadow-md' : 'w-full'
        }`}
        lang={language}
      >
        <div className="px-4 py-2 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between text-[10px] font-mono text-stone-500">
          <span>{mobile ? 'MOBILE PREVIEW · 375px' : 'DESKTOP PREVIEW'}</span>
          <span>
            {MARKET_CONFIGS[countryCode].flag} {MARKET_CONFIGS[countryCode].routePath}
          </span>
        </div>
        <article className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-stone-500">
            <span className="text-[#B91C1C] font-semibold">
              {byline || DEFAULT_BYLINE[countryCode]}
            </span>
            {locality && <span>· {locality}</span>}
            <span>· {category}</span>
          </div>
          <h3 className={`font-serif font-bold text-[#141210] dark:text-[#F4F2ED] leading-tight ${mobile ? 'text-xl' : 'text-2xl'}`}>
            {titleVi || 'Tiêu đề bản tin VISTA24'}
          </h3>
          {(lead || summaryVi) && (
            <p className="text-sm font-medium text-stone-700 dark:text-stone-300 leading-relaxed">
              {lead || summaryVi}
            </p>
          )}
          {hasImage && (
            <figure className="space-y-1">
              <img src={imageUrl} alt={titleVi} className="w-full max-h-64 object-cover" />
              {imageCredit && <figcaption className="text-[10px] font-mono text-stone-500">{imageCredit}</figcaption>}
            </figure>
          )}
          {keyPoints.length > 0 && (
            <ul className="list-disc list-inside space-y-1 text-xs text-stone-800 dark:text-stone-200">
              {keyPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          )}
          {context && (
            <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">{context}</p>
          )}
          {readerImpact && (
            <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed border-l-2 border-[#B91C1C]/40 pl-3">
              {readerImpact}
            </p>
          )}
          {watchNext && (
            <p className="text-xs text-stone-600 dark:text-stone-400 italic leading-relaxed">{watchNext}</p>
          )}
          {correctionNotice && (
            <div className="p-2.5 border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-900 dark:text-amber-200">
              <strong>Đính chính:</strong> {correctionNotice}
            </div>
          )}
          {aiAssisted && (
            <div className="flex items-start gap-1.5 p-2.5 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/40 text-[11px] text-stone-600 dark:text-stone-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#B91C1C] mt-0.5" />
              <span>AI hỗ trợ rút dữ kiện từ nguồn xác minh; bắt buộc biên tập viên duyệt trước khi xuất bản.</span>
            </div>
          )}
          {sourceSnapshots.length > 0 && (
            <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-1.5 text-[11px]">
              <p className="font-mono uppercase text-[10px] text-stone-500">Nguồn đối chiếu</p>
              {sourceSnapshots.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-2">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[#B91C1C] hover:underline font-medium inline-flex items-center gap-1">
                    {s.outlet}
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  {s.publishedAt && <span className="font-mono text-[10px] text-stone-500">{s.publishedAt.slice(0, 10)}</span>}
                </div>
              ))}
            </div>
          )}
        </article>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#B91C1C] font-semibold">
            VISTA24 EDIT NEWS · NATIVE EDITORIAL STUDIO
          </p>
          <h2 className="font-serif text-2xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {isVi ? 'Biên tập bản tin đa quốc gia (VN · TH · ID)' : 'Multi-Country Editorial Desk (VN · TH · ID)'}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-stone-500">
            <span>
              Auto-publish: <strong className="text-[#141210] dark:text-[#F4F2ED]">{autoPublishEnabled ? 'ON' : 'OFF'}</strong>
            </span>
            {persistence && (
              <span
                className={`inline-flex items-center gap-1 ${
                  persistence.mode === 'in_memory_only'
                    ? 'text-red-600 font-semibold'
                    : persistence.mode === 'redis_rest' && persistence.durable
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-amber-700 dark:text-amber-400 font-semibold'
                }`}
              >
                <Database className="w-3 h-3" />
                {persistence.mode}
                {persistence.durableAcrossInstances
                  ? ' (multi-instance)'
                  : persistence.durableAcrossRestarts
                    ? ' (single-instance)'
                    : ' (RAM only)'}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(['VN', 'TH', 'ID'] as const).map((cc) => (
            <button
              key={cc}
              type="button"
              onClick={() => handleCountryChange(cc)}
              className={`px-3 py-1.5 border font-semibold transition-colors ${
                countryCode === cc
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                  : 'border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]'
              }`}
            >
              {MARKET_CONFIGS[cc].flag} {cc}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 px-4 py-2.5 border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 px-4 py-2.5 border border-red-600/40 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 text-xs">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Two-Pane EDIT NEWS Workspace: Left = Sources/Feeds/Facts, Right = VISTA24 Editor/Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT PANE */}
        <aside className="xl:col-span-5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] flex flex-col text-xs overflow-hidden">
          <div className="grid grid-cols-3 border-b border-stone-200 dark:border-stone-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLeftTab('sources')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
                leftTab === 'sources'
                  ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED] bg-stone-50 dark:bg-stone-900/40'
                  : 'border-transparent text-stone-500'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Nguồn ({sourceSnapshots.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTab('feeds');
                if (clusters.length === 0) void loadRegionalClusters(countryCode, feedScope, false);
              }}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
                leftTab === 'feeds'
                  ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED] bg-stone-50 dark:bg-stone-900/40'
                  : 'border-transparent text-stone-500'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>RSS {countryCode}</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('queue')}
              className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition-colors ${
                leftTab === 'queue'
                  ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED] bg-stone-50 dark:bg-stone-900/40'
                  : 'border-transparent text-stone-500'
              }`}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Kho ({items.length})</span>
            </button>
          </div>

          <div className="p-4 space-y-4 overflow-y-auto max-h-[820px]">
            {leftTab === 'feeds' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['all', 'national', 'local'] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => {
                          setFeedScope(sc);
                          void loadRegionalClusters(countryCode, sc, false);
                        }}
                        className={`px-2 py-1 border text-[11px] ${
                          feedScope === sc
                            ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210] font-semibold'
                            : 'border-stone-300 dark:border-stone-700'
                        }`}
                      >
                        {sc === 'all' ? 'Tất cả' : sc === 'national' ? 'Toàn quốc' : 'Địa phương'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadRegionalClusters(countryCode, feedScope, true)}
                    disabled={feedLoading}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] hover:underline"
                  >
                    <RefreshCw className={`w-3 h-3 ${feedLoading ? 'animate-spin' : ''}`} />
                    Làm mới
                  </button>
                </div>

                <p className="text-[11px] text-stone-500">
                  Chỉ lấy RSS đã xác minh quyền sử dụng của <strong>{countryCode}</strong>. Tự động gom cụm tin trùng cùng sự kiện để đối chiếu.
                </p>

                {feedLoading ? (
                  <div className="py-10 flex justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
                  </div>
                ) : clusters.length === 0 ? (
                  <p className="text-stone-500 py-6 text-center">Không có tin phù hợp bộ lọc.</p>
                ) : (
                  <div className="space-y-2.5">
                    {clusters.slice(0, 30).map((cl) => (
                      <div
                        key={cl.clusterId}
                        className={`p-3 border space-y-1.5 ${
                          selectedClusterId === cl.clusterId
                            ? 'border-[#B91C1C] bg-red-50/40 dark:bg-red-950/20'
                            : 'border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-stone-500">
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            {cl.scope === 'local' ? `📍 ${cl.locality}` : cl.locality}
                          </span>
                          <span className={cl.sourceCount > 1 ? 'text-[#B91C1C] font-semibold' : ''}>
                            {cl.sourceCount > 1 ? `Trùng ${cl.sourceCount} nguồn` : '1 nguồn'}
                          </span>
                        </div>
                        <p className="font-medium text-stone-900 dark:text-stone-100 leading-snug">
                          {cl.headline}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[10px] font-mono text-stone-500 truncate max-w-[220px]">
                            {cl.outlets.join(' · ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => attachClusterSources(cl)}
                            className="px-2 py-1 border border-[#B91C1C] text-[#B91C1C] text-[10px] font-semibold hover:bg-[#B91C1C] hover:text-white transition-colors"
                          >
                            Gắn nguồn →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : leftTab === 'queue' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">Danh sách bản tin</span>
                  <select
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value as 'ALL' | EditorialCountryCode)}
                    className="text-[11px] font-mono px-2 py-1 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="ALL" className="dark:bg-stone-900">ALL</option>
                    <option value="VN" className="dark:bg-stone-900">VN</option>
                    <option value="TH" className="dark:bg-stone-900">TH</option>
                    <option value="ID" className="dark:bg-stone-900">ID</option>
                  </select>
                </div>

                {loading ? (
                  <div className="py-8 flex justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
                  </div>
                ) : items.length === 0 ? (
                  <div className="p-4 border border-dashed border-stone-300 dark:border-stone-700 text-stone-500 space-y-1.5">
                    <FilePlus2 className="w-4 h-4" />
                    <p>Chưa có bản tin nào. Mở tab RSS để gắn nguồn thật và tạo bản nháp AI hoặc biên tập thủ công.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className={`py-2.5 space-y-1 ${editingId === item.id ? 'bg-red-50/40 dark:bg-red-950/20 px-2 -mx-2' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="text-left font-semibold text-stone-900 dark:text-stone-100 hover:text-[#B91C1C]"
                          >
                            {item.titleVi}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item.id)}
                            className="text-stone-400 hover:text-red-600 shrink-0"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-stone-500">
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            {item.countryCode || 'VN'} · {item.stage}
                          </span>
                          {item.locality && <span>{item.locality}</span>}
                          {item.qcReport && (
                            <span
                              className={
                                item.qcReport.status === 'blocked'
                                  ? 'text-red-600 font-semibold'
                                  : item.qcReport.status === 'warn'
                                    ? 'text-amber-600'
                                    : 'text-emerald-600'
                              }
                            >
                              QC:{item.qcReport.status}
                            </span>
                          )}
                          <span>v{item.revisions?.[0]?.version || 1}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Attached Sources & Manual Add */
              <div className="space-y-4">
                {sourceSnapshots.length === 0 ? (
                  <div className="p-4 border border-dashed border-stone-300 dark:border-stone-700 text-stone-500 space-y-2">
                    <p>Chưa gắn nguồn dữ kiện nào.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLeftTab('feeds');
                        void loadRegionalClusters(countryCode, feedScope, false);
                      }}
                      className="text-[#B91C1C] font-semibold hover:underline"
                    >
                      Chọn cụm tin thật từ RSS {countryCode} →
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {sourceSnapshots.map((s) => (
                      <div key={s.id} className="p-3 border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {s.outlet} · {s.countryCode}
                          </span>
                          <span className="text-emerald-700 dark:text-emerald-400">{s.rightsStatus}</span>
                        </div>
                        <p className="font-semibold text-stone-900 dark:text-stone-100 leading-snug">{s.title}</p>
                        {s.excerptWithinRights && (
                          <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                            {s.excerptWithinRights}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-stone-500 pt-1">
                          <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[#B91C1C] hover:underline inline-flex items-center gap-1">
                            Mở bài gốc <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                          <div className="flex items-center gap-3">
                            <span>{s.publishedAt ? s.publishedAt.slice(0, 10) : ''}</span>
                            <button
                              type="button"
                              onClick={() => setSourceSnapshots((prev) => prev.filter((x) => x.id !== s.id))}
                              className="text-red-600 hover:underline"
                            >
                              Gỡ
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Source Form */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2">
                  <p className="font-semibold text-stone-700 dark:text-stone-300">Thêm nguồn thủ công ({countryCode})</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={newSrcOutlet} onChange={(e) => setNewSrcOutlet(e.target.value)} placeholder="Tên báo" className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                    <input value={newSrcDate} onChange={(e) => setNewSrcDate(e.target.value)} type="date" className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                  </div>
                  <input value={newSrcUrl} onChange={(e) => setNewSrcUrl(e.target.value)} placeholder="https://..." className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                  <input value={newSrcTitle} onChange={(e) => setNewSrcTitle(e.target.value)} placeholder="Tiêu đề bài gốc" className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                  <textarea value={newSrcExcerpt} onChange={(e) => setNewSrcExcerpt(e.target.value)} rows={2} placeholder="Trích đoạn dữ kiện ngắn để đối chiếu & kiểm trùng" className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                  <div className="flex items-center gap-2">
                    <select value={newSrcRights} onChange={(e) => setNewSrcRights(e.target.value as SourceRightsStatus)} className="flex-1 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                      <option value="verified_rss" className="dark:bg-stone-900">verified_rss</option>
                      <option value="licensed" className="dark:bg-stone-900">licensed</option>
                      <option value="pending_review" className="dark:bg-stone-900">pending_review</option>
                      <option value="paywalled_blocked" className="dark:bg-stone-900">paywalled_blocked</option>
                    </select>
                    <input value={newSrcAuthor} onChange={(e) => setNewSrcAuthor(e.target.value)} placeholder="Tác giả" className="w-28 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                    <button type="button" onClick={addSourceSnapshot} className="px-3 py-1.5 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold">
                      + Thêm
                    </button>
                  </div>
                </div>

                {/* Duplicate check results */}
                {dupResult && (
                  <div className="p-3 border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/40 space-y-1.5 text-[11px]">
                    <p className="font-semibold inline-flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-[#B91C1C]" />
                      Kết quả kiểm trùng ({dupResult.hasDuplicate ? 'CÓ TRÙNG' : 'SẠCH'})
                    </p>
                    {dupResult.studioMatches.map((m) => (
                      <p key={m.id} className="text-red-700 dark:text-red-300">
                        • Kho [{m.stage}] ({Math.round(m.similarity * 100)}%): {m.title}
                      </p>
                    ))}
                    {dupResult.clusterMatches.map((c) => (
                      <p key={c.clusterId} className="text-stone-600 dark:text-stone-400">
                        • RSS ({c.outlets.join(', ')}, {Math.round(c.similarity * 100)}%): {c.headline}
                      </p>
                    ))}
                  </div>
                )}

                {/* Revision History */}
                {activeRevisions.length > 0 && (
                  <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2">
                    <p className="inline-flex items-center gap-1 font-bold uppercase text-[10px] text-stone-500">
                      <History className="w-3.5 h-3.5 text-[#B91C1C]" />
                      Lịch sử phiên bản ({activeRevisions.length})
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {activeRevisions.map((rev) => (
                        <div key={rev.version} className="text-[11px] border-l-2 border-stone-300 dark:border-stone-700 pl-2">
                          <span className="font-mono font-semibold">v{rev.version} · {rev.stage}</span> — {rev.actor}
                          <p className="text-stone-500">{rev.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: VISTA24 Editor & Mobile/Desktop Preview */}
        <section className="xl:col-span-7 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] p-4 sm:p-5 space-y-4 text-xs">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleGenerateAiDraft()}
                disabled={aiDrafting || sourceSnapshots.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#B91C1C] text-white font-semibold disabled:opacity-50"
              >
                {aiDrafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Tạo bản nháp AI
              </button>
              <button
                type="button"
                onClick={() => resetForm(countryCode)}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                Biên tập thủ công
              </button>
              <button
                type="button"
                onClick={() => void handleCheckDuplicates()}
                disabled={checkingDup}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"
              >
                {checkingDup ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <SearchCheck className="w-3.5 h-3.5" />}
                Kiểm trùng
              </button>
              <button
                type="button"
                onClick={() => void runLiveQcCheck()}
                disabled={checkingQc}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"
              >
                {checkingQc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />}
                Kiểm nguồn
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRightTab('editor')}
                className={`px-2 py-1 border text-[11px] font-semibold ${rightTab === 'editor' ? 'bg-[#141210] text-white dark:bg-[#F4F2ED] dark:text-[#141210]' : 'border-stone-300 dark:border-stone-700'}`}
              >
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => setRightTab('preview_desktop')}
                className={`inline-flex items-center gap-1 px-2 py-1 border text-[11px] font-semibold ${rightTab === 'preview_desktop' ? 'bg-[#141210] text-white dark:bg-[#F4F2ED] dark:text-[#141210]' : 'border-stone-300 dark:border-stone-700'}`}
              >
                <Monitor className="w-3 h-3" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setRightTab('preview_mobile')}
                className={`inline-flex items-center gap-1 px-2 py-1 border text-[11px] font-semibold ${rightTab === 'preview_mobile' ? 'bg-[#141210] text-white dark:bg-[#F4F2ED] dark:text-[#141210]' : 'border-stone-300 dark:border-stone-700'}`}
              >
                <Smartphone className="w-3 h-3" /> Mobile
              </button>
            </div>
          </div>

          {/* QC Report */}
          {qcReport && (
            <div
              className={`p-3 border space-y-1.5 text-[11px] ${
                qcReport.status === 'blocked'
                  ? 'border-red-500/50 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  : qcReport.status === 'warn'
                    ? 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    : 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1">
                  {qcReport.status === 'blocked' ? <ShieldAlert className="w-3.5 h-3.5" /> : qcReport.status === 'warn' ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  QC: <span className="uppercase font-mono">{qcReport.status}</span>
                </span>
                <span className="font-mono text-[10px]">
                  Nguồn: {Math.round(qcReport.maxSourceSimilarity * 100)}% · Trùng nội bộ: {Math.round(qcReport.maxInternalSimilarity * 100)}%
                </span>
              </div>
              {qcReport.blockers.map((b, i) => (
                <p key={`b-${i}`}><strong>[Chặn]</strong> {b.message}</p>
              ))}
              {qcReport.warnings.map((w, i) => (
                <p key={`w-${i}`}><strong>[Lưu ý]</strong> {w.message}</p>
              ))}
            </div>
          )}

          {rightTab === 'preview_desktop' ? (
            renderPreview(false)
          ) : rightTab === 'preview_mobile' ? (
            renderPreview(true)
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold inline-flex items-center gap-1"><Globe2 className="w-3 h-3 text-[#B91C1C]" /> Quốc gia</span>
                  <select value={countryCode} onChange={(e) => handleCountryChange(e.target.value as EditorialCountryCode)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                    <option value="VN" className="dark:bg-stone-900">VN (vi)</option>
                    <option value="TH" className="dark:bg-stone-900">TH (th)</option>
                    <option value="ID" className="dark:bg-stone-900">ID (id)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Tỉnh / Thành</span>
                  <input list="studio-provinces" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder={MARKET_CONFIGS[countryCode].nationalLabel} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                  <datalist id="studio-provinces">
                    {provinceOptions.map((p) => (
                      <option key={p.id} value={p.label} />
                    ))}
                  </datalist>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Danh mục</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} className="dark:bg-stone-900">{c.labelVi}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Trạng thái</span>
                  <select value={stage} onChange={(e) => setStage(e.target.value as EditorialWorkflowStage)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id} className="dark:bg-stone-900">{s.vi}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">Tiêu đề VISTA24 *</span>
                <input value={titleVi} onChange={(e) => setTitleVi(e.target.value)} placeholder="Tiêu đề biên tập độc lập..." className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent font-serif text-sm font-semibold" />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Lời dẫn (Lead)</span>
                <textarea rows={2} value={lead} onChange={(e) => { setLead(e.target.value); if (!summaryVi) setSummaryVi(e.target.value); }} className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Các ý chính (mỗi dòng 1 ý)</span>
                <textarea rows={3} value={keyPointsText} onChange={(e) => setKeyPointsText(e.target.value)} className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold">Bối cảnh</span>
                  <textarea rows={3} value={context} onChange={(e) => setContext(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Tác động địa phương</span>
                  <textarea rows={3} value={readerImpact} onChange={(e) => setReaderImpact(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Diễn biến cần theo dõi</span>
                  <textarea rows={3} value={watchNext} onChange={(e) => setWatchNext(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">Nội dung mở rộng</span>
                <textarea rows={3} value={bodyVi} onChange={(e) => setBodyVi(e.target.value)} className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Dữ kiện xác minh</span>
                  <textarea rows={2} value={verifiedFactsText} onChange={(e) => setVerifiedFactsText(e.target.value)} className="w-full px-2 py-1 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Nhận định</span>
                  <textarea rows={2} value={commentaryText} onChange={(e) => setCommentaryText(e.target.value)} className="w-full px-2 py-1 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-amber-700 dark:text-amber-400">Dự báo</span>
                  <textarea rows={2} value={projectionsText} onChange={(e) => setProjectionsText(e.target.value)} className="w-full px-2 py-1 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                <label className="sm:col-span-3 space-y-1">
                  <span className="font-semibold inline-flex items-center gap-1"><ImageIcon className="w-3 h-3" /> Ảnh hợp lệ (không lấy ảnh chưa có quyền)</span>
                  <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="sm:col-span-2 space-y-1">
                  <span className="font-semibold">Ghi công ảnh</span>
                  <input value={imageCredit} onChange={(e) => setImageCredit(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Bản quyền</span>
                  <select value={imageRightsKind} onChange={(e) => setImageRightsKind(e.target.value as ImageRightsKind)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                    <option value="none" className="dark:bg-stone-900">none</option>
                    <option value="original" className="dark:bg-stone-900">original</option>
                    <option value="licensed" className="dark:bg-stone-900">licensed</option>
                    <option value="ai_generated" className="dark:bg-stone-900">ai_generated</option>
                    <option value="pending_review" className="dark:bg-stone-900">pending_review</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-semibold">Byline bản địa</span>
                  <input value={byline} onChange={(e) => setByline(e.target.value)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Người duyệt</span>
                  <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder={user.displayName} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Định dạng</span>
                  <select value={contentType} onChange={(e) => setContentType(e.target.value as OriginalContentType)} className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent">
                    {CONTENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id} className="dark:bg-stone-900">{t.vi}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">Thông báo đính chính (bắt buộc nếu sửa bài đã xuất bản)</span>
                <input value={correctionNotice} onChange={(e) => setCorrectionNotice(e.target.value)} placeholder="Ghi rõ lý do đính chính..." className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>

              <div className="flex flex-wrap items-center gap-5 text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={aiAssisted} onChange={(e) => setAiAssisted(e.target.checked)} className="accent-[#B91C1C]" />
                  <span>Gắn nhãn AI hỗ trợ biên tập</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-red-700 dark:text-red-400">
                  <input type="checkbox" checked={retracted} onChange={(e) => setRetracted(e.target.checked)} className="accent-[#B91C1C]" />
                  <span>Thu hồi bài (retract)</span>
                </label>
              </div>
              {retracted && (
                <input value={retractionReason} onChange={(e) => setRetractionReason(e.target.value)} placeholder="Lý do thu hồi..." className="w-full px-2.5 py-1.5 border border-red-400 bg-transparent" />
              )}
            </div>
          )}

          {/* Save / Approve & Publish Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void submitSave()}
                disabled={saving || !titleVi.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {editingId ? 'Lưu phiên bản mới' : 'Lưu bản nháp'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => void submitSave('published')}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Duyệt & Xuất bản
                </button>
              )}
            </div>
            <span className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {editingId ? `Đang sửa: ${editingId}` : 'Bản mới'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
