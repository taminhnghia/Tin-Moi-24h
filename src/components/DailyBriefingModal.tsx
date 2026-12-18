import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import { MyFeedPreferences } from '../lib/readerPreferences';
import { EditorialImage } from './EditorialImage';

interface DailyBriefingModalProps {
  articles: NewsArticle[];
  lang: Lang;
  myFeedPrefs?: MyFeedPreferences;
  onOpenMyFeed?: () => void;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export const DailyBriefingModal: React.FC<DailyBriefingModalProps> = ({
  articles,
  lang,
  myFeedPrefs,
  onOpenMyFeed,
  onClose,
  onOpenArticle,
}) => {
  // Personalized Top 5 stories matched to followed categories, sources, and keywords
  const personalItems = useMemo(() => {
    if (!myFeedPrefs) return [];
    const catSet = new Set(myFeedPrefs.categories || []);
    const srcSet = new Set((myFeedPrefs.sources || []).map((s) => s.toLowerCase()));
    const keywords = (myFeedPrefs.keywords || []).map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (catSet.size === 0 && srcSet.size === 0 && keywords.length === 0) return [];

    const scored = articles
      .map((a) => {
        let score = 0;
        if (catSet.has(a.category)) score += 3;
        if (srcSet.has(a.sourceName.toLowerCase())) score += 4;
        if (keywords.length > 0) {
          const hay = `${a.titleVi} ${a.summaryVi} ${a.tags.join(' ')}`.toLowerCase();
          for (const kw of keywords) {
            if (hay.includes(kw)) score += 5;
          }
        }
        return { article: a, score };
      })
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime()
      );

    return scored.slice(0, 5).map((entry) => entry.article);
  }, [articles, myFeedPrefs]);

  const breakingItems = useMemo(() => articles.slice(0, 5), [articles]);

  const [mode, setMode] = useState<'personal' | 'breaking'>(() =>
    personalItems.length >= 2 ? 'personal' : 'breaking'
  );
  const briefingItems = mode === 'personal' && personalItems.length > 0 ? personalItems : breakingItems;

  const [index, setIndex] = useState(0);
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5 | 1.75>(1);
  const playerRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const speedRef = useRef<number>(1);
  speedRef.current = speed;

  const current = briefingItems[index] || briefingItems[0] || null;

  const stopAudio = useCallback(() => {
    playerRef.current?.stop();
    setVoiceState('idle');
  }, []);

  const switchMode = (nextMode: 'personal' | 'breaking') => {
    if (nextMode === mode) return;
    stopAudio();
    setMode(nextMode);
    setIndex(0);
  };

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
      className="tm24-fade-opacity fixed inset-0 z-[92] bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-[#141210] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Briefing Progress, Mode Switcher & Audio Controls */}
        <div className="px-5 pt-4 pb-3 border-b border-stone-200 dark:border-stone-800 space-y-2.5">
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${briefingItems.length}, minmax(0, 1fr))` }}>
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
                    i <= index ? 'bg-[#B91C1C] dark:bg-[#F87171] w-full' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-mono font-semibold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                0{Math.min(index + 1, briefingItems.length)} / 0{briefingItems.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-stone-900 dark:text-stone-100">{editionLabel}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking) {
                    stopAudio();
                  } else {
                    speakAt(index, speed);
                  }
                }}
                className={`tm24-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSpeaking
                    ? 'bg-[#B91C1C] text-white'
                    : 'border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412] text-stone-800 dark:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                }`}
              >
                {voiceState === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : voiceState === 'playing' ? (
                  <Square className="w-3.5 h-3.5" />
                ) : (
                  <Headphones className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                )}
                <span>
                  {voiceState === 'loading'
                    ? lang === 'vi'
                      ? 'Đang tải...'
                      : 'Loading...'
                    : voiceState === 'playing'
                      ? lang === 'vi'
                        ? 'Dừng đọc'
                        : 'Stop'
                      : lang === 'vi'
                        ? `Nghe cả ${briefingItems.length} tin`
                        : `Listen (${briefingItems.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const order: (1 | 1.25 | 1.5 | 1.75)[] = [1, 1.25, 1.5, 1.75];
                  const nextSpeed = order[(order.indexOf(speed) + 1) % order.length];
                  setSpeed(nextSpeed);
                  playerRef.current?.setRate(nextSpeed);
                }}
                title={lang === 'vi' ? 'Tốc độ đọc bản tin' : 'Audio briefing speed'}
                className="px-2 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412] font-mono text-[11px] font-semibold text-stone-700 dark:text-stone-200 tabular-nums"
              >
                {speed}×
              </button>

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

          {/* Personalized Morning Digest vs Breaking 60s Mode Switcher */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex items-center rounded-lg bg-stone-200/75 dark:bg-stone-900 p-0.5 text-xs">
              <button
                type="button"
                disabled={personalItems.length === 0}
                onClick={() => switchMode('personal')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors disabled:opacity-45 ${
                  mode === 'personal' && personalItems.length > 0
                    ? 'bg-white dark:bg-[#161412] text-[#B91C1C] dark:text-[#F87171] shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Tin sáng của bạn' : 'Your Digest'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('breaking')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  mode === 'breaking' || personalItems.length === 0
                    ? 'bg-white dark:bg-[#161412] text-[#B91C1C] dark:text-[#F87171] shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {lang === 'vi' ? 'Tin nóng 60s' : 'Top 5 Breaking'}
              </button>
            </div>

            {onOpenMyFeed && (
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  onOpenMyFeed();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 dark:text-stone-400 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Tùy chỉnh chủ đề' : 'Edit Topics'}</span>
              </button>
            )}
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
            <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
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
        <div className="px-5 py-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex items-center justify-between gap-3">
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
            className="tm24-press inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] transition-colors whitespace-nowrap"
          >
            <span>{lang === 'vi' ? 'Đọc toàn bài' : 'Read Full Story'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
