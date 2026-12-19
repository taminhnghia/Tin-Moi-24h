import React, { useMemo, useState } from 'react';
import { BarChart3, Check, Copy, X } from 'lucide-react';
import { computeReadingWrapped } from '../lib/readerIntelligence';
import type { SavedQuoteItem } from '../lib/savedQuotes';
import { CATEGORIES, Lang, ReadingHistoryRecord } from '../types';

interface ReadingWrappedModalProps {
  open: boolean;
  onClose: () => void;
  history: ReadingHistoryRecord[];
  quotes: SavedQuoteItem[];
  streakDays: number;
  lang: Lang;
}

export const ReadingWrappedModal: React.FC<ReadingWrappedModalProps> = ({
  open,
  onClose,
  history,
  quotes,
  streakDays,
  lang,
}) => {
  const [copied, setCopied] = useState(false);

  const stats = useMemo(
    () => computeReadingWrapped(history, quotes),
    [history, quotes]
  );

  if (!open) return null;

  const getCatLabel = (id: string) => {
    const found = CATEGORIES.find((c) => c.id === id);
    return found ? (lang === 'vi' ? found.labelVi : found.labelEn) : id;
  };

  const handleCopySummary = async () => {
    const topCat = stats.topCategories[0] ? getCatLabel(stats.topCategories[0].category) : '—';
    const text =
      lang === 'vi'
        ? `Thống kê đọc TinMới24 của tôi: ${stats.totalRead} bài đã đọc (~${stats.estimatedMinutes} phút), chuỗi ${streakDays} ngày, độ đa dạng nguồn ${stats.diversityScore}/100, chuyên mục yêu thích: ${topCat} (${stats.archetypeVi}).`
        : `My TinMới24 Reading Wrapped: ${stats.totalRead} stories (~${stats.estimatedMinutes} min), ${streakDays}-day streak, ${stats.diversityScore}/100 source diversity, top section: ${topCat} (${stats.archetypeEn}).`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label={lang === 'vi' ? 'Đóng thống kê đọc' : 'Close reading wrapped'}
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#B91C1C] dark:text-[#F87171]">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Hồ sơ độc giả cá nhân' : 'Reading Wrapped'}</span>
            </div>
            <h2 className="mt-1 font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi' ? stats.archetypeVi : stats.archetypeEn}
            </h2>
            <p className="text-[11.5px] text-stone-500 dark:text-stone-400">
              {lang === 'vi' ? `Khung giờ đọc nhiều nhất: ${stats.peakPeriodVi}` : `Peak reading: ${stats.peakPeriodEn}`}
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

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* Core numbers grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { labelVi: 'Bài đã đọc', labelEn: 'Articles read', val: String(stats.totalRead) },
              { labelVi: 'Phút đọc', labelEn: 'Est. minutes', val: String(stats.estimatedMinutes) },
              { labelVi: 'Đa dạng nguồn', labelEn: 'Diversity', val: `${stats.diversityScore}%` },
              { labelVi: 'Trích dẫn / Ghi chú', labelEn: 'Highlights', val: `${stats.totalQuotes}/${stats.totalNotes}` },
            ].map((item) => (
              <div
                key={item.labelEn}
                className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] p-3"
              >
                <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                  {lang === 'vi' ? item.labelVi : item.labelEn}
                </div>
                <div className="mt-1 font-serif text-xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          {stats.totalRead === 0 ? (
            <p className="text-center py-6 text-xs text-stone-500 dark:text-stone-400">
              {lang === 'vi'
                ? 'Hãy đọc thêm vài bài báo để hệ thống lập thống kê cá nhân chi tiết cho bạn.'
                : 'Read a few stories to unlock your personalized reading stats.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Top categories */}
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  {lang === 'vi' ? 'Chuyên mục đọc nhiều' : 'Top sections'}
                </h3>
                <div className="space-y-2">
                  {stats.topCategories.map((c) => (
                    <div key={c.category} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-stone-800 dark:text-stone-200 truncate">
                          {getCatLabel(c.category)}
                        </span>
                        <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          {c.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full bg-[#B91C1C] dark:bg-[#EF4444]"
                          style={{ width: `${Math.max(6, c.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top sources */}
              <div className="space-y-2.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  {lang === 'vi' ? 'Nguồn tin hay xem' : 'Top outlets'}
                </h3>
                <div className="space-y-2">
                  {stats.topSources.map((s) => (
                    <div key={s.source} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-stone-800 dark:text-stone-200 truncate">
                          {s.source}
                        </span>
                        <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          {s.count}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full bg-stone-800 dark:bg-stone-200"
                          style={{ width: `${Math.max(6, s.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
              {lang === 'vi'
                ? `Chuỗi đọc hiện tại: ${streakDays} ngày · ${stats.uniqueSourcesCount} nguồn báo`
                : `Current streak: ${streakDays}d · ${stats.uniqueSourcesCount} outlets`}
            </span>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-medium hover:opacity-90"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copied
                  ? lang === 'vi'
                    ? 'Đã sao chép'
                    : 'Copied'
                  : lang === 'vi'
                    ? 'Sao chép thẻ chia sẻ'
                    : 'Copy share card'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
