import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Flame,
  Headphones,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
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
  minimized: boolean;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

function buildInstantPodcastScript(
  stories: NewsArticle[],
  edition: 'morning' | 'afternoon'
): PodcastPayload {
  const editionLabel = edition === 'morning' ? 'Bản Tin Sáng' : 'Bản Tin Chiều';
  const safeStories = stories.slice(0, 5);
  const dialogue: DialogueTurn[] = [
    {
      host: 'A',
      speakerName: 'Minh Anh',
      textVi: `Xin chào quý thính giả của ${editionLabel} TinMới24! Minh Anh và anh Quốc Bảo đã sẵn sàng điểm nhanh ${safeStories.length} tin tức nổi bật nhất hôm nay.`,
    },
  ];

  safeStories.forEach((it, idx) => {
    const cleanSummary = (it.summaryVi || '').replace(/\s+/g, ' ').trim().slice(0, 155);
    if (idx === 0) {
      dialogue.push({
        host: 'B',
        speakerName: 'Quốc Bảo',
        textVi: `Chào Minh Anh và quý vị! Mở đầu bản tin là diễn biến đang rất được quan tâm trên ${it.sourceName}: ${it.titleVi}.`,
        articleIndex: 0,
      });
      if (cleanSummary && cleanSummary.toLowerCase() !== it.titleVi.toLowerCase()) {
        dialogue.push({
          host: 'A',
          speakerName: 'Minh Anh',
          textVi: `Đúng vậy anh Bảo, điểm đáng chú ý nhất là ${cleanSummary}`,
          articleIndex: 0,
        });
      }
      return;
    }
    const isFemale = idx % 2 === 0;
    dialogue.push({
      host: isFemale ? 'A' : 'B',
      speakerName: isFemale ? 'Minh Anh' : 'Quốc Bảo',
      textVi: isFemale
        ? `Tiếp nối dòng thời sự từ ${it.sourceName}: ${it.titleVi}. ${cleanSummary ? cleanSummary.slice(0, 110) : ''}`
        : `Một thông tin quan trọng khác trên ${it.sourceName}: ${it.titleVi}. ${cleanSummary ? cleanSummary.slice(0, 110) : ''}`,
      articleIndex: idx,
    });
  });

  dialogue.push({
    host: 'B',
    speakerName: 'Quốc Bảo',
    textVi: `Đó là toàn bộ điểm tin nhanh cùng Minh Anh và Quốc Bảo. Chúc quý vị một ngày thật hiệu quả và hẹn gặp lại trên TinMới24!`,
  });

  return {
    showTitleVi: `${editionLabel} TinMới24 · 2 MC Điểm Tin`,
    durationEstimate: '~2–3 phút',
    dialogue,
    engine: 'instant-newsroom',
  };
}

export const PodcastShowModal: React.FC<PodcastShowModalProps> = ({
  articles,
  lang,
  minimized,
  onMinimize,
  onExpand,
  onClose,
  onOpenArticle,
}) => {
  // Stabilize top 5 stories by ID so live background refreshes never interrupt Podcast playback
  const topStoriesKey = useMemo(
    () =>
      articles
        .slice(0, 5)
        .map((a) => a.id)
        .join('|'),
    [articles]
  );
  const topStoriesRef = useRef<NewsArticle[]>(articles.slice(0, 5));
  const topStories = useMemo(() => {
    const next = articles.slice(0, 5);
    topStoriesRef.current = next;
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topStoriesKey]);

  const [edition, setEdition] = useState<'morning' | 'afternoon'>(() =>
    new Date().getHours() >= 13 ? 'afternoon' : 'morning'
  );

  // Instant 0ms script ready immediately when modal opens!
  const [script, setScript] = useState<PodcastPayload>(() =>
    buildInstantPodcastScript(topStoriesRef.current, new Date().getHours() >= 13 ? 'afternoon' : 'morning')
  );
  const [audioWarmState, setAudioWarmState] = useState<'warming' | 'ready'>('warming');
  const [turnLoading, setTurnLoading] = useState(false);

  const [activeTurn, setActiveTurn] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [streak, setStreak] = useState<PodcastStreakState>(() => loadPodcastStreak());

  const voiceRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const playSessionRef = useRef(0);
  const isPlayingRef = useRef(false);
  const turnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const getPlayer = () => {
    if (!voiceRef.current) voiceRef.current = new GoogleNewsVoicePlayer();
    return voiceRef.current;
  };

  const stopPlayback = () => {
    playSessionRef.current += 1;
    isPlayingRef.current = false;
    voiceRef.current?.stop();
    setIsPlaying(false);
    setTurnLoading(false);
  };

  useEffect(() => {
    return () => {
      playSessionRef.current += 1;
      isPlayingRef.current = false;
      voiceRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (minimized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPlayingRef.current) {
          onMinimize();
        } else {
          stopPlayback();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimized]);

  // Build instant script immediately on edition change, then optionally polish in background if idle
  useEffect(() => {
    if (topStories.length === 0) return;
    let cancelled = false;
    stopPlayback();

    const instant = buildInstantPodcastScript(topStories, edition);
    setScript(instant);
    setActiveTurn(0);

    // Immediately warm up Turn 0 (Minh Anh - Nữ) & Turn 1 (Quốc Bảo - Nam) in parallel!
    setAudioWarmState('warming');
    const player = getPlayer();
    const firstTwo = instant.dialogue.slice(0, 2);
    Promise.all(
      firstTwo.map((turn) =>
        player.prefetch(turn.textVi, 'vi', {
          voiceGender: turn.host === 'B' ? 'male' : 'female',
          preferStudio: true,
        })
      )
    ).then(() => {
      if (!cancelled) setAudioWarmState('ready');
    });

    const polishInBackground = async () => {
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
        if (!res.ok) return;
        const data = (await res.json()) as PodcastPayload;
        if (
          !cancelled &&
          !isPlayingRef.current &&
          data.engine !== 'free-newsroom' &&
          Array.isArray(data.dialogue) &&
          data.dialogue.length >= 3
        ) {
          setScript(data);
          void Promise.all(
            data.dialogue.slice(0, 2).map((turn) =>
              player.prefetch(turn.textVi, 'vi', {
                voiceGender: turn.host === 'B' ? 'male' : 'female',
                preferStudio: true,
              })
            )
          );
        }
      } catch {
        // Instant script is already active & ready
      }
    };

    void polishInBackground();
    return () => {
      cancelled = true;
    };
  }, [edition, topStoriesKey, topStories]);

  const playFromTurn = async (startIdx: number, rateOverride?: number) => {
    if (!script || script.dialogue.length === 0) return;
    const player = getPlayer();
    playSessionRef.current += 1;
    const mySession = playSessionRef.current;

    isPlayingRef.current = true;
    setIsPlaying(true);
    setStreak(recordPodcastListening());
    const baseRate = rateOverride ?? speed;

    for (let i = startIdx; i < script.dialogue.length; i++) {
      if (playSessionRef.current !== mySession) return;
      setActiveTurn(i);
      if (!minimized) {
        turnRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }

      const turn = script.dialogue[i];
      const voiceGender = turn.host === 'B' ? 'male' : 'female';

      for (const offset of [1, 2]) {
        const upcoming = script.dialogue[i + offset];
        if (upcoming) {
          void player.prefetch(upcoming.textVi, 'vi', {
            voiceGender: upcoming.host === 'B' ? 'male' : 'female',
            preferStudio: true,
          });
        }
      }

      await player.speak(
        turn.textVi,
        'vi',
        baseRate,
        {
          onStateChange: (state) => {
            if (playSessionRef.current === mySession) {
              setTurnLoading(state === 'loading');
            }
          },
        },
        { voiceGender, preferStudio: true }
      );
      if (playSessionRef.current !== mySession) return;
    }

    if (playSessionRef.current === mySession) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setTurnLoading(false);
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

  const currentTurn = script?.dialogue[activeTurn];
  const activeHost = currentTurn?.host || 'A';
  const isActiveMale = activeHost === 'B';

  // Floating Background Mini-Player Dock (lets user browse & read articles seamlessly while listening!)
  if (minimized) {
    const miniPlayer = (
      <div
        role="region"
        aria-label={lang === 'vi' ? 'Trình phát Podcast chạy nền' : 'Background Podcast Mini-Player'}
        className="tm24-fade-in fixed bottom-[66px] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[400px] z-[78] rounded-2xl border border-stone-200 dark:border-stone-700/90 bg-[#141210]/96 dark:bg-[#171513]/96 text-stone-50 shadow-2xl backdrop-blur-md overflow-hidden"
      >
        {/* Top thin progress track */}
        <div className="h-1 w-full bg-white/10">
          <div
            className={`h-full transition-all duration-300 ${isActiveMale ? 'bg-sky-400' : 'bg-red-500'}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="px-3.5 py-2.5 flex items-center gap-3">
          {/* Play / Pause Button */}
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Stop' : 'Play'}
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white transition-colors ${
              isActiveMale ? 'bg-sky-600 hover:bg-sky-500' : 'bg-[#B91C1C] hover:bg-red-700'
            }`}
          >
            {turnLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>

          {/* Active MC & Live Spoken Line */}
          <button
            type="button"
            onClick={onExpand}
            className="flex-1 min-w-0 text-left group"
            title={lang === 'vi' ? 'Mở rộng phòng thu Podcast' : 'Expand Podcast studio'}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
              <span className={isActiveMale ? 'text-sky-400' : 'text-red-400'}>
                {currentTurn?.speakerName || 'Minh Anh'} · {isActiveMale ? 'MC Nam' : 'MC Nữ'}
              </span>
              <span className="text-stone-500">·</span>
              <span className="font-mono text-stone-400 tabular-nums">
                {activeTurn + 1}/{script.dialogue.length}
              </span>
            </div>
            <p className="text-xs text-stone-200 group-hover:text-white truncate mt-0.5">
              {currentTurn?.textVi || script.showTitleVi}
            </p>
          </button>

          {/* Compact Controls: Prev / Next / Speed / Expand / Close */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={activeTurn === 0}
              onClick={() => void playFromTurn(Math.max(0, activeTurn - 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-300 hover:bg-white/10 disabled:opacity-35"
              aria-label="Previous turn"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={activeTurn >= script.dialogue.length - 1}
              onClick={() => void playFromTurn(Math.min(script.dialogue.length - 1, activeTurn + 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-300 hover:bg-white/10 disabled:opacity-35"
              aria-label="Next turn"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const rates = [1.0, 1.15, 1.3];
                const next = rates[(rates.indexOf(speed) + 1) % rates.length];
                setSpeed(next);
                voiceRef.current?.setRate(next);
              }}
              className="h-7 px-1.5 rounded-lg text-[10px] font-mono font-semibold text-stone-300 hover:bg-white/10"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={onExpand}
              aria-label={lang === 'vi' ? 'Mở rộng Podcast' : 'Expand Podcast'}
              title={lang === 'vi' ? 'Mở rộng' : 'Expand'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-300 hover:bg-white/10"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                onClose();
              }}
              aria-label={lang === 'vi' ? 'Tắt Podcast' : 'Close Podcast'}
              title={lang === 'vi' ? 'Tắt hẳn Podcast' : 'Stop & Close'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );

    return typeof document !== 'undefined' ? createPortal(miniPlayer, document.body) : miniPlayer;
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Bản Tin Podcast 2 MC TinMới24' : '2-Host Daily News Podcast'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (isPlaying) {
            onMinimize();
          } else {
            stopPlayback();
            onClose();
          }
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
                <span>{lang === 'vi' ? 'Podcast 2 MC · Nam & Nữ' : '2-Host Podcast · Male & Female'}</span>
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

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onMinimize}
              title={lang === 'vi' ? 'Thu nhỏ nghe chạy nền khi đọc báo' : 'Minimize to background mini-player'}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-stone-100 transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Chạy nền' : 'Mini'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopPlayback();
                onClose();
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center text-stone-300 hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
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

            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-stone-500 dark:text-stone-400">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isPlaying && activeHost === 'A'
                    ? 'text-red-700 dark:text-red-400 font-bold'
                    : 'text-stone-700 dark:text-stone-300'
                }`}
              >
                <Mic className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                Minh Anh (Nữ)
              </span>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isPlaying && activeHost === 'B'
                    ? 'text-sky-700 dark:text-sky-400 font-bold'
                    : 'text-stone-700 dark:text-stone-300'
                }`}
              >
                <Mic className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                Quốc Bảo (Nam)
              </span>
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
              disabled={!script}
              onClick={handleTogglePlay}
              className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              {turnLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Square className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>
                {turnLoading
                  ? lang === 'vi'
                    ? 'Đang tải giọng MC...'
                    : 'Loading host voice...'
                  : isPlaying
                    ? lang === 'vi'
                      ? 'Dừng phát Podcast'
                      : 'Stop Podcast'
                    : lang === 'vi'
                      ? 'Phát Podcast 2 MC (Giọng Nam & Nữ)'
                      : 'Play 2-Host Podcast (Male & Female)'}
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
                const rates = [1.0, 1.15, 1.3];
                const next = rates[(rates.indexOf(speed) + 1) % rates.length];
                setSpeed(next);
                voiceRef.current?.setRate(next);
              }}
              className="h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 font-mono text-xs font-semibold text-stone-700 dark:text-stone-200"
            >
              {speed}x
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-red-700 dark:bg-red-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-500 dark:text-stone-400 shrink-0">
              {audioWarmState === 'ready' ? (
                <>
                  <Volume2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{lang === 'vi' ? 'Giọng Nam & Nữ đã sẵn sàng' : 'Voices ready'}</span>
                </>
              ) : (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-stone-400" />
                  <span>{lang === 'vi' ? 'Đang nạp sẵn 2 giọng...' : 'Preloading voices...'}</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Interactive Synchronized Transcript */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {script.dialogue.map((turn, idx) => {
            const active = idx === activeTurn;
            const isMale = turn.host === 'B';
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
                      ? isMale
                        ? 'border-sky-600/60 bg-sky-50/70 dark:bg-sky-950/30 shadow-sm'
                        : 'border-red-700/60 bg-red-50/70 dark:bg-red-950/30 shadow-sm'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        isMale
                          ? 'text-sky-700 dark:text-sky-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {turn.speakerName} · {isMale ? 'MC Nam · Phân tích' : 'MC Nữ · Dẫn chuyện'}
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
                      if (isPlaying) {
                        onMinimize();
                      } else {
                        stopPlayback();
                        onClose();
                      }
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
          })}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
