import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Languages,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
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

type SpeakMode = 'word' | 'word_slow' | 'example' | 'meaning' | 'all' | null;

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
  const [speakingMode, setSpeakingMode] = useState<SpeakMode>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [exampleTransMap, setExampleTransMap] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const playerRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const readRunIdRef = useRef(0);

  const stopReading = () => {
    readRunIdRef.current += 1;
    playerRef.current?.stop();
    setSpeakingMode(null);
  };

  const filtered = cards.filter((c) => {
    if (filter === 'learning') return !c.mastered;
    if (filter === 'mastered') return c.mastered;
    return true;
  });

  const safeIndex = Math.min(index, Math.max(0, filtered.length - 1));
  const current = filtered[safeIndex] || null;

  useEffect(() => {
    if (!open) {
      stopReading();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopReading();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopReading();
    };
  }, [open, onClose]);

  useEffect(() => {
    stopReading();
    setShowTranslation(false);
    setTranslateError(null);
  }, [safeIndex, filter]);

  if (!open) return null;

  const masteredCount = cards.filter((c) => c.mastered).length;

  const ensurePlayer = () => {
    if (!playerRef.current) {
      playerRef.current = new GoogleNewsVoicePlayer();
    }
    return playerRef.current;
  };

  const handleRead = async (
    mode: Exclude<SpeakMode, null>,
    card: VocabFlashcard,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    if (speakingMode === mode) {
      stopReading();
      return;
    }
    stopReading();
    const runId = readRunIdRef.current;
    const player = ensurePlayer();
    setSpeakingMode(mode);

    try {
      if (mode === 'word') {
        await player.speak(card.word, 'en', 0.95);
      } else if (mode === 'word_slow') {
        await player.speak(card.word, 'en', 0.65);
      } else if (mode === 'example' && card.exampleEn) {
        await player.speak(card.exampleEn, 'en', 0.9);
      } else if (mode === 'meaning') {
        const viText = [card.meaningVi, card.newsNoteVi].filter(Boolean).join('. ');
        if (viText) await player.speak(viText, 'vi', 0.95);
      } else if (mode === 'all') {
        await player.speak(card.word, 'en', 0.9);
        if (readRunIdRef.current !== runId) return;
        if (card.exampleEn) {
          await player.speak(card.exampleEn, 'en', 0.9);
          if (readRunIdRef.current !== runId) return;
        }
        const viText = [card.meaningVi, card.newsNoteVi].filter(Boolean).join('. ');
        if (viText) {
          await player.speak(viText, 'vi', 0.95);
        }
      }
    } catch {
      // ignore playback interruption errors
    } finally {
      if (readRunIdRef.current === runId) {
        setSpeakingMode(null);
      }
    }
  };

  const handleToggleTranslate = async (card: VocabFlashcard, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (showTranslation) {
      setShowTranslation(false);
      return;
    }
    setShowTranslation(true);
    setTranslateError(null);

    const needsExampleTrans = Boolean(card.exampleEn && !exampleTransMap[card.id]);
    const needsMeaningEnrich =
      !card.meaningVi || card.meaningVi.startsWith('Thuật ngữ tiếng Anh "');

    if (!needsExampleTrans && !needsMeaningEnrich) return;

    setTranslatingId(card.id);
    try {
      if (needsMeaningEnrich) {
        const res = await fetch('/api/ai/vocab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: card.word,
            contextSentence: card.exampleEn || '',
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json();
          if (data?.meaningVi || data?.meaning) {
            const next = cards.map((c) =>
              c.id === card.id
                ? {
                    ...c,
                    meaningVi: String(data.meaningVi || data.meaning),
                    newsNoteVi: String(data.newsNoteVi || c.newsNoteVi || ''),
                    ipa: String(data.ipa || c.ipa || ''),
                    partOfSpeech: String(data.partOfSpeech || c.partOfSpeech || ''),
                  }
                : c,
            );
            saveVocabFlashcards(next);
            onCardsChange(next);
          }
        }
      }

      if (needsExampleTrans && card.exampleEn) {
        const res = await fetch('/api/ai/translate-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: card.exampleEn,
            from: 'en',
            to: 'vi',
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json();
          if (typeof data?.translation === 'string' && data.translation.trim()) {
            setExampleTransMap((prev) => ({
              ...prev,
              [card.id]: data.translation.trim(),
            }));
          }
        } else {
          setTranslateError(
            lang === 'vi' ? 'Chưa dịch được câu ví dụ lúc này.' : 'Could not translate example right now.',
          );
        }
      }
    } catch {
      setTranslateError(
        lang === 'vi' ? 'Chưa dịch được câu ví dụ lúc này.' : 'Could not translate example right now.',
      );
    } finally {
      setTranslatingId(null);
    }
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
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setAddHint(lang === 'vi' ? 'API từ vựng chưa phản hồi JSON hợp lệ.' : 'Vocabulary API returned a non-JSON response.');
        return;
      }
      const data = await res.json();
      const resolvedMeaning = String(data?.meaningVi || data?.meaning || '').trim();
      if (!res.ok || !resolvedMeaning) {
        setAddHint(String(data?.error || (lang === 'vi' ? 'Không thể tra từ lúc này, thử lại sau.' : 'Lookup failed, please retry.')));
        return;
      }
      const updated = upsertVocabFlashcard({
        word: String(data.word || clean),
        partOfSpeech: String(data.partOfSpeech || 'term'),
        ipa: String(data.ipa || ''),
        meaningVi: resolvedMeaning,
        newsNoteVi: String(data.newsNoteVi || ''),
        exampleEn: String(data.exampleEn || data.example || ''),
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

              {/* Inline Translation Panel ("Dịch nghĩa") */}
              {showTranslation && (
                <div
                  data-flashcard-translation="true"
                  className="rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                      <Languages className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Dịch nghĩa Tiếng Việt' : 'Vietnamese Translation'}</span>
                    </span>
                    {translatingId === current.id && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700 dark:text-amber-300" />
                    )}
                  </div>
                  <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                    {current.meaningVi}
                  </p>
                  {current.exampleEn && exampleTransMap[current.id] && (
                    <p className="text-stone-700 dark:text-stone-300 italic leading-relaxed border-t border-amber-200/80 dark:border-amber-900/60 pt-1.5">
                      “{exampleTransMap[current.id]}”
                    </p>
                  )}
                  {translateError && (
                    <p className="text-[11px] text-red-700 dark:text-red-400">{translateError}</p>
                  )}
                </div>
              )}

              {/* Reading / Pronunciation Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => void handleRead('word', current, e)}
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                    speakingMode === 'word'
                      ? 'border-red-700 bg-red-700 text-white'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {speakingMode === 'word' ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                  )}
                  <span>{lang === 'vi' ? 'Đọc từ' : 'Word'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => void handleRead('word_slow', current, e)}
                  className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                    speakingMode === 'word_slow'
                      ? 'border-red-700 bg-red-700 text-white'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {speakingMode === 'word_slow' ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'vi' ? 'Chậm 0.65×' : 'Slow'}</span>
                </button>

                {current.exampleEn && (
                  <button
                    type="button"
                    onClick={(e) => void handleRead('example', current, e)}
                    className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                      speakingMode === 'example'
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {speakingMode === 'example' ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    <span>{lang === 'vi' ? 'Đọc ví dụ' : 'Example'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => void handleRead('meaning', current, e)}
                  className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                    speakingMode === 'meaning'
                      ? 'border-red-700 bg-red-700 text-white'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {speakingMode === 'meaning' ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'vi' ? 'Đọc nghĩa' : 'Meaning'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => void handleRead('all', current, e)}
                  className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                    speakingMode === 'all'
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-950'
                      : 'border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-100 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  {speakingMode === 'all' ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span>{lang === 'vi' ? 'Đọc cả thẻ' : 'Read all'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => void handleToggleTranslate(current, e)}
                  className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                    showTranslation
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                  }`}
                >
                  {translatingId === current.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Languages className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'vi' ? (showTranslation ? 'Ẩn dịch' : 'Dịch nghĩa') : showTranslation ? 'Hide' : 'Translate'}</span>
                </button>
              </div>

              {/* Card Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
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
