import React, { useEffect, useState } from 'react';
import { BookOpenCheck, ExternalLink, MapPin, Sparkles } from 'lucide-react';
import type { Lang } from '../types';

type CountryFilter = 'VN' | 'TH' | 'ID';

interface OriginalPiece {
  id: string;
  slug: string;
  contentType: string;
  originKind: 'original' | 'aggregated_synthesis' | 'sponsored';
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  bodyVi?: string;
  authorName: string;
  byline?: string;
  countryCode?: CountryFilter;
  language?: string;
  locality?: string;
  category: string;
  aiAssisted: boolean;
  aiDisclosureVi?: string;
  sponsorName?: string;
  sponsorDisclosureText?: string;
  correctionNotice?: string;
  publishedAt: string | null;
  imageRights?: { url: string; credit: string; rightsKind: string };
  nativeEdition?: {
    lead: string;
    keyPoints: string[];
    context: string;
    readerImpact: string;
    watchNext: string;
    factVsOpinion: {
      verifiedFacts: string[];
      commentary: string[];
      projections: string[];
    };
  };
  sourceSnapshots?: {
    outlet: string;
    publishedAt?: string;
    author?: string;
    url: string;
    title?: string;
  }[];
  citations?: {
    title: string;
    publisher: string;
    url: string;
    publishedAt?: string;
    author?: string;
  }[];
}

interface VistaOriginalPublicViewProps {
  lang: Lang;
  onBackHome: () => void;
}

const MARKET_TABS: { code: CountryFilter; label: string }[] = [
  { code: 'VN', label: 'Việt Nam' },
  { code: 'TH', label: 'ประเทศไทย' },
  { code: 'ID', label: 'Indonesia' },
];

export const VistaOriginalPublicView: React.FC<VistaOriginalPublicViewProps> = ({ lang, onBackHome }) => {
  const isVi = lang === 'vi';
  const [country, setCountry] = useState<CountryFilter>('VN');
  const [items, setItems] = useState<OriginalPiece[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/content-studio?publishedOnly=true&countryCode=${country}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((json) => setItems(Array.isArray(json.items) ? json.items : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [country]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-5 space-y-3">
        <button type="button" onClick={onBackHome} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
          ← {isVi ? 'Trang chủ' : 'Home'}
        </button>
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#B91C1C]">
            VISTA24 NATIVE EDITION
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#141210] dark:text-[#F4F2ED] mt-1">
            {isVi ? 'Bản tin Biên tập, Bối cảnh & Kiểm chứng' : 'Edited Local Editions, Context & Verification'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1.5">
            {isVi
              ? 'Mỗi bản tin do đội ngũ VISTA24 biên tập riêng từ nguồn hợp lệ, tách bạch dữ kiện đã xác minh với nhận định và dẫn đầy đủ nguồn gốc.'
              : 'Every edition is independently edited by VISTA24 from verified local sources, separating facts from commentary and preserving full attribution.'}
          </p>
        </div>

        {/* Country tabs */}
        <div className="flex items-center gap-5 pt-2 border-t border-stone-100 dark:border-stone-800 text-xs font-semibold">
          {MARKET_TABS.map((m) => (
            <button
              key={m.code}
              type="button"
              onClick={() => setCountry(m.code)}
              className={`pb-1.5 border-b-2 transition-colors ${
                country === m.code
                  ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-36 bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="p-10 text-center border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
          <BookOpenCheck className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-serif font-bold text-lg text-[#141210] dark:text-[#F4F2ED]">
            {isVi
              ? `Chưa có bản tin VISTA24 nào xuất bản cho thị trường ${country}`
              : `No published VISTA24 editions yet for ${country}`}
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {isVi
              ? 'Biên tập viên có thể biên tập từ nguồn địa phương hợp lệ, kiểm chứng QC và duyệt xuất bản trong Admin Command Center → Editorial Studio. Hệ thống không tự tạo bài viết giả.'
              : 'Editors can draft from verified local sources, pass QC checks, and publish inside Admin Command Center → Editorial Studio.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-200 dark:divide-stone-800">
          {items.map((item) => {
            const ne = item.nativeEdition;
            const sources =
              item.sourceSnapshots && item.sourceSnapshots.length > 0
                ? item.sourceSnapshots
                : (item.citations || []).map((c) => ({
                    outlet: c.publisher,
                    publishedAt: c.publishedAt,
                    author: c.author,
                    url: c.url,
                    title: c.title,
                  }));
            const canShowImage =
              item.imageRights?.url &&
              item.imageRights.rightsKind !== 'none' &&
              item.imageRights.rightsKind !== 'pending_review';

            return (
              <article key={item.id} className="py-7 space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono uppercase tracking-wider">
                  <span className="text-[#B91C1C] font-bold">{item.contentType.replace(/_/g, ' ')}</span>
                  {item.locality && (
                    <span className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-400">
                      <MapPin className="w-3 h-3" />
                      {item.locality}
                    </span>
                  )}
                  <span className="text-stone-500 font-semibold">{item.byline || 'VISTA24 biên tập'}</span>
                  {item.publishedAt && (
                    <span className="text-stone-500">
                      {new Date(item.publishedAt).toLocaleDateString('vi-VN')}
                    </span>
                  )}
                  {item.originKind === 'sponsored' && (
                    <span className="text-amber-700 dark:text-amber-400 font-bold">
                      {isVi ? 'Nội dung tài trợ' : 'Sponsored Content'}
                    </span>
                  )}
                </div>

                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#141210] dark:text-[#F4F2ED] leading-tight">
                  {isVi ? item.titleVi : item.titleEn || item.titleVi}
                </h2>

                <p className="text-base text-stone-700 dark:text-stone-300 leading-relaxed font-medium">
                  {ne?.lead || (isVi ? item.summaryVi : item.summaryEn || item.summaryVi)}
                </p>

                {canShowImage && item.imageRights && (
                  <figure className="space-y-1.5">
                    <img
                      src={item.imageRights.url}
                      alt={item.titleVi}
                      className="w-full max-h-[420px] object-cover border border-stone-200 dark:border-stone-800"
                      loading="lazy"
                    />
                    <figcaption className="text-[11px] text-stone-500 font-mono">
                      {item.imageRights.credit || 'VISTA24'} · {item.imageRights.rightsKind.replace(/_/g, ' ')}
                    </figcaption>
                  </figure>
                )}

                {item.correctionNotice && (
                  <div className="px-4 py-2.5 border-l-2 border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                    <strong>{isVi ? 'Đính chính: ' : 'Correction: '}</strong>
                    {item.correctionNotice}
                  </div>
                )}

                {ne?.keyPoints && ne.keyPoints.length > 0 && (
                  <div className="p-4 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-[#191614] space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#141210] dark:text-[#F4F2ED]">
                      {isVi ? 'Các điểm đáng chú ý' : 'Key highlights'}
                    </h3>
                    <ul className="list-disc list-inside space-y-1 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                      {ne.keyPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(ne?.context || ne?.readerImpact || ne?.watchNext) && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-sm">
                    {ne.context && (
                      <div className="space-y-1">
                        <h3 className="text-[11px] font-mono uppercase tracking-wider font-bold text-stone-500">
                          {isVi ? 'Bối cảnh' : 'Context'}
                        </h3>
                        <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{ne.context}</p>
                      </div>
                    )}
                    {ne.readerImpact && (
                      <div className="space-y-1">
                        <h3 className="text-[11px] font-mono uppercase tracking-wider font-bold text-stone-500">
                          {isVi ? 'Tác động đến người dân' : 'Reader impact'}
                        </h3>
                        <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{ne.readerImpact}</p>
                      </div>
                    )}
                    {ne.watchNext && (
                      <div className="space-y-1">
                        <h3 className="text-[11px] font-mono uppercase tracking-wider font-bold text-stone-500">
                          {isVi ? 'Điều cần theo dõi' : 'What to watch'}
                        </h3>
                        <p className="text-stone-700 dark:text-stone-300 leading-relaxed">{ne.watchNext}</p>
                      </div>
                    )}
                  </div>
                )}

                {ne?.factVsOpinion &&
                  (ne.factVsOpinion.verifiedFacts.length > 0 ||
                    ne.factVsOpinion.commentary.length > 0 ||
                    ne.factVsOpinion.projections.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-stone-100 dark:border-stone-800 text-xs">
                      {ne.factVsOpinion.verifiedFacts.length > 0 && (
                        <div className="p-3 border-l-2 border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1">
                          <p className="font-mono uppercase font-bold text-emerald-700 dark:text-emerald-400">
                            {isVi ? 'Dữ kiện xác minh' : 'Verified facts'}
                          </p>
                          <ul className="space-y-1 text-stone-700 dark:text-stone-300">
                            {ne.factVsOpinion.verifiedFacts.map((f, i) => (
                              <li key={i}>• {f}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {ne.factVsOpinion.commentary.length > 0 && (
                        <div className="p-3 border-l-2 border-stone-500 bg-stone-50 dark:bg-stone-900/40 space-y-1">
                          <p className="font-mono uppercase font-bold text-stone-600 dark:text-stone-300">
                            {isVi ? 'Nhận định biên tập' : 'Commentary'}
                          </p>
                          <ul className="space-y-1 text-stone-700 dark:text-stone-300">
                            {ne.factVsOpinion.commentary.map((c, i) => (
                              <li key={i}>• {c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {ne.factVsOpinion.projections.length > 0 && (
                        <div className="p-3 border-l-2 border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 space-y-1">
                          <p className="font-mono uppercase font-bold text-amber-700 dark:text-amber-400">
                            {isVi ? 'Dự báo' : 'Projections'}
                          </p>
                          <ul className="space-y-1 text-stone-700 dark:text-stone-300">
                            {ne.factVsOpinion.projections.map((p, i) => (
                              <li key={i}>• {p}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                {item.aiAssisted && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-blue-700 dark:text-blue-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    {item.aiDisclosureVi ||
                      (isVi
                        ? 'Có sự hỗ trợ của AI và đã qua kiểm duyệt của biên tập viên VISTA24.'
                        : 'Drafted with AI assistance and reviewed by a VISTA24 editor.')}
                  </p>
                )}

                {sources.length > 0 && (
                  <footer className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-1.5 text-xs">
                    <p className="font-mono uppercase tracking-wider text-[10px] font-bold text-stone-500">
                      {isVi ? 'Nguồn tham chiếu' : 'Sources'}
                    </p>
                    <ul className="space-y-1">
                      {sources.map((s, idx) => (
                        <li key={idx} className="flex flex-wrap items-center gap-x-2 text-stone-600 dark:text-stone-400">
                          <strong className="text-stone-900 dark:text-stone-200">{s.outlet}</strong>
                          {s.publishedAt && <span>· {s.publishedAt.slice(0, 10)}</span>}
                          {s.author && <span>· {s.author}</span>}
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                          >
                            {isVi ? 'Bài gốc' : 'Original'} <ExternalLink className="w-3 h-3" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
