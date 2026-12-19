import React, { useState } from 'react';
import { ChevronDown, History } from 'lucide-react';
import type { ArticleChangelogEntry } from '../lib/editorialInsights';
import type { Lang, NewsArticle } from '../types';

interface ArticleChangelogBarProps {
  entries: ArticleChangelogEntry[];
  currentArticleId: string;
  lang: Lang;
  onSelectArticle: (article: NewsArticle) => void;
}

function formatShortTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatShortDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
  });
}

export const ArticleChangelogBar: React.FC<ArticleChangelogBarProps> = ({
  entries,
  currentArticleId,
  lang,
  onSelectArticle,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Only render when there is at least 1 real follow-up or corroborating update
  if (entries.length < 2) return null;

  const latest = entries[0];
  const updateCount = entries.length - 1;
  const latestClock = formatShortTime(latest.timestamp, lang);
  const latestDate = formatShortDate(latest.timestamp, lang);

  return (
    <div className="mt-2 border-t border-b border-stone-200/80 dark:border-stone-800/80 py-1.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left text-[11.5px] text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-stone-50 transition-colors"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <History className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
          <span className="font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
            {lang === 'vi' ? 'Lịch sử cập nhật' : 'Update log'}
          </span>
          <span aria-hidden="true" className="text-stone-400">·</span>
          <span className="truncate tabular-nums">
            {lang === 'vi'
              ? `${updateCount} diễn biến liên quan · Mới nhất ${latestClock} (${latestDate}) từ ${latest.sourceName}`
              : `${updateCount} related updates · Latest ${latestClock} (${latestDate}) via ${latest.sourceName}`}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-stone-400 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <ol className="mt-2 pt-2 border-t border-stone-200/60 dark:border-stone-800/60 space-y-2">
          {entries.map((entry) => {
            const isCurrent = entry.id === currentArticleId;
            const kindLabel =
              entry.kind === 'update'
                ? lang === 'vi'
                  ? 'Mới bổ sung'
                  : 'New update'
                : entry.kind === 'original'
                  ? lang === 'vi'
                    ? 'Bài đang đọc'
                    : 'Current story'
                  : lang === 'vi'
                    ? 'Đối chiếu'
                    : 'Corroboration';

            return (
              <li
                key={entry.id}
                className="grid grid-cols-[54px_1fr] gap-2.5 text-[11.5px] leading-snug"
              >
                <div className="font-mono text-[10.5px] text-stone-500 dark:text-stone-400 tabular-nums pt-0.5">
                  <div>{formatShortTime(entry.timestamp, lang)}</div>
                  <div className="text-[10px] opacity-80">{formatShortDate(entry.timestamp, lang)}</div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10.5px]">
                    <span
                      className={`font-semibold ${
                        entry.kind === 'update'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : isCurrent
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {kindLabel}
                    </span>
                    <span aria-hidden="true" className="text-stone-400">·</span>
                    <span className="font-medium text-stone-700 dark:text-stone-300 truncate">
                      {entry.sourceName}
                    </span>
                  </div>
                  {isCurrent ? (
                    <p className="mt-0.5 font-medium text-stone-900 dark:text-stone-100 line-clamp-2">
                      {lang === 'en' ? entry.titleEn : entry.titleVi}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectArticle(entry.article)}
                      className="mt-0.5 text-left font-medium text-stone-800 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:underline line-clamp-2 transition-colors"
                    >
                      {lang === 'en' ? entry.titleEn : entry.titleVi}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
