import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import type { RegionalEditionItem } from './RegionalMarketView';

interface VnNativeEditionStripProps {
  onOpenOriginalArchive?: () => void;
}

function isSafeHttpUrl(raw?: string): boolean {
  return Boolean(raw && /^https?:\/\//i.test(raw.trim()));
}

/**
 * Displays published VN native editions ("VISTA24 biên tập") on /vi.
 * Renders nothing if no real verified VN editions have been published yet.
 */
export const VnNativeEditionStrip: React.FC<VnNativeEditionStripProps> = ({
  onOpenOriginalArchive,
}) => {
  const [items, setItems] = useState<RegionalEditionItem[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scope, setScope] = useState<'all' | 'national' | 'local'>('all');

  useEffect(() => {
    let active = true;
    fetch('/api/content-studio?publishedOnly=true&countryCode=VN')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((json) => {
        if (!active) return;
        const list = Array.isArray(json.items) ? (json.items as RegionalEditionItem[]) : [];
        setItems(list.filter((it) => (it.countryCode || 'VN') === 'VN'));
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    if (scope === 'all') return items;
    if (scope === 'national') {
      return items.filter(
        (it) => !it.locality || it.locality.toLowerCase() === 'toàn quốc',
      );
    }
    return items.filter(
      (it) => it.locality && it.locality.toLowerCase() !== 'toàn quốc',
    );
  }, [items, scope]);

  if (items.length === 0) return null;

  return (
    <section
      className="border-t border-b border-stone-300 dark:border-stone-700 py-5 my-4 space-y-3"
      data-vn-native-strip="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED] inline-flex items-center gap-2">
            <span className="inline-block w-1.5 h-5 bg-[#B91C1C]" aria-hidden="true" />
            <span>VISTA24 biên tập</span>
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{items.length} bản tin đã duyệt</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {(['all', 'national', 'local'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`pb-0.5 border-b transition-colors ${
                scope === s
                  ? 'border-[#B91C1C] font-semibold text-[#141210] dark:text-[#F4F2ED]'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {s === 'all' ? 'Tất cả' : s === 'national' ? 'Toàn quốc' : 'Tỉnh/Thành'}
            </button>
          ))}
          {onOpenOriginalArchive && (
            <button
              type="button"
              onClick={onOpenOriginalArchive}
              className="text-[#B91C1C] font-semibold hover:underline"
            >
              Xem chuyên trang →
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((item) => {
          const isOpen = expandedId === item.id;
          const sources =
            item.sourceSnapshots && item.sourceSnapshots.length > 0
              ? item.sourceSnapshots
              : (item.citations || []).map((c) => ({
                  outlet: c.publisher,
                  title: c.title,
                  url: c.url,
                  publishedAt: c.publishedAt,
                }));
          return (
            <article
              key={item.id}
              data-vn-edition={item.id}
              className={`p-3.5 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-2 ${
                isOpen ? 'md:col-span-2 lg:col-span-3' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-stone-500">
                <span className="text-[#B91C1C] font-semibold">{item.byline || 'VISTA24 biên tập'}</span>
                {item.locality && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="w-2.5 h-2.5" />
                    {item.locality}
                  </span>
                )}
                {item.publishedAt && (
                  <span>{new Date(item.publishedAt).toLocaleDateString('vi-VN')}</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : item.id)}
                className="text-left w-full group space-y-1"
              >
                <h3 className="font-serif text-[15px] font-bold text-[#141210] dark:text-[#F4F2ED] group-hover:text-[#B91C1C] leading-snug">
                  {item.titleVi}
                </h3>
                <p className={`text-xs text-stone-600 dark:text-stone-400 leading-relaxed ${isOpen ? '' : 'line-clamp-2'}`}>
                  {item.nativeEdition?.lead || item.summaryVi}
                </p>
              </button>

              {isOpen && item.nativeEdition && (
                <div className="pt-2 space-y-3 text-xs text-stone-800 dark:text-stone-200 leading-relaxed border-t border-stone-200 dark:border-stone-800">
                  {item.nativeEdition.keyPoints.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase text-stone-500 font-semibold mb-1">
                        Điểm đáng chú ý
                      </p>
                      <ul className="list-disc list-inside space-y-1">
                        {item.nativeEdition.keyPoints.map((p, idx) => (
                          <li key={idx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {item.nativeEdition.context && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-stone-500 font-semibold">Bối cảnh</p>
                        <p className="mt-0.5">{item.nativeEdition.context}</p>
                      </div>
                    )}
                    {item.nativeEdition.readerImpact && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-stone-500 font-semibold">Tác động địa phương</p>
                        <p className="mt-0.5">{item.nativeEdition.readerImpact}</p>
                      </div>
                    )}
                    {item.nativeEdition.watchNext && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-stone-500 font-semibold">Cần theo dõi</p>
                        <p className="mt-0.5">{item.nativeEdition.watchNext}</p>
                      </div>
                    )}
                  </div>
                  {item.aiAssisted && item.aiDisclosureVi && (
                    <p className="flex items-start gap-1.5 text-[11px] text-stone-500">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#B91C1C] mt-0.5" />
                      <span>{item.aiDisclosureVi}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  {sources.filter((s) => isSafeHttpUrl(s.url)).map((s, idx) => (
                    <a
                      key={idx}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline font-medium"
                    >
                      {s.outlet}
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="inline-flex items-center gap-0.5 font-semibold text-stone-600 dark:text-stone-300 hover:text-[#B91C1C]"
                >
                  {isOpen ? 'Thu gọn' : 'Đọc bản tin'}
                  {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
