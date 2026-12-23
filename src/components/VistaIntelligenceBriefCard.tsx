import React, { useEffect, useState } from 'react';
import { AlertCircle, BookmarkPlus, Loader2, Sparkles } from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { addNoteToWorkspace } from '../lib/vistaPlatform';

interface IntelligenceResponse {
  engine: string;
  explainStory: string;
  whyItMatters: string;
  businessImpact: string;
  entities: string[];
  evidenceLevel: 'high' | 'medium' | 'low';
  uncertaintyNote: string;
}

export function useVistaIntelligenceBrief(article: NewsArticle, lang: Lang) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<IntelligenceResponse | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setData(null);
    setError('');
    setSaved(false);
  }, [article.id]);

  const runBrief = async () => {
    setLoading(true);
    setError('');
    setSaved(false);
    try {
      const resp = await fetch('/api/ai/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: article.titleVi,
          summaryVi: article.summaryVi,
          contentVi: article.contentVi,
          sourceName: article.sourceName,
          sourceUrl: article.sourceUrl,
          category: article.category,
          lang,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.error || `HTTP ${resp.status}`);
      setData(json as IntelligenceResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate analysis');
    } finally {
      setLoading(false);
    }
  };

  const saveBrief = () => {
    if (!data) return;
    addNoteToWorkspace({
      folderId: 'default-macro',
      title: article.titleVi.slice(0, 90),
      body: `Explain:\n${data.explainStory}\n\nWhy it matters:\n${data.whyItMatters}\n\nBusiness impact:\n${data.businessImpact}`,
      sourceName: article.sourceName,
      sourceUrl: article.sourceUrl,
      provenance: 'ai_summary',
    });
    setSaved(true);
  };

  return { loading, error, data, saved, runBrief, saveBrief };
}

export const VistaIntelligenceBriefPanel: React.FC<{
  lang: Lang;
  data: IntelligenceResponse | null;
  error: string;
  saved: boolean;
  onSave: () => void;
}> = ({ lang, data, error, saved, onSave }) => {
  if (!error && !data) return null;

  return (
    <div className="mt-2 pt-2 border-t border-stone-200/75 dark:border-stone-800/75 space-y-2.5 text-xs leading-relaxed">
      {error && <p className="text-red-700 dark:text-red-400">{error}</p>}
      {data && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              {lang === 'vi' ? 'Phân tích 3 tầng' : '3-tier brief'} · evidence:{data.evidenceLevel}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                {lang === 'vi' ? 'Giải thích bối cảnh' : 'Explain this story'}
              </p>
              <p className="text-stone-800 dark:text-stone-200">{data.explainStory}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                {lang === 'vi' ? 'Vì sao quan trọng' : 'Why it matters'}
              </p>
              <p className="text-stone-800 dark:text-stone-200">{data.whyItMatters}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-[10px] text-stone-500 mb-0.5">
                {lang === 'vi' ? 'Tác động tiềm ẩn' : 'Potential business impact'}
              </p>
              <p className="text-stone-800 dark:text-stone-200">{data.businessImpact}</p>
            </div>
          </div>
          <div className="flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/5 px-2.5 py-1.5 rounded-md">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{data.uncertaintyNote}</span>
          </div>
        </>
      )}
    </div>
  );
};

export const VistaIntelligenceBriefCard: React.FC<{ article: NewsArticle; lang: Lang }> = ({
  article,
  lang,
}) => {
  const { loading, error, data, saved, runBrief, saveBrief } = useVistaIntelligenceBrief(
    article,
    lang,
  );

  return (
    <div className="my-2.5 border border-stone-200 dark:border-stone-800 bg-[#FAF9F6] dark:bg-[#191614] rounded-xl px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
            {lang === 'vi' ? 'VISTA AI · Giải thích & Tác động' : 'VISTA AI · Context & Impact'}
          </span>
        </div>
        <button
          type="button"
          onClick={runBrief}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[#1D4ED8] text-white text-[11px] font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors"
        >
          {loading && <Loader2 className="w-3 h-3 animate-spin" />}
          {data
            ? lang === 'vi'
              ? 'Phân tích lại'
              : 'Refresh brief'
            : lang === 'vi'
              ? 'Tạo phân tích 3 tầng'
              : 'Analyze story'}
        </button>
      </div>
      <VistaIntelligenceBriefPanel
        lang={lang}
        data={data}
        error={error}
        saved={saved}
        onSave={saveBrief}
      />
    </div>
  );
};
