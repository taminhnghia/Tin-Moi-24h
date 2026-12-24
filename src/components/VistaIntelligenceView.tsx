import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  Layers,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type { Lang } from '../types';

type IntelTab = 'sectors' | 'search' | 'trust' | 'radar' | 'market';

interface SectorInfo {
  id: string;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  signalCount: number;
}

interface IntelligenceSignal {
  articleId: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  sectors: string[];
  relevanceScore?: number;
  matchedTerms?: string[];
  contentSignal?: 'news_report' | 'commentary_or_estimate';
}

interface IntelligenceSnapshot {
  generatedAt: string;
  methodologyNote: string;
  epistemicNotice: {
    facts: string;
    estimates: string;
    aiInterpretations: string;
  };
  sectors: SectorInfo[];
  activeSources: { name: string; count: number }[];
  signals: IntelligenceSignal[];
}

interface IndustryDef {
  id: string;
  labelVi: string;
  labelEn: string;
}

interface MarketIndicator {
  id: string;
  group: string;
  labelVi: string;
  labelEn: string;
  status: 'NOT_CONNECTED' | 'DELAYED_PUBLIC_NEWS_ONLY';
  sourceNote: string;
  value: null;
  currency: null;
  updatedAt: null;
}

interface RadarReport {
  generatedAt: string;
  industry: string;
  period: 'daily' | 'weekly' | 'monthly';
  windowHours: number;
  signalCount: number;
  sourceCount: number;
  sources: string[];
  items: { articleId: string; title: string; sourceName: string; sourceUrl: string; publishedAt: string }[];
  attributionNote: string;
}

interface TrustCompareResult {
  query: string;
  totalMatched: number;
  uniqueSourceCount: number;
  sourceBreakdown: { name: string; count: number }[];
  evidenceQuality: 'high_diversity' | 'moderate_diversity' | 'single_or_no_source';
  factVsOpinionSummary: { newsReports: number; commentaryOrEstimates: number };
  items: IntelligenceSignal[];
  truthDisclaimer: string;
}

interface VistaIntelligenceViewProps {
  lang: Lang;
  onBackHome: () => void;
}

export const VistaIntelligenceView: React.FC<VistaIntelligenceViewProps> = ({ lang, onBackHome }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<IntelTab>('sectors');
  const [sector, setSector] = useState('all');
  const [data, setData] = useState<IntelligenceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Semantic Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<IntelligenceSignal[]>([]);
  const [searchMeta, setSearchMeta] = useState<{ total: number; disclaimer: string } | null>(null);

  // Trust & Compare
  const [trustQuery, setTrustQuery] = useState('');
  const [trustLoading, setTrustLoading] = useState(false);
  const [trustResult, setTrustResult] = useState<TrustCompareResult | null>(null);

  // 16-Industry Radar Report
  const [industries, setIndustries] = useState<IndustryDef[]>([]);
  const [selectedIndustry, setSelectedIndustry] = useState('banking');
  const [radarPeriod, setRadarPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarReport, setRadarReport] = useState<RadarReport | null>(null);

  // Market Intelligence Catalog
  const [marketCatalog, setMarketCatalog] = useState<{ notice: string; indicators: MarketIndicator[] } | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);

  const loadSnapshot = async (sec: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/intelligence/snapshot?sector=${encodeURIComponent(sec)}`);
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Failed to load signals');
      else setData(json);
    } catch {
      setError(isVi ? 'Không thể kết nối máy chủ tín hiệu.' : 'Unable to reach intelligence API.');
    } finally {
      setLoading(false);
    }
  };

  const loadMasterData = async () => {
    try {
      const res = await fetch('/api/vista/master-data');
      if (res.ok) {
        const json = await res.json();
        setIndustries(Array.isArray(json.industries) ? json.industries : []);
      }
    } catch {
      // ignore transient error; user can retry
    }
  };

  const loadMarketCatalog = async () => {
    setMarketLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/market-intelligence/catalog');
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Failed to load market catalog');
      else setMarketCatalog(json);
    } catch {
      setError(isVi ? 'Không thể tải danh mục chỉ số thị trường.' : 'Unable to load market catalog.');
    } finally {
      setMarketLoading(false);
    }
  };

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearchLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/intelligence/search?q=${encodeURIComponent(searchQuery.trim())}`);
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Search failed');
      else {
        setSearchResults(Array.isArray(json.results) ? json.results : []);
        setSearchMeta({ total: Number(json.totalMatches || 0), disclaimer: String(json.disclaimer || '') });
      }
    } catch {
      setError(isVi ? 'Không thể tìm kiếm lúc này.' : 'Search temporarily unavailable.');
    } finally {
      setSearchLoading(false);
    }
  };

  const runTrustCompare = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (trustQuery.trim().length < 2) return;
    setTrustLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/intelligence/trust-compare?q=${encodeURIComponent(trustQuery.trim())}`);
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Compare failed');
      else setTrustResult(json);
    } catch {
      setError(isVi ? 'Không thể đối chiếu đa nguồn lúc này.' : 'Compare temporarily unavailable.');
    } finally {
      setTrustLoading(false);
    }
  };

  const loadRadarReport = async (indId: string, period: 'daily' | 'weekly' | 'monthly') => {
    setRadarLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/intelligence/radar-report?industry=${encodeURIComponent(indId)}&period=${encodeURIComponent(period)}`,
      );
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Radar report failed');
      else setRadarReport(json);
    } catch {
      setError(isVi ? 'Không thể tạo báo cáo radar lúc này.' : 'Radar report temporarily unavailable.');
    } finally {
      setRadarLoading(false);
    }
  };

  useEffect(() => {
    void loadSnapshot(sector);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sector]);

  useEffect(() => {
    void loadMasterData();
  }, []);

  useEffect(() => {
    if (tab === 'market' && !marketCatalog) void loadMarketCatalog();
    if (tab === 'radar' && !radarReport) void loadRadarReport(selectedIndustry, radarPeriod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const tabBtn = (id: IntelTab, label: string, Icon: React.ComponentType<{ className?: string }>) => (
    <button
      key={id}
      type="button"
      onClick={() => setTab(id)}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
        tab === id
          ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
          : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </button>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
        <div>
          <button type="button" onClick={onBackHome} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
            ← {isVi ? 'Trang chủ' : 'Home'}
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B91C1C] mt-1">
            VISTA INTELLIGENCE V5
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">
            {isVi ? 'Tín hiệu Kinh doanh & Thị trường Việt Nam' : 'Vietnam Business & Market Intelligence'}
          </h1>
        </div>
        {tab === 'sectors' && (
          <button
            type="button"
            onClick={() => void loadSnapshot(sector)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isVi ? 'Làm mới' : 'Refresh'}
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {tabBtn('sectors', isVi ? '10 Nhóm ngành' : '10 Sectors', Layers)}
        {tabBtn('search', isVi ? 'Tìm kiếm ngữ nghĩa' : 'Semantic Search', Search)}
        {tabBtn('trust', isVi ? 'Trust & Compare' : 'Trust & Compare', Scale)}
        {tabBtn('radar', isVi ? 'Radar 16 ngành' : '16-Industry Radar', BarChart3)}
        {tabBtn('market', isVi ? 'Thị trường & Hàng hóa' : 'Market Intelligence', TrendingUp)}
      </div>

      {/* Epistemic Separation Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-xs">
        <div>
          <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {isVi ? 'Dữ kiện xác minh' : 'Verified Facts'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.facts || (isVi ? 'Tiêu đề và nguồn RSS công khai đã dẫn link.' : 'Headlines & publisher URLs from public RSS.')}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {isVi ? 'Ước tính / Dự báo' : 'Estimates / Forecasts'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.estimates || (isVi ? 'Chưa kết nối feed tài chính chuyên dụng.' : 'No external market estimate feed connected.')}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase tracking-wider text-[#B91C1C]">
            {isVi ? 'Diễn giải AI' : 'AI Interpretation'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.aiInterpretations || (isVi ? 'Luôn tách riêng và yêu cầu biên tập viên duyệt.' : 'Always labeled separately and human-reviewed.')}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* TAB 1: 10 SECTORS */}
      {tab === 'sectors' && (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSector('all')}
              className={`px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors ${
                sector === 'all'
                  ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                  : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              {isVi ? 'Tất cả 10 ngành' : 'All 10 Sectors'}
            </button>
            {(data?.sectors || []).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSector(s.id)}
                className={`px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors ${
                  sector === s.id
                    ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                    : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {isVi ? s.labelVi : s.labelEn} ({s.signalCount})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3 space-y-3">
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-20 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
                  ))}
                </div>
              ) : (data?.signals || []).length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500 border border-stone-200 dark:border-stone-800 rounded-xl">
                  {isVi ? 'Chưa có tín hiệu khớp nhóm ngành hiện tại.' : 'No live signals match this sector right now.'}
                </div>
              ) : (
                (data?.signals || []).map((sig) => (
                  <article
                    key={sig.articleId}
                    className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                        {sig.sourceName} · {sig.publishedAt ? new Date(sig.publishedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US') : ''}
                      </p>
                      <h2 className="font-serif font-semibold text-base text-[#141210] dark:text-[#F4F2ED]">
                        {sig.title}
                      </h2>
                    </div>
                    {sig.sourceUrl && (
                      <a
                        href={sig.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                      >
                        {isVi ? 'Nguồn' : 'Source'} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </article>
                ))
              )}
            </div>

            <aside className="space-y-3 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] h-fit">
              <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#B91C1C]" />
                {isVi ? 'Nguồn tín hiệu hoạt động' : 'Active Sources'}
              </h3>
              <ul className="space-y-2 text-xs">
                {(data?.activeSources || []).map((src) => (
                  <li key={src.name} className="flex justify-between">
                    <span>{src.name}</span>
                    <span className="font-mono text-stone-500">{src.count}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </>
      )}

      {/* TAB 2: SEMANTIC SEARCH */}
      {tab === 'search' && (
        <div className="space-y-4">
          <form onSubmit={runSearch} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isVi ? 'Ví dụ: lãi suất ngân hàng, cà phê robusta, AI bán dẫn...' : 'e.g. interest rate, coffee exports, AI chips...'}
              className="flex-1 min-w-[240px] px-3.5 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]"
            />
            <button
              type="submit"
              disabled={searchLoading || searchQuery.trim().length < 2}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white disabled:opacity-50"
            >
              {searchLoading ? (isVi ? 'Đang tìm...' : 'Searching...') : isVi ? 'Tìm tín hiệu' : 'Search'}
            </button>
          </form>

          {searchMeta && (
            <p className="text-xs text-stone-500">
              {isVi ? `Tìm thấy ${searchMeta.total} tín hiệu khớp.` : `${searchMeta.total} matched signals.`} {searchMeta.disclaimer}
            </p>
          )}

          <div className="space-y-3">
            {searchResults.map((sig) => (
              <article
                key={sig.articleId}
                className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                    {sig.sourceName} · {isVi ? 'Điểm khớp' : 'Score'}: {sig.relevanceScore}
                  </p>
                  <h2 className="font-serif font-semibold text-base">{sig.title}</h2>
                </div>
                {sig.sourceUrl && (
                  <a
                    href={sig.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                  >
                    {isVi ? 'Nguồn' : 'Source'} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TRUST & COMPARE */}
      {tab === 'trust' && (
        <div className="space-y-4">
          <form onSubmit={runTrustCompare} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={trustQuery}
              onChange={(e) => setTrustQuery(e.target.value)}
              placeholder={isVi ? 'Nhập chủ đề cần đối chiếu đa nguồn (vd: giá vàng, tỷ giá USD)...' : 'Topic to cross-check across sources...'}
              className="flex-1 min-w-[240px] px-3.5 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]"
            />
            <button
              type="submit"
              disabled={trustLoading || trustQuery.trim().length < 2}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white disabled:opacity-50"
            >
              {trustLoading ? (isVi ? 'Đang đối chiếu...' : 'Comparing...') : isVi ? 'Đối chiếu nguồn' : 'Compare Sources'}
            </button>
          </form>

          {trustResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
                  <p className="text-stone-500 uppercase tracking-wider">{isVi ? 'Số nguồn độc lập' : 'Unique Sources'}</p>
                  <p className="text-2xl font-bold mt-1">{trustResult.uniqueSourceCount}</p>
                </div>
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
                  <p className="text-stone-500 uppercase tracking-wider">{isVi ? 'Bản tin / Sự kiện' : 'News Reports'}</p>
                  <p className="text-2xl font-bold mt-1">{trustResult.factVsOpinionSummary.newsReports}</p>
                </div>
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
                  <p className="text-stone-500 uppercase tracking-wider">{isVi ? 'Nhận định / Ước tính' : 'Commentary / Estimates'}</p>
                  <p className="text-2xl font-bold mt-1">{trustResult.factVsOpinionSummary.commentaryOrEstimates}</p>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs">
                {trustResult.truthDisclaimer}
              </div>

              <div className="space-y-2">
                {trustResult.items.map((item) => (
                  <div
                    key={item.articleId}
                    className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-mono uppercase text-stone-500">
                        {item.sourceName} · {item.contentSignal === 'commentary_or_estimate'
                          ? (isVi ? 'Nhận định / Dự báo' : 'Commentary / Estimate')
                          : (isVi ? 'Tin tường thuật' : 'News Report')}
                      </p>
                      <p className="font-serif font-semibold text-sm">{item.title}</p>
                    </div>
                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-xs font-semibold text-[#B91C1C] hover:underline inline-flex items-center gap-1"
                      >
                        {isVi ? 'Nguồn' : 'Source'} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: 16-INDUSTRY RADAR REPORT */}
      {tab === 'radar' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedIndustry}
              onChange={(e) => {
                setSelectedIndustry(e.target.value);
                void loadRadarReport(e.target.value, radarPeriod);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]"
            >
              {(industries.length > 0 ? industries : [{ id: 'banking', labelVi: 'Ngân hàng', labelEn: 'Banking' }]).map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {isVi ? ind.labelVi : ind.labelEn}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-stone-300 dark:border-stone-700 overflow-hidden text-xs">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setRadarPeriod(p);
                    void loadRadarReport(selectedIndustry, p);
                  }}
                  className={`px-3 py-2 font-semibold ${
                    radarPeriod === p ? 'bg-[#B91C1C] text-white' : 'bg-white dark:bg-[#161412]'
                  }`}
                >
                  {p === 'daily' ? (isVi ? '48 giờ' : 'Daily') : p === 'weekly' ? (isVi ? '7 ngày' : 'Weekly') : (isVi ? '30 ngày' : 'Monthly')}
                </button>
              ))}
            </div>
          </div>

          {radarLoading ? (
            <div className="h-32 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
          ) : radarReport ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap justify-between gap-2 text-xs">
                <span>
                  <strong>{radarReport.industry}</strong> · {radarReport.signalCount} {isVi ? 'tín hiệu' : 'signals'} · {radarReport.sourceCount} {isVi ? 'nguồn' : 'sources'}
                </span>
                <span className="text-stone-500">{radarReport.attributionNote}</span>
              </div>
              {radarReport.items.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-500 border border-stone-200 dark:border-stone-800 rounded-xl">
                  {isVi ? 'Chưa có bài viết RSS công khai khớp ngành trong khung thời gian này.' : 'No live RSS items matched this industry window.'}
                </div>
              ) : (
                radarReport.items.map((item) => (
                  <article
                    key={item.articleId}
                    className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] font-mono uppercase text-stone-500">{item.sourceName}</p>
                      <h3 className="font-serif font-semibold text-sm mt-0.5">{item.title}</h3>
                    </div>
                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-xs font-semibold text-[#B91C1C] hover:underline inline-flex items-center gap-1"
                      >
                        {isVi ? 'Nguồn' : 'Source'} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </article>
                ))
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 5: MARKET INTELLIGENCE CATALOG */}
      {tab === 'market' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs">
            {marketCatalog?.notice || (isVi
              ? 'Các chỉ số giá thị trường trực tiếp chưa kết nối nguồn cấp phép. Hệ thống giữ value=null để không tạo số liệu giả.'
              : 'Live market price feeds are not connected yet. Values remain null to avoid fabricated quotes.')}
          </div>

          {marketLoading ? (
            <div className="h-32 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(marketCatalog?.indicators || []).map((ind) => (
                <div
                  key={ind.id}
                  className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif font-semibold text-sm">{isVi ? ind.labelVi : ind.labelEn}</h3>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 border border-stone-300 dark:border-stone-700 rounded">
                      {ind.status === 'DELAYED_PUBLIC_NEWS_ONLY'
                        ? (isVi ? 'Chỉ tín hiệu tin' : 'Public News Only')
                        : (isVi ? 'Chưa kết nối' : 'Not Connected')}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500">{ind.sourceNote}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
