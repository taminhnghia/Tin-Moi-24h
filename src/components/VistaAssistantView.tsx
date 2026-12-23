import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  ExternalLink,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { addNoteToWorkspace } from '../lib/vistaPlatform';

interface VistaAssistantViewProps {
  lang: Lang;
  articles: NewsArticle[];
  onBack: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onOpenWorkspace: () => void;
}

interface IntelligenceBrief {
  provenance: string;
  engine: string;
  sourceCitation: { name: string; url: string };
  explainStory: string;
  whyItMatters: string;
  businessImpact: string;
  summaryVi: string;
  summaryEn: string;
  entities: string[];
  evidenceLevel: 'high' | 'medium' | 'low';
  uncertaintyNote: string;
  generatedAt: string;
}

export const VistaAssistantView: React.FC<VistaAssistantViewProps> = ({
  lang,
  articles,
  onBack,
  onSelectArticle,
  onOpenWorkspace,
}) => {
  const [selectedId, setSelectedId] = useState<string>(articles[0]?.id || '');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [brief, setBrief] = useState<IntelligenceBrief | null>(null);
  const [answer, setAnswer] = useState<string>('');
  const [trustLens, setTrustLens] = useState<{
    verifiedFacts: string[];
    reportedClaims: string[];
    insufficientEvidence: string;
    engine: string;
    quotaScope?: string;
  } | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedId) || articles[0] || null,
    [articles, selectedId],
  );

  const runIntelligenceBrief = async () => {
    if (!selectedArticle) return;
    setLoading(true);
    setError('');
    setBrief(null);
    try {
      const resp = await fetch('/api/ai/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: selectedArticle.titleVi,
          summaryVi: selectedArticle.summaryVi,
          contentVi: selectedArticle.contentVi,
          sourceName: selectedArticle.sourceName,
          sourceUrl: selectedArticle.sourceUrl,
          category: selectedArticle.category,
          lang,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.error || `HTTP ${resp.status}`);
      setBrief(json as IntelligenceBrief);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate brief');
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArticle || !question.trim()) return;
    setLoading(true);
    setError('');
    setAnswer('');
    try {
      const resp = await fetch('/api/ai/ask-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedArticle.titleVi,
          content: `${selectedArticle.summaryVi}\n\n${selectedArticle.contentVi}`,
          question: question.trim(),
          lang,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.error || `HTTP ${resp.status}`);
      setAnswer(String(json?.answer || json?.reply || 'Không có câu trả lời phù hợp.'));
      setTrustLens({
        verifiedFacts: Array.isArray(json?.verifiedFacts) ? json.verifiedFacts : [],
        reportedClaims: Array.isArray(json?.reportedClaims) ? json.reportedClaims : [],
        insufficientEvidence: String(json?.insufficientEvidence || ''),
        engine: String(json?.engine || ''),
        quotaScope: json?.quotaScope ? String(json.quotaScope) : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const saveBrief = () => {
    if (!selectedArticle || !brief) return;
    addNoteToWorkspace({
      folderId: 'default-tech',
      title: `VISTA Ask · ${selectedArticle.titleVi.slice(0, 80)}`,
      body: `Explain:\n${brief.explainStory}\n\nWhy it matters:\n${brief.whyItMatters}\n\nBusiness impact:\n${brief.businessImpact}\n\nUncertainty:\n${brief.uncertaintyNote}`,
      sourceName: selectedArticle.sourceName,
      sourceUrl: selectedArticle.sourceUrl,
      provenance: 'ai_summary',
    });
    setSavedMsg(lang === 'vi' ? 'Đã lưu phân tích AI vào Workspace.' : 'Saved to Research Workspace.');
    window.setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-4 space-y-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-[#B91C1C] mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {lang === 'vi' ? 'Về trang chủ' : 'Back to Discover'}
        </button>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
          VISTA24 · Source-Grounded AI Intelligence
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#141210] dark:text-[#F4F2ED]">
          VISTA Ask
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
          {lang === 'vi'
            ? 'Hỏi đáp bám sát trích đoạn nguồn thật, tự động giải thích bối cảnh, ý nghĩa và mức độ kiểm chứng — không tự bịa số liệu hay trích dẫn.'
            : 'Source-grounded Q&A, story explanations, business impact estimates, and explicit evidence & uncertainty disclosures.'}
        </p>
      </div>

      {/* Article selector */}
      <div className="bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg p-4 space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {lang === 'vi' ? 'Chọn bài viết làm nguồn đối chiếu' : 'Select source article'}
        </label>
        <select
          value={selectedArticle?.id || ''}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setBrief(null);
            setAnswer('');
          }}
          className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
        >
          {articles.slice(0, 60).map((a) => (
            <option key={a.id} value={a.id}>
              [{a.sourceName}] {a.titleVi}
            </option>
          ))}
        </select>
        {selectedArticle && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectArticle(selectedArticle)}
                className="font-semibold text-[#141210] dark:text-stone-200 hover:text-[#B91C1C]"
              >
                {lang === 'vi' ? 'Mở đọc bài viết' : 'Open article'}
              </button>
              {selectedArticle.sourceUrl && (
                <a
                  href={selectedArticle.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#B91C1C]"
                >
                  {selectedArticle.sourceName}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={runIntelligenceBrief}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-blue-800 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {lang === 'vi' ? 'Phân tích 3 tầng AI' : 'Generate Intelligence Brief'}
            </button>
          </div>
        )}
      </div>

      {/* Ask Form */}
      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            lang === 'vi'
              ? 'Hỏi về số liệu, thuật ngữ hoặc bối cảnh của bài viết đã chọn...'
              : 'Ask about facts, terms, or context from the selected story...'
          }
          className="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] rounded-lg disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          {lang === 'vi' ? 'Hỏi' : 'Ask'}
        </button>
      </form>

      {error && (
        <div className="p-3 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {savedMsg && (
        <div className="p-3 rounded-lg border border-emerald-300/60 bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span>{savedMsg}</span>
          <button type="button" onClick={onOpenWorkspace} className="font-semibold underline">
            Workspace
          </button>
        </div>
      )}

      {answer && (
        <div className="p-5 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold uppercase tracking-wider text-[#1D4ED8]">
              {lang === 'vi' ? 'Trust Lens · Phân tích bám sát nguồn' : 'Trust Lens · Source-Grounded'}
            </span>
            <span className="text-stone-500 font-mono">
              {selectedArticle?.sourceName}
              {trustLens?.engine ? ` · ${trustLens.engine}` : ''}
              {trustLens?.quotaScope ? ` · quota:${trustLens.quotaScope}` : ''}
            </span>
          </div>
          <p className="text-sm text-[#141210] dark:text-stone-200 leading-relaxed whitespace-pre-wrap">
            {answer}
          </p>
          {trustLens && (trustLens.verifiedFacts.length > 0 || trustLens.reportedClaims.length > 0 || trustLens.insufficientEvidence) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-stone-200 dark:border-stone-800 text-xs">
              {trustLens.verifiedFacts.length > 0 && (
                <div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                    {lang === 'vi' ? 'Dữ kiện trong trích đoạn' : 'Facts in Excerpt'}
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-stone-700 dark:text-stone-300">
                    {trustLens.verifiedFacts.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}
              {trustLens.reportedClaims.length > 0 && (
                <div>
                  <div className="font-semibold text-stone-700 dark:text-stone-200 mb-1">
                    {lang === 'vi' ? 'Nhận định / Tuyên bố dẫn nguồn' : 'Reported Claims'}
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-stone-600 dark:text-stone-400">
                    {trustLens.reportedClaims.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
              {trustLens.insufficientEvidence && (
                <div className="sm:col-span-2 text-amber-800 dark:text-amber-300">
                  <strong>{lang === 'vi' ? 'Giới hạn chứng cứ: ' : 'Insufficient Evidence: '}</strong>
                  {trustLens.insufficientEvidence}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {brief && (
        <div className="bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-[#1D4ED8]">
                {lang === 'vi' ? 'Tóm tắt / Phân tích AI' : 'AI Intelligence Brief'}
              </span>
              <span className="text-stone-400">·</span>
              <span className="font-mono text-[11px] text-stone-500">
                evidence: <strong>{brief.evidenceLevel}</strong>
              </span>
              <span className="text-stone-400">·</span>
              <span className="font-mono text-[11px] text-stone-500">{brief.engine}</span>
            </div>
            <button
              type="button"
              onClick={saveBrief}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Lưu vào Workspace' : 'Save to Workspace'}
            </button>
          </div>
          <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs sm:text-sm leading-relaxed">
            <div className="space-y-1">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                {lang === 'vi' ? '1. Giải thích câu chuyện' : '1. Explain this story'}
              </h3>
              <p className="text-[#141210] dark:text-stone-200">{brief.explainStory}</p>
            </div>
            <div className="space-y-1">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                {lang === 'vi' ? '2. Vì sao quan trọng' : '2. Why it matters'}
              </h3>
              <p className="text-[#141210] dark:text-stone-200">{brief.whyItMatters}</p>
            </div>
            <div className="space-y-1">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                {lang === 'vi' ? '3. Tác động doanh nghiệp tiềm ẩn' : '3. Potential business impact'}
              </h3>
              <p className="text-[#141210] dark:text-stone-200">{brief.businessImpact}</p>
            </div>
          </div>
          {brief.entities.length > 0 && (
            <div className="px-5 py-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-500 font-medium">
                {lang === 'vi' ? 'Thực thể:' : 'Entities:'}
              </span>
              {brief.entities.map((ent) => (
                <span key={ent} className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 font-medium">
                  {ent}
                </span>
              ))}
            </div>
          )}
          <div className="px-5 py-3 bg-amber-500/5 border-t border-stone-200 dark:border-stone-800 text-[11px] text-amber-900 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{brief.uncertaintyNote}</span>
          </div>
        </div>
      )}
    </div>
  );
};
