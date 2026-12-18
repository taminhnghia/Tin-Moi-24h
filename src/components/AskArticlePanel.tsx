import React, { useEffect, useState } from 'react';
import { HelpCircle, Loader2, Send, Sparkles, X } from 'lucide-react';
import { Lang } from '../types';

interface AskArticleResult {
  answer: string;
  keyPoints: string[];
  contextNote: string;
  engine?: string;
}

interface AskArticlePanelProps {
  open: boolean;
  onClose: () => void;
  articleTitle: string;
  articleContent: string;
  lang: Lang;
  initialTerm?: string | null;
}

export const AskArticlePanel: React.FC<AskArticlePanelProps> = ({
  open,
  onClose,
  articleTitle,
  articleContent,
  lang,
  initialTerm,
}) => {
  const [question, setQuestion] = useState('');
  const [activePrompt, setActivePrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskArticleResult | null>(null);

  const quickQuestions =
    lang === 'vi'
      ? [
          'Sự việc này tác động thực tế thế nào đến người dân?',
          'Bối cảnh & diễn biến trước đó của câu chuyện này là gì?',
          'Giải thích dễ hiểu các số liệu và thuật ngữ chính trong bài',
        ]
      : [
          'How does this practically impact everyday people?',
          'What is the key background context behind this story?',
          'Explain the main terms and figures mentioned in the article',
        ];

  const runAsk = async (opts: { q?: string; term?: string }) => {
    const cleanQ = (opts.q || '').trim();
    const cleanTerm = (opts.term || '').trim();
    if (!cleanQ && !cleanTerm) return;

    setLoading(true);
    setError(null);
    setActivePrompt(
      cleanTerm
        ? lang === 'vi'
          ? `Giải thích thuật ngữ: “${cleanTerm}”`
          : `Explain term: “${cleanTerm}”`
        : cleanQ
    );

    try {
      const res = await fetch('/api/ai/ask-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: articleTitle,
          content: articleContent.slice(0, 6200),
          question: cleanQ,
          selectedTerm: cleanTerm,
          lang,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || (lang === 'vi' ? 'Không thể hỏi AI lúc này.' : 'Unable to query AI right now.'));
      }
      setResult({
        answer: String(json.answer || ''),
        keyPoints: Array.isArray(json.keyPoints) ? json.keyPoints : [],
        contextNote: String(json.contextNote || ''),
        engine: json.engine,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialTerm && initialTerm.trim().length >= 2) {
      void runAsk({ term: initialTerm });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTerm]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    void runAsk({ q: question });
    setQuestion('');
  };

  return (
    <section
      aria-label={lang === 'vi' ? 'Hỏi AI & Giải thích thuật ngữ trong bài' : 'Ask This Article AI'}
      className="mt-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FBF9F5] dark:bg-[#171513] p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
          <HelpCircle className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
          <span>{lang === 'vi' ? 'Hỏi đáp & Giải thích thuật ngữ trực tiếp trong bài' : 'Ask This Article & Term Explainer'}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Contextual Quick Questions */}
      <div className="flex flex-wrap gap-1.5">
        {quickQuestions.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void runAsk({ q })}
            className="text-left text-[11px] font-medium px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-[#B91C1C]/60 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Custom Question Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            lang === 'vi'
              ? 'Đặt câu hỏi về bài báo hoặc gõ thuật ngữ cần giải thích...'
              : 'Ask anything about this article or enter a term to explain...'
          }
          className="flex-1 h-9 px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/25"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 disabled:opacity-45 shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{lang === 'vi' ? 'Hỏi' : 'Ask'}</span>
        </button>
      </form>

      {/* Answer Output */}
      {loading && (
        <div className="pt-1 flex items-center gap-2 text-xs text-stone-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B91C1C]" />
          <span>{lang === 'vi' ? 'Biên tập viên AI đang phân tích bài báo...' : 'Analyzing article context...'}</span>
        </div>
      )}

      {error && (
        <p className="text-xs text-[#B91C1C] dark:text-[#F87171] bg-red-50/70 dark:bg-red-950/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {result && !loading && (
        <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 space-y-2">
          {activePrompt && (
            <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">{activePrompt}</p>
          )}
          <p className="text-[13px] leading-relaxed text-stone-800 dark:text-stone-200">{result.answer}</p>
          {result.keyPoints.length > 0 && (
            <ul className="space-y-1 text-xs text-stone-700 dark:text-stone-300">
              {result.keyPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#B91C1C] dark:text-[#F87171] mt-0.5">
                    0{idx + 1}.
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          )}
          {result.contextNote && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5 pt-0.5">
              <Sparkles className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
              <span>{result.contextNote}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
};
