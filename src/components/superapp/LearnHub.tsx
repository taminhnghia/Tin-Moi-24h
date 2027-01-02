import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Headphones, NotebookPen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { VISTA_LEARN_LESSONS, type LearnLesson } from '../../lib/superAppConfig';
import type { UiLocale } from '../../lib/i18n';
import { NATIVE_ID_LESSONS, NATIVE_TH_LESSONS, SUPER_APP_LOCALE } from '../../lib/superAppI18n';
import type { VistaXpState } from '../../lib/vistaXp';
import type { NewsArticle } from '../../types';

interface LearnHubProps {
  locale?: UiLocale;
  xpState: VistaXpState;
  articles: NewsArticle[];
  onAwardLesson: (lessonId: string, xpReward?: number) => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenFlashcards: () => void;
}

type LearnSubTab = 'tracks' | 'n2k' | 'notebook';

export const LearnHub: React.FC<LearnHubProps> = ({
  locale = 'vi',
  xpState,
  articles,
  onAwardLesson,
  onAddNote,
  onDeleteNote,
  onOpenFlashcards,
}) => {
  const txt = SUPER_APP_LOCALE[locale];
  const localizedLessons = useMemo<LearnLesson[]>(() => {
    const map = locale === 'th' ? NATIVE_TH_LESSONS : locale === 'id' ? NATIVE_ID_LESSONS : null;
    if (!map) return VISTA_LEARN_LESSONS;
    return VISTA_LEARN_LESSONS.map((l) => {
      const ov = map[l.id];
      if (!ov) return l;
      return {
        ...l,
        titleVi: ov.title || l.titleVi,
        goalVi: ov.goal || l.goalVi,
        bodyVi: ov.body || l.bodyVi,
        exampleVi: ov.example || l.exampleVi,
        questionVi: ov.question || l.questionVi,
        options: ov.options || l.options,
        correctIdx: ov.correctIdx ?? l.correctIdx,
        explanationVi: ov.explanation || l.explanationVi,
      };
    });
  }, [locale]);

  const [sub, setSub] = useState<LearnSubTab>('tracks');
  const [activeLesson, setActiveLesson] = useState<LearnLesson | null>(null);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string>('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [n2kSaved, setN2kSaved] = useState(false);

  const usableArticles = useMemo(() => articles.slice(0, 12), [articles]);
  const selectedArticle = useMemo(
    () => usableArticles.find((a) => a.id === selectedArticleId) || usableArticles[0] || null,
    [usableArticles, selectedArticleId],
  );

  const n2kPack = useMemo(() => {
    if (!selectedArticle) return null;
    const rawText = `${selectedArticle.titleVi}. ${selectedArticle.summaryVi || ''}`.trim();
    const keywords = Array.from(
      new Set(
        rawText
          .replace(/[^\p{L}\p{N}\s]/gu, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 6),
      ),
    ).slice(0, 5);
    return {
      summary: selectedArticle.summaryVi || selectedArticle.titleVi,
      source: selectedArticle.sourceName || txt.learnSource,
      url: selectedArticle.sourceUrl,
      keywords,
      question: `"${selectedArticle.titleVi.slice(0, 52)}${selectedArticle.titleVi.length > 52 ? '…' : ''}" — ${txt.learnSource}?`,
    };
  }, [selectedArticle, txt.learnSource]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    onAddNote(noteTitle.trim() || txt.learnNotebookBtn, noteBody.trim());
    setNoteTitle('');
    setNoteBody('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-red-700" /> {txt.learnTitle}
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            {txt.learnSubtitlePrefix} <strong>{xpState.completedLessons.length}/{localizedLessons.length}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tracks' as const, label: txt.learnTracksBtn },
            { id: 'n2k' as const, label: txt.learnN2kBtn },
            { id: 'notebook' as const, label: `${txt.learnNotebookBtn} (${xpState.notebook.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSub(t.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                sub === t.id ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={onOpenFlashcards}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            <Headphones className="w-3.5 h-3.5" /> {txt.learnFlashcardsBtn}
          </button>
        </div>
      </div>

      {sub === 'tracks' && (
        activeLesson ? (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
              <button
                onClick={() => { setActiveLesson(null); setPickedOpt(null); }}
                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
              >
                ← {txt.learnBack}
              </button>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                {locale === 'vi' ? activeLesson.trackLabelVi : activeLesson.trackLabelEn} · {activeLesson.durationMin}m
              </span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-900">{activeLesson.titleVi}</h3>
              <p className="text-xs text-stone-600 mt-1"><strong>{txt.learnGoal}:</strong> {activeLesson.goalVi}</p>
            </div>
            <p className="text-sm text-stone-800 leading-relaxed">{activeLesson.bodyVi}</p>
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs text-stone-800">
              <strong>{txt.learnExample}:</strong> {activeLesson.exampleVi}
            </div>
            <div className="border-t border-stone-200 pt-4 space-y-2.5">
              <p className="text-sm font-semibold text-stone-900">{activeLesson.questionVi}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeLesson.options.map((opt, idx) => {
                  const answered = pickedOpt !== null;
                  const isCorrect = idx === activeLesson.correctIdx;
                  const isPicked = idx === pickedOpt;
                  let cls = 'bg-stone-50 border-stone-200 hover:border-stone-400 text-stone-800';
                  if (answered) {
                    if (isCorrect) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    else if (isPicked) cls = 'bg-red-50 border-red-400 text-red-800';
                  }
                  return (
                    <button
                      key={opt}
                      onClick={() => {
                        if (answered) return;
                        setPickedOpt(idx);
                        if (idx === activeLesson.correctIdx) onAwardLesson(activeLesson.id, 20);
                      }}
                      className={`text-left text-xs px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {pickedOpt !== null && (
                <div className="text-xs p-3 rounded-lg bg-stone-50 border border-stone-200 text-stone-700 flex items-start gap-2">
                  <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${pickedOpt === activeLesson.correctIdx ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <div>
                    <p className="font-semibold text-stone-900">
                      {pickedOpt === activeLesson.correctIdx ? txt.learnCorrect : txt.learnWrong}
                    </p>
                    <p className="mt-0.5">{activeLesson.explanationVi}</p>
                  </div>
                </div>
              )}
            </div>
            <div className="pt-2 flex items-center justify-between text-[11px] text-stone-500 border-t border-stone-100">
              <span>{txt.learnSource}: {activeLesson.sourceLabel}</span>
              <a
                href={activeLesson.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-red-700 hover:underline font-medium"
              >
                {txt.learnOpenSource} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {localizedLessons.map((lesson) => {
              const done = xpState.completedLessons.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  onClick={() => { setActiveLesson(lesson); setPickedOpt(null); }}
                  className="text-left bg-white border border-stone-200 hover:border-red-300 rounded-xl p-4 flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">{lesson.trackLabelEn}</span>
                      {done && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" /> {txt.learnDone}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-stone-900 leading-snug">{lesson.titleVi}</h3>
                    <p className="text-xs text-stone-600 line-clamp-2">{lesson.goalVi}</p>
                  </div>
                  <span className="text-[11px] text-stone-500 pt-2 border-t border-stone-100">
                    {lesson.durationMin}m · +20 XP · {lesson.sourceLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )
      )}

      {sub === 'n2k' && (
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-700" />
            <h3 className="text-base font-bold text-stone-900">News-to-Knowledge Engine</h3>
          </div>
          {usableArticles.length === 0 ? (
            <p className="text-xs text-stone-600">{txt.n2kEmpty}</p>
          ) : (
            <>
              <select
                value={selectedArticle?.id || ''}
                onChange={(e) => { setSelectedArticleId(e.target.value); setN2kSaved(false); }}
                className="w-full text-xs border border-stone-300 rounded-lg px-3 py-2 bg-white text-stone-800"
              >
                {usableArticles.map((a) => (
                  <option key={a.id} value={a.id}>
                    [{a.sourceName || 'News'}] {a.titleVi}
                  </option>
                ))}
              </select>
              {n2kPack && selectedArticle && (
                <div className="space-y-3 pt-1">
                  <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs text-stone-800 space-y-1">
                    <p className="font-bold text-stone-900">{txt.n2kSummary}</p>
                    <p className="leading-relaxed">{n2kPack.summary}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-stone-900 mb-1.5">{locale === 'vi' ? 'Khái niệm & từ khóa rút trích' : locale === 'th' ? 'คำสำคัญ' : locale === 'id' ? 'Kata kunci' : 'Extracted keywords'}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {n2kPack.keywords.map((kw) => (
                        <span key={kw} className="text-[11px] px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200 text-xs text-stone-800">
                    <p className="font-bold text-stone-900">{locale === 'vi' ? 'Câu hỏi tự kiểm tra' : locale === 'th' ? 'คำถามทบทวน' : locale === 'id' ? 'Pertanyaan refleksi' : 'Self-check question'}</p>
                    <p className="mt-1">{n2kPack.question}</p>
                    <p className="mt-1 text-stone-600">{txt.learnSource}: <strong>{n2kPack.source}</strong></p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => {
                        onAddNote(selectedArticle.titleVi.slice(0, 80), `${n2kPack.summary}\n${txt.learnSource}: ${n2kPack.source} (${n2kPack.url})`);
                        setN2kSaved(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium cursor-pointer"
                    >
                      <NotebookPen className="w-3.5 h-3.5" /> {n2kSaved ? txt.n2kSaved : txt.n2kSaveNote}
                    </button>
                    <button
                      onClick={onOpenFlashcards}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-800 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" /> {txt.learnFlashcardsBtn}
                    </button>
                    <a
                      href={n2kPack.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline ml-auto"
                    >
                      {txt.learnOpenSource} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {sub === 'notebook' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveNote} className="bg-white border border-stone-200 rounded-xl p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <NotebookPen className="w-4 h-4 text-red-700" /> {txt.learnNotebookBtn}
            </h3>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={txt.noteTitlePlaceholder}
              className="w-full text-xs border border-stone-300 rounded-lg px-3 py-2"
            />
            <textarea
              rows={3}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder={txt.noteBodyPlaceholder}
              className="w-full text-xs border border-stone-300 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {txt.noteSaveBtn}
            </button>
          </form>

          {xpState.notebook.length === 0 ? (
            <p className="text-xs text-stone-500 text-center py-4">{txt.noteEmpty}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {xpState.notebook.map((n) => (
                <div key={n.id} className="bg-white border border-stone-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-stone-900">{n.title}</h4>
                    <button
                      onClick={() => onDeleteNote(n.id)}
                      aria-label={txt.noteSaveBtn}
                      className="text-stone-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-stone-700 whitespace-pre-line leading-relaxed">{n.content}</p>
                  <p className="text-[10px] text-stone-400 pt-1">{new Date(n.createdAt).toLocaleString(locale === 'th' ? 'th-TH' : locale === 'id' ? 'id-ID' : locale === 'en' ? 'en-US' : 'vi-VN')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
