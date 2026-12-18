import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Layers, Loader2, Scale, X } from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';

interface CompareCluster {
  id: string;
  label: string;
  category: string;
  articles: NewsArticle[];
}

interface CompareResult {
  topicTitle: string;
  consensusVi: string[];
  differences: { sourceName: string; angleVi: string }[];
  takeawayVi: string;
  engine?: string;
}

interface MultiSourceCompareModalProps {
  articles: NewsArticle[];
  focusArticle?: NewsArticle | null;
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

const VI_STOPWORDS = new Set([
  'của', 'và', 'các', 'cho', 'với', 'trong', 'được', 'tại', 'người', 'trên', 'khi',
  'sau', 'từ', 'về', 'nhiều', 'mới', 'hơn', 'ngày', 'năm', 'tháng', 'việt', 'nam',
  'không', 'đang', 'nhưng', 'những', 'này', 'cũng', 'theo', 'vào', 'một', 'hai',
]);

function tokenizeVi(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !VI_STOPWORDS.has(w));
  return new Set(words);
}

function findMultiSourceClusters(articles: NewsArticle[], focusArticle?: NewsArticle | null): CompareCluster[] {
  const clusters: CompareCluster[] = [];

  // If comparing from a specific article, put its multi-newspaper cluster first
  if (focusArticle) {
    const focusTokens = tokenizeVi(`${focusArticle.titleVi} ${focusArticle.summaryVi}`);
    const otherSources = new Map<string, { art: NewsArticle; score: number }>();

    for (const art of articles) {
      if (art.id === focusArticle.id || art.sourceName === focusArticle.sourceName) continue;
      const tokens = tokenizeVi(`${art.titleVi} ${art.summaryVi}`);
      let overlap = 0;
      for (const t of focusTokens) {
        if (tokens.has(t)) overlap += 1;
      }
      const catBonus = art.category === focusArticle.category ? 2 : 0;
      const score = overlap * 3 + catBonus;
      const existing = otherSources.get(art.sourceName);
      if (!existing || score > existing.score) {
        otherSources.set(art.sourceName, { art, score });
      }
    }

    const companions = Array.from(otherSources.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.art);

    if (companions.length >= 1) {
      clusters.push({
        id: `focus-${focusArticle.id}`,
        label: focusArticle.titleVi.slice(0, 70),
        category: focusArticle.category,
        articles: [focusArticle, ...companions],
      });
    }
  }

  // Group remaining articles by category where >= 2 distinct newspapers report on it
  const byCategory = new Map<string, NewsArticle[]>();
  for (const art of articles) {
    const list = byCategory.get(art.category) || [];
    list.push(art);
    byCategory.set(art.category, list);
  }

  for (const [catId, list] of byCategory.entries()) {
    const uniqueBySource = new Map<string, NewsArticle>();
    for (const art of list) {
      if (!uniqueBySource.has(art.sourceName)) {
        uniqueBySource.set(art.sourceName, art);
      }
      if (uniqueBySource.size >= 4) break;
    }
    if (uniqueBySource.size >= 2) {
      const catMeta = CATEGORIES.find((c) => c.id === catId);
      const picked = Array.from(uniqueBySource.values());
      clusters.push({
        id: `cat-${catId}`,
        label: `${catMeta?.labelVi || catId} (${picked.length} báo)`,
        category: catId,
        articles: picked,
      });
    }
  }

  return clusters.slice(0, 6);
}

export const MultiSourceCompareModal: React.FC<MultiSourceCompareModalProps> = ({
  articles,
  focusArticle,
  lang,
  onClose,
  onOpenArticle,
}) => {
  const clusters = useMemo(() => findMultiSourceClusters(articles, focusArticle), [articles, focusArticle]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>(() => clusters[0]?.id || '');
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCluster = useMemo(
    () => clusters.find((c) => c.id === selectedClusterId) || clusters[0] || null,
    [clusters, selectedClusterId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!activeCluster || activeCluster.articles.length < 2) return;
    let cancelled = false;

    const runCompare = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: activeCluster.label,
            articles: activeCluster.articles.map((a) => ({
              titleVi: a.titleVi,
              summaryVi: a.summaryVi,
              sourceName: a.sourceName,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể phân tích đa góc nhìn.');
        if (!cancelled) setResult(data as CompareResult);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Lỗi phân tích đa góc nhìn.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void runCompare();
    return () => {
      cancelled = true;
    };
  }, [activeCluster]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="tm24-fade-opacity fixed inset-0 z-[92] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'So sánh Đa Góc Nhìn giữa các báo' : 'Multi-Source News Comparison'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-700/10 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0">
              <Scale className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                {lang === 'vi' ? 'Đối chiếu Báo chí · Đa góc nhìn' : 'Multi-Source Comparison'}
              </p>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 truncate">
                {lang === 'vi'
                  ? 'Các báo lớn đang đưa tin giống & khác nhau thế nào?'
                  : 'How Vietnamese Newspapers Cover the Same Topic'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cluster Switcher Tabs */}
        {clusters.length > 1 && (
          <div className="px-5 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-white/70 dark:bg-stone-900/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {clusters.map((c) => {
              const active = activeCluster?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedClusterId(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'border-red-700 bg-red-700 text-white'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                  }`}
                >
                  {c.label.length > 36 ? `${c.label.slice(0, 34)}…` : c.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!activeCluster ? (
            <p className="py-10 text-center text-sm text-stone-500">
              {lang === 'vi'
                ? 'Cần ít nhất 2 nguồn báo khác nhau để đối chiếu.'
                : 'At least 2 newspaper sources are needed to compare.'}
            </p>
          ) : (
            <>
              {/* Synthesis Panel */}
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3.5">
                {loading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-stone-500">
                    <Loader2 className="w-4 h-4 animate-spin text-red-700 dark:text-red-400" />
                    <span>
                      {lang === 'vi'
                        ? `Đang đối chiếu góc nhìn từ ${activeCluster.articles.length} tòa soạn...`
                        : `Comparing ${activeCluster.articles.length} newsrooms...`}
                    </span>
                  </div>
                ) : error ? (
                  <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
                ) : result ? (
                  <>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'vi' ? 'Điểm thống nhất giữa các báo' : 'Consensus Facts'}</span>
                      </p>
                      <ul className="mt-2 space-y-1.5 text-sm text-stone-700 dark:text-stone-200 leading-relaxed">
                        {result.consensusVi.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0">
                              0{idx + 1}.
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {result.differences && result.differences.length > 0 && (
                      <div className="pt-3 border-t border-stone-200 dark:border-stone-800">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" />
                          <span>{lang === 'vi' ? 'Góc nhấn mạnh riêng của từng báo' : 'Unique Angles'}</span>
                        </p>
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {result.differences.map((diff, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 p-3"
                            >
                              <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                                {diff.sourceName}
                              </p>
                              <p className="mt-1 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                                {diff.angleVi}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.takeawayVi && (
                      <div className="pt-3 border-t border-stone-200 dark:border-stone-800 text-xs sm:text-sm text-stone-800 dark:text-stone-200 font-medium leading-relaxed">
                        <span className="text-red-700 dark:text-red-400 font-bold mr-1.5">
                          {lang === 'vi' ? 'Bức tranh chung:' : 'Bottom line:'}
                        </span>
                        {result.takeawayVi}
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              {/* Side-by-side Source Cards */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
                  {lang === 'vi'
                    ? `Bài gốc từ ${activeCluster.articles.length} tòa soạn`
                    : `Source Dispatches (${activeCluster.articles.length})`}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCluster.articles.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenArticle(art);
                      }}
                      className="group text-left rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 hover:border-red-700/50 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="font-bold text-red-700 dark:text-red-400">{art.sourceName}</span>
                          <span className="tabular-nums">{formatRelativeTime(art.publishedAt, lang)}</span>
                        </div>
                        <h3 className="mt-1 font-serif text-sm font-semibold text-stone-950 dark:text-stone-50 group-hover:text-red-700 dark:group-hover:text-red-400 line-clamp-2 leading-snug">
                          {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 dark:text-stone-300 group-hover:text-red-700 dark:group-hover:text-red-400">
                        <span>{lang === 'vi' ? 'Đọc bài này' : 'Read dispatch'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
