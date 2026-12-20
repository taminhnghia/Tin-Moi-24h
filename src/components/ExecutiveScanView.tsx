import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { CATEGORIES, CategoryId, Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';
import { buildArticleSeoPath } from '../lib/seo';
import { AutoAiBadgeIcon } from './AutoAiBadgeIcon';
import {
  buildExecutiveTakeaway,
  DedupedArticleGroup,
  extractHeadlineMetric,
} from '../lib/storyDedup';

interface ExecutiveScanViewProps {
  groups: DedupedArticleGroup[];
  lang: Lang;
  bookmarkedIds: Set<string>;
  onOpenArticle: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onSelectCategory: (cat: CategoryId) => void;
}

export const ExecutiveScanView: React.FC<ExecutiveScanViewProps> = ({
  groups,
  lang,
  bookmarkedIds,
  onOpenArticle,
  onToggleBookmark,
  onSelectCategory,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const visible = groups.slice(0, 30);

  const getCategoryLabel = (catId: CategoryId) => {
    const found = CATEGORIES.find((c) => c.id === catId);
    return lang === 'vi' ? found?.labelVi || catId : found?.labelEn || catId;
  };

  return (
    <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] overflow-hidden">
      {/* Desk Header */}
      <div className="px-4 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#11100E] flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-stone-100">
          <Zap className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
          <span>
            {lang === 'vi'
              ? `Đọc nhanh · ${visible.length} tin cốt lõi`
              : `Executive Scan · ${visible.length} key stories`}
          </span>
        </div>
        <span className="text-[11px] text-stone-500 dark:text-stone-400">
          {lang === 'vi'
            ? 'Tiêu đề · 1 câu cốt lõi · Số liệu · Kiểm chứng đa nguồn'
            : 'Headline · 1-line brief · Figure · Multi-source check'}
        </span>
      </div>

      {/* Column Headers (Desktop) */}
      <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2 border-b border-stone-200/80 dark:border-stone-800/80 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
        <div className="col-span-1"># / {lang === 'vi' ? 'Lúc' : 'Time'}</div>
        <div className="col-span-6">{lang === 'vi' ? 'Tiêu đề & 1 câu cốt lõi' : 'Headline & takeaway'}</div>
        <div className="col-span-2">{lang === 'vi' ? 'Số liệu nổi bật' : 'Key figure'}</div>
        <div className="col-span-2">{lang === 'vi' ? 'Kiểm chứng' : 'Verification'}</div>
        <div className="col-span-1 text-right">{lang === 'vi' ? 'Lưu' : 'Save'}</div>
      </div>

      {/* Dense Broadsheet Wire Rows */}
      <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
        {visible.map((group, idx) => {
          const art = group.primary;
          const title = lang === 'en' ? art.titleEn || art.titleVi : art.titleVi;
          const takeaway = buildExecutiveTakeaway(art, lang);
          const metric = extractHeadlineMetric(art);
          const isSaved = bookmarkedIds.has(art.id);
          const isOpen = Boolean(expandedIds[art.id]);

          return (
            <div key={art.id} className="hover:bg-[#FAF8F4]/70 dark:hover:bg-stone-900/50 transition-colors">
              <div className="px-4 py-2.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 items-start md:items-center">
                {/* Col 1: Index + Relative Time */}
                <div className="md:col-span-1 flex md:flex-col items-center md:items-start gap-2 md:gap-0.5 text-[11px] tabular-nums font-mono text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{formatRelativeTime(art.publishedAt, lang)}</span>
                </div>

                {/* Col 2: Category · Source + Title + 1-Line Takeaway */}
                <div className="md:col-span-6 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                    {art.isBreaking && (
                      <>
                        <span className="font-bold text-[#B91C1C] dark:text-[#F87171]">
                          {lang === 'vi' ? 'Nóng' : 'Breaking'}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectCategory(art.category)}
                      className="font-semibold text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                    >
                      {getCategoryLabel(art.category)}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span>{art.sourceName}</span>
                  </div>
                  <a
                    href={buildArticleSeoPath(art)}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      onOpenArticle(art);
                    }}
                    className="block mt-0.5 font-serif text-[15px] font-semibold leading-snug text-[#141210] dark:text-[#F6F4EF] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                  >
                    <AutoAiBadgeIcon article={art} lang={lang} />
                    {title}
                  </a>
                  {takeaway && (
                    <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400 line-clamp-1">
                      {takeaway}
                    </p>
                  )}
                </div>

                {/* Col 3: Extracted Numeric Figure */}
                <div className="md:col-span-2 flex md:block items-center justify-between">
                  {metric ? (
                    <span className="font-mono text-xs font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                      {metric}
                    </span>
                  ) : (
                    <span className="text-[11px] text-stone-400">—</span>
                  )}
                </div>

                {/* Col 4: Multi-Source Verification Signal */}
                <div className="md:col-span-2 flex items-center gap-1.5 text-[11px]">
                  {group.sourceCount >= 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [art.id]: !prev[art.id] }))
                      }
                      className={`inline-flex items-center gap-1 font-medium text-left hover:underline ${
                        group.verificationLevel === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="tabular-nums">
                        {lang === 'vi'
                          ? `${group.sourceCount} nguồn`
                          : `${group.sourceCount} sources`}
                      </span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  ) : (
                    <span className="text-stone-500 dark:text-stone-400">
                      {lang === 'vi' ? '1 nguồn' : '1 source'}
                    </span>
                  )}
                </div>

                {/* Col 5: Quick Bookmark */}
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(art)}
                    aria-label={isSaved ? 'Remove bookmark' : 'Bookmark'}
                    className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
                      isSaved
                        ? 'text-[#B91C1C] dark:text-[#F87171] bg-red-50 dark:bg-red-950/35'
                        : 'text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="w-4 h-4" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expandable Corroborating Reports from Sibling Outlets */}
              {isOpen && group.siblings.length > 0 && (
                <div className="px-4 pb-3 md:pl-[9.5%] space-y-1.5 border-t border-dashed border-stone-200/70 dark:border-stone-800/70 bg-[#FAF8F4]/50 dark:bg-stone-950/40 pt-2">
                  <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'vi'
                      ? 'Các báo khác cùng đưa tin (đã gộp tránh loãng):'
                      : 'Corroborating coverage (grouped to remove duplicates):'}
                  </p>
                  {group.siblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => onOpenArticle(sib)}
                      className="w-full text-left flex items-baseline gap-2 text-xs text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                    >
                      <span className="font-semibold shrink-0">{sib.sourceName}</span>
                      <span aria-hidden="true" className="text-stone-400">·</span>
                      <span className="truncate">{lang === 'en' ? sib.titleEn || sib.titleVi : sib.titleVi}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
