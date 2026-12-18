import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, Image as ImageIcon, Share2, X } from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';

interface QuoteShareModalProps {
  open: boolean;
  onClose: () => void;
  article: NewsArticle;
  displayTitle: string;
  displaySummary: string;
  paragraphs: string[];
  imageUrl: string;
  shareUrl: string;
  lang: Lang;
  initialQuote?: string;
}

type CardTheme = 'paper' | 'crimson' | 'photo';
type CardRatio = 'story' | 'portrait' | 'square';
type CardLayout = 'quote' | 'briefing';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 4) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = `${last.replace(/[.,;:!?…]+$/, '')}…`;
  }
  return lines;
}

function loadSafeImage(src: string, crossOrigin?: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    const timer = window.setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const QuoteShareModal: React.FC<QuoteShareModalProps> = ({
  open,
  onClose,
  article,
  displayTitle,
  displaySummary,
  paragraphs,
  imageUrl,
  shareUrl,
  lang,
  initialQuote,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<CardTheme>('crimson');
  const [ratio, setRatio] = useState<CardRatio>('portrait');
  const [layoutMode, setLayoutMode] = useState<CardLayout>('quote');
  const [customQuote, setCustomQuote] = useState<string>(initialQuote?.trim() || displayTitle);
  const [rendering, setRendering] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [photoBlockedCors, setPhotoBlockedCors] = useState(false);

  const briefingBullets = useMemo(() => {
    const sentences = [displaySummary, ...paragraphs]
      .join(' ')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 28 && s.toLowerCase() !== displayTitle.toLowerCase());
    const out: string[] = [];
    for (const s of sentences) {
      if (out.length >= 3) break;
      out.push(s.length > 135 ? `${s.slice(0, 132)}…` : s);
    }
    if (out.length === 0) out.push(displaySummary || displayTitle);
    return out;
  }, [displaySummary, displayTitle, paragraphs]);

  // Extract 3 crisp selectable snippets (Headline, Summary, First key sentence)
  const quotePresets = useMemo(() => {
    const list: { label: string; text: string }[] = [
      { label: lang === 'vi' ? 'Tiêu đề bài' : 'Headline', text: displayTitle },
    ];
    if (displaySummary && displaySummary.trim().length > 24 && displaySummary !== displayTitle) {
      list.push({
        label: lang === 'vi' ? 'Tóm tắt Sapo' : 'Lead Summary',
        text: displaySummary.slice(0, 210),
      });
    }
    const firstSentence = paragraphs
      .flatMap((p) => p.split(/(?<=[.!?])\s+/))
      .find((s) => s.trim().length >= 50 && s.trim().length <= 210);
    if (firstSentence) {
      list.push({
        label: lang === 'vi' ? 'Trích dẫn nổi bật' : 'Key Pull-Quote',
        text: firstSentence.trim(),
      });
    }
    return list;
  }, [displaySummary, displayTitle, lang, paragraphs]);

  useEffect(() => {
    if (open) {
      setCustomQuote((initialQuote && initialQuote.trim().slice(0, 220)) || displayTitle);
    }
  }, [open, initialQuote, displayTitle, article.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const categoryLabel = useMemo(() => {
    const found = CATEGORIES.find((c) => c.id === article.category);
    return lang === 'vi' ? found?.labelVi || article.category : found?.labelEn || article.category;
  }, [article.category, lang]);

  // Draw crisp 1080x1920 (9:16 Story), 1080x1350 (4:5 Feed), or 1080x1080 (1:1 Zalo/FB Square)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      setRendering(true);
      setPhotoBlockedCors(false);

      const W = 1080;
      const H = ratio === 'story' ? 1920 : ratio === 'square' ? 1080 : 1350;
      canvas.width = W;
      canvas.height = H;

      const logoImg = await loadSafeImage('/logo-512.png', 'anonymous');
      let coverImg: HTMLImageElement | null = null;
      if (theme === 'photo' && imageUrl) {
        const proxySrc = /^https?:\/\//i.test(imageUrl)
          ? `/api/news/image-proxy?url=${encodeURIComponent(imageUrl)}`
          : imageUrl;
        coverImg = await loadSafeImage(proxySrc, 'anonymous');
        if (!coverImg && !cancelled) {
          setPhotoBlockedCors(true);
        }
      }
      if (cancelled) return;

      const isLight = theme === 'paper';

      // 1. Background Surface
      if (isLight) {
        ctx.fillStyle = '#F7F4EE';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#E5DFD3';
        ctx.lineWidth = 3;
        ctx.strokeRect(42, 42, W - 84, H - 84);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#141111');
        bgGrad.addColorStop(0.55, '#1D1415');
        bgGrad.addColorStop(1, '#2D0D10');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
      }

      if (theme === 'photo' && coverImg) {
        const scale = Math.max(W / coverImg.width, H / coverImg.height);
        const dw = coverImg.width * scale;
        const dh = coverImg.height * scale;
        ctx.save();
        ctx.globalAlpha = 0.44;
        ctx.drawImage(coverImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();

        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, 'rgba(12, 10, 10, 0.72)');
        scrim.addColorStop(0.5, 'rgba(15, 11, 12, 0.70)');
        scrim.addColorStop(1, 'rgba(15, 10, 11, 0.95)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Top Editorial Crimson Strip
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(0, 0, W, 14);

      const padX = 84;
      const topHeaderY = ratio === 'story' ? 160 : 118;

      // 3. Header: Category Kicker & Date
      const dateStr = new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(article.publishedAt || Date.now()));

      ctx.fillStyle = isLight ? '#B91C1C' : '#F87171';
      ctx.font = '700 26px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(
        `${categoryLabel.toUpperCase()}${layoutMode === 'briefing' ? ' · 3 Ý CHÍNH' : ''}`,
        padX,
        topHeaderY
      );

      ctx.fillStyle = isLight ? '#78716C' : '#A8A29E';
      ctx.font = '500 23px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
      const dateW = ctx.measureText(dateStr).width;
      ctx.fillText(dateStr, W - padX - dateW, topHeaderY);

      ctx.fillStyle = isLight ? '#D6D3CD' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(padX, topHeaderY + 26, W - padX * 2, 2);

      const footerY = H - 156;

      if (layoutMode === 'briefing') {
        // Infographic 3-Bullet Summary Card Layout
        let y = topHeaderY + 104;
        const headSize = ratio === 'square' ? 46 : 54;
        ctx.fillStyle = isLight ? '#141413' : '#FAF8F5';
        ctx.font = `700 ${headSize}px Fraunces, Georgia, "Times New Roman", serif`;
        const headLines = wrapCanvasText(ctx, displayTitle, W - padX * 2, 3);
        for (const hl of headLines) {
          ctx.fillText(hl, padX, y);
          y += Math.round(headSize * 1.24);
        }

        y += 28;
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(padX, y, 88, 5);
        y += 58;

        const bulletFontSize = ratio === 'square' ? 28 : ratio === 'story' ? 36 : 31;
        const bulletLH = Math.round(bulletFontSize * 1.42);
        briefingBullets.forEach((b, bIdx) => {
          if (y > footerY - 120) return;
          ctx.fillStyle = isLight ? '#B91C1C' : '#F87171';
          ctx.font = `700 ${bulletFontSize}px "JetBrains Mono", monospace`;
          ctx.fillText(`0${bIdx + 1}.`, padX, y);

          ctx.fillStyle = isLight ? '#292524' : '#E7E5E4';
          ctx.font = `500 ${bulletFontSize}px "Plus Jakarta Sans", -apple-system, sans-serif`;
          const bLines = wrapCanvasText(ctx, b, W - padX * 2 - 74, ratio === 'square' ? 3 : 4);
          for (const bl of bLines) {
            ctx.fillText(bl, padX + 74, y);
            y += bulletLH;
          }
          y += ratio === 'story' ? 36 : 22;
        });
      } else {
        // Classic Editorial Pull-Quote Card Layout
        const quoteMarkY = ratio === 'story' ? 430 : ratio === 'square' ? 290 : 350;
        ctx.fillStyle = isLight ? 'rgba(185, 28, 28, 0.16)' : 'rgba(248, 113, 113, 0.24)';
        ctx.font = '700 190px Georgia, "Times New Roman", serif';
        ctx.fillText('“', padX - 14, quoteMarkY);

        const quoteText = customQuote.trim() || displayTitle;
        const baseSize = ratio === 'square' ? 46 : ratio === 'story' ? 62 : 56;
        const fontSize = quoteText.length > 160 ? baseSize - 10 : quoteText.length > 105 ? baseSize - 4 : baseSize;
        const lineHeight = Math.round(fontSize * 1.32);

        ctx.fillStyle = isLight ? '#141413' : '#FAF8F5';
        ctx.font = `600 ${fontSize}px Fraunces, Georgia, "Times New Roman", serif`;
        const lines = wrapCanvasText(ctx, quoteText, W - padX * 2, ratio === 'square' ? 6 : 8);

        let y = quoteMarkY + 40;
        for (const line of lines) {
          ctx.fillText(line, padX, y);
          y += lineHeight;
        }

        if (quoteText !== displayTitle && y + 90 < footerY - 60) {
          ctx.fillStyle = isLight ? '#57534E' : '#D6D3D1';
          ctx.font = '500 26px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
          const subLines = wrapCanvasText(ctx, `— ${displayTitle}`, W - padX * 2, 2);
          let subY = Math.min(y + 34, footerY - 96);
          for (const sl of subLines) {
            ctx.fillText(sl, padX, subY);
            subY += 38;
          }
        }
      }

      // Footer Crimson Divider & Brand Mark
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(padX, footerY - 42, 92, 5);

      if (logoImg) {
        ctx.save();
        drawRoundedRect(ctx, padX, footerY, 72, 72, 16);
        ctx.clip();
        ctx.drawImage(logoImg, padX, footerY, 72, 72);
        ctx.restore();
      } else {
        ctx.fillStyle = '#B91C1C';
        drawRoundedRect(ctx, padX, footerY, 72, 72, 16);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 30px Georgia, serif';
        ctx.fillText('24', padX + 16, footerY + 46);
      }

      ctx.fillStyle = isLight ? '#141413' : '#FAF8F5';
      ctx.font = '700 34px Fraunces, Georgia, serif';
      ctx.fillText('TinMới24', padX + 94, footerY + 34);

      ctx.fillStyle = isLight ? '#78716C' : '#A8A29E';
      ctx.font = '500 22px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
      const sourceText =
        lang === 'vi'
          ? `Nguồn: ${article.sourceName} · tin-moi-24h.vercel.app`
          : `Source: ${article.sourceName} · tin-moi-24h.vercel.app`;
      ctx.fillText(sourceText.slice(0, 56), padX + 94, footerY + 64);

      if (!cancelled) setRendering(false);
    };

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [open, theme, ratio, layoutMode, customQuote, briefingBullets, article.publishedAt, article.sourceName, categoryLabel, displayTitle, imageUrl, lang]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      link.download = `tinmoi24-quote-${article.id.slice(0, 24)}.png`;
      link.href = dataUrl;
      link.click();
      setStatusMsg(lang === 'vi' ? 'Đã tải ảnh Quote PNG (1080×1350)!' : 'Downloaded 1080×1350 PNG card!');
      window.setTimeout(() => setStatusMsg(null), 2600);
    } catch {
      setStatusMsg(lang === 'vi' ? 'Vui lòng chuyển sang nền Đêm đỏ hoặc Báo giấy để xuất ảnh.' : 'Switch to Crimson or Paper style to export.');
    }
  };

  const handleNativeShareImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
      if (blob && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
        const file = new File([blob], `tinmoi24-${article.id.slice(0, 20)}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: displayTitle,
            text: `${customQuote}\n${shareUrl}`,
          });
          return;
        }
      }
      // Graceful fallback: download image + copy link
      handleDownloadPng();
      try {
        await navigator.clipboard.writeText(shareUrl);
        setStatusMsg(
          lang === 'vi'
            ? 'Đã tải ảnh PNG và sao chép link bài báo để bạn dán lên Facebook/Zalo!'
            : 'Downloaded PNG & copied article link!'
        );
      } catch {
        // Keep download toast
      }
    } catch {
      // User dismissed share sheet
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="tm24-fade-opacity fixed inset-0 z-[92] flex items-end sm:items-center justify-center bg-stone-950/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Tạo ảnh Quote chia sẻ mạng xã hội' : 'Editorial Quote Share Card'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-[#F9F8F6]/95 dark:bg-stone-950/95 backdrop-blur-md">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
              {lang === 'vi' ? 'Ảnh trích dẫn báo chí · 4:5 Viral' : 'Editorial Quote Card · 4:5'}
            </p>
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi' ? 'Tạo ảnh Quote chia sẻ Facebook / Zalo / Story' : 'Create Shareable Quote Card'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Grid */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Canvas Preview */}
          <div className="md:col-span-6 flex flex-col items-center">
            <div
              className={`w-full rounded-2xl overflow-hidden shadow-lg border border-stone-200 dark:border-stone-800 bg-stone-900 relative ${
                ratio === 'story'
                  ? 'max-w-[240px] aspect-[9/16]'
                  : ratio === 'square'
                    ? 'max-w-[330px] aspect-square'
                    : 'max-w-[320px] sm:max-w-[340px] aspect-[4/5]'
              }`}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain block"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-stone-950/30 text-xs text-white font-medium">
                  {lang === 'vi' ? 'Đang dựng ảnh...' : 'Rendering...'}
                </div>
              )}
            </div>
            {photoBlockedCors && theme === 'photo' && (
              <p className="mt-2 text-[11px] text-center text-stone-500 dark:text-stone-400">
                {lang === 'vi'
                  ? 'Báo gốc chặn xuất ảnh trực tiếp, hệ thống tự giữ nền đỏ tạp chí sắc nét.'
                  : 'Source image restricted cross-origin export; using editorial crimson backdrop.'}
              </p>
            )}
          </div>

          {/* Controls */}
          <div className="md:col-span-6 space-y-4">
            {/* Aspect Ratio & Card Type */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                  {lang === 'vi' ? 'Khổ ảnh mạng xã hội' : 'Aspect Ratio'}
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'story', label: '9:16' },
                      { id: 'portrait', label: '4:5' },
                      { id: 'square', label: '1:1' },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRatio(r.id)}
                      className={`h-9 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                        ratio === r.id
                          ? 'border-[#141413] dark:border-stone-100 bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-950'
                          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                  {lang === 'vi' ? 'Kiểu nội dung' : 'Card Format'}
                </label>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('quote')}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      layoutMode === 'quote'
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {lang === 'vi' ? 'Trích dẫn' : 'Quote'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('briefing')}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      layoutMode === 'briefing'
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {lang === 'vi' ? '3 ý chính' : '3 Bullets'}
                  </button>
                </div>
              </div>
            </div>

            {/* Theme Selector */}
            <div>
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                {lang === 'vi' ? 'Phong cách bìa báo' : 'Editorial Style'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'crimson', labelVi: 'Đêm đỏ', labelEn: 'Crimson' },
                    { id: 'paper', labelVi: 'Báo giấy', labelEn: 'Paper' },
                    { id: 'photo', labelVi: 'Ảnh nền', labelEn: 'Photo' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                      theme === item.id
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'vi' ? item.labelVi : item.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Quote Presets */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
                {lang === 'vi' ? 'Chọn nhanh câu trích dẫn' : 'Quick Quote Presets'}
              </label>
              <div className="flex flex-wrap gap-2">
                {quotePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCustomQuote(preset.text)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      customQuote === preset.text
                        ? 'border-red-700/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Quote Editor */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="quote-card-input"
                  className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400"
                >
                  {lang === 'vi' ? 'Nội dung hiển thị trên ảnh' : 'Quote Text'}
                </label>
                <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                  {customQuote.length}/220
                </span>
              </div>
              <textarea
                id="quote-card-input"
                rows={4}
                maxLength={220}
                value={customQuote}
                onChange={(e) => setCustomQuote(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-red-700/30"
              />
            </div>

            {statusMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <Check className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleNativeShareImage}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Chia sẻ ảnh ngay' : 'Share Image'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 text-sm font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Tải PNG' : 'Save PNG'}</span>
              </button>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'vi'
                  ? 'Chuẩn độ phân giải 1080×1350 (4:5) tối ưu cho Facebook, Zalo, Threads & Instagram.'
                  : 'High-resolution 1080×1350 (4:5) optimized for Facebook, Zalo, Threads & Instagram.'}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
