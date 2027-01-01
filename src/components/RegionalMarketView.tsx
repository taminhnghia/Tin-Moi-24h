import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, ExternalLink, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { MARKET_CONFIGS, type MarketCode } from '../lib/market';

export interface RegionalEditionItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn?: string;
  summaryVi: string;
  bodyVi?: string;
  byline?: string;
  locality?: string;
  category?: string;
  contentType: string;
  publishedAt: string | null;
  countryCode?: MarketCode;
  language?: string;
  aiAssisted?: boolean;
  aiDisclosureVi?: string;
  correctionNotice?: string;
  imageRights?: { url: string; credit: string; rightsKind: string };
  nativeEdition?: {
    lead: string;
    keyPoints: string[];
    context: string;
    readerImpact: string;
    watchNext: string;
    factVsOpinion?: {
      verifiedFacts: string[];
      commentary: string[];
      projections: string[];
    };
  };
  citations?: { title: string; publisher: string; url: string; publishedAt?: string; author?: string }[];
  sourceSnapshots?: { outlet: string; title?: string; url: string; publishedAt?: string; author?: string }[];
}

interface RegionalMarketViewProps {
  market: 'TH' | 'ID';
  onSwitchToVietnam: () => void;
}

const LOCALE_LABELS = {
  TH: {
    all: 'ทั้งหมด',
    keyPoints: 'ประเด็นสำคัญ',
    context: 'บริบท',
    impact: 'ผลกระทบต่อประชาชน',
    watchNext: 'สิ่งที่ต้องติดตาม',
    sources: 'แหล่งข่าวอ้างอิง',
    readFull: 'อ่านฉบับเต็ม',
    collapse: 'ย่อข้อความ',
    correction: 'ประกาศแก้ไขข้อมูล',
    verifiedNote: 'ข้อมูลเผยแพร่เฉพาะฉบับที่ผ่านการตรวจสอบและอนุมัติแล้ว',
  },
  ID: {
    all: 'Semua',
    keyPoints: 'Poin Utama',
    context: 'Konteks',
    impact: 'Dampak bagi Warga',
    watchNext: 'Hal yang Perlu Dipantau',
    sources: 'Sumber Referensi',
    readFull: 'Baca selengkapnya',
    collapse: 'Tutup',
    correction: 'Catatan Koreksi',
    verifiedNote: 'Hanya menampilkan edisi yang telah diverifikasi dan disetujui editor',
  },
} as const;

function isSafeHttpUrl(raw?: string): boolean {
  return Boolean(raw && /^https?:\/\//i.test(raw.trim()));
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
  const labels = LOCALE_LABELS[market];
  const [scope, setScope] = useState<'all' | 'national' | 'local'>('all');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [items, setItems] = useState<RegionalEditionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setScope('all');
    setSelectedProvince('all');
    setExpandedId(null);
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

  const nationalLocality = cfg.nationalLabel.toLowerCase();

  const availableLocalities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      const loc = String(it.locality || '').trim();
      if (loc && loc.toLowerCase() !== nationalLocality) {
        counts.set(loc, (counts.get(loc) || 0) + 1);
      }
    }
    return Array.from(counts.entries());
  }, [items, nationalLocality]);

  const visibleItems = useMemo(() => {
    if (scope === 'all') return items;
    if (scope === 'national') {
      return items.filter(
        (it) => !it.locality || it.locality.toLowerCase() === nationalLocality,
      );
    }
    const localItems = items.filter(
      (it) => it.locality && it.locality.toLowerCase() !== nationalLocality,
    );
    if (selectedProvince === 'all') return localItems;
    const needle = activeProvinceLabel.toLowerCase();
    return localItems.filter((it) => String(it.locality || '').toLowerCase().includes(needle));
  }, [items, scope, selectedProvince, activeProvinceLabel, nationalLocality]);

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
            <p className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{labels.verifiedNote}</span>
            </p>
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

        {/* All / National / Province Scope Bar */}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setSelectedProvince('all');
            }}
            className={`pb-1.5 border-b-2 transition-colors ${
              scope === 'all'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {labels.all} ({items.length})
          </button>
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
              setSelectedProvince('all');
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
            <button
              type="button"
              onClick={() => setSelectedProvince('all')}
              className={`px-2.5 py-1 border text-xs transition-colors ${
                selectedProvince === 'all'
                  ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210] font-semibold'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
              }`}
            >
              {cfg.allProvincesLabel}
            </button>
            {cfg.provinces
              .filter((p) => p.id !== 'all')
              .map((prov) => {
                const match = availableLocalities.find(([loc]) =>
                  loc.toLowerCase().includes(prov.label.toLowerCase()),
                );
                return (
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
                    {match ? ` (${match[1]})` : ''}
                  </button>
                );
              })}
          </div>
        )}
      </section>

      {/* Content Area — Strictly Zero Fake News & Zero Cross-Country Mixing */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-28 bg-stone-200/70 dark:bg-stone-800/40 animate-pulse" />
          <div className="h-28 bg-stone-200/70 dark:bg-stone-800/40 animate-pulse" />
        </div>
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
        </section>
      ) : (
        <section className="space-y-4">
          <h2 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED]">
            {cfg.publishedSectionTitle} ({visibleItems.length})
          </h2>
          <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
            {visibleItems.map((item) => {
              const isOpen = expandedId === item.id;
              const sources =
                item.sourceSnapshots && item.sourceSnapshots.length > 0
                  ? item.sourceSnapshots
                  : (item.citations || []).map((c) => ({
                      outlet: c.publisher,
                      title: c.title,
                      url: c.url,
                      publishedAt: c.publishedAt,
                      author: c.author,
                    }));
              const hasLicensedImage =
                item.imageRights?.url &&
                isSafeHttpUrl(item.imageRights.url) &&
                ['original', 'licensed', 'ai_generated'].includes(item.imageRights.rightsKind);

              return (
                <article key={item.id} className="py-5 space-y-3" data-regional-article={item.id}>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-stone-500">
                    <span className="text-[#B91C1C] font-semibold">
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

                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="text-left block w-full group space-y-1.5"
                  >
                    <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#141210] dark:text-[#F4F2ED] group-hover:text-[#B91C1C] transition-colors leading-snug">
                      {item.titleVi}
                    </h3>
                    <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                      {item.nativeEdition?.lead || item.summaryVi}
                    </p>
                  </button>

                  {hasLicensedImage && isOpen && (
                    <figure className="space-y-1">
                      <img
                        src={item.imageRights!.url}
                        alt={item.titleVi}
                        className="w-full max-h-96 object-cover border border-stone-200 dark:border-stone-800"
                      />
                      {item.imageRights!.credit && (
                        <figcaption className="text-[11px] font-mono text-stone-500">
                          {item.imageRights!.credit}
                        </figcaption>
                      )}
                    </figure>
                  )}

                  {isOpen && item.nativeEdition && (
                    <div className="space-y-4 pt-2 text-sm text-stone-800 dark:text-stone-200 leading-relaxed border-l-2 border-[#B91C1C]/30 pl-4">
                      {item.nativeEdition.keyPoints.length > 0 && (
                        <div className="space-y-1.5">
                          <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                            {labels.keyPoints}
                          </h4>
                          <ul className="list-disc list-inside space-y-1">
                            {item.nativeEdition.keyPoints.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {item.nativeEdition.context && (
                        <div className="space-y-1">
                          <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                            {labels.context}
                          </h4>
                          <p>{item.nativeEdition.context}</p>
                        </div>
                      )}
                      {item.nativeEdition.readerImpact && (
                        <div className="space-y-1">
                          <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                            {labels.impact}
                          </h4>
                          <p>{item.nativeEdition.readerImpact}</p>
                        </div>
                      )}
                      {item.nativeEdition.watchNext && (
                        <div className="space-y-1">
                          <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                            {labels.watchNext}
                          </h4>
                          <p>{item.nativeEdition.watchNext}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {item.correctionNotice && (
                    <div className="px-3 py-2 border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
                      <strong>{labels.correction}:</strong> {item.correctionNotice}
                    </div>
                  )}

                  {isOpen && item.aiAssisted && item.aiDisclosureVi && (
                    <div className="flex items-start gap-2 px-3 py-2 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/40 text-xs text-stone-600 dark:text-stone-400">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B91C1C]" />
                      <span>{item.aiDisclosureVi}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono text-[10px] uppercase text-stone-500">
                        {labels.sources}:
                      </span>
                      {sources.filter((s) => isSafeHttpUrl(s.url)).map((s, idx) => (
                        <a
                          key={idx}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline font-medium"
                        >
                          {s.outlet}
                          {s.publishedAt ? (
                            <span className="text-[10px] font-mono text-stone-500">
                              ({String(s.publishedAt).slice(0, 10)})
                            </span>
                          ) : null}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : item.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-[#B91C1C]"
                    >
                      <span>{isOpen ? labels.collapse : labels.readFull}</span>
                      {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
