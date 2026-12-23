import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Building2,
  Clock,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { addNoteToWorkspace, loadWorkspaceState, saveWorkspaceState } from '../lib/vistaPlatform';
import { BUSINESS_RADAR_TEMPLATES, type BusinessRadarTemplate } from '../lib/vistaEntities';

interface BusinessRadarViewProps {
  lang: Lang;
  articles: NewsArticle[];
  onBack: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onOpenWorkspace: () => void;
}

interface UtilitiesSnapshot {
  updatedAt?: string;
  fx?: { usdVnd?: number; eurVnd?: number; source?: string };
  vnIndex?: { value?: number; changePct?: number; source?: string };
  gold?: { usdPerOz?: number; changePct?: number; source?: string };
  crypto?: { btcUsd?: number; ethUsd?: number; source?: string };
}

interface SavedRadarReport {
  id: string;
  createdAt: string;
  cadence: 'daily' | 'weekly';
  title: string;
  keyword: string;
  lens: 'all' | 'risk' | 'opportunity' | 'policy';
  templateLabel: string;
  signalCount: number;
  markdown: string;
}

const RADAR_REPORTS_KEY = 'tm24_radar_reports_v1';

function loadSavedRadarReports(): SavedRadarReport[] {
  try {
    const raw = window.localStorage.getItem(RADAR_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedRadarReport[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

function saveRadarReports(list: SavedRadarReport[]) {
  try {
    window.localStorage.setItem(RADAR_REPORTS_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

const RISK_KEYWORDS = /(rủi ro|cảnh báo|sụt giảm|thua lỗ|phạt|thuế|lạm phát|suy thoái|biến động|điều tra|nợ xấu|đình trệ|khó khăn)/i;
const OPPORTUNITY_KEYWORDS = /(tăng trưởng|kỷ lục|đầu tư|xuất khẩu|fdi|niêm yết|mở rộng|hợp tác|đột phá|hưởng lợi|ưu đãi|phục hồi|lãi lớn)/i;
const POLICY_KEYWORDS = /(chính phủ|ngân hàng nhà nước|quốc hội|bộ tài chính|nghị định|thông tư|chính sách|lãi suất|quy hoạch|pháp lý)/i;

function foldText(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export const BusinessRadarView: React.FC<BusinessRadarViewProps> = ({
  lang,
  articles,
  onBack,
  onSelectArticle,
  onOpenWorkspace,
}) => {
  const [utilities, setUtilities] = useState<UtilitiesSnapshot | null>(null);
  const [loadingMarkets, setLoadingMarkets] = useState(false);
  const [marketError, setMarketError] = useState('');
  const [companies, setCompanies] = useState<string[]>(() => loadWorkspaceState().watchCompanies);
  const [industries, setIndustries] = useState<string[]>(() => loadWorkspaceState().watchIndustries);
  const [newCompany, setNewCompany] = useState('');
  const [newIndustry, setNewIndustry] = useState('');
  const [activeLens, setActiveLens] = useState<'all' | 'risk' | 'opportunity' | 'policy'>('all');
  const [cadenceMode, setCadenceMode] = useState<'daily' | 'weekly'>('daily');
  const [keywordFilter, setKeywordFilter] = useState('');
  const [savedReports, setSavedReports] = useState<SavedRadarReport[]>(() => loadSavedRadarReports());
  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState('');

  const applyTemplate = (tpl: BusinessRadarTemplate) => {
    setActiveTemplateId(tpl.id);
    const nextCompanies = Array.from(new Set(tpl.companies)).slice(0, 20);
    const nextIndustries = Array.from(new Set([tpl.labelVi, ...tpl.keywords.slice(0, 4)])).slice(0, 18);
    persistLists(nextCompanies, nextIndustries);
    setSavedNotice(
      lang === 'vi'
        ? `Đã áp dụng mẫu "${tpl.labelVi}" (${tpl.reportCadence}). Bạn có thể chỉnh sửa tự do.`
        : `Loaded "${tpl.labelEn}" template (${tpl.reportCadence}). You can edit all fields.`,
    );
    window.setTimeout(() => setSavedNotice(''), 3500);
  };

  const fetchMarkets = async () => {
    setLoadingMarkets(true);
    setMarketError('');
    try {
      const resp = await fetch('/api/utilities/daily?city=hcm');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as UtilitiesSnapshot;
      setUtilities(json);
    } catch {
      setMarketError(
        lang === 'vi'
          ? 'Chưa thể làm mới dữ liệu thị trường lúc này.'
          : 'Market snapshot temporarily unavailable.',
      );
    } finally {
      setLoadingMarkets(false);
    }
  };

  useEffect(() => {
    void fetchMarkets();
  }, []);

  const persistLists = (nextCompanies: string[], nextIndustries: string[]) => {
    const ws = loadWorkspaceState();
    saveWorkspaceState({ ...ws, watchCompanies: nextCompanies, watchIndustries: nextIndustries });
    setCompanies(nextCompanies);
    setIndustries(nextIndustries);
  };

  const handleAddCompany = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCompany.trim().slice(0, 40);
    if (!cleaned || companies.includes(cleaned)) return;
    persistLists([...companies, cleaned].slice(0, 25), industries);
    setNewCompany('');
  };

  const handleAddIndustry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newIndustry.trim().slice(0, 40);
    if (!cleaned || industries.includes(cleaned)) return;
    persistLists(companies, [...industries, cleaned].slice(0, 20));
    setNewIndustry('');
  };

  const bizArticles = useMemo(() => {
    const relevantCats = new Set(['kinh-doanh', 'bat-dong-san', 'cong-nghe', 'phap-luat', 'the-gioi', 'thoi-su']);
    return articles.filter((a) => relevantCats.has(a.category));
  }, [articles]);

  const filteredByCadence = useMemo(() => {
    const windowMs = cadenceMode === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - windowMs;
    const inWindow = bizArticles.filter((a) => {
      const ts = new Date(a.publishedAt).getTime();
      return Number.isFinite(ts) ? ts >= cutoff : true;
    });
    return inWindow.length >= 4 ? inWindow : bizArticles;
  }, [bizArticles, cadenceMode]);

  const watchMatches = useMemo(() => {
    const terms = [...companies, ...industries].map(foldText).filter((t) => t.length >= 2);
    const kw = foldText(keywordFilter.trim());
    const pool = filteredByCadence.filter((a) => {
      if (!kw) return true;
      return foldText(`${a.titleVi} ${a.summaryVi} ${a.sourceName}`).includes(kw);
    });
    if (terms.length === 0) return pool;
    const matched = pool.filter((a) => {
      const hay = foldText(`${a.titleVi} ${a.summaryVi} ${a.sourceName}`);
      return terms.some((t) => hay.includes(t));
    });
    return kw ? matched : matched.length >= 4 ? matched : pool;
  }, [filteredByCadence, companies, industries, keywordFilter]);

  const signals = useMemo(() => {
    const sourcePool = watchMatches;
    const risk = sourcePool.filter((a) => RISK_KEYWORDS.test(`${a.titleVi} ${a.summaryVi}`));
    const opportunity = sourcePool.filter((a) => OPPORTUNITY_KEYWORDS.test(`${a.titleVi} ${a.summaryVi}`));
    const policy = sourcePool.filter((a) => POLICY_KEYWORDS.test(`${a.titleVi} ${a.summaryVi}`));
    return { risk, opportunity, policy, all: sourcePool };
  }, [watchMatches]);

  const displayed = signals[activeLens].slice(0, 16);

  const buildBriefMarkdown = () => {
    const ts = new Date().toISOString();
    const tpl = BUSINESS_RADAR_TEMPLATES.find((t) => t.id === activeTemplateId);
    return [
      `# VISTA24 Business Radar 2.0 — ${cadenceMode === 'daily' ? 'Daily' : 'Weekly'} Brief`,
      `Generated: ${ts}`,
      `Template: ${tpl ? (lang === 'vi' ? tpl.labelVi : tpl.labelEn) : 'Custom Watchlist'}`,
      `Lens: ${activeLens}${keywordFilter.trim() ? ` · Filter: "${keywordFilter.trim()}"` : ''}`,
      `Data note: Market indicators are delayed public feeds; verify before trading.`,
      ``,
      `## Market Snapshot`,
      `- VN-Index: ${utilities?.vnIndex?.value ?? 'N/A'} pts (source: ${utilities?.vnIndex?.source || 'delayed feed'})`,
      `- USD/VND: ${utilities?.fx?.usdVnd ?? 'N/A'} VND (source: ${utilities?.fx?.source || 'public FX'})`,
      `- Gold (XAU): ${utilities?.gold?.usdPerOz ?? 'N/A'} USD/oz (source: ${utilities?.gold?.source || 'delayed feed'})`,
      ``,
      `## Watchlist`,
      `- Companies: ${companies.join(', ') || 'None'}`,
      `- Industries: ${industries.join(', ') || 'None'}`,
      ``,
      `## Key Signals (${displayed.length})`,
      ...displayed.map(
        (a, i) => `${i + 1}. **${a.titleVi}** — _${a.sourceName}_ (${a.publishedAt.slice(0, 10)})\n   ${a.sourceUrl}`,
      ),
    ].join('\n');
  };

  const downloadMarkdown = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportExecutiveBrief = () => {
    downloadMarkdown(
      `vista24-business-brief-${cadenceMode}-${new Date().toISOString().slice(0, 10)}.md`,
      buildBriefMarkdown(),
    );
  };

  const saveReportToArchive = () => {
    const tpl = BUSINESS_RADAR_TEMPLATES.find((t) => t.id === activeTemplateId);
    const report: SavedRadarReport = {
      id: `radar-${Date.now()}`,
      createdAt: new Date().toISOString(),
      cadence: cadenceMode,
      title: `${cadenceMode === 'daily' ? (lang === 'vi' ? 'Bản tin ngày' : 'Daily Brief') : lang === 'vi' ? 'Tổng hợp tuần' : 'Weekly Brief'} · ${tpl ? (lang === 'vi' ? tpl.labelVi : tpl.labelEn) : lang === 'vi' ? 'Tùy chỉnh' : 'Custom'}`,
      keyword: keywordFilter.trim(),
      lens: activeLens,
      templateLabel: tpl ? (lang === 'vi' ? tpl.labelVi : tpl.labelEn) : 'Custom',
      signalCount: displayed.length,
      markdown: buildBriefMarkdown(),
    };
    const next = [report, ...savedReports].slice(0, 30);
    setSavedReports(next);
    saveRadarReports(next);
    setSavedNotice(
      lang === 'vi'
        ? `Đã lưu báo cáo vào kho lưu trữ cục bộ (${next.length}).`
        : `Saved report to local archive (${next.length}).`,
    );
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  const deleteSavedReport = (id: string) => {
    const next = savedReports.filter((r) => r.id !== id);
    setSavedReports(next);
    saveRadarReports(next);
  };

  const saveBriefToWorkspace = () => {
    addNoteToWorkspace({
      folderId: 'default-macro',
      title: `Business Radar Brief · ${new Date().toLocaleDateString('vi-VN')}`,
      body: displayed
        .slice(0, 8)
        .map((a) => `• ${a.titleVi} (${a.sourceName})`)
        .join('\n'),
      sourceName: 'VISTA24 Business Radar',
      provenance: 'source',
    });
    setSavedNotice(
      lang === 'vi' ? 'Đã lưu bản tin điều hành vào Workspace.' : 'Brief saved to Research Workspace.',
    );
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  const formattedUpdated = utilities?.updatedAt
    ? new Date(utilities.updatedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-[#B91C1C] transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Về trang chủ' : 'Back to Discover'}
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B91C1C]">
            VISTA24 · Markets & Business Intelligence
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            Business Radar
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
            {lang === 'vi'
              ? 'Theo dõi chỉ số thị trường (ghi rõ nguồn & độ trễ), ngành nghề, doanh nghiệp và tín hiệu rủi ro / chính sách từ tin gốc.'
              : 'Track market indicators (with source & delay disclosure), companies, industries, policy shifts, and risk/opportunity signals.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-stone-300 dark:border-stone-700 rounded-lg overflow-hidden text-xs font-semibold">
            {(['daily', 'weekly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCadenceMode(mode)}
                className={`px-2.5 py-1.5 transition-colors ${
                  cadenceMode === mode
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-white dark:bg-[#191614] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {mode === 'daily'
                  ? lang === 'vi'
                    ? 'Ngày (24h)'
                    : 'Daily (24h)'
                  : lang === 'vi'
                    ? 'Tuần (7d)'
                    : 'Weekly (7d)'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={fetchMarkets}
            disabled={loadingMarkets}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMarkets ? 'animate-spin' : ''}`} />
            {lang === 'vi' ? 'Làm mới' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={saveReportToArchive}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Lưu báo cáo' : 'Archive Report'}
          </button>
          <button
            type="button"
            onClick={saveBriefToWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Lưu Workspace' : 'Save Brief'}
          </button>
          <button
            type="button"
            onClick={exportExecutiveBrief}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] rounded-lg hover:opacity-90 transition-opacity"
          >
            <Download className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Xuất Markdown' : 'Export MD'}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between px-4 py-2.5 text-xs bg-[#047857]/10 border border-[#047857]/30 text-[#047857] dark:text-emerald-300 rounded-lg">
          <span>{savedNotice}</span>
          <button type="button" onClick={onOpenWorkspace} className="font-semibold underline">
            {lang === 'vi' ? 'Mở Workspace' : 'Open Workspace'}
          </button>
        </div>
      )}

      {/* 10 Editable Industry Monitoring Templates */}
      <section className="space-y-2.5 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
            {lang === 'vi' ? '10 mẫu theo dõi ngành (có thể chỉnh sửa)' : '10 Editable Industry Templates'}
          </h2>
          {activeTemplateId && (
            <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
              {BUSINESS_RADAR_TEMPLATES.find((t) => t.id === activeTemplateId)?.reportCadence}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {BUSINESS_RADAR_TEMPLATES.map((tpl) => {
            const active = activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`text-left px-3 py-2 text-xs border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#B91C1C] bg-[#B91C1C]/8 text-[#B91C1C] dark:text-red-300 font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-stone-700 dark:text-stone-300 hover:border-stone-400 dark:hover:border-stone-600'
                }`}
              >
                <div className="truncate">{lang === 'vi' ? tpl.labelVi : tpl.labelEn}</div>
                <div className="text-[10px] font-normal text-stone-500 dark:text-stone-400 truncate">
                  {tpl.reportCadence} · {tpl.companies.length} {lang === 'vi' ? 'DN' : 'co.'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Verified Market Snapshot Grid with explicit source, unit, timestamp & delay label */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="w-3.5 h-3.5" />
            {lang === 'vi'
              ? `Dữ liệu có độ trễ · Cập nhật gần nhất ${formattedUpdated}`
              : `Delayed public feed · Last updated ${formattedUpdated}`}
          </span>
          {marketError && <span className="text-amber-700 dark:text-amber-400">{marketError}</span>}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'VN-Index',
              value:
                typeof utilities?.vnIndex?.value === 'number'
                  ? utilities.vnIndex.value.toLocaleString('en-US', { maximumFractionDigits: 2 })
                  : '—',
              unit: 'pts',
              change: utilities?.vnIndex?.changePct,
              source: utilities?.vnIndex?.source || 'Public delayed feed',
            },
            {
              label: 'USD / VND',
              value:
                typeof utilities?.fx?.usdVnd === 'number'
                  ? Math.round(utilities.fx.usdVnd).toLocaleString('vi-VN')
                  : '—',
              unit: 'VND',
              source: utilities?.fx?.source || 'FX reference feed',
            },
            {
              label: lang === 'vi' ? 'Vàng thế giới (XAU)' : 'Gold Spot (XAU)',
              value:
                typeof utilities?.gold?.usdPerOz === 'number'
                  ? utilities.gold.usdPerOz.toLocaleString('en-US', { maximumFractionDigits: 1 })
                  : '—',
              unit: 'USD/oz',
              change: utilities?.gold?.changePct,
              source: utilities?.gold?.source || 'Delayed commodity feed',
            },
            {
              label: 'Bitcoin (BTC)',
              value:
                typeof utilities?.crypto?.btcUsd === 'number'
                  ? Math.round(utilities.crypto.btcUsd).toLocaleString('en-US')
                  : '—',
              unit: 'USD',
              source: utilities?.crypto?.source || 'Public market feed',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="p-4 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-1.5"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {card.label}
              </div>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-xl font-bold text-[#141210] dark:text-[#F4F2ED]">{card.value}</span>
                <span className="text-[11px] text-stone-500">{card.unit}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500 dark:text-stone-400">
                <span className="truncate">{card.source}</span>
                {typeof card.change === 'number' && (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      card.change >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {card.change >= 0 ? '+' : ''}
                    {card.change.toFixed(2)}%
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Watchlists */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="p-4 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#141210] dark:text-[#F4F2ED]">
              <Building2 className="w-4 h-4 text-[#B91C1C]" />
              {lang === 'vi' ? 'Doanh nghiệp & Đối thủ theo dõi' : 'Companies & Competitors'}
            </div>
            <form onSubmit={handleAddCompany} className="flex gap-2">
              <input
                type="text"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder={lang === 'vi' ? 'VD: Vinamilk, MWG...' : 'e.g. FPT, Vinamilk...'}
                className="flex-1 px-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-red-800"
                aria-label="Add company"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {companies.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-stone-200 dark:border-stone-700 rounded-md bg-stone-50 dark:bg-stone-900"
                >
                  {c}
                  <button
                    type="button"
                    onClick={() => persistLists(companies.filter((x) => x !== c), industries)}
                    className="text-stone-400 hover:text-[#B91C1C]"
                    aria-label={`Remove ${c}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#141210] dark:text-[#F4F2ED]">
              <TrendingUp className="w-4 h-4 text-[#047857]" />
              {lang === 'vi' ? 'Ngành & Lĩnh vực trọng tâm' : 'Industries Monitored'}
            </div>
            <form onSubmit={handleAddIndustry} className="flex gap-2">
              <input
                type="text"
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder={lang === 'vi' ? 'VD: Năng lượng, Logistics...' : 'e.g. Energy, Logistics...'}
                className="flex-1 px-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-semibold bg-[#141210] dark:bg-stone-200 text-white dark:text-[#141210] rounded-md"
                aria-label="Add industry"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {industries.map((ind) => (
                <span
                  key={ind}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-stone-200 dark:border-stone-700 rounded-md bg-stone-50 dark:bg-stone-900"
                >
                  {ind}
                  <button
                    type="button"
                    onClick={() => persistLists(companies, industries.filter((x) => x !== ind))}
                    className="text-stone-400 hover:text-[#B91C1C]"
                    aria-label={`Remove ${ind}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="p-4 border border-amber-500/30 bg-amber-500/5 rounded-lg text-xs text-stone-600 dark:text-stone-300 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Lưu ý minh bạch dữ liệu' : 'Data Transparency Notice'}
            </div>
            <p className="leading-relaxed">
              {lang === 'vi'
                ? 'Tín hiệu rủi ro/cơ hội được lọc tự động từ tiêu đề báo chí công khai, không phải khuyến nghị đầu tư tài chính.'
                : 'Signals are derived heuristically from public headlines and do not constitute financial or investment advice.'}
            </p>
          </div>

          <div className="p-4 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              <span>{lang === 'vi' ? `Báo cáo đã lưu (${savedReports.length})` : `Saved Reports (${savedReports.length})`}</span>
              <span className="font-mono text-[10px] font-normal text-stone-400">local</span>
            </div>
            {savedReports.length === 0 ? (
              <p className="text-[11px] text-stone-500">
                {lang === 'vi'
                  ? 'Nhấn "Lưu báo cáo" để lưu bản tin ngày/tuần vào kho cục bộ.'
                  : 'Click "Archive Report" to save daily/weekly snapshots locally.'}
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {savedReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-2.5 border border-stone-200 dark:border-stone-800 rounded-md bg-stone-50 dark:bg-stone-900/60 space-y-1 text-[11px]"
                  >
                    <div className="font-semibold text-[#141210] dark:text-[#F4F2ED] leading-snug">
                      {rep.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500 font-mono tabular-nums">
                      <span>
                        {new Date(rep.createdAt).toLocaleDateString('vi-VN')} · {rep.signalCount} sig.
                      </span>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadMarkdown(
                              `vista24-radar-${rep.cadence}-${rep.createdAt.slice(0, 10)}.md`,
                              rep.markdown,
                            )
                          }
                          className="text-stone-600 dark:text-stone-300 hover:text-[#B91C1C]"
                          aria-label="Export saved report"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedReport(rep.id)}
                          className="text-stone-400 hover:text-[#B91C1C]"
                          aria-label="Delete saved report"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Right: Signals Feed */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', vi: `Tất cả (${signals.all.length})`, en: `All (${signals.all.length})` },
                  { id: 'risk', vi: `Rủi ro (${signals.risk.length})`, en: `Risk (${signals.risk.length})` },
                  {
                    id: 'opportunity',
                    vi: `Cơ hội (${signals.opportunity.length})`,
                    en: `Opportunity (${signals.opportunity.length})`,
                  },
                  { id: 'policy', vi: `Chính sách (${signals.policy.length})`, en: `Policy (${signals.policy.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLens(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors ${
                    activeLens === tab.id
                      ? 'border-[#B91C1C] text-[#B91C1C]'
                      : 'border-transparent text-stone-500 hover:text-[#141210] dark:hover:text-stone-200'
                  }`}
                >
                  {lang === 'vi' ? tab.vi : tab.en}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                placeholder={lang === 'vi' ? 'Lọc từ khóa...' : 'Filter keyword...'}
                className="w-full pl-8 pr-7 py-1 text-xs bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
              />
              {keywordFilter && (
                <button
                  type="button"
                  onClick={() => setKeywordFilter('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  aria-label="Clear filter"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {displayed.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 border border-dashed border-stone-300 dark:border-stone-700 rounded-lg">
              {lang === 'vi'
                ? 'Chưa có tín hiệu khớp bộ lọc này trong bản tin hiện tại.'
                : 'No live stories match this lens right now.'}
            </div>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg">
              {displayed.map((art) => (
                <article
                  key={art.id}
                  className="p-4 hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-[#B91C1C]">{art.sourceName}</span>
                    <span className="font-mono tabular-nums">
                      {new Date(art.publishedAt).toLocaleString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(art)}
                    className="text-left font-serif text-base font-bold text-[#141210] dark:text-[#F4F2ED] hover:text-[#B91C1C] transition-colors leading-snug"
                  >
                    {art.titleVi}
                  </button>
                  <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                    {art.summaryVi}
                  </p>
                  <div className="flex items-center gap-3 pt-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(art)}
                      className="font-semibold text-[#141210] dark:text-stone-200 hover:text-[#B91C1C]"
                    >
                      {lang === 'vi' ? 'Phân tích chi tiết' : 'Inspect story'}
                    </button>
                    {art.sourceUrl && (
                      <a
                        href={art.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-stone-500 hover:text-[#B91C1C]"
                      >
                        {lang === 'vi' ? 'Bài gốc' : 'Original'}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
