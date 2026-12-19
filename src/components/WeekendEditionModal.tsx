import React, { useMemo } from 'react';
import { BookOpen, CheckCircle2, Circle, X } from 'lucide-react';
import { buildWeekendEdition } from '../lib/readerIntelligence';
import { CATEGORIES, Lang, NewsArticle, ReadingHistoryRecord } from '../types';

interface WeekendEditionModalProps {
  open: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  history: ReadingHistoryRecord[];
  doneIds: string[];
  lang: Lang;
  onToggleDone: (articleId: string) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export const WeekendEditionModal: React.FC<WeekendEditionModalProps> = ({
  open,
  onClose,
  articles,
  history,
  doneIds,
  lang,
  onToggleDone,
  onSelectArticle,
}) => {
  const edition = useMemo(
    () => buildWeekendEdition(articles, history),
    [articles, history]
  );

  const doneSet = useMemo(() => new Set(doneIds), [doneIds]);
  const completedCount = edition.items.filter((i) => doneSet.has(i.article.id)).length;
  const pct = edition.items.length
    ? Math.round((completedCount / edition.items.length) * 100)
    : 0;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label={lang === 'vi' ? 'Đóng báo cuối tuần' : 'Close weekend edition'}
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] shadow-2xl overflow-hidden">
        {/* Magazine Cover Masthead */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#B91C1C] dark:text-[#F87171]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? edition.issueLabelVi : edition.issueLabelEn}</span>
              </div>
              <h2 className="mt-1 font-serif text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-stone-950 dark:text-stone-50">
                {lang === 'vi' ? 'Số Báo Cuối Tuần · Đọc Chậm' : 'The Weekend Edition'}
              </h2>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                {lang === 'vi'
                  ? 'Tuyển chọn bài phân tích sâu và các bài bạn đã lưu để thưởng thức thong thả.'
                  : 'Curated deep reads and your saved bookmarks in one calm issue.'}
              </p>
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

          {/* Reading progress */}
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-300 tabular-nums">
              <span>{lang === 'vi' ? 'Tiến độ số báo' : 'Edition progress'}</span>
              <span className="font-mono font-semibold">
                {completedCount}/{edition.items.length} ({pct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-[#B91C1C] dark:bg-[#EF4444] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Magazine Entries */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 divide-y divide-stone-200/80 dark:divide-stone-800/80">
          {edition.items.map(({ article, reasonVi, reasonEn }, idx) => {
            const done = doneSet.has(article.id);
            const cat = CATEGORIES.find((c) => c.id === article.category);
            return (
              <div key={article.id} className="py-4 flex items-start gap-3.5">
                <span className="font-serif text-xl font-semibold text-stone-300 dark:text-stone-700 w-6 shrink-0 tabular-nums pt-0.5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!done) onToggleDone(article.id);
                    onSelectArticle(article);
                    onClose();
                  }}
                  className="flex-1 min-w-0 text-left group"
                >
                  <div className="flex items-center gap-2 text-[10.5px] text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                      {cat ? (lang === 'vi' ? cat.labelVi : cat.labelEn) : article.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lang === 'vi' ? reasonVi : reasonEn}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.sourceName}</span>
                  </div>
                  <h3
                    className={`mt-1 font-serif text-[16px] sm:text-[17px] font-semibold leading-snug group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] transition-colors ${
                      done
                        ? 'text-stone-500 dark:text-stone-500 line-through decoration-stone-400'
                        : 'text-stone-950 dark:text-stone-50'
                    }`}
                  >
                    {lang === 'en' ? article.titleEn || article.titleVi : article.titleVi}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-300 line-clamp-2">
                    {lang === 'en' ? article.summaryEn || article.summaryVi : article.summaryVi}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleDone(article.id)}
                  aria-label={done ? (lang === 'vi' ? 'Bỏ đánh dấu đã đọc' : 'Mark unread') : (lang === 'vi' ? 'Đánh dấu đã đọc' : 'Mark read')}
                  className="mt-1 shrink-0 text-stone-400 hover:text-emerald-600 transition-colors"
                >
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
