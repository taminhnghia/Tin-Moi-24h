import React, { useState } from 'react';
import { Building2, ChevronRight, X } from 'lucide-react';
import type { DetectedEntityMatch } from '../lib/editorialInsights';
import type { Lang, NewsArticle } from '../types';

interface ArticleEntityCardsProps {
  entities: DetectedEntityMatch[];
  lang: Lang;
  onSelectArticle: (article: NewsArticle) => void;
}

export const ArticleEntityCards: React.FC<ArticleEntityCardsProps> = ({
  entities,
  lang,
  onSelectArticle,
}) => {
  const [activeEntityId, setActiveEntityId] = useState<string | null>(null);

  if (entities.length === 0) return null;

  const active = entities.find((e) => e.entity.id === activeEntityId) || null;

  return (
    <div className="mt-4 pt-3 border-t border-stone-200/80 dark:border-stone-800/80">
      <div className="flex items-center gap-1.5 mb-2">
        <Building2 className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
          {lang === 'vi' ? 'Nhân vật & tổ chức trong bài' : 'Key organizations & tickers'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {entities.map(({ entity, relatedArticles }) => {
          const isOpen = entity.id === activeEntityId;
          return (
            <button
              key={entity.id}
              type="button"
              onClick={() => setActiveEntityId(isOpen ? null : entity.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                isOpen
                  ? 'border-[#141210] dark:border-stone-100 bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 font-medium'
                  : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-800 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-600'
              }`}
            >
              <span className="font-medium">{entity.name}</span>
              {entity.ticker && (
                <span
                  className={`font-mono text-[10px] ${
                    isOpen ? 'text-stone-300 dark:text-stone-600' : 'text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {entity.ticker}
                </span>
              )}
              {relatedArticles.length > 0 && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    isOpen ? 'text-stone-300 dark:text-stone-600' : 'text-stone-400'
                  }`}
                >
                  ({relatedArticles.length})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {active && (
        <div className="mt-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-semibold text-stone-950 dark:text-stone-50">
                  {active.entity.name}
                </h4>
                {active.entity.ticker && (
                  <span className="font-mono text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
                    {active.entity.ticker}
                  </span>
                )}
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  {lang === 'vi' ? active.entity.kindVi : active.entity.kindEn}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                {lang === 'vi' ? active.entity.descVi : active.entity.descEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveEntityId(null)}
              aria-label={lang === 'vi' ? 'Đóng thẻ' : 'Close card'}
              className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {active.relatedArticles.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-stone-200/70 dark:border-stone-800/70 space-y-1.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Tin liên quan gần nhất' : 'Recent related coverage'}
              </div>
              {active.relatedArticles.slice(0, 4).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectArticle(rel)}
                  className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 text-stone-800 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                >
                  <span className="line-clamp-1 font-medium">
                    {lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
