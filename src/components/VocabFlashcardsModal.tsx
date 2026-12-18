import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { Lang } from '../types';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import {
  BUILTIN_NEWS_DICT,
  saveVocabFlashcards,
  upsertVocabFlashcard,
  VocabFlashcard,
} from '../lib/vocabFlashcards';

interface VocabFlashcardsModalProps {
  open: boolean;
  cards: VocabFlashcard[];
  lang: Lang;
  onCardsChange: (next: VocabFlashcard[]) => void;
  onClose: () => void;
}

export const VocabFlashcardsModal: React.FC<VocabFlashcardsModalProps> = ({
  open,
  cards,
  lang,
  onCardsChange,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filter, setFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [newWordInput, setNewWordInput] = useState('');
  const [addingWord, setAddingWord] = useState(false);
  const [addHint, setAddHint] = useState<string | null>(null);

  const filtered = cards.filter((c) => {
    if (filter === 'learning') return !c.mastered;
    if (filter === 'mastered') return c.mastered;
    return true;
  });

  const safeIndex = Math.min(index, Math.max(0, filtered.length - 1));
  const current = filtered[safeIndex] || null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const masteredCount = cards.filter((c) => c.mastered).length;

  const handlePronounce = (word: string) => {
    const player = new GoogleNewsVoicePlayer();
    void player.speak(word, 'en', 0.95);
  };

  const handleToggleMastered = (id: string) => {
    const next = cards.map((c) => (c.id === id ? { ...c, mastered: !c.mastered } : c));
    saveVocabFlashcards(next);
    onCardsChange(next);
  };

  const handleDelete = (id: string) => {
    const next = cards.filter((c) => c.id !== id);
    saveVocabFlashcards(next);
    onCardsChange(next);
    setFlipped(false);
  };

  const handleQuickAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newWordInput.replace(/[^a-zA-Z'-]/g, '').trim();
    if (clean.length < 2) {
      setAddHint(lang === 'vi' ? 'Vui lòng nhập từ tiếng Anh hợp lệ (VD: inflation, dividend).' : 'Please enter a valid English word.');
      return;
    }
    setAddingWord(true);
    setAddHint(null);
    const key = clean.toLowerCase();
    const localHit = BUILTIN_NEWS_DICT[key];

    if (localHit) {
      const updated = upsertVocabFlashcard({
        word: clean,
        partOfSpeech: localHit.partOfSpeech,
        ipa: localHit.ipa,
        meaningVi: localHit.meaningVi,
        newsNoteVi: localHit.newsNoteVi,
        exampleEn: `Newsroom term: ${clean}`,
        articleTitle: 'Từ vựng thêm thủ công',
      });
      onCardsChange(updated);
      setFilter('all');
      setIndex(0);
      setFlipped(false);
      setNewWordInput('');
      setAddingWord(false);
      return;
    }

    try {
      const res = await fetch('/api/ai/vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: clean, contextSentence: `Financial and current affairs journalism term: ${clean}` }),
      });
      const data = await res.json();
      const updated = upsertVocabFlashcard({
        word: String(data.word || clean),
        partOfSpeech: String(data.partOfSpeech || 'term'),
        ipa: String(data.ipa || ''),
        meaningVi: String(data.meaningVi || `Thuật ngữ tiếng Anh "${clean}"`),
        newsNoteVi: String(data.newsNoteVi || 'Từ vựng tiếng Anh báo chí.'),
        exampleEn: String(data.exampleEn || ''),
        articleTitle: 'Từ vựng thêm thủ công',
      });
      onCardsChange(updated);
      setFilter('all');
      setIndex(0);
      setFlipped(false);
      setNewWordInput('');
    } catch {
      setAddHint(lang === 'vi' ? 'Không thể tra từ lúc này, thử lại sau.' : 'Lookup failed, please retry.');
    } finally {
      setAddingWord(false);
    }
  };

  const handleLoadStarterDeck = () => {
    const starterKeys = ['inflation', 'dividend', 'volatility', 'semiconductor', 'infrastructure', 'immunity'];
    let latest = cards;
    for (const k of starterKeys) {
      const hit = BUILTIN_NEWS_DICT[k];
      if (!hit) continue;
      latest = upsertVocabFlashcard({
        word: k,
        partOfSpeech: hit.partOfSpeech,
        ipa: hit.ipa,
        meaningVi: hit.meaningVi,
        newsNoteVi: hit.newsNoteVi,
        exampleEn: `Key business & finance journalism term: "${k}".`,
        articleTitle: 'Bộ từ vựng báo chí cơ bản',
      });
    }
    onCardsChange(latest);
    setFilter('all');
    setIndex(0);
    setFlipped(false);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Bộ thẻ từ vựng Tiếng Anh Báo Chí' : 'Bilingual News Vocabulary Flashcards'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-700/10 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                {lang === 'vi' ? 'Học Tiếng Anh Qua Báo Song Ngữ' : 'Newsroom Flashcards'}
              </p>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50">
                {lang === 'vi'
                  ? `Bộ thẻ từ vựng (${masteredCount}/${cards.length} đã thuộc)`
                  : `Vocabulary Deck (${masteredCount}/${cards.length} mastered)`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-white/70 dark:bg-stone-900/50 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-stone-200/70 dark:bg-stone-800">
            {(
              [
                { id: 'all', labelVi: `Tất cả (${cards.length})`, labelEn: `All (${cards.length})` },
                {
                  id: 'learning',
                  labelVi: `Đang học (${cards.length - masteredCount})`,
                  labelEn: `Learning (${cards.length - masteredCount})`,
                },
                {
                  id: 'mastered',
                  labelVi: `Đã thuộc (${masteredCount})`,
                  labelEn: `Mastered (${masteredCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setIndex(0);
                  setFlipped(false);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-white dark:bg-stone-900 text-stone-950 dark:text-stone-50 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {lang === 'vi' ? tab.labelVi : tab.labelEn}
              </button>
            ))}
          </div>

          {filtered.length > 0 && (
            <span className="font-mono text-xs text-stone-500 tabular-nums">
              {safeIndex + 1}/{filtered.length}
            </span>
          )}
        </div>

        {/* Quick-Add English Word Lookup Bar */}
        <form
          onSubmit={(e) => void handleQuickAddWord(e)}
          className="px-5 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center gap-2"
        >
          <input
            type="text"
            value={newWordInput}
            onChange={(e) => setNewWordInput(e.target.value)}
            placeholder={
              lang === 'vi'
                ? 'Nhập từ tiếng Anh để thêm thẻ ngay (VD: inflation, dividend)...'
                : 'Type any English word to add a card...'
            }
            className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/30"
          />
          <button
            type="submit"
            disabled={addingWord || !newWordInput.trim()}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {addingWord ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{lang === 'vi' ? 'Tra & Lưu' : 'Add'}</span>
          </button>
        </form>
        {addHint && (
          <p className="px-5 pt-2 text-[11px] text-red-700 dark:text-red-400">{addHint}</p>
        )}

        {/* Study Stage */}
        <div className="p-5 overflow-y-auto space-y-4">
          {!current ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 p-6 text-center space-y-3">
              <p className="font-serif text-base font-semibold text-stone-900 dark:text-stone-100">
                {lang === 'vi' ? 'Chưa có thẻ từ vựng nào' : 'No vocabulary flashcards yet'}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
                {lang === 'vi'
                  ? 'Mở bài báo bất kỳ rồi chạm trực tiếp vào từ tiếng Anh (chế độ EN hoặc thuật ngữ EN trong bài VI) để tra nghĩa & lưu Flashcard — hoặc bấm nút dưới để nạp ngay bộ từ báo chí mẫu!'
                  : 'Open any article and tap any English word to look it up & save, or load a starter journalism deck below.'}
              </p>
              <button
                type="button"
                onClick={handleLoadStarterDeck}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Nạp 6 từ báo chí mẫu để học thử' : 'Load 6 Starter News Words'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Interactive Flip Card */}
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="w-full min-h-[250px] rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-sm text-left flex flex-col justify-between transition-all hover:border-red-700/40"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                    {flipped
                      ? lang === 'vi'
                        ? 'Nghĩa Tiếng Việt & Ngữ cảnh'
                        : 'Vietnamese Meaning & Usage'
                      : lang === 'vi'
                        ? 'Chạm thẻ để lật xem nghĩa'
                        : 'Tap card to flip'}
                  </span>
                  <span className="text-[11px] font-mono text-stone-400">
                    {current.partOfSpeech} {current.ipa}
                  </span>
                </div>

                {!flipped ? (
                  <div className="my-6 text-center space-y-3">
                    <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-950 dark:text-stone-50">
                      {current.word}
                    </h3>
                    {current.exampleEn && (
                      <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 italic leading-relaxed max-w-md mx-auto">
                        “{current.exampleEn}”
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="my-4 space-y-3">
                    <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-red-700 dark:text-red-400">
                      {current.meaningVi}
                    </h3>
                    {current.newsNoteVi && (
                      <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-200 leading-relaxed">
                        {current.newsNoteVi}
                      </p>
                    )}
                    {current.articleTitle && (
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 pt-2 border-t border-stone-100 dark:border-stone-800">
                        {lang === 'vi' ? 'Trích từ bài: ' : 'From: '}
                        {current.articleTitle}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-stone-400 w-full">
                  <span className="inline-flex items-center gap-1">
                    <RotateCcw className="w-3 h-3" />
                    <span>{lang === 'vi' ? 'Lật thẻ' : 'Flip'}</span>
                  </span>
                  <span>{current.mastered ? '✓ Đã thuộc' : 'Đang ôn'}</span>
                </div>
              </button>

              {/* Card Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePronounce(current.word)}
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <Volume2 className="w-4 h-4 text-red-700 dark:text-red-400" />
                    <span>{lang === 'vi' ? 'Phát âm' : 'Listen'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleMastered(current.id)}
                    className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      current.mastered
                        ? 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{current.mastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(current.id)}
                    aria-label="Delete flashcard"
                    className="h-10 w-10 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-400 hover:text-red-700 dark:hover:text-red-400 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeIndex === 0}
                    onClick={() => {
                      setIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="h-10 w-10 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 disabled:opacity-40 flex items-center justify-center text-stone-700 dark:text-stone-200"
                    aria-label="Previous card"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeIndex >= filtered.length - 1}
                    onClick={() => {
                      setIndex((i) => Math.min(filtered.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="h-10 w-10 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-40 text-white flex items-center justify-center"
                    aria-label="Next card"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
