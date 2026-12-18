import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Headphones,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';

interface AudioQueuePlayerProps {
  mode: 'closed' | 'expanded' | 'minimized';
  onModeChange: (next: 'closed' | 'expanded' | 'minimized') => void;
  articles: NewsArticle[];
  lang: Lang;
  onOpenArticle: (article: NewsArticle) => void;
}

export const AudioQueuePlayer: React.FC<AudioQueuePlayerProps> = ({
  mode,
  onModeChange,
  articles,
  lang,
  onOpenArticle,
}) => {
  const queue = articles.slice(0, 12);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playState, setPlayState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [rate, setRate] = useState<number>(1.0);
  const [sleepMinutes, setSleepMinutes] = useState<number>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);

  const playerRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const indexRef = useRef(0);
  const queueRef = useRef<NewsArticle[]>(queue);
  const rateRef = useRef(rate);
  const langRef = useRef(lang);

  indexRef.current = currentIndex;
  queueRef.current = queue;
  rateRef.current = rate;
  langRef.current = lang;

  const stopPlayback = () => {
    playerRef.current?.stop();
    setPlayState('idle');
  };

  const playTrackAt = (idx: number) => {
    const list = queueRef.current;
    if (list.length === 0) return;
    const bounded = ((idx % list.length) + list.length) % list.length;
    setCurrentIndex(bounded);
    const item = list[bounded];
    if (!playerRef.current) {
      playerRef.current = new GoogleNewsVoicePlayer();
    }
    const title = langRef.current === 'en' ? item.titleEn || item.titleVi : item.titleVi;
    const summary = langRef.current === 'en' ? item.summaryEn || item.summaryVi : item.summaryVi;
    const intro =
      langRef.current === 'vi'
        ? `Tin số ${bounded + 1}, nguồn ${item.sourceName}. ${title}. ${summary}`
        : `Story ${bounded + 1}, from ${item.sourceName}. ${title}. ${summary}`;

    void playerRef.current.speak(intro.slice(0, 1400), langRef.current, rateRef.current, {
      onStateChange: (st) => {
        setPlayState(st);
      },
      onComplete: () => {
        if (indexRef.current + 1 < queueRef.current.length) {
          playTrackAt(indexRef.current + 1);
        } else {
          setPlayState('idle');
        }
      },
    });
  };

  useEffect(() => {
    if (mode === 'closed') {
      stopPlayback();
      setSleepMinutes(0);
      setSleepRemainingSec(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    return () => {
      playerRef.current?.stop();
    };
  }, []);

  // Sleep Timer Countdown
  useEffect(() => {
    if (sleepMinutes <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMinutes * 60);
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          stopPlayback();
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepMinutes]);

  if (mode === 'closed' || queue.length === 0 || typeof document === 'undefined') return null;

  const currentTrack = queue[Math.min(currentIndex, queue.length - 1)];
  const currentTitle = lang === 'en' ? currentTrack.titleEn || currentTrack.titleVi : currentTrack.titleVi;
  const formatCountdown = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  const handleTogglePlay = () => {
    if (playState !== 'idle') {
      stopPlayback();
    } else {
      playTrackAt(currentIndex);
    }
  };

  // Minimized Floating Bar
  if (mode === 'minimized') {
    return createPortal(
      <div className="fixed bottom-16 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[370px] z-[82] rounded-2xl border border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md shadow-xl p-2.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleTogglePlay}
          className="w-10 h-10 rounded-xl bg-[#B91C1C] text-white flex items-center justify-center shrink-0 hover:bg-[#991B1B]"
          aria-label={playState === 'idle' ? 'Play' : 'Stop'}
        >
          {playState === 'loading' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : playState === 'playing' ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onModeChange('expanded')}
          className="min-w-0 flex-1 text-left"
        >
          <p className="text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171] flex items-center gap-1 tabular-nums">
            <Headphones className="w-3 h-3" />
            <span>
              {lang === 'vi' ? 'Radio Nghe Tin' : 'News Queue'} · {currentIndex + 1}/{queue.length}
            </span>
            {sleepRemainingSec > 0 && <span>· {formatCountdown(sleepRemainingSec)}</span>}
          </p>
          <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
            {currentTitle}
          </p>
        </button>

        <button
          type="button"
          onClick={() => playTrackAt(currentIndex + 1)}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
          aria-label="Next story"
        >
          <SkipForward className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onModeChange('expanded')}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
          aria-label="Expand"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onModeChange('closed')}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-[#B91C1C]"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>,
      document.body
    );
  }

  // Expanded Drive / Night Commute Mode Modal
  return createPortal(
    <div
      className="fixed inset-0 z-[89] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Playlist Nghe Tin Lái Xe & Trước Khi Ngủ' : 'Commute & Sleep Audio News Queue'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onModeChange('minimized');
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
            <div>
              <h2 className="font-serif text-base font-semibold text-stone-950 dark:text-stone-50">
                {lang === 'vi' ? 'Playlist Nghe Tin · Chế độ Lái xe' : 'Commute Audio Queue'}
              </h2>
              <p className="text-[11px] text-stone-500">
                {lang === 'vi' ? 'Tự động phát nối tiếp tin nổi bật + hẹn giờ tắt' : 'Continuous headline radio + sleep timer'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onModeChange('minimized')}
              className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              title={lang === 'vi' ? 'Thu nhỏ nghe nền' : 'Minimize'}
              aria-label="Minimize"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onModeChange('closed')}
              className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Now Playing Big Drive Controls */}
        <div className="p-5 bg-white dark:bg-stone-900 border-b border-stone-200/80 dark:border-stone-800 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-stone-500 tabular-nums">
              <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                {currentTrack.sourceName} · {currentIndex + 1}/{queue.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  onModeChange('minimized');
                  onOpenArticle(currentTrack);
                }}
                className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300 hover:text-[#B91C1C]"
              >
                <span>{lang === 'vi' ? 'Đọc bài gốc' : 'Open article'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            <h3 className="font-serif text-lg font-semibold leading-snug text-stone-950 dark:text-stone-50">
              {currentTitle}
            </h3>
          </div>

          {/* Oversized Tactile Drive Controls */}
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => playTrackAt(currentIndex - 1)}
              className="w-12 h-12 rounded-full border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800"
              aria-label="Previous"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="w-16 h-16 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white shadow-lg flex items-center justify-center transition-transform active:scale-95"
              aria-label={playState === 'idle' ? 'Play' : 'Pause'}
            >
              {playState === 'loading' ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : playState === 'playing' ? (
                <Pause className="w-7 h-7" />
              ) : (
                <Play className="w-7 h-7 ml-1" />
              )}
            </button>
            <button
              type="button"
              onClick={() => playTrackAt(currentIndex + 1)}
              className="w-12 h-12 rounded-full border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 flex items-center justify-center text-stone-800 dark:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800"
              aria-label="Next"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Speed & Sleep Timer Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-stone-400 mr-0.5" />
              {[1.0, 1.25, 1.5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRate(r);
                    playerRef.current?.setRate(r);
                  }}
                  className={`h-7 px-2 rounded-lg font-mono font-semibold tabular-nums border ${
                    rate === r
                      ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                      : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                  }`}
                >
                  {r}×
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-stone-400 mr-0.5" />
              {[0, 10, 20, 30].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setSleepMinutes(min)}
                  className={`h-7 px-2 rounded-lg font-medium border whitespace-nowrap tabular-nums ${
                    sleepMinutes === min
                      ? 'border-stone-900 dark:border-stone-100 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950'
                      : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                  }`}
                >
                  {min === 0 ? (lang === 'vi' ? 'Tắt hẹn' : 'Off') : `${min}p`}
                </button>
              ))}
              {sleepRemainingSec > 0 && (
                <span className="font-mono text-[11px] font-bold text-[#B91C1C] dark:text-[#F87171] ml-1 tabular-nums">
                  {formatCountdown(sleepRemainingSec)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Playlist */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queue.map((art, idx) => {
            const active = idx === currentIndex;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => playTrackAt(idx)}
                className={`w-full text-left px-3 py-2 rounded-xl flex items-start gap-2.5 transition-colors ${
                  active
                    ? 'bg-red-50/80 dark:bg-red-950/35 border border-[#B91C1C]/30'
                    : 'hover:bg-white dark:hover:bg-stone-900 border border-transparent'
                }`}
              >
                <span className="font-mono text-xs font-bold text-stone-400 mt-0.5 w-5 shrink-0 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold leading-snug line-clamp-2 ${active ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-stone-800 dark:text-stone-200'}`}>
                    {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                  </p>
                  <p className="text-[10px] text-stone-500 mt-0.5">{art.sourceName}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
};
