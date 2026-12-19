import React, { useMemo, useState } from 'react';
import { ChevronRight, Eye, Radar, X } from 'lucide-react';
import {
  analyzeMediaLens,
  OUTLET_BEAT_META,
} from '../lib/editorialInsights';
import type { Lang, NewsArticle } from '../types';

interface MediaLensModalProps {
  open: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  lang: Lang;
  onSelectArticle: (article: NewsArticle) => void;
}

type LensFilter = 'all' | 'blindspot' | 'corroborated';

export const MediaLensModal: React.FC<MediaLensModalProps> = ({
  open,
  onClose,
  articles,
  lang,
  onSelectArticle,
}) => {
  const [filter, setFilter] = useState<LensFilter>('blindspot');

  const analysis = useMemo(() => analyzeMediaLens(articles), [articles]);

  const displayedStories = useMemo(() => {
    if (filter === 'blindspot') return analysis.stories.filter((s) => s.isBlindspot).slice(0, 30);
    if (filter === 'corroborated') {
      return analysis.stories.filter((s) => s.sourceCount >= 2).slice(0, 30);
    }
    return analysis.stories.slice(0, 30);
  }, [analysis.stories, filter]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label={lang === 'vi' ? 'Đóng góc nhìn phủ sóng' : 'Close media lens'}
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <div className="flex items-center gap-2 min-w-0">
            <Radar className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
            <div>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 leading-tight">
                {lang === 'vi' ? 'Góc nhìn phủ sóng & Tin ít báo đưa' : 'Media Lens & Blindspots'}
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi'
                  ? 'Phân tích tỷ lệ phủ sóng giữa báo chính thống, kinh tế, công nghệ và quốc tế'
                  : 'Coverage breakdown across mainstream, finance, tech, and global outlets'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Overall Coverage Distribution Bar */}
        <div className="px-4 py-3 bg-white/80 dark:bg-[#161412]/70 border-b border-stone-200 dark:border-stone-800 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-300">
            <span className="font-semibold">
              {lang === 'vi' ? 'Cơ cấu nguồn tin hiện tại' : 'Current source mix'}
            </span>
            <span className="font-mono tabular-nums text-stone-500 dark:text-stone-400">
              {analysis.stories.length} {lang === 'vi' ? 'chủ đề' : 'stories'} · {articles.length}{' '}
              {lang === 'vi' ? 'bài' : 'articles'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-stone-200 dark:bg-stone-800">
            {analysis.overallBeats.map((b) => (
              <div
                key={b.beat}
                style={{ width: `${Math.max(2, b.pct)}%` }}
                className={`${OUTLET_BEAT_META[b.beat].barClass} transition-all`}
                title={`${lang === 'vi' ? OUTLET_BEAT_META[b.beat].labelVi : OUTLET_BEAT_META[b.beat].labelEn}: ${b.pct}%`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            {analysis.overallBeats.map((b) => (
              <span key={b.beat} className="inline-flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                <span className={`w-2 h-2 rounded-sm ${OUTLET_BEAT_META[b.beat].barClass}`} />
                <span>{lang === 'vi' ? OUTLET_BEAT_META[b.beat].labelVi : OUTLET_BEAT_META[b.beat].labelEn}</span>
                <span className="font-mono text-stone-500 dark:text-stone-400 tabular-nums">{b.pct}%</span>
              </span>
            ))}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2 border-b border-stone-200 dark:border-stone-800 flex items-center gap-1.5 overflow-x-auto bg-[#FAF8F4] dark:bg-[#12100E]">
          {(
            [
              {
                id: 'blindspot',
                labelVi: `Tin ít báo đưa (${analysis.blindspotCount})`,
                labelEn: `Blindspots (${analysis.blindspotCount})`,
              },
              {
                id: 'corroborated',
                labelVi: `Đa nguồn kiểm chứng (${analysis.corroboratedCount})`,
                labelEn: `Multi-source (${analysis.corroboratedCount})`,
              },
              {
                id: 'all',
                labelVi: `Tất cả (${analysis.stories.length})`,
                labelEn: `All (${analysis.stories.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors tabular-nums ${
                filter === tab.id
                  ? 'bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 font-semibold'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
              }`}
            >
              {lang === 'vi' ? tab.labelVi : tab.labelEn}
            </button>
          ))}
        </div>

        {/* Story Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 divide-y divide-stone-200/80 dark:divide-stone-800/80">
          {displayedStories.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-500 dark:text-stone-400">
              {lang === 'vi'
                ? 'Chưa phát hiện tin phù hợp bộ lọc này.'
                : 'No stories match this coverage filter.'}
            </div>
          ) : (
            displayedStories.map((story) => (
              <button
                key={story.primary.id}
                type="button"
                onClick={() => {
                  onSelectArticle(story.primary);
                  onClose();
                }}
                className="w-full py-3 flex items-start justify-between gap-3 text-left group"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap text-[10.5px]">
                    <span className="font-mono font-semibold text-stone-800 dark:text-stone-200 tabular-nums">
                      {story.sourceCount} {lang === 'vi' ? 'nguồn' : 'sources'}
                    </span>
                    <span aria-hidden="true" className="text-stone-400">·</span>
                    <span className="text-stone-500 dark:text-stone-400 truncate max-w-[260px]">
                      {story.sources.slice(0, 3).join(', ')}
                    </span>
                    {story.isBlindspot && (
                      <>
                        <span aria-hidden="true" className="text-stone-400">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                          <Eye className="w-3 h-3" />
                          {lang === 'vi' ? 'Ít báo đưa' : 'Low coverage'}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="font-serif text-[14.5px] font-semibold leading-snug text-stone-950 dark:text-stone-50 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                    {lang === 'en' ? story.primary.titleEn || story.primary.titleVi : story.primary.titleVi}
                  </p>

                  {/* Mini beat share bar */}
                  <div className="flex items-center gap-2">
                    <div className="w-28 h-1.5 rounded-full overflow-hidden flex bg-stone-200 dark:bg-stone-800 shrink-0">
                      {story.beatShares.map((bs) => (
                        <div
                          key={bs.beat}
                          style={{ width: `${Math.max(4, bs.pct)}%` }}
                          className={OUTLET_BEAT_META[bs.beat].barClass}
                        />
                      ))}
                    </div>
                    <span className="text-[10.5px] text-stone-500 dark:text-stone-400 truncate">
                      {story.isBlindspot
                        ? lang === 'vi'
                          ? story.blindspotReasonVi
                          : story.blindspotReasonEn
                        : story.beatShares
                            .map(
                              (bs) =>
                                `${lang === 'vi' ? OUTLET_BEAT_META[bs.beat].labelVi : OUTLET_BEAT_META[bs.beat].labelEn} ${bs.pct}%`
                            )
                            .join(' · ')}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 mt-4 text-stone-400 group-hover:text-[#B91C1C] transition-colors" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
