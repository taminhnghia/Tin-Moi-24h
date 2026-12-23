import React, { useEffect, useState } from 'react';
import { AlertCircle, BookmarkPlus, Compass, Loader2 } from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { addNoteToWorkspace } from '../lib/vistaPlatform';

export interface VistaImpactResponse {
  brand?: string;
  version?: string;
  provider?: string;
  engine?: string;
  cached?: boolean;
  quotaScope?: string;
  whatHappened: string;
  whyItMatters: string;
  implications: {
    consumers: string;
    businesses: string;
    supplyChain: string;
    costs: string;
    regulation: string;
    strategy: string;
  };
  uncertainties: string;
  suggestedActions: string[];
  epistemicNotice?: string;
  supportingSources?: { sourceName: string; sourceUrl: string; title: string }[];
}

export function useVistaImpact(article: NewsArticle, lang: Lang) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [data, setData] = useState<VistaImpactResponse | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setData(null);
    setError('');
    setErrorCode('');
    setSaved(false);
  }, [article.id]);

  const runImpact = async () => {
    setLoading(true);
    setError('');
    setErrorCode('');
    setSaved(false);
    try {
      const resp = await fetch('/api/vista/impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: article.titleVi,
          summaryVi: article.summaryVi,
          sourceName: article.sourceName,
          sourceUrl: article.sourceUrl,
          category: article.category,
          lang,
        }),
      });
      const json = (await resp.json()) as VistaImpactResponse & {
        error?: string;
        errorCode?: string;
      };
      if (!resp.ok) {
        setErrorCode(json?.errorCode || '');
        throw new Error(json?.error || `HTTP ${resp.status}`);
      }
      setData(json);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : lang === 'vi'
            ? 'Không thể tạo phân tích tác động lúc này.'
            : 'Unable to generate impact analysis right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  const saveImpact = () => {
    if (!data) return;
    const imp = data.implications;
    addNoteToWorkspace({
      folderId: 'default-macro',
      title: `Impact · ${article.titleVi.slice(0, 75)}`,
      body: [
        `What happened:\n${data.whatHappened}`,
        `Why it matters:\n${data.whyItMatters}`,
        `Implications:\n- Consumers: ${imp?.consumers || '—'}\n- Businesses: ${imp?.businesses || '—'}\n- Supply Chain: ${imp?.supplyChain || '—'}\n- Costs: ${imp?.costs || '—'}\n- Regulation: ${imp?.regulation || '—'}\n- Strategy: ${imp?.strategy || '—'}`,
        `Uncertainties:\n${data.uncertainties}`,
        data.suggestedActions?.length
          ? `Suggested actions:\n${data.suggestedActions.map((a) => `• ${a}`).join('\n')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      sourceName: article.sourceName,
      sourceUrl: article.sourceUrl,
      provenance: 'ai_summary',
    });
    setSaved(true);
  };

  return { loading, error, errorCode, data, saved, runImpact, saveImpact };
}

export const VistaImpactPanel: React.FC<{
  lang: Lang;
  data: VistaImpactResponse | null;
  error: string;
  errorCode?: string;
  saved: boolean;
  onSave: () => void;
}> = ({ lang, data, error, errorCode, saved, onSave }) => {
  if (!error && !data) return null;

  return (
    <div className="mt-2 pt-2.5 border-t border-stone-200/75 dark:border-stone-800/75 space-y-2.5 text-xs leading-relaxed">
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              {errorCode === 'QUOTA_EXCEEDED'
                ? lang === 'vi'
                  ? 'Hạn mức AI tạm thời đã đạt giới hạn'
                  : 'Temporary AI quota reached'
                : errorCode === 'NO_PROVIDER'
                  ? lang === 'vi'
                    ? 'Chưa cấu hình nhà cung cấp AI trên máy chủ'
                    : 'No server-side AI provider configured'
                  : lang === 'vi'
                    ? 'Không thể tạo phân tích tác động'
                    : 'Impact analysis unavailable'}
            </p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-stone-500">
              <Compass className="w-3 h-3 text-[#047857]" />
              {lang === 'vi' ? 'Phân tích tác động & cơ hội' : 'Impact & opportunity brief'}
              {data.provider ? ` · ${data.provider}` : ''}
              {data.cached ? ' · cached' : ''}
            </span>
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
            >
              <BookmarkPlus className="w-3 h-3" />
              {saved ? (lang === 'vi' ? 'Đã lưu' : 'Saved') : lang === 'vi' ? 'Lưu ghi chú' : 'Save note'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                {lang === 'vi' ? 'Chuyện gì đã xảy ra' : 'What happened'}
              </p>
              <p className="text-stone-800 dark:text-stone-200">{data.whatHappened}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                {lang === 'vi' ? 'Vì sao đáng chú ý' : 'Why it matters'}
              </p>
              <p className="text-stone-800 dark:text-stone-200">{data.whyItMatters}</p>
            </div>
          </div>

          {data.implications && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(
                [
                  { key: 'consumers', vi: 'Người tiêu dùng', en: 'Consumers' },
                  { key: 'businesses', vi: 'Doanh nghiệp', en: 'Businesses' },
                  { key: 'supplyChain', vi: 'Chuỗi cung ứng', en: 'Supply chain' },
                  { key: 'costs', vi: 'Chi phí & giá', en: 'Costs' },
                  { key: 'regulation', vi: 'Pháp lý & chính sách', en: 'Regulation' },
                  { key: 'strategy', vi: 'Chiến lược', en: 'Strategy' },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="p-2 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]"
                >
                  <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                    {lang === 'vi' ? item.vi : item.en}
                  </p>
                  <p className="text-[11px] text-stone-700 dark:text-stone-300">
                    {data.implications[item.key] || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {data.suggestedActions && data.suggestedActions.length > 0 && (
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-1">
                {lang === 'vi' ? 'Gợi ý theo dõi & hành động' : 'Suggested actions to watch'}
              </p>
              <ul className="space-y-1 text-[11px] text-stone-800 dark:text-stone-200">
                {data.suggestedActions.slice(0, 6).map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[10px] text-[#047857] mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/5 px-2.5 py-1.5 rounded-md">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              {data.uncertainties}
              {data.epistemicNotice ? ` — ${data.epistemicNotice}` : ''}
            </span>
          </div>
        </>
      )}
    </div>
  );
};

export const VistaImpactCard: React.FC<{ article: NewsArticle; lang: Lang }> = ({
  article,
  lang,
}) => {
  const { loading, error, errorCode, data, saved, runImpact, saveImpact } = useVistaImpact(
    article,
    lang,
  );

  return (
    <div className="my-2.5 border border-stone-200 dark:border-stone-800 bg-[#FAF9F6] dark:bg-[#191614] rounded-xl px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[#047857] shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
            {lang === 'vi' ? 'VISTA AI · Tác động & Cơ hội' : 'VISTA AI · Impact & Opportunities'}
          </span>
        </div>
        <button
          type="button"
          onClick={runImpact}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#047857] text-white text-[11px] font-semibold hover:bg-emerald-800 disabled:opacity-60 transition-colors"
        >
          {loading && <Loader2 className="w-3 h-3 animate-spin" />}
          {data
            ? lang === 'vi'
              ? 'Phân tích lại'
              : 'Refresh impact'
            : lang === 'vi'
              ? 'Phân tích tác động'
              : 'Analyze impact'}
        </button>
      </div>
      <VistaImpactPanel
        lang={lang}
        data={data}
        error={error}
        errorCode={errorCode}
        saved={saved}
        onSave={saveImpact}
      />
    </div>
  );
};
