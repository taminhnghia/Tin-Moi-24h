import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Clock, GitCommitHorizontal, Newspaper, X } from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { EventCluster } from '../lib/eventClustering';
import { formatRelativeTime } from '../lib/i18n';
import { EditorialImage } from './EditorialImage';

interface EventTimelineModalProps {
  clusters: EventCluster[];
  initialClusterId?: string | null;
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export const EventTimelineModal: React.FC<EventTimelineModalProps> = ({
  clusters,
  initialClusterId,
  lang,
  onClose,
  onOpenArticle,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    () => initialClusterId || clusters[0]?.id || ''
  );

  useEffect(() => {
    if (initialClusterId) setSelectedId(initialClusterId);
  }, [initialClusterId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeCluster = clusters.find((c) => c.id === selectedId) || clusters[0];
  const getCatLabel = (catId: string) => {
    const m = CATEGORIES.find((c) => c.id === catId);
    return lang === 'vi' ? m?.labelVi || catId : m?.labelEn || catId;
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[86] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Bản đồ Tin nóng & Dòng thời gian sự kiện' : 'Breaking Event Timelines'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-4xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#B91C1C] text-white flex items-center justify-center shrink-0">
              <GitCommitHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C] dark:text-[#F87171]">
                {lang === 'vi'
                  ? `Bản đồ Tin nóng · ${clusters.length} tuyến sự kiện đang diễn biến`
                  : `Breaking Map · ${clusters.length} Active Storylines`}
              </p>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 truncate">
                {lang === 'vi' ? 'Dòng thời gian sự kiện đa nguồn báo' : 'Multi-Source Event Timelines'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {clusters.length === 0 || !activeCluster ? (
          <div className="p-10 text-center text-sm text-stone-500">
            {lang === 'vi'
              ? 'Chưa đủ dữ liệu đa nguồn để dựng dòng sự kiện.'
              : 'Not enough multi-source stories yet to assemble timelines.'}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Left / Top: Storyline Selector */}
            <div className="md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-stone-900/60 overflow-x-auto md:overflow-y-auto shrink-0">
              <div className="p-3 flex md:flex-col gap-2">
                {clusters.map((cluster, idx) => {
                  const active = cluster.id === activeCluster.id;
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() => setSelectedId(cluster.id)}
                      className={`min-w-[220px] md:min-w-0 w-full text-left rounded-xl border p-3 transition-colors shrink-0 ${
                        active
                          ? 'border-[#B91C1C]/60 bg-red-50/75 dark:bg-red-950/35'
                          : 'border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-stone-300 dark:hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                        <span className="text-[#B91C1C] dark:text-[#F87171]">
                          #{idx + 1} · {getCatLabel(cluster.category)}
                        </span>
                        <span className="font-mono text-stone-500 dark:text-stone-400 tabular-nums">
                          {cluster.articles.length} {lang === 'vi' ? 'bài' : 'posts'}
                        </span>
                      </div>
                      <p className="mt-1 font-serif text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug">
                        {lang === 'en' ? cluster.titleEn : cluster.titleVi}
                      </p>
                      <p className="mt-1.5 text-[10px] text-stone-500 dark:text-stone-400 truncate">
                        {cluster.sources.join(' · ')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right / Main: Chronological Vertical Timeline */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="pb-4 mb-5 border-b border-stone-200 dark:border-stone-800">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                  <span className="text-[#B91C1C] dark:text-[#F87171] uppercase tracking-wider">
                    {getCatLabel(activeCluster.category)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Newspaper className="w-3.5 h-3.5" />
                    {activeCluster.sources.join(', ')}
                  </span>
                </div>
                <h3 className="mt-1.5 font-serif text-lg sm:text-xl font-bold text-stone-950 dark:text-stone-50 leading-snug">
                  {lang === 'en' ? activeCluster.titleEn : activeCluster.titleVi}
                </h3>
              </div>

              <ol className="relative space-y-5 pl-6 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-stone-300 dark:before:bg-stone-700">
                {activeCluster.articles.map((art, idx) => (
                  <li key={art.id} className="relative">
                    <span
                      className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-[#F9F8F6] dark:border-stone-950 ${
                        idx === 0 ? 'bg-[#B91C1C]' : 'bg-stone-400 dark:bg-stone-600'
                      }`}
                    />
                    <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 hover:border-[#B91C1C]/40 transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400 mb-2">
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {art.sourceName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(art.publishedAt, lang)}
                        </span>
                      </div>

                      <div className="flex gap-3">
                        <div className="w-20 h-16 sm:w-24 sm:h-18 rounded-lg overflow-hidden shrink-0 bg-stone-200 dark:bg-stone-800">
                          <EditorialImage
                            src={art.imageUrl}
                            alt={art.titleVi}
                            category={art.category}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenArticle(art);
                            }}
                            className="text-left font-serif text-sm sm:text-base font-semibold text-stone-950 dark:text-stone-50 hover:text-[#B91C1C] dark:hover:text-[#F87171] line-clamp-2 leading-snug"
                          >
                            {lang === 'en' && art.titleEn ? art.titleEn : art.titleVi}
                          </button>
                          <p className="mt-1 text-xs text-stone-600 dark:text-stone-400 line-clamp-2">
                            {lang === 'en' && art.summaryEn ? art.summaryEn : art.summaryVi}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenArticle(art);
                            }}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                          >
                            <span>{lang === 'vi' ? 'Đọc toàn văn' : 'Read full story'}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
