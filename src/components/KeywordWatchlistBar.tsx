import React, { useMemo, useState } from 'react';
import { BellRing, Plus, X } from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { articleMatchesKeyword, SUGGESTED_VN_KEYWORDS } from '../lib/keywordWatchlist';

interface KeywordWatchlistBarProps {
  lang: Lang;
  articles: NewsArticle[];
  keywords: string[];
  activeKeyword: string | null;
  onSelectKeyword: (kw: string | null) => void;
  onAddKeyword: (kw: string) => void;
  onRemoveKeyword: (kw: string) => void;
  alertsEnabled?: boolean;
  onToggleAlerts?: () => void;
}

export const KeywordWatchlistBar: React.FC<KeywordWatchlistBarProps> = ({
  lang,
  articles,
  keywords,
  activeKeyword,
  onSelectKeyword,
  onAddKeyword,
  onRemoveKeyword,
  alertsEnabled = false,
  onToggleAlerts,
}) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const keywordCounts = useMemo(() => {
    return keywords.map((kw) => ({
      kw,
      count: articles.filter((a) => articleMatchesKeyword(a, kw)).length,
    }));
  }, [articles, keywords]);

  const totalAlerts = useMemo(() => {
    if (keywords.length === 0) return 0;
    const matchedIds = new Set<string>();
    for (const a of articles) {
      if (keywords.some((kw) => articleMatchesKeyword(a, kw))) {
        matchedIds.add(a.id);
      }
    }
    return matchedIds.size;
  }, [articles, keywords]);

  const remainingSuggestions = useMemo(() => {
    const lowerSet = new Set(keywords.map((k) => k.toLowerCase()));
    return SUGGESTED_VN_KEYWORDS.filter((s) => !lowerSet.has(s.toLowerCase())).slice(0, 6);
  }, [keywords]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (clean.length < 2) return;
    onAddKeyword(clean);
    setDraft('');
    setAdding(false);
  };

  return (
    <div className="border-t border-stone-100 dark:border-stone-800/70 bg-[#FDFCFA] dark:bg-[#141210]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] shrink-0 mr-0.5">
          <BellRing className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Theo dõi:' : 'Watch:'}</span>
        </span>

        {totalAlerts > 0 && (
          <button
            type="button"
            onClick={() => onSelectKeyword(activeKeyword === '__ALL_WATCHLIST__' ? null : '__ALL_WATCHLIST__')}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeKeyword === '__ALL_WATCHLIST__'
                ? 'bg-[#B91C1C] text-white'
                : 'border border-red-700/30 bg-red-50/75 dark:bg-red-950/35 text-[#B91C1C] dark:text-[#F87171] hover:bg-red-100/70'
            }`}
          >
            {lang === 'vi' ? `Tất cả tin khớp (${totalAlerts})` : `All Alerts (${totalAlerts})`}
          </button>
        )}

        {keywordCounts.map(({ kw, count }) => {
          const active = activeKeyword === kw;
          return (
            <div
              key={kw}
              className={`inline-flex items-center rounded-lg border shrink-0 transition-colors ${
                active
                  ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/45 text-[#B91C1C] dark:text-[#F87171]'
                  : 'border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectKeyword(active ? null : kw)}
                className="h-7 pl-2.5 pr-1 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1"
              >
                <span>#{kw}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    count > 0 ? 'font-bold text-[#B91C1C] dark:text-[#F87171]' : 'opacity-45'
                  }`}
                >
                  {count}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (active) onSelectKeyword(null);
                  onRemoveKeyword(kw);
                }}
                aria-label={`Remove ${kw}`}
                className="h-7 px-1 text-stone-400 hover:text-[#B91C1C] transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {adding ? (
          <form onSubmit={handleSubmit} className="inline-flex items-center gap-1 shrink-0">
            <input
              type="text"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={lang === 'vi' ? 'VD: VinFast, vàng...' : 'Add keyword...'}
              className="h-7 w-32 sm:w-40 px-2 rounded-lg border border-[#B91C1C]/50 bg-white dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 focus:outline-none"
            />
            <button
              type="submit"
              className="h-7 px-2.5 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold hover:bg-[#991B1B]"
            >
              {lang === 'vi' ? 'Thêm' : 'Add'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setDraft('');
              }}
              className="h-7 px-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              aria-label="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-dashed border-stone-300 dark:border-stone-700 text-[11px] font-medium text-stone-600 dark:text-stone-300 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3 h-3" />
            <span>{lang === 'vi' ? 'Thêm từ khóa' : 'Add keyword'}</span>
          </button>
        )}

        {onToggleAlerts && (
          <button
            type="button"
            onClick={onToggleAlerts}
            title={
              alertsEnabled
                ? lang === 'vi'
                  ? 'Đang bật thông báo đẩy khi có tin nóng trùng từ khóa'
                  : 'Breaking keyword push notifications active'
                : lang === 'vi'
                  ? 'Bật thông báo đẩy trên trình duyệt & app khi có tin khớp từ khóa'
                  : 'Enable browser breaking alerts for watched keywords'
            }
            className={`ml-auto inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              alertsEnabled
                ? 'border-emerald-700/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:border-[#B91C1C]/50 hover:text-[#B91C1C]'
            }`}
          >
            <BellRing className="w-3 h-3" />
            <span>
              {alertsEnabled
                ? lang === 'vi'
                  ? 'Đã bật báo tin khẩn'
                  : 'Alerts On'
                : lang === 'vi'
                  ? 'Bật báo tin khẩn'
                  : 'Push Alerts'}
            </span>
          </button>
        )}
      </div>

      {/* Quick Vietnamese Keyword Suggestions while Adding */}
      {adding && remainingSuggestions.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium text-stone-400">
            {lang === 'vi' ? 'Gợi ý nhanh:' : 'Quick add:'}
          </span>
          {remainingSuggestions.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => {
                onAddKeyword(kw);
                setAdding(false);
              }}
              className="px-2 py-0.5 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-[11px] text-stone-700 dark:text-stone-300 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171]"
            >
              + {kw}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
