import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FastForward,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react';
import { Lang } from '../types';

interface RsvpSpeedReaderModalProps {
  title: string;
  summary: string;
  paragraphs: string[];
  lang: Lang;
  onClose: () => void;
}

const SPEED_PRESETS = [300, 400, 500, 600] as const;

function getOrpIndex(word: string): number {
  const len = Array.from(word).length;
  if (len <= 1) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  if (len <= 13) return 3;
  return 4;
}

function getWordDelayMs(word: string, wpm: number): number {
  const baseMs = 60_000 / Math.max(200, wpm);
  if (/[.!?…]["”’)]*$/.test(word)) return Math.round(baseMs * 2.05);
  if (/[,;:–—]["”’)]*$/.test(word)) return Math.round(baseMs * 1.45);
  if (Array.from(word).length >= 10) return Math.round(baseMs * 1.2);
  return Math.round(baseMs);
}

export const RsvpSpeedReaderModal: React.FC<RsvpSpeedReaderModalProps> = ({
  title,
  summary,
  paragraphs,
  lang,
  onClose,
}) => {
  const words = useMemo(() => {
    const fullText = [title, summary, ...paragraphs].filter(Boolean).join(' ');
    return fullText
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean);
  }, [title, summary, paragraphs]);

  const [wpm, setWpm] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tm24_rsvp_wpm'));
      if (Number.isFinite(saved) && saved >= 250 && saved <= 650) return saved;
    } catch {
      // ignore
    }
    return 400;
  });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  const updateWpm = (next: number) => {
    const clamped = Math.min(650, Math.max(250, next));
    setWpm(clamped);
    try {
      localStorage.setItem('tm24_rsvp_wpm', String(clamped));
    } catch {
      // ignore
    }
  };

  // Auto-advance RSVP ticker with punctuation micro-pauses
  useEffect(() => {
    if (!playing || words.length === 0) return;
    if (index >= words.length - 1) {
      setPlaying(false);
      return;
    }
    const delay = getWordDelayMs(words[index] || '', wpm);
    const timer = window.setTimeout(() => {
      setIndex((prev) => Math.min(words.length - 1, prev + 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, index, words, wpm]);

  // Keyboard shortcuts: Space (Play/Pause), Left/Right (±10 words), Up/Down (±25 WPM), Esc (Close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => {
          if (!p && index >= words.length - 1) {
            setIndex(0);
            return true;
          }
          return !p;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIndex((prev) => Math.max(0, prev - 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIndex((prev) => Math.min(Math.max(0, words.length - 1), prev + 10));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateWpm(wpm + 25);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateWpm(wpm - 25);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, onClose, words.length, wpm]);

  const currentWord = words[index] || '';
  const chars = Array.from(currentWord);
  const orpIdx = getOrpIndex(currentWord);
  const prefix = chars.slice(0, orpIdx).join('');
  const pivot = chars[orpIdx] || '';
  const suffix = chars.slice(orpIdx + 1).join('');

  const remainingWords = Math.max(0, words.length - 1 - index);
  const remainingSec = Math.ceil((remainingWords / Math.max(200, wpm)) * 60);
  const progressPct = words.length > 1 ? Math.round((index / (words.length - 1)) * 100) : 100;

  // Lock background page scroll while RSVP modal is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Đọc siêu tốc RSVP' : 'RSVP Speed Reader'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="tm24-fade-opacity fixed inset-0 z-[95] bg-[#0C0B0A]/94 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-stone-800 bg-[#141210] text-stone-100 shadow-2xl overflow-hidden flex flex-col">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-stone-800/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-4 h-4 text-[#F87171] shrink-0" />
            <span className="text-xs font-semibold tracking-wide uppercase text-stone-300 shrink-0">
              RSVP Speed Read
            </span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className="text-xs text-stone-400 truncate">{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Center ORP Focus Stage */}
        <div className="px-5 sm:px-8 py-12 sm:py-16 flex flex-col items-center justify-center bg-[#0C0B0A] relative select-none">
          {/* Top & Bottom Optical Center Guide */}
          <div className="w-full max-w-lg border-t border-b border-stone-800/90 py-8 sm:py-10 relative">
            <div
              aria-hidden="true"
              className="absolute top-0 left-[38%] -translate-x-1/2 w-[2px] h-3 bg-[#DC2626]"
            />
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-[38%] -translate-x-1/2 w-[2px] h-3 bg-[#DC2626]"
            />

            {/* 3-column grid locking the ORP pivot letter dead-on the 38% focal axis */}
            <div className="grid grid-cols-[38%_auto_1fr] items-baseline font-serif text-3xl sm:text-5xl tracking-tight leading-none">
              <span className="text-right text-stone-100 whitespace-pre">{prefix}</span>
              <span className="text-[#EF4444] font-bold">{pivot}</span>
              <span className="text-left text-stone-100 whitespace-pre">{suffix}</span>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3 text-xs font-mono tabular-nums text-stone-400">
            <span>
              {index + 1} / {words.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-stone-200 font-semibold">{wpm} WPM</span>
            <span aria-hidden="true">·</span>
            <span>
              {remainingSec > 0
                ? lang === 'vi'
                  ? `~${remainingSec}s còn lại`
                  : `~${remainingSec}s left`
                : lang === 'vi'
                  ? 'Hoàn tất'
                  : 'Done'}
            </span>
          </div>
        </div>

        {/* Scrubber & Controls */}
        <div className="px-5 sm:px-6 py-4 bg-[#161412] border-t border-stone-800/90 space-y-4">
          {/* Word Position Scrubber */}
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label={lang === 'vi' ? 'Vị trí đọc' : 'Reading position'}
              min={0}
              max={Math.max(0, words.length - 1)}
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
              className="flex-1 accent-[#DC2626] h-1.5 bg-stone-800 rounded-lg cursor-pointer"
            />
            <span className="font-mono text-[11px] tabular-nums text-stone-400 w-9 text-right">
              {progressPct}%
            </span>
          </div>

          {/* Transport + Speed Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setIndex(0);
                  setPlaying(true);
                }}
                title={lang === 'vi' ? 'Đọc lại từ đầu' : 'Restart'}
                className="tm24-press w-9 h-9 rounded-xl border border-stone-700 bg-stone-900 text-stone-300 hover:text-white hover:bg-stone-800 flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIndex((prev) => Math.max(0, prev - 10))}
                title={lang === 'vi' ? 'Lùi 10 từ' : 'Back 10 words'}
                className="tm24-press h-9 px-2.5 rounded-xl border border-stone-700 bg-stone-900 text-stone-300 hover:text-white hover:bg-stone-800 inline-flex items-center gap-1 text-xs font-mono"
              >
                <Rewind className="w-3.5 h-3.5" />
                <span>-10</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!playing && index >= words.length - 1) {
                    setIndex(0);
                    setPlaying(true);
                  } else {
                    setPlaying((p) => !p);
                  }
                }}
                className="tm24-press h-10 px-5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {playing
                    ? lang === 'vi'
                      ? 'Tạm dừng'
                      : 'Pause'
                    : lang === 'vi'
                      ? 'Tiếp tục'
                      : 'Play'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIndex((prev) => Math.min(Math.max(0, words.length - 1), prev + 10))}
                title={lang === 'vi' ? 'Tua 10 từ' : 'Forward 10 words'}
                className="tm24-press h-9 px-2.5 rounded-xl border border-stone-700 bg-stone-900 text-stone-300 hover:text-white hover:bg-stone-800 inline-flex items-center gap-1 text-xs font-mono"
              >
                <span>+10</span>
                <FastForward className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* WPM Presets + Fine Slider */}
            <div className="flex items-center justify-center sm:justify-end gap-1.5 flex-wrap">
              {SPEED_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateWpm(preset)}
                  className={`h-8 px-2.5 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                    wpm === preset
                      ? 'bg-[#B91C1C] text-white'
                      : 'border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <input
                type="range"
                aria-label="WPM speed"
                min={250}
                max={650}
                step={25}
                value={wpm}
                onChange={(e) => updateWpm(Number(e.target.value))}
                className="w-20 accent-[#DC2626] h-1.5 cursor-pointer ml-1"
              />
            </div>
          </div>

          <p className="text-[11px] text-stone-500 text-center hidden sm:block">
            {lang === 'vi'
              ? 'Phím tắt: Space (Tạm dừng) · ← / → (±10 từ) · ↑ / ↓ (±25 WPM) · Esc (Đóng)'
              : 'Shortcuts: Space (Play/Pause) · ← / → (±10 words) · ↑ / ↓ (±25 WPM) · Esc (Close)'}
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
};
