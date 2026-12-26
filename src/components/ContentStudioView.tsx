import React, { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  Link2,
  Loader2,
  Save,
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

interface Citation {
  id: string;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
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
  scheduledAt: string | null;
  publishedAt: string | null;
  correctionNotice: string;
  revisions: { version: number; actor: string; note: string; stage: string; updatedAt: string }[];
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

interface ContentStudioViewProps {
  lang: Lang;
  user: UserProfile;
}

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({ lang, user }) => {
  const [items, setItems] = useState<StudioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoPublishEnabled, setAutoPublishEnabled] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [titleVi, setTitleVi] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [summaryVi, setSummaryVi] = useState('');
  const [bodyVi, setBodyVi] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [contentType, setContentType] = useState<OriginalContentType>('business_analysis');
  const [originKind, setOriginKind] = useState<'original' | 'aggregated_synthesis' | 'sponsored'>('original');
  const [stage, setStage] = useState<EditorialWorkflowStage>('draft');
  const [category, setCategory] = useState('kinh-doanh');
  const [aiAssisted, setAiAssisted] = useState(false);
  const [citationUrl, setCitationUrl] = useState('');
  const [citationTitle, setCitationTitle] = useState('');
  const [citations, setCitations] = useState<Citation[]>([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [correctionNotice, setCorrectionNotice] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  const authHeaders = async () => {
    const token = await auth.currentUser?.getIdToken().catch(() => '');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadItems = async () => {
    setLoading(true);
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/content-studio', { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { items: StudioItem[]; autoPublishEnabled: boolean };
      setItems(Array.isArray(json.items) ? json.items : []);
      setAutoPublishEnabled(Boolean(json.autoPublishEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Content Studio');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitleVi('');
    setTitleEn('');
    setSummaryVi('');
    setBodyVi('');
    setBodyEn('');
    setContentType('business_analysis');
    setOriginKind('original');
    setStage('draft');
    setCategory('kinh-doanh');
    setAiAssisted(false);
    setCitations([]);
    setSeoTitle('');
    setSeoDescription('');
    setScheduledAt('');
    setCorrectionNotice('');
  };

  const startEdit = (item: StudioItem) => {
    setEditingId(item.id);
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
    setCitations(item.citations || []);
    setSeoTitle(item.seoTitle || '');
    setSeoDescription(item.seoDescription || '');
    setScheduledAt(item.scheduledAt || '');
    setCorrectionNotice(item.correctionNotice || '');
    setPreviewMode(false);
  };

  const addCitation = () => {
    const cleanUrl = citationUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError(lang === 'vi' ? 'URL nguồn phải bắt đầu bằng https:// hoặc http://.' : 'Citation URL must start with https:// or http://.');
      return;
    }
    setCitations((prev) => [
      ...prev,
      {
        id: `cit-${Date.now()}`,
        title: citationTitle.trim() || cleanUrl,
        publisher: new URL(cleanUrl).hostname.replace(/^www\./, ''),
        url: cleanUrl,
        accessedAt: new Date().toISOString(),
      },
    ]);
    setCitationUrl('');
    setCitationTitle('');
    setError('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const headers = await authHeaders();
      const payload = {
        titleVi,
        titleEn,
        summaryVi,
        bodyVi,
        bodyEn,
        contentType,
        originKind,
        stage,
        category,
        authorName: user.displayName,
        aiAssisted,
        citations,
        seoTitle: seoTitle || titleVi,
        seoDescription: seoDescription || summaryVi,
        scheduledAt: scheduledAt || null,
        correctionNotice,
        revisionNote: editingId ? `Cập nhật bởi ${user.displayName}` : 'Tạo bản thảo mới',
      };
      const res = await fetch(editingId ? `/api/content-studio/${editingId}` : '/api/content-studio', {
        method: editingId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setNotice(
        editingId
          ? lang === 'vi'
            ? 'Đã lưu phiên bản mới.'
            : 'Saved new revision.'
          : lang === 'vi'
            ? 'Đã tạo bản thảo trong Content Studio.'
            : 'Created draft in Content Studio.',
      );
      resetForm();
      await loadItems();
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
      await loadItems();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'vi'
            ? 'Không thể xóa bản thảo'
            : 'Delete failed',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#B91C1C]">
            VISTA24 V4.7 · Original Content Studio
          </p>
          <h2 className="font-serif text-xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {lang === 'vi'
              ? 'Xưởng Nội dung Gốc & Quy trình Biên tập'
              : 'Original Content Studio & Editorial Workflow'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {lang === 'vi'
              ? 'Hỗ trợ 10 định dạng nội dung, trích dẫn nguồn kiểm chứng, song ngữ VI/EN, minh bạch AI và đính chính. Tự động xuất bản:'
              : '10 content types, verified citations, VI/EN versions, AI disclosure, and corrections. Auto-publish:'}{' '}
            <strong className="font-mono">{autoPublishEnabled ? 'ENABLED' : 'DISABLED'}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewMode((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          <Eye className="w-3.5 h-3.5" />
          {previewMode ? (lang === 'vi' ? 'Trình soạn thảo' : 'Editor') : lang === 'vi' ? 'Xem trước SEO' : 'SEO Preview'}
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="px-4 py-2.5 rounded-lg border border-red-500/30 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="xl:col-span-7 space-y-4 p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-xs">
          {previewMode ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 space-y-1">
                <p className="text-[10px] font-mono text-stone-500">vista24.asia/bai-viet/...</p>
                <h3 className="text-base font-semibold text-blue-700 dark:text-blue-400">
                  {seoTitle || titleVi || (lang === 'vi' ? 'Tiêu đề SEO sẽ hiển thị tại đây' : 'SEO Title preview')}
                </h3>
                <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                  {seoDescription || summaryVi || (lang === 'vi' ? 'Mô tả ngắn cho Google & mạng xã hội...' : 'Meta description preview...')}
                </p>
              </div>
              {aiAssisted && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'vi'
                      ? 'Nhãn minh bạch: Có sự hỗ trợ của AI và đã qua kiểm duyệt của biên tập viên VISTA24.'
                      : 'Transparency label: Drafted with AI assistance and reviewed by a VISTA24 editor.'}
                  </span>
                </div>
              )}
              {correctionNotice && (
                <div className="px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px]">
                  <strong>{lang === 'vi' ? 'Đính chính: ' : 'Correction: '}</strong>
                  {correctionNotice}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Loại nội dung' : 'Content Type'}</span>
                  <select
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value as OriginalContentType)}
                    className="w-full px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {CONTENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id} className="dark:bg-stone-900">
                        {lang === 'vi' ? t.vi : t.en}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Phân loại nguồn' : 'Origin Kind'}</span>
                  <select
                    value={originKind}
                    onChange={(e) => setOriginKind(e.target.value as 'original' | 'aggregated_synthesis' | 'sponsored')}
                    className="w-full px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    <option value="original" className="dark:bg-stone-900">{lang === 'vi' ? 'Gốc VISTA24' : 'Original'}</option>
                    <option value="aggregated_synthesis" className="dark:bg-stone-900">{lang === 'vi' ? 'Tổng hợp đa nguồn' : 'Aggregated Synthesis'}</option>
                    <option value="sponsored" className="dark:bg-stone-900">{lang === 'vi' ? 'Nội dung tài trợ' : 'Sponsored'}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Trạng thái quy trình' : 'Workflow Stage'}</span>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as EditorialWorkflowStage)}
                    className="w-full px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id} className="dark:bg-stone-900">
                        {lang === 'vi' ? s.vi : s.en}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Tiêu đề Tiếng Việt *' : 'Vietnamese Headline *'}</span>
                  <input
                    required
                    value={titleVi}
                    onChange={(e) => setTitleVi(e.target.value)}
                    placeholder="Ví dụ: Phân tích triển vọng xuất khẩu Việt Nam Q4"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Tiêu đề Tiếng Anh (tuỳ chọn)' : 'English Headline (optional)'}</span>
                  <input
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold">{lang === 'vi' ? 'Tóm tắt / Sapo' : 'Summary / Standfirst'}</span>
                <textarea
                  rows={2}
                  value={summaryVi}
                  onChange={(e) => setSummaryVi(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">{lang === 'vi' ? 'Nội dung Tiếng Việt (không sao chép toàn văn nguồn ngoài)' : 'Body (VI — original synthesis only)'}</span>
                <textarea
                  rows={5}
                  value={bodyVi}
                  onChange={(e) => setBodyVi(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent font-sans"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Chuyên mục' : 'Category'}</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} className="dark:bg-stone-900">
                        {lang === 'vi' ? c.labelVi : c.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">{lang === 'vi' ? 'Lên lịch xuất bản' : 'Scheduled Publish Time'}</span>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                </label>
              </div>

              {/* Citations Manager */}
              <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Link2 className="w-3.5 h-3.5 text-[#047857]" />
                  <span>{lang === 'vi' ? `Nguồn & Trích dẫn kiểm chứng (${citations.length})` : `Verified Sources & Citations (${citations.length})`}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    value={citationTitle}
                    onChange={(e) => setCitationTitle(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tên nguồn / tài liệu' : 'Source title'}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <input
                    value={citationUrl}
                    onChange={(e) => setCitationUrl(e.target.value)}
                    placeholder="https://..."
                    className="sm:col-span-2 px-2.5 py-1.5 rounded border border-stone-300 dark:border-stone-700 bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={addCitation}
                    className="px-2.5 py-1.5 rounded bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-semibold"
                  >
                    + {lang === 'vi' ? 'Thêm' : 'Add'}
                  </button>
                </div>
                {citations.length > 0 && (
                  <ul className="space-y-1 text-[11px]">
                    {citations.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-2 text-stone-600 dark:text-stone-300">
                        <span className="truncate">{c.title} ({c.publisher})</span>
                        <button
                          type="button"
                          onClick={() => setCitations((prev) => prev.filter((x) => x.id !== c.id))}
                          className="text-red-600 hover:underline"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiAssisted}
                  onChange={(e) => setAiAssisted(e.target.checked)}
                  className="accent-[#B91C1C]"
                />
                <span>
                  {lang === 'vi'
                    ? 'Hiển thị công bố minh bạch AI (AI-assisted synthesis disclosure)'
                    : 'Show transparent AI-assistance disclosure badge'}
                </span>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">{lang === 'vi' ? 'Ghi chú đính chính (nếu có)' : 'Correction notice (optional)'}</span>
                <input
                  value={correctionNotice}
                  onChange={(e) => setCorrectionNotice(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                />
              </label>
            </>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {editingId ? (lang === 'vi' ? 'Lưu cập nhật' : 'Save revision') : lang === 'vi' ? 'Tạo bản thảo' : 'Create draft'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold"
              >
                {lang === 'vi' ? 'Hủy chỉnh sửa' : 'Cancel'}
              </button>
            )}
          </div>
        </form>

        {/* Pipeline List */}
        <div className="xl:col-span-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              <BookOpenCheck className="w-4 h-4 text-[#B91C1C]" />
              {lang === 'vi' ? `Danh sách quy trình (${items.length})` : `Editorial Pipeline (${items.length})`}
            </span>
            <FilePlus2 className="w-4 h-4" />
          </div>
          {loading ? (
            <div className="p-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              {lang === 'vi'
                ? 'Chưa có bài viết gốc nào trong Content Studio. Khởi tạo bản thảo đầu tiên ở khung bên trái (hệ thống không tạo dữ liệu giả).'
                : 'No original pieces in Content Studio yet. Create your first draft on the left (zero fabricated seed entries).'}
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[540px] overflow-y-auto text-xs">
              {items.map((item) => (
                <div key={item.id} className="p-4 space-y-1.5 hover:bg-stone-50 dark:hover:bg-stone-900/40">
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
                      className="text-stone-400 hover:text-red-600"
                      title={lang === 'vi' ? 'Xóa' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-stone-500">
                    <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 uppercase">
                      {item.stage}
                    </span>
                    <span>{item.contentType}</span>
                    <span>· {item.citations?.length || 0} src</span>
                    <span>· rev v{item.revisions?.[0]?.version || 1}</span>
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
      </div>
    </div>
  );
};
