import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Globe,
  Loader2,
  Mail,
  RefreshCw,
  SearchCheck,
} from 'lucide-react';
import type { Lang } from '../types';
import { auth } from '../lib/firebase';
import { buildCsvDocument } from '../lib/vistaEntities';

interface AnalyticsPayload {
  scope: string;
  dateRange: '7d' | '14d' | '30d' | 'all';
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  articleReads: number;
  engagedSessions: number;
  readingCompletions: number;
  avgCompletionPct: number;
  returningVisits: number;
  newVisits: number;
  avgEngagementSec: number;
  channels: Record<'direct' | 'search' | 'social' | 'referral', number>;
  devices: Record<'desktop' | 'mobile' | 'tablet', number>;
  topCategories: { category: string; count: number }[];
  topArticles: { articleId: string; title: string; category: string; reads: number }[];
  topSearches: { query: string; count: number }[];
  dailyPageViews: { date: string; pageViews: number; articleReads: number; uniqueVisitors: number }[];
  comparisonPeriod: {
    previousPageViews: number;
    pageViewsDeltaPct: number | null;
    previousArticleReads: number;
    articleReadsDeltaPct: number | null;
  };
  newsletterCount: number;
  newsletterConfirmedCount: number;
  newsletterPendingCount: number;
  newsletterUnsubscribedCount: number;
  newsletterConversionRatePct: number | null;
  unsubscribeRatePct: number | null;
  persistence: {
    mode: string;
    durableAcrossInstances: boolean;
    degradedReason: string | null;
    deliveryProvider: { status: string; reason: string };
  };
  dataQuality: {
    traffic: 'MEASURED' | 'ZERO';
    searchConsole: 'UNAVAILABLE';
    searchConsoleReason: string;
    adsenseRevenue: 'REQUIRES_OAUTH';
  };
}

interface SeoDiagPayload {
  checkedAt: string;
  gscVerificationConfigured: boolean;
  sitemapIndexUrl: string;
  subSitemaps: string[];
  robotsUrl: string;
  rssUrl: string;
  totalArticlesScanned: number;
  totalOriginalScanned: number;
  duplicateTitles: string[];
  missingMetadata: { id: string; title: string; issue: string }[];
  thinContent: { id: string; title: string; wordCount: number }[];
}

export const VistaAnalyticsDashboard: React.FC<{ lang: Lang; mode?: 'analytics' | 'seo' | 'newsletter' }> = ({
  lang,
  mode = 'analytics',
}) => {
  const [range, setRange] = useState<'7d' | '14d' | '30d' | 'all'>('30d');
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [seoDiag, setSeoDiag] = useState<SeoDiagPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async (nextRange = range) => {
    setLoading(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken().catch(() => '');
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [aRes, sRes] = await Promise.all([
        fetch(`/api/vista/analytics/summary?range=${nextRange}`, { headers }),
        fetch('/api/seo/diagnostics', { headers }),
      ]);
      if (aRes.ok) {
        setAnalytics((await aRes.json()) as AnalyticsPayload);
      } else {
        setError(`Analytics HTTP ${aRes.status}`);
      }
      if (sRes.ok) {
        setSeoDiag((await sRes.json()) as SeoDiagPayload);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load diagnostics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(range);
  }, [range]);

  const exportCsv = () => {
    if (!analytics) return;
    const rows: (string | number)[][] = analytics.dailyPageViews.map((d) => [
      d.date,
      d.pageViews,
      d.articleReads,
      d.uniqueVisitors,
    ]);
    const csv = buildCsvDocument(['date', 'pageViews', 'articleReads', 'uniqueVisitors'], rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#B91C1C]">
            VISTA24 V4.7 · {mode === 'seo' ? 'SEO Discovery Diagnostics' : mode === 'newsletter' ? 'Newsletter & Audience' : 'Unified Analytics'}
          </p>
          <h2 className="font-serif text-xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {mode === 'seo'
              ? lang === 'vi'
                ? 'Chẩn đoán SEO & Lập chỉ mục Google'
                : 'SEO & Google Discovery Diagnostics'
              : mode === 'newsletter'
                ? lang === 'vi'
                  ? 'Quản lý Bản tin Newsletter V2 & Độc giả'
                  : 'Newsletter V2 & Audience Retention'
                : lang === 'vi'
                  ? 'Bảng Phân tích Nội dung & Độc giả (Dữ liệu thực)'
                  : 'Content & Audience Analytics (Real Data Only)'}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as '7d' | '14d' | '30d' | 'all')}
            className="px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent font-mono"
          >
            <option value="7d" className="dark:bg-stone-900">7d</option>
            <option value="14d" className="dark:bg-stone-900">14d</option>
            <option value="30d" className="dark:bg-stone-900">30d</option>
            <option value="all" className="dark:bg-stone-900">All</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!analytics}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => void loadData(range)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {lang === 'vi' ? 'Làm mới' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-lg border border-red-500/30 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {analytics?.persistence?.degradedReason && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-mono uppercase text-[10px]">
              STORAGE MODE: {analytics.persistence.mode}
            </strong>
            <p className="mt-0.5 text-[11px] leading-relaxed">{analytics.persistence.degradedReason}</p>
          </div>
        </div>
      )}

      {loading && !analytics ? (
        <div className="p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
        </div>
      ) : (
        <>
          {(mode === 'analytics' || mode === 'newsletter') && analytics && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: lang === 'vi' ? 'Lượt xem trang' : 'Pageviews', value: analytics.pageViews, badge: analytics.dataQuality.traffic },
                  { label: lang === 'vi' ? 'Khách duy nhất (ẩn danh)' : 'Unique Visitors', value: analytics.uniqueVisitors, badge: analytics.dataQuality.traffic },
                  { label: lang === 'vi' ? 'Lượt đọc bài' : 'Article Reads', value: analytics.articleReads, badge: analytics.dataQuality.traffic },
                  { label: lang === 'vi' ? 'Đọc sâu (≥30s)' : 'Engaged Sessions', value: analytics.engagedSessions, badge: analytics.dataQuality.traffic },
                  { label: lang === 'vi' ? 'Hoàn thành bài (≥75%)' : 'Completions (≥75%)', value: analytics.readingCompletions, badge: analytics.dataQuality.traffic },
                  { label: lang === 'vi' ? 'Newsletter hoạt động' : 'Active Subscribers', value: analytics.newsletterCount, badge: 'MEASURED' },
                  { label: lang === 'vi' ? 'Tỷ lệ hủy đăng ký' : 'Unsubscribe Rate', value: analytics.unsubscribeRatePct !== null ? `${analytics.unsubscribeRatePct}%` : '—', badge: analytics.unsubscribeRatePct !== null ? 'MEASURED' : 'ZERO' },
                  { label: 'Google Search Console', value: '—', badge: 'UNAVAILABLE' },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-stone-500">{kpi.label}</span>
                      <span className={`font-mono text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        kpi.badge === 'MEASURED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : kpi.badge === 'UNAVAILABLE'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                      }`}>
                        {kpi.badge}
                      </span>
                    </div>
                    <p className="font-mono text-2xl font-bold text-stone-900 dark:text-stone-50 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-[#B91C1C]" />
                    {lang === 'vi' ? 'Nguồn truy cập & Thiết bị' : 'Traffic Sources & Devices'}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    {Object.entries(analytics.channels).map(([k, v]) => (
                      <div key={k} className="flex justify-between px-2.5 py-1.5 rounded bg-stone-50 dark:bg-stone-900">
                        <span>{k}</span>
                        <strong>{v}</strong>
                      </div>
                    ))}
                    {Object.entries(analytics.devices).map(([k, v]) => (
                      <div key={k} className="flex justify-between px-2.5 py-1.5 rounded bg-stone-50 dark:bg-stone-900">
                        <span>{k}</span>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-[#047857]" />
                    {lang === 'vi' ? 'Trạng thái Nhà cung cấp Email' : 'Email Delivery Provider'}
                  </div>
                  <p className="font-mono text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    {analytics.persistence.deliveryProvider.status}
                  </p>
                  <p className="text-[11px] text-stone-500 leading-relaxed">
                    {analytics.persistence.deliveryProvider.reason}
                  </p>
                </div>
              </div>
            </>
          )}

          {seoDiag && (
            <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold inline-flex items-center gap-2">
                  <SearchCheck className="w-4 h-4 text-[#047857]" />
                  {lang === 'vi' ? 'Chẩn đoán SEO & Sitemap Index' : 'SEO Diagnostics & Sitemap Index'}
                </h3>
                <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                  seoDiag.gscVerificationConfigured
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}>
                  GSC Meta: {seoDiag.gscVerificationConfigured ? 'CONFIGURED' : 'NOT SET'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono">
                <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-800">
                  <div className="text-stone-500">Duplicate titles</div>
                  <div className="text-lg font-bold">{seoDiag.duplicateTitles.length}</div>
                </div>
                <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-800">
                  <div className="text-stone-500">Missing meta/OG</div>
                  <div className="text-lg font-bold">{seoDiag.missingMetadata.length}</div>
                </div>
                <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-800">
                  <div className="text-stone-500">Thin content</div>
                  <div className="text-lg font-bold">{seoDiag.thinContent.length}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 dark:bg-stone-800">
                  <Globe className="w-3 h-3" /> {seoDiag.sitemapIndexUrl}
                </span>
                {seoDiag.subSitemaps.map((sm) => (
                  <span key={sm} className="px-2.5 py-1 rounded border border-stone-200 dark:border-stone-700">
                    {sm}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
