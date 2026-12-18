import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Compass, Flame, X } from 'lucide-react';
import { CATEGORIES, CategoryId, Lang, NewsArticle, ReadingHistoryRecord } from '../types';
import { ReadingStreakState } from '../lib/readerPreferences';

interface ReadingStreakModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  streak: ReadingStreakState;
  history: ReadingHistoryRecord[];
  allArticles: NewsArticle[];
  onSelectArticle: (article: NewsArticle) => void;
  onSelectCategory: (cat: CategoryId) => void;
}

export const ReadingStreakModal: React.FC<ReadingStreakModalProps> = ({
  open,
  onClose,
  lang,
  streak,
  history,
  allArticles,
  onSelectArticle,
  onSelectCategory,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const breakdown = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    for (const rec of history) {
      counts.set(rec.category, (counts.get(rec.category) || 0) + 1);
    }
    const total = Math.max(1, history.length);
    const sorted = Array.from(counts.entries())
      .map(([cat, count]) => {
        const meta = CATEGORIES.find((c) => c.id === cat);
        return {
          cat,
          label: lang === 'en' ? meta?.labelEn || cat : meta?.labelVi || cat,
          count,
          pct: Math.round((count / total) * 100),
        };
      })
      .sort((a, b) => b.count - a.count);

    // Find an under-read category with fresh articles to break the filter bubble
    const readCats = new Set(counts.keys());
    const validCats = CATEGORIES.filter((c) => c.id !== 'all') as {
      id: CategoryId;
      labelVi: string;
      labelEn: string;
    }[];
    const unexploredCat =
      validCats.find((c) => !readCats.has(c.id) && allArticles.some((a) => a.category === c.id)) ||
      validCats[validCats.length - 1];

    const antiBubbleArticles = allArticles
      .filter((a) => a.category === unexploredCat.id)
      .slice(0, 2);

    return { sorted: sorted.slice(0, 5), unexploredCat, antiBubbleArticles };
  }, [history, allArticles, lang]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Chuỗi Đọc Báo & Hồ sơ Kiến thức' : 'Reading Streak & Knowledge Profile'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {lang === 'vi' ? 'Hồ sơ Tri thức Cá nhân' : 'Personal Knowledge Profile'}
            </p>
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi' ? 'Chuỗi Đọc Báo & Cân bằng Góc nhìn' : 'Reading Streak & Diet Balance'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* 3-KPI Editorial Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 text-center">
              <div className="inline-flex items-center justify-center gap-1 text-[#B91C1C] dark:text-[#F87171]">
                <Flame className="w-4 h-4" />
                <span className="font-mono text-2xl font-bold tabular-nums">{streak.currentStreak}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">{lang === 'vi' ? 'Ngày liên tiếp' : 'Day streak'}</p>
            </div>
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 text-center">
              <p className="font-mono text-2xl font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                {streak.longestStreak}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">{lang === 'vi' ? 'Kỷ lục chuỗi' : 'Best streak'}</p>
            </div>
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 text-center">
              <p className="font-mono text-2xl font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                {Math.max(streak.todayArticleIds.length, history.length)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">{lang === 'vi' ? 'Bài đã đọc' : 'Articles read'}</p>
            </div>
          </div>

          {/* Reading Diet Distribution */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-stone-800 dark:text-stone-100">
              {lang === 'vi' ? 'Tỷ lệ chủ đề bạn quan tâm gần đây' : 'Your Recent Topic Distribution'}
            </h3>
            {breakdown.sorted.length === 0 ? (
              <p className="text-xs text-stone-500">
                {lang === 'vi'
                  ? 'Hãy đọc vài bài viết để TinMới24 phân tích biểu đồ kiến thức và đề xuất mở rộng góc nhìn cho bạn.'
                  : 'Read a few articles to build your personalized topic balance chart.'}
              </p>
            ) : (
              <div className="space-y-2">
                {breakdown.sorted.map((item) => (
                  <div key={item.cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-700 dark:text-stone-300">{item.label}</span>
                      <span className="font-mono text-stone-500 tabular-nums">
                        {item.pct}% ({item.count})
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                      <div className="h-full rounded-full bg-[#B91C1C] dark:bg-[#F87171]" style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Anti-Filter-Bubble Suggestion */}
          {breakdown.antiBubbleArticles.length > 0 && (
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
                  <Compass className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                  <span>
                    {lang === 'vi'
                      ? `Mở rộng góc nhìn · ${breakdown.unexploredCat.labelVi}`
                      : `Broaden perspective · ${breakdown.unexploredCat.labelEn}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(breakdown.unexploredCat.id);
                    onClose();
                  }}
                  className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                >
                  {lang === 'vi' ? 'Xem mục →' : 'Explore →'}
                </button>
              </div>
              <div className="space-y-1.5">
                {breakdown.antiBubbleArticles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      onSelectArticle(art);
                      onClose();
                    }}
                    className="w-full text-left flex items-start gap-2 rounded-lg p-2 hover:bg-[#F9F8F6] dark:hover:bg-stone-950 transition-colors"
                  >
                    <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-[#B91C1C] shrink-0" />
                    <span className="text-xs font-medium text-stone-800 dark:text-stone-200 leading-snug line-clamp-2">
                      {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
