import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Share2,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import { EditorialImage } from './EditorialImage';

interface NewsReelsModalProps {
  articles: NewsArticle[];
  lang: Lang;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onClose: () => void;
}

function extractThreeBullets(article: NewsArticle, lang: Lang): string[] {
  const title = lang === 'en' ? article.titleEn || article.titleVi : article.titleVi;
  const summary = lang === 'en' ? article.summaryEn || article.summaryVi : article.summaryVi;
  const body = lang === 'en' ? article.contentEn || article.contentVi : article.contentVi;
  const clean = `${summary}. ${body}`
    .replace(/Bài viết được tổng hợp tự động từ nguồn chính thức[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const sentences = clean
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.toLowerCase() !== title.toLowerCase());

  const unique: string[] = [];
  for (const s of sentences) {
    if (!unique.some((u) => u.slice(0, 32).toLowerCase() === s.slice(0, 32).toLowerCase())) {
      unique.push(s.length > 130 ? `${s.slice(0, 127).trim()}…` : s);
    }
    if (unique.length >= 3) break;
  }

  if (unique.length === 0) {
    unique.push(summary || title);
  }
  return unique.slice(0, 3);
}

export const NewsReelsModal: React.FC<NewsReelsModalProps> = ({
  articles,
  lang,
  bookmarkedIds,
  onToggleBookmark,
  onOpenArticle,
  onClose,
}) => {
  const slides = useMemo(() => articles.slice(0, 12), [articles]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const voiceRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stopVoice = () => {
    voiceRef.current?.stop();
    setVoiceState('idle');
  };

  useEffect(() => {
    return () => {
      voiceRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopVoice();
        onClose();
      } else if (e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        scrollToSlide(Math.min(slides.length - 1, activeIndex + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToSlide(Math.max(0, activeIndex - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, slides.length]);

  const scrollToSlide = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    stopVoice();
    el.scrollTo({ top: idx * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(idx);
  };

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIdx = Math.round(el.scrollTop / el.clientHeight);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < slides.length) {
      stopVoice();
      setActiveIndex(nextIdx);
    }
  };

  const handleToggleSpeak = (art: NewsArticle) => {
    if (!voiceRef.current) voiceRef.current = new GoogleNewsVoicePlayer();
    if (voiceState !== 'idle') {
      stopVoice();
      return;
    }
    const title = lang === 'en' ? art.titleEn || art.titleVi : art.titleVi;
    const bullets = extractThreeBullets(art, lang);
    const script = `${title}. ${bullets.join('. ')}`;
    void voiceRef.current.speak(script, lang, 1.05, {
      onStateChange: (s) => setVoiceState(s),
    });
  };

  const handleShare = async (art: NewsArticle) => {
    const url = new URL(window.location.href);
    url.searchParams.set('article', art.id);
    const title = lang === 'en' ? art.titleEn || art.titleVi : art.titleVi;
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url.toString() });
        return;
      } catch {
        // fallback copy
      }
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedId(art.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const getCategoryLabel = (catId: string) => {
    const found = CATEGORIES.find((c) => c.id === catId);
    return lang === 'vi' ? found?.labelVi || catId : found?.labelEn || catId;
  };

  if (slides.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950 text-stone-50 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Lướt Tin Nhanh 60s kiểu Story' : '60s Story News Reels'}
    >
      {/* Top Overlay Chrome */}
      <div className="absolute top-0 left-0 right-0 z-20 px-4 pt-3 pb-6 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="max-w-lg mx-auto space-y-2 pointer-events-auto">
          {/* Segmented Story Progress Bars */}
          <div className="flex items-center gap-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => scrollToSlide(idx)}
                className="flex-1 h-1 rounded-full overflow-hidden bg-white/25"
              >
                <span
                  className={`block h-full transition-all duration-300 ${
                    idx <= activeIndex ? 'w-full bg-red-500' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-red-400">
                {lang === 'vi' ? 'Tin Reels 60s' : '60s Reels'}
              </span>
              <span className="text-white/50">·</span>
              <span className="font-mono text-white/80 tabular-nums">
                {activeIndex + 1}/{slides.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                stopVoice();
                onClose();
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/50 text-white hover:bg-black/80 backdrop-blur-md transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Vertical Snap-Scrolling Reels Feed */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar"
      >
        {slides.map((art, idx) => {
          const isSaved = bookmarkedIds.has(art.id);
          const isActive = idx === activeIndex;
          const bullets = extractThreeBullets(art, lang);
          const displayTitle = lang === 'en' ? art.titleEn || art.titleVi : art.titleVi;

          return (
            <section
              key={art.id}
              className="relative h-[100dvh] w-full snap-start snap-always flex items-end justify-center overflow-hidden bg-stone-950"
            >
              {/* Full-bleed Backdrop Photo */}
              <div className="absolute inset-0">
                <EditorialImage
                  src={art.imageUrl}
                  alt={displayTitle}
                  category={art.category}
                  className="w-full h-full object-cover opacity-55 scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/75 to-stone-950/30" />
              </div>

              {/* Slide Content Container (centered max-w-lg like mobile story) */}
              <div className="relative z-10 w-full max-w-lg px-4 pb-8 sm:pb-10 pt-20 flex items-end gap-3 pb-safe">
                {/* Main Text Stack */}
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-300">
                    <span className="font-bold text-red-400">{getCategoryLabel(art.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-white">{art.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-stone-300">
                      {formatRelativeTime(art.publishedAt, lang)}
                    </span>
                  </div>

                  <h2 className="font-serif text-2xl sm:text-[28px] font-semibold leading-tight text-white">
                    {displayTitle}
                  </h2>

                  {/* 3 Crisp Core Takeaways */}
                  <ul className="space-y-2 text-[13px] sm:text-sm text-stone-200 leading-relaxed">
                    {bullets.map((pt, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2">
                        <span className="font-mono text-[11px] font-bold text-red-400 mt-0.5 shrink-0">
                          0{bIdx + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        stopVoice();
                        onClose();
                        onOpenArticle(art);
                      }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-semibold transition-colors"
                    >
                      <span>{lang === 'vi' ? 'Đọc toàn văn' : 'Read Full Story'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {idx < slides.length - 1 && (
                      <button
                        type="button"
                        onClick={() => scrollToSlide(idx + 1)}
                        className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white backdrop-blur-md transition-colors"
                      >
                        <span>{lang === 'vi' ? 'Tin tiếp' : 'Next'}</span>
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Thumb-Zone Vertical Action Rail */}
                <div className="flex flex-col items-center gap-3 shrink-0 pb-1">
                  <button
                    type="button"
                    onClick={() => handleToggleSpeak(art)}
                    className={`w-12 h-12 rounded-full flex flex-col items-center justify-center backdrop-blur-md border transition-colors ${
                      isActive && voiceState !== 'idle'
                        ? 'bg-red-700 border-red-500 text-white'
                        : 'bg-black/45 border-white/20 text-white hover:bg-black/70'
                    }`}
                    aria-label={lang === 'vi' ? 'Nghe nhanh' : 'Listen'}
                  >
                    {isActive && voiceState !== 'idle' ? (
                      <Square className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-5 h-5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleBookmark(art)}
                    className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border transition-colors ${
                      isSaved
                        ? 'bg-red-700 border-red-500 text-white'
                        : 'bg-black/45 border-white/20 text-white hover:bg-black/70'
                    }`}
                    aria-label={lang === 'vi' ? 'Lưu tin' : 'Bookmark'}
                  >
                    {isSaved ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShare(art)}
                    className="w-12 h-12 rounded-full flex items-center justify-center bg-black/45 border border-white/20 text-white hover:bg-black/70 backdrop-blur-md transition-colors"
                    aria-label={lang === 'vi' ? 'Chia sẻ' : 'Share'}
                  >
                    <Share2 className="w-5 h-5" />
                  </button>

                  {copiedId === art.id && (
                    <span className="text-[10px] font-semibold text-emerald-400">
                      {lang === 'vi' ? 'Đã chép' : 'Copied'}
                    </span>
                  )}

                  {/* Desktop up/down slide buttons */}
                  <div className="hidden sm:flex flex-col gap-1.5 pt-2">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => scrollToSlide(Math.max(0, idx - 1))}
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center"
                      aria-label="Previous"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => scrollToSlide(Math.min(slides.length - 1, idx + 1))}
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center"
                      aria-label="Next"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
