import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Headphones,
  Loader2,
  Mic,
  Play,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import { loadPodcastStreak, PodcastStreakState, recordPodcastListening } from '../lib/vocabFlashcards';

interface DialogueTurn {
  host: 'A' | 'B';
  speakerName: string;
  textVi: string;
  articleIndex?: number;
}

interface PodcastPayload {
  showTitleVi: string;
  durationEstimate: string;
  dialogue: DialogueTurn[];
  engine?: string;
}

interface PodcastShowModalProps {
  articles: NewsArticle[];
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export const PodcastShowModal: React.FC<PodcastShowModalProps> = ({
  articles,
  lang,
  onClose,
  onOpenArticle,
}) => {
  const topStories = useMemo(() => articles.slice(0, 5), [articles]);
  const [edition, setEdition] = useState<'morning' | 'afternoon'>(() =>
    new Date().getHours() >= 13 ? 'afternoon' : 'morning'
  );
  const [script, setScript] = useState<PodcastPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTurn, setActiveTurn] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [streak, setStreak] = useState<PodcastStreakState>(() => loadPodcastStreak());

  const voiceRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const playSessionRef = useRef(0);
  const turnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const stopPlayback = () => {
    playSessionRef.current += 1;
    voiceRef.current?.stop();
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      playSessionRef.current += 1;
      voiceRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopPlayback();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load 2-Host Podcast script whenever edition changes
  useEffect(() => {
    if (topStories.length === 0) return;
    let cancelled = false;
    stopPlayback();

    const loadScript = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/podcast-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            edition,
            articles: topStories.map((a) => ({
              titleVi: a.titleVi,
              summaryVi: a.summaryVi,
              sourceName: a.sourceName,
              category: a.category,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể dựng kịch bản Podcast.');
        if (!cancelled) {
          setScript(data as PodcastPayload);
          setActiveTurn(0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Lỗi tải Podcast.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadScript();
    return () => {
      cancelled = true;
    };
  }, [edition, topStories]);

  const playFromTurn = async (startIdx: number, rateOverride?: number) => {
    if (!script || script.dialogue.length === 0) return;
    if (!voiceRef.current) voiceRef.current = new GoogleNewsVoicePlayer();
    playSessionRef.current += 1;
    const mySession = playSessionRef.current;

    setIsPlaying(true);
    setStreak(recordPodcastListening());
    const baseRate = rateOverride ?? speed;

    for (let i = startIdx; i < script.dialogue.length; i++) {
      if (playSessionRef.current !== mySession) return;
      setActiveTurn(i);
      turnRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      const turn = script.dialogue[i];
      // Distinct pacing feel between Host A (Minh Anh) and Host B (Quốc Bảo)
      const hostRate = turn.host === 'A' ? baseRate : Math.min(1.6, Number((baseRate * 0.96).toFixed(2)));
      await voiceRef.current.speak(turn.textVi, 'vi', hostRate);
      if (playSessionRef.current !== mySession) return;
    }

    if (playSessionRef.current === mySession) {
      setIsPlaying(false);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      void playFromTurn(activeTurn);
    }
  };

  const progressPct =
    script && script.dialogue.length > 0
      ? Math.round(((activeTurn + 1) / script.dialogue.length) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Bản Tin Podcast 2 MC TinMới24' : '2-Host Daily News Podcast'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopPlayback();
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden">
        {/* Studio Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-stone-950 text-stone-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-red-700 text-white flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-400">
                <span>{lang === 'vi' ? 'Podcast 2 MC · TinMới24' : '2-Host Daily Podcast'}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-mono">
                  <Flame className="w-3 h-3" />
                  {streak.currentStreak} {lang === 'vi' ? 'ngày nghe' : 'd streak'}
                </span>
              </div>
              <h2 className="font-serif text-base sm:text-lg font-semibold truncate text-white">
                {script?.showTitleVi ||
                  (edition === 'morning' ? 'Bản Tin Sáng TinMới24 · 2 MC' : 'Bản Tin Chiều TinMới24 · 2 MC')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopPlayback();
              onClose();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-300 hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Edition Switcher & Player Controls */}
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
              <button
                type="button"
                onClick={() => setEdition('morning')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  edition === 'morning'
                    ? 'bg-red-700 text-white'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
                }`}
              >
                {lang === 'vi' ? 'Số Sáng' : 'Morning'}
              </button>
              <button
                type="button"
                onClick={() => setEdition('afternoon')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  edition === 'afternoon'
                    ? 'bg-red-700 text-white'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
                }`}
              >
                {lang === 'vi' ? 'Số Chiều' : 'Afternoon'}
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1">
                <Mic className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                <strong className="text-stone-800 dark:text-stone-200">Minh Anh</strong> &{' '}
                <strong className="text-stone-800 dark:text-stone-200">Quốc Bảo</strong>
              </span>
              <span className="font-mono">{script?.durationEstimate || '~3 phút'}</span>
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!script || activeTurn === 0}
              onClick={() => void playFromTurn(Math.max(0, activeTurn - 1))}
              className="w-9 h-9 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Previous turn"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={loading || !script}
              onClick={handleTogglePlay}
              className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              {isPlaying ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>
                {isPlaying
                  ? lang === 'vi'
                    ? 'Dừng phát Podcast'
                    : 'Stop Podcast'
                  : lang === 'vi'
                    ? 'Phát bản tin 2 MC (Giọng Google)'
                    : 'Play 2-Host Podcast'}
              </span>
            </button>

            <button
              type="button"
              disabled={!script || activeTurn >= script.dialogue.length - 1}
              onClick={() => void playFromTurn(Math.min((script?.dialogue.length || 1) - 1, activeTurn + 1))}
              className="w-9 h-9 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Next turn"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const rates = [1.0, 1.2, 1.4];
                const next = rates[(rates.indexOf(speed) + 1) % rates.length];
                setSpeed(next);
                voiceRef.current?.setRate(next);
              }}
              className="h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 font-mono text-xs font-semibold text-stone-700 dark:text-stone-200"
            >
              {speed}x
            </button>
          </div>

          <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
            <div
              className="h-full bg-red-700 dark:bg-red-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Interactive Synchronized Transcript */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <Loader2 className="w-5 h-5 animate-spin text-red-700 dark:text-red-400" />
              <span>
                {lang === 'vi'
                  ? 'Đang dựng kịch bản đối thoại 2 biên tập viên từ 5 tin nóng nhất...'
                  : 'Producing 2-host dialogue from top 5 breaking stories...'}
              </span>
            </div>
          ) : error ? (
            <p className="py-8 text-center text-xs text-red-700 dark:text-red-400">{error}</p>
          ) : script ? (
            script.dialogue.map((turn, idx) => {
              const active = idx === activeTurn;
              const linkedStory =
                typeof turn.articleIndex === 'number' ? topStories[turn.articleIndex] : undefined;
              return (
                <div key={idx} className="space-y-1.5">
                  <button
                    ref={(el) => {
                      turnRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => void playFromTurn(idx)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                      active
                        ? 'border-red-700/60 bg-red-50/70 dark:bg-red-950/30 shadow-sm'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-stone-300 dark:hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          turn.host === 'A'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        {turn.speakerName} · {turn.host === 'A' ? 'BTV Dẫn chuyện' : 'Phân tích'}
                      </span>
                      <span className="font-mono text-[10px] text-stone-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                      {turn.textVi}
                    </p>
                  </button>

                  {linkedStory && (
                    <button
                      type="button"
                      onClick={() => {
                        stopPlayback();
                        onClose();
                        onOpenArticle(linkedStory);
                      }}
                      className="ml-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span className="truncate max-w-[300px] sm:max-w-md">
                        {linkedStory.sourceName}: {linkedStory.titleVi}
                      </span>
                    </button>
                  )}
                </div>
              );
            })
          ) : null}
        </div>
      </div>
    </div>
  );
};
