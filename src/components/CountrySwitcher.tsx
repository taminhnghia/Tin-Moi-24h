import React from 'react';
import { MARKET_CONFIGS, MARKET_ORDER, type MarketCode } from '../lib/market';

interface CountrySwitcherProps {
  activeMarket: MarketCode;
  onSelectMarket: (code: MarketCode) => void;
  variant?: 'desktop' | 'mobile';
}

const MarketFlag: React.FC<{ code: MarketCode; className?: string }> = ({
  code,
  className = 'w-3.5 h-2.5',
}) => {
  if (code === 'VN') {
    return (
      <svg
        viewBox="0 0 24 16"
        aria-hidden="true"
        className={`${className} rounded-[2px] shrink-0 ring-1 ring-black/10`}
      >
        <rect width="24" height="16" fill="#DA251D" />
        <polygon
          fill="#FFDE00"
          points="12,3.1 13.25,6.95 17.3,6.95 14.02,9.33 15.27,13.18 12,10.8 8.73,13.18 9.98,9.33 6.7,6.95 10.75,6.95"
        />
      </svg>
    );
  }
  if (code === 'TH') {
    return (
      <svg
        viewBox="0 0 24 16"
        aria-hidden="true"
        className={`${className} rounded-[2px] shrink-0 ring-1 ring-black/10`}
      >
        <rect width="24" height="16" fill="#A51931" />
        <rect y="2.67" width="24" height="10.66" fill="#F4F5F8" />
        <rect y="5.33" width="24" height="5.34" fill="#2D2A4A" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={`${className} rounded-[2px] shrink-0 ring-1 ring-black/15`}
    >
      <rect width="24" height="8" fill="#CE1126" />
      <rect y="8" width="24" height="8" fill="#FFFFFF" />
    </svg>
  );
};

/**
 * Compact one-tap site-wide market switcher rendered inline inside the single-row header
 * on both mobile (VN | TH | ID with crisp flags) and desktop (full native names with flags).
 */
export const CountrySwitcher: React.FC<CountrySwitcherProps> = ({
  activeMarket,
  onSelectMarket,
  variant = 'desktop',
}) => {
  if (variant === 'mobile') {
    return (
      <div
        role="group"
        aria-label="Chọn quốc gia / Select country"
        className="md:hidden inline-flex items-center rounded-md border border-stone-200/90 dark:border-stone-700 bg-white/95 dark:bg-stone-900 overflow-hidden shrink-0 divide-x divide-stone-200/80 dark:divide-stone-700"
      >
        {MARKET_ORDER.map((code) => {
          const cfg = MARKET_CONFIGS[code];
          const active = activeMarket === code;
          return (
            <button
              key={code}
              type="button"
              data-market-switch={code}
              aria-label={cfg.label}
              title={cfg.label}
              aria-pressed={active}
              onClick={() => onSelectMarket(code)}
              className={`inline-flex items-center justify-center gap-1 h-7 px-1.5 text-[10px] leading-none whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#B91C1C]/10 dark:bg-[#F87171]/15 text-[#B91C1C] dark:text-[#FCA5A5] font-bold'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100 font-medium'
              }`}
            >
              <MarketFlag code={code} className="w-3 h-[8.5px]" />
              <span>{cfg.shortLabel}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Chọn quốc gia / Select country"
      className="hidden md:inline-flex items-center rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 overflow-hidden divide-x divide-stone-200 dark:divide-stone-700 shrink-0"
    >
      {MARKET_ORDER.map((code) => {
        const cfg = MARKET_CONFIGS[code];
        const active = activeMarket === code;
        return (
          <button
            key={code}
            type="button"
            data-market-switch={code}
            aria-label={cfg.label}
            title={cfg.label}
            aria-pressed={active}
            onClick={() => onSelectMarket(code)}
            className={`inline-flex items-center gap-1.5 h-7 px-2 text-[11px] leading-none whitespace-nowrap transition-colors border-b-2 ${
              active
                ? 'border-[#B91C1C] dark:border-[#F87171] bg-[#B91C1C]/[0.06] dark:bg-[#F87171]/12 text-[#141210] dark:text-[#F4F2ED] font-semibold'
                : 'border-transparent text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-950 dark:hover:text-stone-50 font-medium'
            }`}
          >
            <MarketFlag code={code} className="w-3.5 h-2.5" />
            <span>{cfg.label}</span>
          </button>
        );
      })}
    </div>
  );
};
