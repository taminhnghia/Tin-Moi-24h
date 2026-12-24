import React, { useEffect, useState } from 'react';
import { ExternalLink, Layers, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Lang } from '../types';

interface SectorInfo {
  id: string;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  signalCount: number;
}

interface IntelligenceSignal {
  articleId: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  sectors: string[];
}

interface IntelligenceSnapshot {
  generatedAt: string;
  methodologyNote: string;
  epistemicNotice: {
    facts: string;
    estimates: string;
    aiInterpretations: string;
  };
  sectors: SectorInfo[];
  activeSources: { name: string; count: number }[];
  signals: IntelligenceSignal[];
}

interface VistaIntelligenceViewProps {
  lang: Lang;
  onBackHome: () => void;
}

export const VistaIntelligenceView: React.FC<VistaIntelligenceViewProps> = ({ lang, onBackHome }) => {
  const isVi = lang === 'vi';
  const [sector, setSector] = useState('all');
  const [data, setData] = useState<IntelligenceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (sec: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/intelligence/snapshot?sector=${encodeURIComponent(sec)}`);
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Failed to load signals');
      else setData(json);
    } catch {
      setError(isVi ? 'Không thể kết nối máy chủ tín hiệu.' : 'Unable to reach intelligence API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(sector);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sector]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
        <div>
          <button type="button" onClick={onBackHome} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
            ← {isVi ? 'Trang chủ' : 'Home'}
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B91C1C] mt-1">
            VISTA INTELLIGENCE
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">
            {isVi ? 'Tín hiệu Kinh doanh & Thị trường Việt Nam' : 'Vietnam Business & Market Intelligence'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void load(sector)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isVi ? 'Làm mới' : 'Refresh'}
        </button>
      </div>

      {/* Epistemic Separation Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-xs">
        <div>
          <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {isVi ? 'Dữ kiện xác minh' : 'Verified Facts'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.facts || (isVi ? 'Tiêu đề và nguồn RSS công khai đã dẫn link.' : 'Headlines & publisher URLs from public RSS.')}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {isVi ? 'Ước tính / Dự báo' : 'Estimates / Forecasts'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.estimates || (isVi ? 'Chưa kết nối feed tài chính chuyên dụng.' : 'No external market estimate feed connected.')}
          </p>
        </div>
        <div>
          <span className="font-bold uppercase tracking-wider text-[#B91C1C]">
            {isVi ? 'Diễn giải AI' : 'AI Interpretation'}
          </span>
          <p className="text-stone-600 dark:text-stone-400 mt-1">
            {data?.epistemicNotice.aiInterpretations || (isVi ? 'Luôn tách riêng và yêu cầu biên tập viên duyệt.' : 'Always labeled separately and human-reviewed.')}
          </p>
        </div>
      </div>

      {/* 10 Intelligence Sector Selector */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSector('all')}
          className={`px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors ${
            sector === 'all'
              ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
              : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
          }`}
        >
          {isVi ? 'Tất cả 10 ngành' : 'All 10 Sectors'}
        </button>
        {(data?.sectors || []).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSector(s.id)}
            className={`px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors ${
              sector === s.id
                ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isVi ? s.labelVi : s.labelEn} ({s.signalCount})
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Signals List */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
              ))}
            </div>
          ) : (data?.signals || []).length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 border border-stone-200 dark:border-stone-800 rounded-xl">
              {isVi ? 'Chưa có tín hiệu khớp nhóm ngành hiện tại.' : 'No live signals match this sector right now.'}
            </div>
          ) : (
            (data?.signals || []).map((sig) => (
              <article
                key={sig.articleId}
                className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                    {sig.sourceName} · {sig.publishedAt ? new Date(sig.publishedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US') : ''}
                  </p>
                  <h2 className="font-serif font-semibold text-base text-[#141210] dark:text-[#F4F2ED]">
                    {sig.title}
                  </h2>
                </div>
                {sig.sourceUrl && (
                  <a
                    href={sig.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                  >
                    {isVi ? 'Nguồn' : 'Source'} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </article>
            ))
          )}
        </div>

        <aside className="space-y-3 p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] h-fit">
          <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#B91C1C]" />
            {isVi ? 'Nguồn tín hiệu hoạt động' : 'Active Sources'}
          </h3>
          <ul className="space-y-2 text-xs">
            {(data?.activeSources || []).map((src) => (
              <li key={src.name} className="flex justify-between">
                <span>{src.name}</span>
                <span className="font-mono text-stone-500">{src.count}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
};
