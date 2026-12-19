import React, { useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import type { TenSecondSummary } from '../lib/readerIntelligence';
import type { Lang } from '../types';

interface TenSecondTakeawayCardProps {
  summary: TenSecondSummary;
  lang: Lang;
}

export const TenSecondTakeawayCard: React.FC<TenSecondTakeawayCardProps> = ({
  summary,
  lang,
}) => {
  const [open, setOpen] = useState(true);

  return (
    <section className="mt-3 rounded-xl border border-stone-200/85 dark:border-stone-800/85 bg-[#FAF8F4] dark:bg-[#161412] px-3.5 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Clock className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-800 dark:text-stone-100 whitespace-nowrap">
            {lang === 'vi' ? 'Nắm nhanh 10 giây' : '10-second briefing'}
          </span>
          {summary.keyFigure && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <span className="font-mono text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] truncate tabular-nums">
                {summary.keyFigure}
              </span>
            </>
          )}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-stone-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul className="mt-2 pt-2 border-t border-stone-200/70 dark:border-stone-800/70 space-y-1.5 text-[13px] leading-snug text-stone-700 dark:text-stone-200">
          {summary.bullets.map((line, i) => (
            <li key={i} className="grid grid-cols-[14px_1fr] gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] pt-0.5 tabular-nums">
                {i + 1}.
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
