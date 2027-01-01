import React, { useEffect, useMemo, useState } from 'react';
import { Clock, ExternalLink, MapPin } from 'lucide-react';
import { MARKET_CONFIGS, type MarketCode } from '../lib/market';

interface RegionalEditionItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn?: string;
  summaryVi: string;
  byline?: string;
  locality?: string;
  contentType: string;
  publishedAt: string | null;
  countryCode?: MarketCode;
  language?: string;
  nativeEdition?: {
    lead: string;
    keyPoints: string[];
    context: string;
    readerImpact: string;
    watchNext: string;
  };
  citations?: { title: string; publisher: string; url: string; publishedAt?: string }[];
  sourceSnapshots?: { outlet: string; url: string; publishedAt?: string; author?: string }[];
}

interface RegionalMarketViewProps {
  market: 'TH' | 'ID';
  onSwitchToVietnam: () => void;
}

/**
 * Pure-language regional market view for Thailand (/th) and Indonesia (/id).
 * Never mixes Vietnamese RSS articles and never renders fabricated placeholder news.
 */
export const RegionalMarketView: React.FC<RegionalMarketViewProps> = ({
  market,
  onSwitchToVietnam,
}) => {
  const cfg = MARKET_CONFIGS[market];
  const [scope, setScope] = useState<'national' | 'local'>('national');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [items, setItems] = useState<RegionalEditionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setScope('national');
    setSelectedProvince('all');
    setLoading(true);
    fetch(`/api/content-studio?publishedOnly=true&countryCode=${market}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((json) => {
        const list = Array.isArray(json.items) ? (json.items as RegionalEditionItem[]) : [];
        // Defense in depth: strictly keep only items matching this country
        setItems(list.filter((it) => it.countryCode === market));
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [market]);

  const activeProvinceLabel = useMemo(() => {
    return cfg.provinces.find((p) => p.id === selectedProvince)?.label || cfg.allProvincesLabel;
  }, [cfg, selectedProvince]);

  const visibleItems = useMemo(() => {
    if (scope === 'national' || selectedProvince === 'all') return items;
    const needle = activeProvinceLabel.toLowerCase();
    return items.filter((it) => String(it.locality || '').toLowerCase().includes(needle));
  }, [items, scope, selectedProvince, activeProvinceLabel]);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6" lang={cfg.htmlLang}>
      {/* Market Masthead */}
      <section className="border-b border-stone-200 dark:border-stone-800 pb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#B91C1C] font-semibold">
              VISTA24 · {cfg.routePath.toUpperCase()}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141210] dark:text-[#F4F2ED] flex items-center gap-2.5">
              <span aria-hidden="true">{cfg.flag}</span>
              <span>{cfg.label}</span>
            </h1>
          </div>

          <button
            type="button"
            onClick={onSwitchToVietnam}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] transition-colors"
          >
            <span aria-hidden="true">🇻🇳</span>
            <span>{cfg.switchToVietnamLabel}</span>
          </button>
        </div>

        {/* National / Province Scope Bar */}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setScope('national');
              setSelectedProvince('all');
            }}
            className={`pb-1.5 border-b-2 transition-colors ${
              scope === 'national'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {cfg.nationalLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('local');
              if (selectedProvince === 'all' && cfg.provinces.length > 1) {
                setSelectedProvince(cfg.provinces[1].id);
              }
            }}
            className={`inline-flex items-center gap-1 pb-1.5 border-b-2 transition-colors ${
              scope === 'local'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{cfg.localLabel}</span>
          </button>
        </div>

        {scope === 'local' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {cfg.provinces
              .filter((p) => p.id !== 'all')
              .map((prov) => (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => setSelectedProvince(prov.id)}
                  className={`px-2.5 py-1 border text-xs transition-colors ${
                    selectedProvince === prov.id
                      ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210] font-semibold'
                      : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
                  }`}
                >
                  {prov.label}
                </button>
              ))}
          </div>
        )}
      </section>

      {/* Honest Content Area — Strictly Zero Fake News & Zero Cross-Country Mixing */}
      {loading ? (
        <div className="h-40 bg-stone-200/70 dark:bg-stone-800/40 animate-pulse" />
      ) : visibleItems.length === 0 ? (
        <section className="p-8 sm:p-10 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#191614] space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold">
            <Clock className="w-4 h-4" />
            <span>{cfg.preparingMeta}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {cfg.preparingTitle}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-2xl">
            {cfg.preparingBody}
          </p>
          {scope === 'local' && (
            <p className="text-xs font-mono text-stone-500 pt-1">
              {cfg.localLabel}: {activeProvinceLabel}
            </p>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED]">
            {cfg.publishedSectionTitle}
          </h2>
          <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-stone-200 dark:border-stone-800">
            {visibleItems.map((item) => {
              const sources =
                item.sourceSnapshots && item.sourceSnapshots.length > 0
                  ? item.sourceSnapshots
                  : (item.citations || []).map((c) => ({
                      outlet: c.publisher,
                      url: c.url,
                      publishedAt: c.publishedAt,
                    }));
              return (
                <article key={item.id} className="py-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-stone-500">
                    <span className="text-[#B91C1C] font-semibold uppercase">
                      {item.byline || cfg.label}
                    </span>
                    {item.locality && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {item.locality}
                      </span>
                    )}
                    {item.publishedAt && (
                      <span>{new Date(item.publishedAt).toLocaleDateString(cfg.htmlLang)}</span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#141210] dark:text-[#F4F2ED]">
                    {item.titleVi}
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {item.nativeEdition?.lead || item.summaryVi}
                  </p>
                  {sources.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1 text-xs">
                      {sources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                        >
                          {s.outlet} <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
