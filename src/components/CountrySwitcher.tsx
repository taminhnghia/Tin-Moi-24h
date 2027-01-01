import React from 'react';
import { MARKET_CONFIGS, MARKET_ORDER, type MarketCode } from '../lib/market';

interface CountrySwitcherProps {
  activeMarket: MarketCode;
  onSelectMarket: (code: MarketCode) => void;
  variant?: 'desktop' | 'mobile';
}

/**
 * One-tap site-wide market switcher: 🇻🇳 Việt Nam | 🇹🇭 ประเทศไทย | 🇮🇩 Indonesia.
 * Always visible in the header on both desktop and mobile so any visitor can switch instantly.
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
        className="md:hidden w-full border-t border-stone-200/80 dark:border-stone-800/80 bg-[#F4F1EC] dark:bg-[#11100E]"
      >
        <div className="max-w-7xl mx-auto px-2 grid grid-cols-3 divide-x divide-stone-200/80 dark:divide-stone-800/80">
          {MARKET_ORDER.map((code) => {
            const cfg = MARKET_CONFIGS[code];
            const active = activeMarket === code;
            return (
              <button
                key={code}
                type="button"
                data-market-switch={code}
                aria-pressed={active}
                onClick={() => onSelectMarket(code)}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 text-[11.5px] whitespace-nowrap transition-colors border-b-2 ${
                  active
                    ? 'border-[#B91C1C] dark:border-[#F87171] bg-white/80 dark:bg-stone-900/70 text-[#141210] dark:text-[#F4F2ED] font-semibold'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100 font-medium'
                }`}
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {cfg.flag}
                </span>
                <span className="truncate">{cfg.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Chọn quốc gia / Select country"
      className="hidden md:inline-flex items-center divide-x divide-stone-200 dark:divide-stone-700 border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shrink-0"
    >
      {MARKET_ORDER.map((code) => {
        const cfg = MARKET_CONFIGS[code];
        const active = activeMarket === code;
        return (
          <button
            key={code}
            type="button"
            data-market-switch={code}
            aria-pressed={active}
            onClick={() => onSelectMarket(code)}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-[11.5px] whitespace-nowrap transition-colors border-b-2 ${
              active
                ? 'border-[#B91C1C] dark:border-[#F87171] bg-[#B91C1C]/[0.06] dark:bg-[#F87171]/12 text-[#141210] dark:text-[#F4F2ED] font-semibold'
                : 'border-transparent text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-950 dark:hover:text-stone-50 font-medium'
            }`}
          >
            <span aria-hidden="true" className="text-xs leading-none">
              {cfg.flag}
            </span>
            <span>{cfg.label}</span>
          </button>
        );
      })}
    </div>
  );
};
