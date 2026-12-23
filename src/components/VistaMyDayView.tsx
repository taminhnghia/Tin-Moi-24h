import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Clock,
  CloudSun,
  ExternalLink,
  RefreshCw,
  Sun,
  Sunset,
  Sunrise,
  TrendingUp,
} from 'lucide-react';
import type { Lang, NewsArticle } from '../types';
import { loadWorkspaceState } from '../lib/vistaPlatform';

interface VistaMyDayViewProps {
  articles: NewsArticle[];
  lang: Lang;
  followedCategories: string[];
  bookmarkedIds: Set<string>;
  onSelectArticle: (article: NewsArticle) => void;
  onBack: () => void;
}

type DayEdition = 'morning' | 'midday' | 'evening';
type ReadMinutes = 1 | 3 | 5 | 10;

interface DailyUtilitySnapshot {
  updatedAt?: string;
  city?: string;
  weather?: { tempC?: number | null; condition?: string; aqi?: number | null; source?: string };
  fx?: { usdVnd?: number | null; eurVnd?: number | null; source?: string };
  vnIndex?: { value?: number | null; changePct?: number | null; source?: string };
  gold?: { usdPerOz?: number | null; source?: string };
}

function detectCurrentEdition(): DayEdition {
  const hour = new Date().getHours();
  if (hour < 11) return 'morning';
  if (hour < 17) return 'midday';
  return 'evening';
}

export const VistaMyDayView: React.FC<VistaMyDayViewProps> = ({
  articles,
  lang,
  followedCategories,
  bookmarkedIds,
  onSelectArticle,
  onBack,
}) => {
  const [edition, setEdition] = useState<DayEdition>(detectCurrentEdition);
  const [minutes, setMinutes] = useState<ReadMinutes>(3);
  const [utilities, setUtilities] = useState<DailyUtilitySnapshot | null>(null);
  const [loadingUtil, setLoadingUtil] = useState(false);

  const loadUtilities = async () => {
    setLoadingUtil(true);
    try {
      const resp = await fetch('/api/utilities/daily');
      if (resp.ok) {
        const data = (await resp.json()) as DailyUtilitySnapshot;
        setUtilities(data);
      }
    } catch {
      // Honest degradation — UI shows unavailable when API fails
    } finally {
      setLoadingUtil(false);
    }
  };

  useEffect(() => {
    void loadUtilities();
  }, []);

  const workspace = useMemo(() => loadWorkspaceState(), []);
  const storyLimit = minutes === 1 ? 3 : minutes === 3 ? 6 : minutes === 5 ? 10 : 16;

  const sortedArticles = useMemo(() => {
    return [...articles].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
  }, [articles]);

  const topStories = useMemo(() => sortedArticles.slice(0, storyLimit), [sortedArticles, storyLimit]);

  const followedStories = useMemo(() => {
    if (followedCategories.length === 0) return sortedArticles.slice(0, 5);
    return sortedArticles.filter((a) => followedCategories.includes(a.category)).slice(0, 6);
  }, [sortedArticles, followedCategories]);

  const businessAlerts = useMemo(() => {
    const terms = [...workspace.watchCompanies, ...workspace.watchIndustries].map((t) =>
      t.toLowerCase(),
    );
    if (terms.length === 0) return [];
    return sortedArticles
      .filter((a) => {
        const hay = `${a.titleVi} ${a.summaryVi}`.toLowerCase();
        return terms.some((term) => term.length >= 2 && hay.includes(term));
      })
      .slice(0, 5);
  }, [sortedArticles, workspace]);

  const savedStories = useMemo(() => {
    return sortedArticles.filter((a) => bookmarkedIds.has(a.id)).slice(0, 6);
  }, [sortedArticles, bookmarkedIds]);

  const latestArticleTime = sortedArticles[0]?.publishedAt || null;

  const editionMeta: Record<
    DayEdition,
    { labelVi: string; labelEn: string; descVi: string; descEn: string; icon: React.ReactNode }
  > = {
    morning: {
      labelVi: 'Bản sáng',
      labelEn: 'Morning',
      descVi: 'Tổng quan tin đêm qua, tín hiệu vĩ mô và ưu tiên đầu ngày.',
      descEn: 'Overnight developments, macro context, and morning priorities.',
      icon: <Sunrise className="w-4 h-4" />,
    },
    midday: {
      labelVi: 'Bản trưa',
      labelEn: 'Midday',
      descVi: 'Cập nhật nhanh chuyển động thị trường và chủ đề đang nổi.',
      descEn: 'Fast midday check on market movement and developing stories.',
      icon: <Sun className="w-4 h-4" />,
    },
    evening: {
      labelVi: 'Bản tối',
      labelEn: 'Evening',
      descVi: 'Tổng kết điểm chính trong ngày và bài đọc sâu chưa xem.',
      descEn: 'End-of-day wrap-up and saved reading you can finish calmly.',
      icon: <Sunset className="w-4 h-4" />,
    },
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 tm24-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200 dark:border-stone-800">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Back to Discover' : 'Quay lại Trang chủ'}
          </button>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B91C1C] dark:text-red-400 font-semibold">
            VISTA24 · {lang === 'en' ? 'Personal Daily Briefing' : 'Điểm tin cá nhân mỗi ngày'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {lang === 'en' ? 'My Day' : 'Ngày của tôi'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            {lang === 'en' ? editionMeta[edition].descEn : editionMeta[edition].descVi}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Edition switcher */}
          <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded-md overflow-hidden bg-white dark:bg-stone-900">
            {(['morning', 'midday', 'evening'] as DayEdition[]).map((ed) => (
              <button
                key={ed}
                type="button"
                onClick={() => setEdition(ed)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  edition === ed
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {editionMeta[ed].icon}
                {lang === 'en' ? editionMeta[ed].labelEn : editionMeta[ed].labelVi}
              </button>
            ))}
          </div>

          {/* Reading length selector */}
          <div className="flex items-center border border-stone-200 dark:border-stone-700 rounded-md overflow-hidden bg-white dark:bg-stone-900">
            {([1, 3, 5, 10] as ReadMinutes[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m)}
                className={`px-2.5 py-1.5 text-xs font-mono tabular-nums whitespace-nowrap cursor-pointer transition-colors ${
                  minutes === m
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Freshness & Honest Utility Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-stone-500 dark:text-stone-400 border-b border-stone-200/80 dark:border-stone-800 tabular-nums">
        <div className="flex flex-wrap items-center gap-2">
          <Clock className="w-3.5 h-3.5" />
          <span>
            {lang === 'en' ? 'Edition length:' : 'Thời lượng đọc:'} {minutes}{' '}
            {lang === 'en' ? 'min' : 'phút'} ({topStories.length}{' '}
            {lang === 'en' ? 'stories' : 'tin'})
          </span>
          <span>·</span>
          <span>
            {lang === 'en' ? 'Latest feed item:' : 'Bản tin mới nhất:'}{' '}
            {latestArticleTime ? new Date(latestArticleTime).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') : '—'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void loadUtilities()}
          disabled={loadingUtil}
          className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingUtil ? 'animate-spin' : ''}`} />
          {lang === 'en' ? 'Refresh context' : 'Làm mới chỉ số'}
        </button>
      </div>

      {/* Real Market & Weather Context Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-b border-stone-200 dark:border-stone-800">
        <div className="p-3.5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-1">
            <span>{lang === 'en' ? 'Local Weather' : 'Thời tiết'}</span>
            <CloudSun className="w-3.5 h-3.5" />
          </div>
          <div className="text-lg font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
            {utilities?.weather?.tempC != null ? `${utilities.weather.tempC}°C` : '—'}
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate mt-0.5">
            {utilities?.weather?.aqi != null
              ? `AQI ${utilities.weather.aqi} · Open-Meteo`
              : lang === 'en'
                ? 'Live feed unavailable'
                : 'Chưa có dữ liệu trực tiếp'}
          </div>
        </div>

        <div className="p-3.5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 mb-1">
            <span>VN-Index</span>
            <TrendingUp className="w-3.5 h-3.5" />
          </div>
          <div className="text-lg font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
            {utilities?.vnIndex?.value != null ? utilities.vnIndex.value.toFixed(2) : '—'}
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
            {utilities?.vnIndex?.changePct != null
              ? `${utilities.vnIndex.changePct >= 0 ? '+' : ''}${utilities.vnIndex.changePct.toFixed(2)}% · ${lang === 'en' ? 'delayed' : 'tham chiếu'}`
              : lang === 'en'
                ? 'Unavailable'
                : 'Tạm chưa có dữ liệu'}
          </div>
        </div>

        <div className="p-3.5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70">
          <div className="text-xs text-stone-500 dark:text-stone-400 mb-1">USD / VND</div>
          <div className="text-lg font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
            {utilities?.fx?.usdVnd != null
              ? Math.round(utilities.fx.usdVnd).toLocaleString('en-US')
              : '—'}
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            {utilities?.fx?.source || (lang === 'en' ? 'Reference rate' : 'Tỷ giá tham chiếu')}
          </div>
        </div>

        <div className="p-3.5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/70">
          <div className="text-xs text-stone-500 dark:text-stone-400 mb-1">
            {lang === 'en' ? 'Gold (XAU/USD)' : 'Vàng thế giới (XAU)'}
          </div>
          <div className="text-lg font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
            {utilities?.gold?.usdPerOz != null
              ? `$${Math.round(utilities.gold.usdPerOz).toLocaleString('en-US')}`
              : '—'}
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            {utilities?.updatedAt
              ? `${lang === 'en' ? 'Ref:' : 'Cập nhật:'} ${new Date(utilities.updatedAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN')}`
              : lang === 'en'
                ? 'Source timestamp pending'
                : 'Chưa có mốc giờ nguồn'}
          </div>
        </div>
      </div>

      {/* Main 2-Column Editorial Briefing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
        <div className="lg:col-span-8 space-y-5">
          <h2 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400">
            {lang === 'en' ? `Top ${topStories.length} Briefing Stories` : `${topStories.length} tin trọng tâm`}
          </h2>
          {topStories.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-6">
              {lang === 'en'
                ? 'No live articles loaded yet. Return to Discover to refresh feeds.'
                : 'Chưa có bài viết trực tiếp. Vui lòng quay lại Trang chủ để làm mới nguồn tin.'}
            </p>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
              {topStories.map((article, idx) => (
                <article
                  key={article.id}
                  onClick={() => onSelectArticle(article)}
                  className="py-4 cursor-pointer group flex gap-4 items-start"
                >
                  <span className="font-mono text-xs tabular-nums text-stone-400 dark:text-stone-500 pt-1 w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-stone-500 dark:text-stone-400 mb-1 tabular-nums">
                      {article.sourceName} · {article.category} ·{' '}
                      {new Date(article.publishedAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <h3 className="font-serif text-lg font-medium text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors leading-snug">
                      {lang === 'en' && article.titleEn ? article.titleEn : article.titleVi}
                    </h3>
                    <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 line-clamp-2">
                      {lang === 'en' && article.summaryEn ? article.summaryEn : article.summaryVi}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Right Margin Rail */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Business Watch Alerts */}
          <div className="border-t border-stone-200 dark:border-stone-800 pt-4">
            <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3">
              {lang === 'en' ? 'Business Watch Alerts' : 'Tín hiệu doanh nghiệp theo dõi'}
            </h3>
            {businessAlerts.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                {lang === 'en'
                  ? 'No current headlines match your watched companies or industries.'
                  : 'Chưa có tin mới khớp với doanh nghiệp hoặc ngành bạn đang theo dõi.'}
              </p>
            ) : (
              <ul className="space-y-3">
                {businessAlerts.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectArticle(item)}
                      className="text-left group cursor-pointer w-full"
                    >
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">
                        {item.sourceName}
                      </div>
                      <div className="text-sm font-medium text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-red-400 leading-snug">
                        {lang === 'en' && item.titleEn ? item.titleEn : item.titleVi}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Followed Topics */}
          <div className="border-t border-stone-200 dark:border-stone-800 pt-4">
            <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3">
              {lang === 'en' ? 'Followed Topics' : 'Chủ đề đã theo dõi'}
            </h3>
            <ul className="space-y-3">
              {followedStories.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(item)}
                    className="text-left group cursor-pointer w-full flex items-start justify-between gap-2"
                  >
                    <span className="text-sm text-stone-800 dark:text-stone-200 group-hover:text-[#B91C1C] dark:group-hover:text-red-400 leading-snug">
                      {lang === 'en' && item.titleEn ? item.titleEn : item.titleVi}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-1" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Saved Reading */}
          <div className="border-t border-stone-200 dark:border-stone-800 pt-4">
            <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3 flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Saved Reading' : 'Bài đã lưu'}
            </h3>
            {savedStories.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {lang === 'en'
                  ? 'Bookmark articles to keep them queued for your evening wrap.'
                  : 'Hãy lưu bài viết yêu thích để đọc lại trong bản tin buổi tối.'}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {savedStories.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectArticle(item)}
                      className="text-left text-sm text-stone-800 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-red-400 cursor-pointer leading-snug"
                    >
                      {lang === 'en' && item.titleEn ? item.titleEn : item.titleVi}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-[11px] text-stone-500 dark:text-stone-400 border-t border-stone-200 dark:border-stone-800 pt-3 leading-relaxed">
            {lang === 'en'
              ? 'Availability note: Scheduled push alerts require a verified background push server. In-tab updates run while VISTA24 is open.'
              : 'Lưu ý minh bạch: Thông báo đẩy chạy nền cần máy chủ Web Push riêng. Hiện tại bản tin cập nhật trực tiếp khi bạn mở VISTA24.'}
          </p>
        </aside>
      </div>
    </section>
  );
};
