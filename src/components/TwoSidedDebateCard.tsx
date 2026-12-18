import React, { useEffect, useState } from 'react';
import { Scale, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Lang } from '../types';

interface DebatePointItem {
  id: string;
  side: 'pro' | 'con';
  author: string;
  text: string;
  createdAt: string;
}

interface TwoSidedDebateCardProps {
  articleId: string;
  lang: Lang;
  userName?: string;
}

export const TwoSidedDebateCard: React.FC<TwoSidedDebateCardProps> = ({
  articleId,
  lang,
  userName,
}) => {
  const [proCount, setProCount] = useState(24);
  const [conCount, setConCount] = useState(18);
  const [points, setPoints] = useState<DebatePointItem[]>([]);
  const [votedSide, setVotedSide] = useState<'pro' | 'con' | null>(() => {
    try {
      const v = localStorage.getItem(`tm24_debate_${articleId}`);
      return v === 'pro' || v === 'con' ? v : null;
    } catch {
      return null;
    }
  });
  const [draftSide, setDraftSide] = useState<'pro' | 'con'>('pro');
  const [draftText, setDraftText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      const saved = localStorage.getItem(`tm24_debate_${articleId}`);
      setVotedSide(saved === 'pro' || saved === 'con' ? saved : null);
    } catch {
      setVotedSide(null);
    }
    fetch(`/api/debate/${encodeURIComponent(articleId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json) return;
        if (typeof json.proCount === 'number') setProCount(json.proCount);
        if (typeof json.conCount === 'number') setConCount(json.conCount);
        if (Array.isArray(json.points)) setPoints(json.points);
      })
      .catch(() => {
        // Keep calm defaults
      });
    return () => {
      active = false;
    };
  }, [articleId]);

  const submitDebate = async (side: 'pro' | 'con', text?: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/debate/${encodeURIComponent(articleId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side,
          text: text?.trim() || '',
          author: userName || (lang === 'vi' ? 'Độc giả TinMới24' : 'Reader'),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (typeof json.proCount === 'number') setProCount(json.proCount);
        if (typeof json.conCount === 'number') setConCount(json.conCount);
        if (Array.isArray(json.points)) setPoints(json.points);
      }
      setVotedSide(side);
      try {
        localStorage.setItem(`tm24_debate_${articleId}`, side);
      } catch {
        // ignore
      }
      if (text) setDraftText('');
    } finally {
      setSubmitting(false);
    }
  };

  const total = Math.max(1, proCount + conCount);
  const proPct = Math.round((proCount / total) * 100);
  const conPct = 100 - proPct;

  const proPoints = points.filter((p) => p.side === 'pro').slice(0, 3);
  const conPoints = points.filter((p) => p.side === 'con').slice(0, 3);

  return (
    <section
      aria-label={lang === 'vi' ? 'Góc nhìn Tranh luận 2 chiều' : 'Two-Sided Reader Debate'}
      className="mt-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FBF9F5] dark:bg-[#171513] p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
          <Scale className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
          <span>{lang === 'vi' ? 'Tranh luận 2 chiều văn minh' : 'Civil Two-Sided Debate'}</span>
        </div>
        <span className="text-[11px] font-mono text-stone-500 tabular-nums">
          {total.toLocaleString('vi-VN')} {lang === 'vi' ? 'quan điểm' : 'votes'}
        </span>
      </div>

      {/* Visual Split Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
          <span className="text-emerald-700 dark:text-emerald-400">
            {lang === 'vi' ? 'Ủng hộ / Tích cực' : 'Support'} · {proPct}%
          </span>
          <span className="text-[#B91C1C] dark:text-[#F87171]">
            {conPct}% · {lang === 'vi' ? 'Phản biện / Lo ngại' : 'Concern'}
          </span>
        </div>
        <div className="h-2 rounded-full overflow-hidden bg-stone-200 dark:bg-stone-800 flex">
          <div className="bg-emerald-700 dark:bg-emerald-500 transition-all" style={{ width: `${proPct}%` }} />
          <div className="bg-[#B91C1C] dark:bg-[#F87171] transition-all" style={{ width: `${conPct}%` }} />
        </div>
      </div>

      {/* Quick Stance Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setDraftSide('pro');
            if (!votedSide) void submitDebate('pro');
          }}
          className={`inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border text-xs font-semibold transition-colors ${
            votedSide === 'pro' || draftSide === 'pro'
              ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
              : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-emerald-700/50'
          }`}
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Ủng hộ' : 'Support'}</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setDraftSide('con');
            if (!votedSide) void submitDebate('con');
          }}
          className={`inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border text-xs font-semibold transition-colors ${
            votedSide === 'con' || draftSide === 'con'
              ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
              : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-[#B91C1C]/50'
          }`}
        >
          <ThumbsDown className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Phản biện' : 'Counterpoint'}</span>
        </button>
      </div>

      {/* Two-column Reader Arguments */}
      {(proPoints.length > 0 || conPoints.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
          <div className="rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-900 p-2.5 space-y-1.5">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {lang === 'vi' ? 'Góc nhìn Ủng hộ' : 'Supporting Views'}
            </p>
            {proPoints.length === 0 ? (
              <p className="text-[11px] text-stone-400">{lang === 'vi' ? 'Chưa có lập luận ủng hộ.' : 'No points yet.'}</p>
            ) : (
              proPoints.map((pt) => (
                <div key={pt.id} className="text-xs text-stone-700 dark:text-stone-300 leading-snug">
                  <strong className="text-stone-900 dark:text-stone-100">{pt.author}: </strong>
                  {pt.text}
                </div>
              ))
            )}
          </div>
          <div className="rounded-lg border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-900 p-2.5 space-y-1.5">
            <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {lang === 'vi' ? 'Góc nhìn Phản biện' : 'Counterpoints'}
            </p>
            {conPoints.length === 0 ? (
              <p className="text-[11px] text-stone-400">{lang === 'vi' ? 'Chưa có lập luận phản biện.' : 'No points yet.'}</p>
            ) : (
              conPoints.map((pt) => (
                <div key={pt.id} className="text-xs text-stone-700 dark:text-stone-300 leading-snug">
                  <strong className="text-stone-900 dark:text-stone-100">{pt.author}: </strong>
                  {pt.text}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Submit a concise argument */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draftText.trim().length < 8 || submitting) return;
          void submitDebate(draftSide, draftText);
        }}
        className="flex items-center gap-1.5"
      >
        <input
          type="text"
          maxLength={220}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder={
            draftSide === 'pro'
              ? lang === 'vi'
                ? 'Góp 1 câu lập luận Ủng hộ văn minh...'
                : 'Share a concise supporting viewpoint...'
              : lang === 'vi'
                ? 'Góp 1 câu lập luận Phản biện xây dựng...'
                : 'Share a constructive counterpoint...'
          }
          className="flex-1 h-8 px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/20"
        />
        <button
          type="submit"
          disabled={submitting || draftText.trim().length < 8}
          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold disabled:opacity-40 shrink-0"
        >
          <Send className="w-3 h-3" />
          <span>{lang === 'vi' ? 'Gửi' : 'Post'}</span>
        </button>
      </form>
    </section>
  );
};
