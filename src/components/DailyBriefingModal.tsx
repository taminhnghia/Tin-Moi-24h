import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Loader2,
  Square,
  X,
} from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import { EditorialImage } from './EditorialImage';

interface DailyBriefingModalProps {
  articles: NewsArticle[];
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export const DailyBriefingModal: React.FC<DailyBriefingModalProps> = ({
  articles,
  lang,
  onClose,
  onOpenArticle,
}) => {
  const briefingItems = useMemo(() => articles.slice(0, 5), [articles]);
  const [index, setIndex] = useState(0);
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const playerRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const speedRef = useRef<number>(1);
  speedRef.current = speed;

  const current = briefingItems[index] || null;

  const stopAudio = useCallback(() => {
    playerRef.current?.stop();
    setVoiceState('idle');
  }, []);

  const speakAt = useCallback(
    (startIdx: number, rate: number) => {
      const item = briefingItems[startIdx];
      if (!item) {
        setVoiceState('idle');
        return;
      }
      if (!playerRef.current) {
        playerRef.current = new GoogleNewsVoicePlayer();
      }
      const title = lang === 'en' ? item.titleEn || item.titleVi : item.titleVi;
      const summary = lang === 'en' ? item.summaryEn || item.summaryVi : item.summaryVi;
      const isVietnameseContent = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
        `${title} ${summary}`
      );
      const intro = isVietnameseContent
        ? `Tin số ${startIdx + 1} trên ${briefingItems.length}. ${title}. ${summary}`
        : `Story ${startIdx + 1} of ${briefingItems.length}. ${title}. ${summary}`;

      void playerRef.current.speak(intro, isVietnameseContent ? 'vi' : 'en', rate, {
        onStateChange: (next) => setVoiceState(next),
        onComplete: () => {
          if (startIdx + 1 < briefingItems.length) {
            setIndex(startIdx + 1);
            speakAt(startIdx + 1, speedRef.current);
          } else {
            setVoiceState('idle');
          }
        },
      });
    },
    [briefingItems, lang]
  );

  useEffect(() => {
    return () => stopAudio();
  }, [stopAudio]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAudio();
        onClose();
      } else if (e.key === 'ArrowRight') {
        stopAudio();
        setIndex((prev) => Math.min(briefingItems.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        stopAudio();
        setIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [briefingItems.length, onClose, stopAudio]);

  if (!current) return null;

  const getCategoryName = (catId: string) => {
    const found = CATEGORIES.find((c) => c.id === catId);
    return lang === 'vi' ? found?.labelVi || catId : found?.labelEn || catId;
  };

  const title = lang === 'en' ? current.titleEn || current.titleVi : current.titleVi;
  const summary = lang === 'en' ? current.summaryEn || current.summaryVi : current.summaryVi;
  const isSpeaking = voiceState !== 'idle';

  const hour = new Date().getHours();
  const editionLabel =
    lang === 'vi'
      ? hour < 12
        ? 'Bản tin sáng 60 giây'
        : hour < 18
          ? 'Bản tin chiều 60 giây'
          : 'Bản tin tối 60 giây'
      : hour < 12
        ? 'Morning 60s Briefing'
        : hour < 18
          ? 'Afternoon 60s Briefing'
          : 'Evening 60s Briefing';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editionLabel}
      className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Briefing Progress & Header */}
        <div className="px-5 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {briefingItems.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Tin ${i + 1}`}
                onClick={() => {
                  stopAudio();
                  setIndex(i);
                }}
                className="h-1.5 rounded-full overflow-hidden bg-stone-200 dark:bg-stone-800"
              >
                <span
                  className={`block h-full transition-all duration-200 ${
                    i <= index ? 'bg-red-700 dark:bg-red-500 w-full' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-mono font-semibold text-red-700 dark:text-red-400 tabular-nums">
                0{index + 1} / 0{briefingItems.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-stone-900 dark:text-stone-100">{editionLabel}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking) {
                    stopAudio();
                  } else {
                    speakAt(index, speed);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSpeaking
                    ? 'bg-red-700 text-white'
                    : 'border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                }`}
              >
                {voiceState === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : voiceState === 'playing' ? (
                  <Square className="w-3.5 h-3.5" />
                ) : (
                  <Headphones className="w-3.5 h-3.5" />
                )}
                <span>
                  {voiceState === 'loading'
                    ? lang === 'vi'
                      ? 'Đang tạo giọng...'
                      : 'Loading voice...'
                    : voiceState === 'playing'
                      ? lang === 'vi'
                        ? 'Dừng đọc'
                        : 'Stop Audio'
                      : lang === 'vi'
                        ? 'Nghe cả 5 tin'
                        : 'Listen to All 5'}
                </span>
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => {
                    const nextSpeed: 1 | 1.25 | 1.5 = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
                    setSpeed(nextSpeed);
                    playerRef.current?.setRate(nextSpeed);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-mono text-[11px] font-semibold text-stone-700 dark:text-stone-200 tabular-nums"
                >
                  {speed}x
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  onClose();
                }}
                aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Briefing Story Card Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-stone-200 dark:bg-stone-800">
            <EditorialImage
              src={current.imageUrl}
              alt={title}
              category={current.category}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span className="font-semibold text-red-700 dark:text-red-400">
              {getCategoryName(current.category)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-stone-700 dark:text-stone-300">{current.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeTime(current.publishedAt, lang)}</span>
          </div>

          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-stone-950 dark:text-stone-50 leading-snug text-balance">
            {title}
          </h2>

          <p className="text-sm sm:text-[15px] text-stone-700 dark:text-stone-300 leading-relaxed">
            {summary}
          </p>
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => {
                stopAudio();
                setIndex((i) => Math.max(0, i - 1));
              }}
              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Tin trước' : 'Prev'}</span>
            </button>

            <button
              type="button"
              disabled={index >= briefingItems.length - 1}
              onClick={() => {
                stopAudio();
                setIndex((i) => Math.min(briefingItems.length - 1, i + 1));
              }}
              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 whitespace-nowrap"
            >
              <span>{lang === 'vi' ? 'Tin tiếp' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopAudio();
              onClose();
              onOpenArticle(current);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors whitespace-nowrap"
          >
            <span>{lang === 'vi' ? 'Đọc toàn bài' : 'Read Full Story'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
