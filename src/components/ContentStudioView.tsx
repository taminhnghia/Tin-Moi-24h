import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Columns2,
  Eye,
  FilePlus2,
  Globe2,
  History,
  Image as ImageIcon,
  Link2,
  Loader2,
  Newspaper,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Lang, UserProfile } from '../types';
import { CATEGORIES } from '../types';
import { auth } from '../lib/firebase';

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

interface CountryMeta {
  code: EditorialCountryCode;
  nameNative: string;
  nameEn: string;
  defaultLanguage: EditorialLanguageCode;
  defaultByline: string;
  status: 'active_primary' | 'registry_ready';
  feedIngestionEnabled: boolean;
  note: string;
}

interface LiveRssCandidate {
  id: string;
  titleVi: string;
  summaryVi?: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt?: string;
  category?: string;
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
  aiRiskLevel?: 'low' | 'medium' | 'high';
  aiRiskNote?: string;
  requiresHumanApproval?: boolean;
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
  { id: 'educational_explainer', vi: 'Giải thích chuyên sâu', en: 'Educational Explainers' },
  { id: 'data_story', vi: 'Câu chuyện dữ liệu', en: 'Data Stories' },
  { id: 'weekly_review', vi: 'Tổng kết tuần', en: 'Weekly Review' },
  { id: 'research_article', vi: 'Bài nghiên cứu', en: 'Research Articles' },
  { id: 'sponsored_content', vi: 'Nội dung tài trợ', en: 'Sponsored Content' },
];

const STAGES: { id: EditorialWorkflowStage; vi: string; en: string }[] = [
  { id: 'research', vi: 'Nghiên cứu', en: 'Research' },
  { id: 'draft', vi: 'Bản thảo', en: 'Draft' },
  { id: 'fact_check', vi: 'Kiểm chứng', en: 'Fact Check' },
  { id: 'editorial_review', vi: 'Biên tập duyệt', en: 'Editorial Review' },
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
  const [countries, setCountries] = useState<CountryMeta[]>([]);
  const [countryFilter, setCountryFilter] = useState<'ALL' | EditorialCountryCode>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingQc, setCheckingQc] = useState(false);
  const [autoPublishEnabled, setAutoPublishEnabled] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'compare' | 'seo'>('edit');
  const [activeRevisions, setActiveRevisions] = useState<StudioItem['revisions']>([]);
  const [qcReport, setQcReport] = useState<QcReport | null>(null);

  // RSS importer state
  const [showRssPicker, setShowRssPicker] = useState(false);
  const [rssLoading, setRssLoading] = useState(false);
  const [rssCandidates, setRssCandidates] = useState<LiveRssCandidate[]>([]);
  const [selectedRssIds, setSelectedRssIds] = useState<string[]>([]);

  // Core metadata
  const [countryCode, setCountryCode] = useState<EditorialCountryCode>('VN');
  const [language, setLanguage] = useState<EditorialLanguageCode>('vi');
  const [locality, setLocality] = useState('');
  const [byline, setByline] = useState(DEFAULT_BYLINE.VN);
  const [titleVi, setTitleVi] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [summaryVi, setSummaryVi] = useState('');
  const [bodyVi, setBodyVi] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [contentType, setContentType] = useState<OriginalContentType>('daily_briefing');
  const [originKind, setOriginKind] = useState<'original' | 'aggregated_synthesis' | 'sponsored'>('aggregated_synthesis');
  const [stage, setStage] = useState<EditorialWorkflowStage>('draft');
  const [category, setCategory] = useState('thoi-su');
  const [aiAssisted, setAiAssisted] = useState(false);

  // Structured VISTA24 Native Edition fields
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
  const [newSrcCountry, setNewSrcCountry] = useState<EditorialCountryCode>('VN');
  const [citations, setCitations] = useState<Citation[]>([]);

  const [imageUrl, setImageUrl] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [imageRightsKind, setImageRightsKind] = useState<ImageRightsKind>('none');

  // SEO / Corrections / Retraction
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [correctionNotice, setCorrectionNotice] = useState('');
  const [retracted, setRetracted] = useState(false);
  const [retractionReason, setRetractionReason] = useState('');
  const [reviewerName, setReviewerName] = useState('');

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
          countries?: CountryMeta[];
          autoPublishEnabled?: boolean;
        };
        if (Array.isArray(metaJson.countries)) setCountries(metaJson.countries);
        setAutoPublishEnabled(Boolean(metaJson.autoPublishEnabled));
      }
      if (!itemsRes.ok) throw new Error(`HTTP ${itemsRes.status}`);
      const json = (await itemsRes.json()) as { items: StudioItem[]; autoPublishEnabled: boolean };
      setItems(Array.isArray(json.items) ? json.items : []);
      setAutoPublishEnabled(Boolean(json.autoPublishEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Content Studio');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMetaAndItems(countryFilter);
  }, [countryFilter]);

  const activeCountryMeta = useMemo(
    () => countries.find((c) => c.code === countryCode),
    [countries, countryCode],
  );

  const resetForm = () => {
    setEditingId(null);
    setCountryCode('VN');
    setLanguage('vi');
    setLocality('');
    setByline(DEFAULT_BYLINE.VN);
    setTitleVi('');
    setTitleEn('');
    setSummaryVi('');
    setBodyVi('');
    setBodyEn('');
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
    setSeoTitle('');
    setSeoDescription('');
    setScheduledAt('');
    setCorrectionNotice('');
    setRetracted(false);
    setRetractionReason('');
    setReviewerName('');
    setActiveRevisions([]);
    setQcReport(null);
    setViewMode('edit');
  };

  const startEdit = (item: StudioItem) => {
    const cc = item.countryCode || 'VN';
    setEditingId(item.id);
    setCountryCode(cc);
    setNewSrcCountry(cc);
    setLanguage(item.language || DEFAULT_LANG[cc]);
    setLocality(item.locality || '');
    setByline(item.byline || DEFAULT_BYLINE[cc]);
    setTitleVi(item.titleVi);
    setTitleEn(item.titleEn || '');
    setSummaryVi(item.summaryVi || '');
    setBodyVi(item.bodyVi || '');
    setBodyEn(item.bodyEn || '');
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
    setSeoTitle(item.seoTitle || '');
    setSeoDescription(item.seoDescription || '');
    setScheduledAt(item.scheduledAt || '');
    setCorrectionNotice(item.correctionNotice || '');
    setRetracted(Boolean(item.retracted));
    setRetractionReason(item.retractionReason || '');
    setReviewerName(item.reviewerName || '');
    setActiveRevisions(item.revisions || []);
    setQcReport(item.qcReport || null);
    setViewMode('edit');
  };

  const handleCountryChange = (next: EditorialCountryCode) => {
    setCountryCode(next);
    setNewSrcCountry(next);
    setLanguage(DEFAULT_LANG[next]);
    if (!editingId) setByline(DEFAULT_BYLINE[next]);
  };

  const buildPayload = () => {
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
      titleEn,
      summaryVi: summaryVi || lead,
      bodyVi,
      bodyEn,
      contentType,
      originKind,
      stage,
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
      seoTitle: seoTitle || titleVi,
      seoDescription: seoDescription || summaryVi || lead,
      scheduledAt: scheduledAt || null,
      correctionNotice,
      retracted,
      retractionReason,
      revisionNote: editingId ? `Cập nhật bởi ${user.displayName}` : 'Khởi tạo bản tin VISTA24',
    };
  };

  const addSourceSnapshot = () => {
    const cleanUrl = newSrcUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError(isVi ? 'URL nguồn phải bắt đầu bằng https:// hoặc http://.' : 'Source URL must start with https:// or http://.');
      return;
    }
    let host = 'nguồn-báo';
    try {
      host = new URL(cleanUrl).hostname.replace(/^www\./, '');
    } catch {
      host = 'nguồn-báo';
    }
    const snap: SourceSnapshot = {
      id: `src-${Date.now().toString(36)}`,
      outlet: newSrcOutlet.trim() || host,
      author: newSrcAuthor.trim(),
      publishedAt: newSrcDate.trim(),
      url: cleanUrl,
      title: newSrcTitle.trim() || newSrcOutlet.trim() || host,
      excerptWithinRights: newSrcExcerpt.trim(),
      rightsStatus: newSrcRights,
      countryCode: newSrcCountry,
      retracted: false,
    };
    setSourceSnapshots((prev) => [...prev, snap]);
    setNewSrcOutlet('');
    setNewSrcAuthor('');
    setNewSrcDate('');
    setNewSrcUrl('');
    setNewSrcTitle('');
    setNewSrcExcerpt('');
    setError('');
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
          ? isVi
            ? `QC phát hiện ${json.qcReport.blockers.length} lỗi chặn xuất bản.`
            : `QC found ${json.qcReport.blockers.length} publish blocker(s).`
          : json.qcReport.status === 'warn'
            ? isVi
              ? `QC hoàn tất với ${json.qcReport.warnings.length} cảnh báo cần rà soát.`
              : `QC completed with ${json.qcReport.warnings.length} warning(s).`
            : isVi
              ? 'QC đạt chuẩn, sẵn sàng trình duyệt/xuất bản.'
              : 'QC passed and ready for editorial approval.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'QC check failed');
    } finally {
      setCheckingQc(false);
    }
  };

  const handleOpenRssPicker = async () => {
    setShowRssPicker((prev) => !prev);
    if (!showRssPicker && rssCandidates.length === 0) {
      setRssLoading(true);
      try {
        const res = await fetch('/api/news/live');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { articles?: LiveRssCandidate[] };
        setRssCandidates(Array.isArray(json.articles) ? json.articles.slice(0, 24) : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không tải được RSS thực.');
      } finally {
        setRssLoading(false);
      }
    }
  };

  const handleDraftFromRss = async () => {
    const chosen = rssCandidates.filter((a) => selectedRssIds.includes(a.id));
    if (chosen.length === 0) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/content-studio/draft-from-sources', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          countryCode,
          language,
          locality,
          category: chosen[0].category || category,
          contentType: 'daily_briefing',
          sources: chosen.map((a) => ({
            outlet: a.sourceName,
            title: a.titleVi,
            url: a.sourceUrl,
            publishedAt: a.publishedAt || '',
            author: '',
            excerptWithinRights: (a.summaryVi || '').slice(0, 500),
            rightsStatus: 'verified_rss' as SourceRightsStatus,
            countryCode: 'VN' as EditorialCountryCode,
          })),
        }),
      });
      const json = (await res.json()) as { item?: StudioItem; qcReport?: QcReport; error?: string };
      if (!res.ok || !json.item) throw new Error(json.error || `HTTP ${res.status}`);
      setSelectedRssIds([]);
      setShowRssPicker(false);
      startEdit(json.item);
      setQcReport(json.qcReport || json.item.qcReport || null);
      setNotice(
        isVi
          ? 'Đã tạo bản nháp VISTA24 từ dữ kiện nguồn RSS thực. Vui lòng biên tập lại và chạy QC trước khi duyệt.'
          : 'Created grounded draft from live RSS sources. Rewrite in VISTA24 voice and run QC before approval.',
      );
      await loadMetaAndItems(countryFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draft generation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const headers = await authHeaders();
      const payload = buildPayload();
      const res = await fetch(editingId ? `/api/content-studio/${editingId}` : '/api/content-studio', {
        method: editingId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        item?: StudioItem;
        qcReport?: QcReport;
        error?: string;
      };
      if (json.qcReport) setQcReport(json.qcReport);
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setNotice(
        editingId
          ? isVi
            ? 'Đã lưu phiên bản mới.'
            : 'Saved new revision.'
          : isVi
            ? 'Đã tạo bản thảo trong Content Studio.'
            : 'Created draft in Content Studio.',
      );
      if (json.item) startEdit(json.item);
      await loadMetaAndItems(countryFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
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
      setError(err instanceof Error ? err.message : isVi ? 'Không thể xóa bản thảo' : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#B91C1C] font-semibold">
            VISTA24 NATIVE EDITORIAL ENGINE
          </p>
          <h2 className="font-serif text-2xl font-bold text-[#141210] dark:text-[#F4F2ED] mt-0.5">
            {isVi
              ? 'Tòa soạn Nội dung Bản địa & Quy trình Kiểm duyệt'
              : 'Native Editorial Studio & QC Pipeline'}
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
            {isVi
              ? 'Nguồn hợp lệ → Kiểm chứng → Loại trùng → Biên tập VISTA24 → QC → Duyệt thủ công. Tự động xuất bản:'
              : 'Verified source → Fact check → Dedup → VISTA24 edition → QC → Human approval. Auto-publish:'}{' '}
            <strong className="font-mono text-[#141210] dark:text-[#F4F2ED]">
              {autoPublishEnabled ? 'ENABLED' : 'OFF'}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleOpenRssPicker()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#B91C1C] text-[#B91C1C] text-xs font-semibold hover:bg-[#B91C1C] hover:text-white transition-colors"
          >
            <Newspaper className="w-3.5 h-3.5" />
            {isVi ? 'Tạo bản nháp từ RSS thực' : 'Draft from Live RSS'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('edit')}
            className={`px-3 py-1.5 border text-xs font-semibold transition-colors ${
              viewMode === 'edit'
                ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210]'
                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isVi ? 'Biên tập' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('compare')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold transition-colors ${
              viewMode === 'compare'
                ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210]'
                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            {isVi ? 'Đối chiếu nguồn' : 'Source vs Edition'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('seo')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold transition-colors ${
              viewMode === 'seo'
                ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210]'
                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            SEO
          </button>
        </div>
      </div>

      {/* Live RSS Importer Drawer */}
      {showRssPicker && (
        <div className="p-4 border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-[#191614] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[#141210] dark:text-[#F4F2ED]">
                {isVi
                  ? 'Chọn tin từ nguồn RSS Việt Nam thực để dựng bản nháp VISTA24 (tối đa 3 nguồn)'
                  : 'Select live Vietnam RSS stories to draft a grounded VISTA24 edition (up to 3)'}
              </p>
              <p className="text-[11px] text-stone-500">
                {isVi
                  ? 'Không bao giờ dùng tin Việt Nam gắn làm tin địa phương cho TH hoặc ID. Bản nháp luôn ở trạng thái Draft.'
                  : 'Vietnam RSS stories cannot be labeled as TH/ID local news. Output is always saved as draft.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDraftFromRss()}
              disabled={selectedRssIds.length === 0 || saving}
              className="px-3 py-1.5 bg-[#B91C1C] text-white font-semibold disabled:opacity-50"
            >
              {isVi ? `Khởi tạo bản nháp (${selectedRssIds.length})` : `Create Draft (${selectedRssIds.length})`}
            </button>
          </div>
          {rssLoading ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {rssCandidates.map((art) => {
                const checked = selectedRssIds.includes(art.id);
                return (
                  <label
                    key={art.id}
                    className={`flex items-start gap-2 p-2 border cursor-pointer ${
                      checked
                        ? 'border-[#B91C1C] bg-red-50/60 dark:bg-red-950/30'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selectedRssIds.length >= 3}
                      onChange={() =>
                        setSelectedRssIds((prev) =>
                          prev.includes(art.id) ? prev.filter((x) => x !== art.id) : [...prev, art.id].slice(0, 3),
                        )
                      }
                      className="mt-0.5 accent-[#B91C1C]"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-stone-900 dark:text-stone-100 line-clamp-2">{art.titleVi}</p>
                      <p className="text-[10px] font-mono text-stone-500 mt-0.5">
                        {art.sourceName} · VN
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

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

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSave}
          className="xl:col-span-8 space-y-5 p-5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-xs"
        >
          {/* QC Report Banner */}
          {qcReport && (
            <div
              className={`p-3.5 border space-y-2 ${
                qcReport.status === 'blocked'
                  ? 'border-red-600/50 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  : qcReport.status === 'warn'
                    ? 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    : 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  {qcReport.status === 'blocked' ? (
                    <ShieldAlert className="w-4 h-4" />
                  ) : qcReport.status === 'warn' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  {isVi ? 'Báo cáo Kiểm soát Chất lượng (QC):' : 'QC Report:'}{' '}
                  <span className="uppercase font-mono">{qcReport.status}</span>
                </span>
                <span className="font-mono text-[11px] opacity-80">
                  {isVi ? 'Tương đồng nguồn:' : 'Source sim:'} {Math.round(qcReport.maxSourceSimilarity * 100)}% ·{' '}
                  {isVi ? 'Trùng nội bộ:' : 'Internal sim:'} {Math.round(qcReport.maxInternalSimilarity * 100)}%
                </span>
              </div>
              {qcReport.blockers.length > 0 && (
                <ul className="space-y-1 text-[11px] list-disc list-inside">
                  {qcReport.blockers.map((b, i) => (
                    <li key={`blk-${i}`}>
                      <strong>[{isVi ? 'Chặn' : 'Block'}]</strong> {b.message}
                    </li>
                  ))}
                </ul>
              )}
              {qcReport.warnings.length > 0 && (
                <ul className="space-y-1 text-[11px] list-disc list-inside opacity-90">
                  {qcReport.warnings.map((w, i) => (
                    <li key={`wrn-${i}`}>
                      <strong>[{isVi ? 'Lưu ý' : 'Warn'}]</strong> {w.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {viewMode === 'compare' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/40 space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 font-semibold">
                  {isVi ? `Nguồn gốc đối chiếu (${sourceSnapshots.length})` : `Source Snapshots (${sourceSnapshots.length})`}
                </p>
                {sourceSnapshots.length === 0 ? (
                  <p className="text-stone-500">{isVi ? 'Chưa gắn nguồn gốc nào.' : 'No source snapshots attached yet.'}</p>
                ) : (
                  sourceSnapshots.map((s) => (
                    <div key={s.id} className="pb-3 border-b border-stone-200 dark:border-stone-800 last:border-b-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-stone-500">
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {s.outlet} · {s.countryCode}
                        </span>
                        <span>{s.rightsStatus}</span>
                      </div>
                      <p className="font-semibold text-stone-900 dark:text-stone-100">{s.title}</p>
                      {s.excerptWithinRights && (
                        <p className="text-stone-600 dark:text-stone-400 leading-relaxed">{s.excerptWithinRights}</p>
                      )}
                      <p className="text-[10px] text-stone-500">
                        {s.author ? `${s.author} · ` : ''}
                        {s.publishedAt ? `${s.publishedAt.slice(0, 10)} · ` : ''}
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[#B91C1C] hover:underline">
                          URL
                        </a>
                      </p>
                      {s.retracted && (
                        <p className="text-[10px] font-semibold text-red-700 dark:text-red-400">
                          {isVi ? 'Nguồn đã rút bài / đính chính' : 'Source retracted'}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#B91C1C] font-semibold">
                  {byline || DEFAULT_BYLINE[countryCode]} · {countryCode}/{language.toUpperCase()}
                </p>
                <h3 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED]">
                  {titleVi || (isVi ? 'Tiêu đề bản tin VISTA24' : 'VISTA24 headline')}
                </h3>
                {(lead || summaryVi) && (
                  <p className="text-stone-700 dark:text-stone-300 font-medium leading-relaxed">{lead || summaryVi}</p>
                )}
                {splitLines(keyPointsText).length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-mono uppercase text-stone-500">{isVi ? 'Điểm đáng chú ý' : 'Key points'}</p>
                    <ul className="list-disc list-inside space-y-0.5 text-stone-700 dark:text-stone-300">
                      {splitLines(keyPointsText).map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {context && (
                  <div>
                    <p className="text-[10px] font-mono uppercase text-stone-500">{isVi ? 'Bối cảnh' : 'Context'}</p>
                    <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{context}</p>
                  </div>
                )}
                {readerImpact && (
                  <div>
                    <p className="text-[10px] font-mono uppercase text-stone-500">{isVi ? 'Tác động đến người dân' : 'Reader impact'}</p>
                    <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{readerImpact}</p>
                  </div>
                )}
                {watchNext && (
                  <div>
                    <p className="text-[10px] font-mono uppercase text-stone-500">{isVi ? 'Điều cần theo dõi' : 'What to watch'}</p>
                    <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{watchNext}</p>
                  </div>
                )}
              </div>
            </div>
          ) : viewMode === 'seo' ? (
            <div className="space-y-4">
              <div className="p-4 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 space-y-1">
                <p className="text-[10px] font-mono text-stone-500">vista24.asia/original/...</p>
                <h3 className="text-base font-semibold text-blue-700 dark:text-blue-400">
                  {seoTitle || titleVi || (isVi ? 'Tiêu đề SEO sẽ hiển thị tại đây' : 'SEO Title preview')}
                </h3>
                <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                  {seoDescription || lead || summaryVi || (isVi ? 'Mô tả ngắn cho Google & mạng xã hội...' : 'Meta description preview...')}
                </p>
              </div>
              {aiAssisted && (
                <div className="flex items-center gap-2 px-3 py-2 border border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isVi
                      ? 'Nhãn minh bạch: Có sự hỗ trợ của AI và đã qua kiểm duyệt của biên tập viên VISTA24.'
                      : 'Transparency label: Drafted with AI assistance and reviewed by a VISTA24 editor.'}
                  </span>
                </div>
              )}
              {correctionNotice && (
                <div className="px-3 py-2 border border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px]">
                  <strong>{isVi ? 'Đính chính: ' : 'Correction: '}</strong>
                  {correctionNotice}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Country, Language, Locality & Workflow */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold inline-flex items-center gap-1">
                    <Globe2 className="w-3 h-3 text-[#B91C1C]" />
                    {isVi ? 'Thị trường' : 'Country'}
                  </span>
                  <select
                    value={countryCode}
                    onChange={(e) => handleCountryChange(e.target.value as EditorialCountryCode)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="VN" className="dark:bg-stone-900">VN — Việt Nam (vi)</option>
                    <option value="TH" className="dark:bg-stone-900">TH — ประเทศไทย (th)</option>
                    <option value="ID" className="dark:bg-stone-900">ID — Indonesia (id)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Ngôn ngữ' : 'Language'}</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as EditorialLanguageCode)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="vi" className="dark:bg-stone-900">Tiếng Việt (vi)</option>
                    <option value="th" className="dark:bg-stone-900">ไทย (th)</option>
                    <option value="id" className="dark:bg-stone-900">Bahasa Indonesia (id)</option>
                    <option value="en" className="dark:bg-stone-900">English (en)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Địa phương' : 'Locality'}</span>
                  <input
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder={countryCode === 'VN' ? 'TP. Hồ Chí Minh, Hà Nội...' : countryCode === 'TH' ? 'Bangkok...' : 'Jakarta...'}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Trạng thái' : 'Stage'}</span>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as EditorialWorkflowStage)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id} className="dark:bg-stone-900">
                        {isVi ? s.vi : s.en}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {activeCountryMeta && !activeCountryMeta.feedIngestionEnabled && (
                <div className="px-3 py-2 border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-[11px]">
                  {activeCountryMeta.note}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Định dạng' : 'Type'}</span>
                  <select
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value as OriginalContentType)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {CONTENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id} className="dark:bg-stone-900">
                        {isVi ? t.vi : t.en}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Phân loại nguồn' : 'Origin'}</span>
                  <select
                    value={originKind}
                    onChange={(e) => setOriginKind(e.target.value as 'original' | 'aggregated_synthesis' | 'sponsored')}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="aggregated_synthesis" className="dark:bg-stone-900">{isVi ? 'Tổng hợp đa nguồn' : 'Synthesis'}</option>
                    <option value="original" className="dark:bg-stone-900">{isVi ? 'Gốc VISTA24' : 'Original'}</option>
                    <option value="sponsored" className="dark:bg-stone-900">{isVi ? 'Tài trợ' : 'Sponsored'}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Chuyên mục' : 'Category'}</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} className="dark:bg-stone-900">
                        {isVi ? c.labelVi : c.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Byline' : 'Byline'}</span>
                  <input
                    value={byline}
                    onChange={(e) => setByline(e.target.value)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
              </div>

              {/* Headline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Tiêu đề bản tin VISTA24 *' : 'VISTA24 Headline *'}</span>
                  <input
                    required
                    value={titleVi}
                    onChange={(e) => setTitleVi(e.target.value)}
                    placeholder={isVi ? 'Tiêu đề biên tập riêng, chính xác, không giật tít' : 'Original edited headline'}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Tiêu đề Tiếng Anh (tùy chọn)' : 'English Headline (optional)'}</span>
                  <input
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
              </div>

              {/* Structured Native Edition Sections */}
              <div className="p-4 border border-stone-200 dark:border-stone-800 space-y-3 bg-stone-50/50 dark:bg-stone-900/20">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#B91C1C] font-semibold">
                  {isVi ? 'Cấu trúc chuẩn bản tin VISTA24' : 'Standard VISTA24 Native Edition'}
                </p>
                <label className="block space-y-1">
                  <span className="font-semibold">{isVi ? 'Mở đầu & tóm tắt sự kiện (Lead)' : 'Lead & event summary'}</span>
                  <textarea
                    rows={2}
                    value={lead}
                    onChange={(e) => {
                      setLead(e.target.value);
                      if (!summaryVi) setSummaryVi(e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">{isVi ? 'Các điểm đáng chú ý (mỗi dòng 1 ý)' : 'Key highlights (one per line)'}</span>
                  <textarea
                    rows={3}
                    value={keyPointsText}
                    onChange={(e) => setKeyPointsText(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                  />
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold">{isVi ? 'Bối cảnh' : 'Context'}</span>
                    <textarea
                      rows={3}
                      value={context}
                      onChange={(e) => setContext(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold">{isVi ? 'Tác động đến người dân' : 'Reader impact'}</span>
                    <textarea
                      rows={3}
                      value={readerImpact}
                      onChange={(e) => setReaderImpact(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold">{isVi ? 'Điều cần theo dõi' : 'What to watch'}</span>
                    <textarea
                      rows={3}
                      value={watchNext}
                      onChange={(e) => setWatchNext(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                </div>

                {/* Fact vs Commentary vs Projections */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <label className="space-y-1">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {isVi ? 'Dữ kiện đã xác minh' : 'Verified facts'}
                    </span>
                    <textarea
                      rows={2}
                      value={verifiedFactsText}
                      onChange={(e) => setVerifiedFactsText(e.target.value)}
                      placeholder={isVi ? 'Mỗi dòng 1 dữ kiện có nguồn' : 'One fact per line'}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-stone-700 dark:text-stone-300">
                      {isVi ? 'Nhận định biên tập' : 'Editorial commentary'}
                    </span>
                    <textarea
                      rows={2}
                      value={commentaryText}
                      onChange={(e) => setCommentaryText(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      {isVi ? 'Dự báo (nếu có)' : 'Projections'}
                    </span>
                    <textarea
                      rows={2}
                      value={projectionsText}
                      onChange={(e) => setProjectionsText(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#141210]"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">{isVi ? 'Nội dung mở rộng (không sao chép nguyên văn)' : 'Extended body (original prose)'}</span>
                <textarea
                  rows={4}
                  value={bodyVi}
                  onChange={(e) => setBodyVi(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-transparent"
                />
              </label>

              {/* Source Snapshot Manager */}
              <div className="p-3.5 border border-stone-200 dark:border-stone-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Link2 className="w-3.5 h-3.5 text-[#047857]" />
                    {isVi
                      ? `Nguồn gốc, quyền sử dụng & trích dẫn (${sourceSnapshots.length})`
                      : `Sources, rights & attribution (${sourceSnapshots.length})`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                  <input
                    value={newSrcOutlet}
                    onChange={(e) => setNewSrcOutlet(e.target.value)}
                    placeholder={isVi ? 'Tên báo' : 'Outlet'}
                    className="sm:col-span-2 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <input
                    value={newSrcAuthor}
                    onChange={(e) => setNewSrcAuthor(e.target.value)}
                    placeholder={isVi ? 'Tác giả (nếu có)' : 'Author'}
                    className="sm:col-span-2 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <input
                    type="date"
                    value={newSrcDate}
                    onChange={(e) => setNewSrcDate(e.target.value)}
                    className="sm:col-span-2 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <input
                    value={newSrcUrl}
                    onChange={(e) => setNewSrcUrl(e.target.value)}
                    placeholder="https://..."
                    className="sm:col-span-3 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <select
                    value={newSrcRights}
                    onChange={(e) => setNewSrcRights(e.target.value as SourceRightsStatus)}
                    className="sm:col-span-2 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="verified_rss" className="dark:bg-stone-900">verified_rss</option>
                    <option value="licensed" className="dark:bg-stone-900">licensed</option>
                    <option value="pending_review" className="dark:bg-stone-900">pending_review</option>
                    <option value="paywalled_blocked" className="dark:bg-stone-900">paywalled_blocked</option>
                  </select>
                  <select
                    value={newSrcCountry}
                    onChange={(e) => setNewSrcCountry(e.target.value as EditorialCountryCode)}
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="VN" className="dark:bg-stone-900">VN</option>
                    <option value="TH" className="dark:bg-stone-900">TH</option>
                    <option value="ID" className="dark:bg-stone-900">ID</option>
                  </select>
                  <input
                    value={newSrcTitle}
                    onChange={(e) => setNewSrcTitle(e.target.value)}
                    placeholder={isVi ? 'Tiêu đề bài gốc' : 'Original headline'}
                    className="sm:col-span-3 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <input
                    value={newSrcExcerpt}
                    onChange={(e) => setNewSrcExcerpt(e.target.value)}
                    placeholder={isVi ? 'Trích đoạn ngắn để kiểm chứng/chống sao chép' : 'Short excerpt for QC check'}
                    className="sm:col-span-2 px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={addSourceSnapshot}
                    className="px-2.5 py-1.5 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold"
                  >
                    + {isVi ? 'Thêm' : 'Add'}
                  </button>
                </div>

                {sourceSnapshots.length > 0 && (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {sourceSnapshots.map((s) => (
                      <div key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">{s.outlet}</span>{' '}
                          <span className="font-mono text-[10px] text-stone-500">
                            [{s.countryCode} · {s.rightsStatus}]
                          </span>
                          <p className="truncate text-stone-600 dark:text-stone-400">{s.title}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <label className="inline-flex items-center gap-1 cursor-pointer text-amber-700 dark:text-amber-400">
                            <input
                              type="checkbox"
                              checked={Boolean(s.retracted)}
                              onChange={(e) =>
                                setSourceSnapshots((prev) =>
                                  prev.map((x) => (x.id === s.id ? { ...x, retracted: e.target.checked } : x)),
                                )
                              }
                            />
                            {isVi ? 'Rút bài' : 'Retracted'}
                          </label>
                          <button
                            type="button"
                            onClick={() => setSourceSnapshots((prev) => prev.filter((x) => x.id !== s.id))}
                            className="text-red-600 hover:underline"
                          >
                            {isVi ? 'Xóa' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Image Rights */}
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                <label className="sm:col-span-3 space-y-1">
                  <span className="font-semibold inline-flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    {isVi ? 'Ảnh minh họa (URL an toàn, không lấy ảnh báo chưa phép)' : 'Illustration URL (licensed/original only)'}
                  </span>
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="sm:col-span-2 space-y-1">
                  <span className="font-semibold">{isVi ? 'Nguồn / Ghi công ảnh' : 'Credit'}</span>
                  <input
                    value={imageCredit}
                    onChange={(e) => setImageCredit(e.target.value)}
                    placeholder={isVi ? 'VISTA24 / Tên giấy phép' : 'Credit'}
                    className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Bản quyền' : 'Rights'}</span>
                  <select
                    value={imageRightsKind}
                    onChange={(e) => setImageRightsKind(e.target.value as ImageRightsKind)}
                    className="w-full px-2 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="none" className="dark:bg-stone-900">none</option>
                    <option value="original" className="dark:bg-stone-900">original</option>
                    <option value="licensed" className="dark:bg-stone-900">licensed</option>
                    <option value="ai_generated" className="dark:bg-stone-900">ai_generated</option>
                    <option value="pending_review" className="dark:bg-stone-900">pending_review</option>
                  </select>
                </label>
              </div>

              {/* Reviewer, Corrections, Retraction & AI Disclosure */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Người duyệt biên tập (bắt buộc với chủ đề nhạy cảm)' : 'Human reviewer'}</span>
                  <input
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={user.displayName}
                    className="w-full px-3 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{isVi ? 'Lên lịch xuất bản' : 'Scheduled time'}</span>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">{isVi ? 'Thông báo đính chính (nếu cập nhật sau xuất bản)' : 'Correction notice'}</span>
                <input
                  value={correctionNotice}
                  onChange={(e) => setCorrectionNotice(e.target.value)}
                  className="w-full px-3 py-1.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                />
              </label>

              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiAssisted}
                    onChange={(e) => setAiAssisted(e.target.checked)}
                    className="accent-[#B91C1C]"
                  />
                  <span>
                    {isVi
                      ? 'Công bố minh bạch AI hỗ trợ biên tập'
                      : 'Show AI-assistance disclosure'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-red-700 dark:text-red-400">
                  <input
                    type="checkbox"
                    checked={retracted}
                    onChange={(e) => setRetracted(e.target.checked)}
                    className="accent-[#B91C1C]"
                  />
                  <span>{isVi ? 'Thu hồi bản tin (retract)' : 'Retract article'}</span>
                </label>
              </div>
              {retracted && (
                <input
                  value={retractionReason}
                  onChange={(e) => setRetractionReason(e.target.value)}
                  placeholder={isVi ? 'Lý do thu hồi bản tin...' : 'Retraction reason...'}
                  className="w-full px-3 py-1.5 border border-red-400 bg-transparent"
                />
              )}
            </>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={() => void runLiveQcCheck()}
              disabled={checkingQc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-stone-400 dark:border-stone-600 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60"
            >
              {checkingQc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />}
              {isVi ? 'Kiểm tra QC' : 'Run QC'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {editingId ? (isVi ? 'Lưu phiên bản mới' : 'Save revision') : isVi ? 'Tạo bản thảo' : 'Create draft'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 border border-stone-300 dark:border-stone-700 font-semibold"
              >
                {isVi ? 'Tạo bài mới' : 'New piece'}
              </button>
            )}
          </div>
        </form>

        {/* Right Column: Editorial Queue + Version History */}
        <div className="xl:col-span-4 space-y-5">
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              <span className="inline-flex items-center gap-1.5">
                <BookOpenCheck className="w-4 h-4 text-[#B91C1C]" />
                {isVi ? `Quy trình (${items.length})` : `Queue (${items.length})`}
              </span>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value as 'ALL' | EditorialCountryCode)}
                className="text-[10px] font-mono px-1.5 py-0.5 border border-stone-300 dark:border-stone-700 bg-transparent"
                aria-label="Filter by country"
              >
                <option value="ALL" className="dark:bg-stone-900">ALL</option>
                <option value="VN" className="dark:bg-stone-900">VN</option>
                <option value="TH" className="dark:bg-stone-900">TH</option>
                <option value="ID" className="dark:bg-stone-900">ID</option>
              </select>
            </div>
            {loading ? (
              <div className="p-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400 leading-relaxed space-y-2">
                <FilePlus2 className="w-5 h-5 text-stone-400" />
                <p>
                  {isVi
                    ? 'Chưa có bản tin nào trong kho biên tập. Dùng "Tạo bản nháp từ RSS thực" hoặc soạn thảo bên trái (không tạo dữ liệu giả).'
                    : 'No pieces in the editorial queue yet. Draft from live RSS or compose manually.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[460px] overflow-y-auto text-xs">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 space-y-1.5 hover:bg-stone-50 dark:hover:bg-stone-900/40 ${
                      editingId === item.id ? 'bg-red-50/40 dark:bg-red-950/20' : ''
                    }`}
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
                        title={isVi ? 'Xóa' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-mono text-stone-500">
                      <span className="font-semibold text-stone-800 dark:text-stone-200 uppercase">
                        {item.countryCode || 'VN'} · {item.stage}
                      </span>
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
                      {item.retracted && <span className="text-red-600 font-semibold">RETRACTED</span>}
                      <span>{item.sourceSnapshots?.length || item.citations?.length || 0} src</span>
                      <span>v{item.revisions?.[0]?.version || 1}</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {new Date(item.updatedAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeRevisions.length > 0 && (
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] p-4 space-y-2.5 text-xs">
              <p className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] text-stone-600 dark:text-stone-300">
                <History className="w-3.5 h-3.5 text-[#B91C1C]" />
                {isVi ? 'Lịch sử phiên bản' : 'Version History'}
              </p>
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-56 overflow-y-auto">
                {activeRevisions.map((rev) => (
                  <div key={rev.version} className="py-2 space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-stone-500">
                      <span className="font-semibold text-stone-800 dark:text-stone-200">
                        v{rev.version} · {rev.stage}
                      </span>
                      <span>{new Date(rev.updatedAt).toLocaleString('vi-VN')}</span>
                    </div>
                    <p className="text-stone-700 dark:text-stone-300">{rev.note}</p>
                    <p className="text-[10px] text-stone-500">{rev.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
