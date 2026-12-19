import React, { useMemo } from 'react';
import { Bell, ChevronRight, Trash2, X } from 'lucide-react';
import {
  computeWatchedStoryMatches,
  WatchedStory,
} from '../lib/readerIntelligence';
import type { Lang, NewsArticle } from '../types';

interface StoryWatchModalProps {
  open: boolean;
  onClose: () => void;
  watches: WatchedStory[];
  allArticles: NewsArticle[];
  lang: Lang;
  onRemoveWatch: (id: string) => void;
  onMarkAllSeen: () => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export const StoryWatchModal: React.FC<StoryWatchModalProps> = ({
  open,
  onClose,
  watches,
  allArticles,
  lang,
  onRemoveWatch,
  onMarkAllSeen,
  onSelectArticle,
}) => {
  const matchedList = useMemo(
    () => computeWatchedStoryMatches(watches, allArticles),
    [watches, allArticles]
  );

  const totalNew = useMemo(
    () => matchedList.reduce((sum, x) => sum + x.newCount, 0),
    [matchedList]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label={lang === 'vi' ? 'Đóng theo dõi vụ việc' : 'Close story watch'}
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
            <div>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 leading-tight">
                {lang === 'vi' ? 'Bám sát vụ việc đang theo dõi' : 'Story Watch'}
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                {watches.length} {lang === 'vi' ? 'sự kiện' : 'stories'}
                {totalNew > 0
                  ? ` · ${totalNew} ${lang === 'vi' ? 'diễn biến mới' : 'new updates'}`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {totalNew > 0 && (
              <button
                type="button"
                onClick={onMarkAllSeen}
                className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 text-[11px] font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {lang === 'vi' ? 'Đánh dấu đã xem' : 'Mark seen'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {matchedList.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-6 h-6 mx-auto text-stone-400" />
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                {lang === 'vi' ? 'Bạn chưa theo dõi vụ việc nào.' : 'No stories being watched yet.'}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
                {lang === 'vi'
                  ? 'Khi đọc bất kỳ tin nóng nào, bấm nút “Theo dõi vụ việc” ngay dưới tiêu đề để tự động gom các diễn biến mới vào đây.'
                  : 'Open any developing story and tap “Watch story” below the headline to automatically collect updates here.'}
              </p>
            </div>
          ) : (
            matchedList.map(({ watch, matches, newCount }) => (
              <div
                key={watch.id}
                className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <span className="font-mono font-semibold text-stone-600 dark:text-stone-400 tabular-nums">
                        {matches.length} {lang === 'vi' ? 'bài liên quan' : 'updates'}
                      </span>
                      {newCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-stone-400">·</span>
                          <span className="font-semibold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                            +{newCount} {lang === 'vi' ? 'mới' : 'new'}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-0.5 font-serif text-[14.5px] font-semibold leading-snug text-stone-950 dark:text-stone-50">
                      {lang === 'en' ? watch.titleEn : watch.titleVi}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveWatch(watch.id)}
                    aria-label={lang === 'vi' ? 'Ngừng theo dõi' : 'Stop watching'}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-[#B91C1C] hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70 border-t border-stone-200/70 dark:border-stone-800/70 pt-1">
                  {matches.slice(0, 4).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectArticle(m);
                        onClose();
                      }}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left group"
                    >
                      <div className="min-w-0">
                        <span className="text-[10.5px] font-medium text-stone-500 dark:text-stone-400">
                          {m.sourceName}
                        </span>
                        <p className="text-xs font-medium text-stone-800 dark:text-stone-200 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-1">
                          {lang === 'en' ? m.titleEn || m.titleVi : m.titleVi}
                        </p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
