import React from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { ArticleMetricContext } from '../lib/editorialInsights';
import type { Lang } from '../types';

interface ArticleMetricContextStripProps {
  metrics: ArticleMetricContext[];
  lang: Lang;
}

const MiniSparkline: React.FC<{ points: number[]; direction: 'up' | 'down' | 'flat' }> = ({
  points,
  direction,
}) => {
  if (points.length < 2) return null;
  const width = 74;
  const height = 24;
  const pad = 2;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (width - pad * 2);
    const y = height - pad - ((p - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const strokeClass =
    direction === 'up'
      ? 'stroke-emerald-600 dark:stroke-emerald-400'
      : direction === 'down'
        ? 'stroke-[#B91C1C] dark:stroke-[#F87171]'
        : 'stroke-stone-500 dark:stroke-stone-400';

  const last = coords[coords.length - 1].split(',');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={strokeClass}
        points={coords.join(' ')}
      />
      <circle
        cx={last[0]}
        cy={last[1]}
        r="2.2"
        className={
          direction === 'up'
            ? 'fill-emerald-600 dark:fill-emerald-400'
            : direction === 'down'
              ? 'fill-[#B91C1C] dark:fill-[#F87171]'
              : 'fill-stone-500 dark:fill-stone-400'
        }
      />
    </svg>
  );
};

export const ArticleMetricContextStrip: React.FC<ArticleMetricContextStripProps> = ({
  metrics,
  lang,
}) => {
  if (metrics.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-stone-200/85 dark:border-stone-800/85 bg-[#FAF8F4] dark:bg-[#161412] px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-stone-200/70 dark:border-stone-800/70">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
          {lang === 'vi' ? 'Số liệu thị trường liên quan' : 'Live metric context'}
        </span>
        <span className="text-[10px] text-stone-500 dark:text-stone-400">
          {lang === 'vi' ? 'Dữ liệu trực tiếp' : 'Real-time feed'}
        </span>
      </div>
      <div
        className={`grid gap-3 ${
          metrics.length === 1
            ? 'grid-cols-1'
            : metrics.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {metrics.map((m) => (
          <div key={m.key} className="flex items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                {lang === 'vi' ? m.labelVi : m.labelEn}
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[14px] font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                  {m.valueText}
                </span>
                {m.deltaText && (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                      m.deltaDirection === 'up'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : m.deltaDirection === 'down'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {m.deltaDirection === 'up' ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : m.deltaDirection === 'down' ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : (
                      <Minus className="w-3 h-3" />
                    )}
                    {m.deltaText}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                {lang === 'vi' ? m.sourceNoteVi : m.sourceNoteEn}
              </div>
            </div>
            <MiniSparkline points={m.points} direction={m.deltaDirection} />
          </div>
        ))}
      </div>
    </div>
  );
};
