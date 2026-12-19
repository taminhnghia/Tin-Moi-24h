import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  Moon,
  Send,
  Sun,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle } from '../types';
import { MyFeedPreferences } from '../lib/readerPreferences';
import {
  DailyDigestSettings,
  pickPersonalizedDigestStories,
} from '../lib/dailyDigest';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';

interface DailyDigestModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  articles: NewsArticle[];
  prefs: MyFeedPreferences;
  utilities: DailyUtilitiesPayload | null;
  settings: DailyDigestSettings;
  onChangeSettings: (next: DailyDigestSettings) => void;
  onSendTestDigest: (edition: 'morning' | 'evening', stories: NewsArticle[]) => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export const DailyDigestModal: React.FC<DailyDigestModalProps> = ({
  open,
  onClose,
  lang,
  articles,
  prefs,
  utilities,
  settings,
  onChangeSettings,
  onSendTestDigest,
  onOpenArticle,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const digestStories = useMemo(
    () => pickPersonalizedDigestStories(articles, prefs, 5),
    [articles, prefs]
  );

  const isMorningNow = new Date().getHours() < 15;
  const activeEdition: 'morning' | 'evening' = isMorningNow ? 'morning' : 'evening';

  if (!open) return null;

  const vnUp = (utilities?.vnIndex?.change ?? 0) >= 0;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={lang === 'vi' ? 'Đóng bản tin' : 'Close digest'}
        onClick={onClose}
        className="absolute inset-0 bg-stone-950/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FDFCFA] dark:bg-[#141210] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-[#FDFCFA]/95 dark:bg-[#141210]/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isMorningNow ? (
              <Sun className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
            )}
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi'
                ? 'Bản tin cá nhân hóa 7h & 21h'
                : 'Daily Morning & Evening Digest'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Market & Weather Snapshot */}
          {utilities && (
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F4F1EA]/70 dark:bg-stone-900/60 px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
              {utilities.weather && (
                <span className="font-medium text-stone-800 dark:text-stone-100">
                  {lang === 'vi' ? utilities.city.nameVi : utilities.city.nameEn}:{' '}
                  <strong className="font-mono">{utilities.weather.tempC}°C</strong>
                  {utilities.aqi ? ` · AQI ${utilities.aqi.usAqi}` : ''}
                </span>
              )}
              {utilities.vnIndex && (
                <span className="inline-flex items-center gap-1 font-mono text-stone-800 dark:text-stone-100">
                  <span className="font-sans text-stone-500 dark:text-stone-400">VN-Index</span>
                  <strong>{utilities.vnIndex.value.toFixed(1)}</strong>
                  <span
                    className={`inline-flex items-center gap-0.5 font-semibold ${
                      vnUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'
                    }`}
                  >
                    {vnUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {vnUp ? '+' : ''}
                    {utilities.vnIndex.changePercent.toFixed(2)}%
                  </span>
                </span>
              )}
              {utilities.gold && (utilities.gold.sjcSellMil || utilities.gold.vndPerTaelMil) && (
                <span className="font-mono text-stone-800 dark:text-stone-100">
                  <span className="font-sans text-stone-500 dark:text-stone-400">
                    {lang === 'vi' ? 'Vàng SJC ' : 'SJC Gold '}
                  </span>
                  <strong>{(utilities.gold.sjcSellMil || utilities.gold.vndPerTaelMil)!.toFixed(1)}tr</strong>
                </span>
              )}
            </div>
          )}

          {/* Schedule Controls */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {lang === 'vi'
                    ? 'Tự động nhắc bản tin qua thông báo đẩy'
                    : 'Auto-send digest via push notification'}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {lang === 'vi'
                    ? 'Tổng hợp 5 tin quan trọng nhất đúng theo chủ đề bạn theo dõi.'
                    : 'Curates the top 5 stories matching your followed topics.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({ ...settings, enabled: !settings.enabled })
                }
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.enabled
                    ? 'bg-[#B91C1C] text-white'
                    : 'border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {settings.enabled
                  ? lang === 'vi'
                    ? 'Đang bật'
                    : 'Enabled'
                  : lang === 'vi'
                    ? 'Bật ngay'
                    : 'Enable'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 dark:border-stone-800 px-3 py-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-800 dark:text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.morningEnabled}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, morningEnabled: e.target.checked })
                    }
                    className="accent-[#B91C1C]"
                  />
                  <span>{lang === 'vi' ? 'Bản tin sáng' : 'Morning edition'}</span>
                </label>
                <input
                  type="time"
                  value={settings.morningTime}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, morningTime: e.target.value })
                  }
                  className="bg-transparent font-mono text-xs text-stone-900 dark:text-stone-100 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 dark:border-stone-800 px-3 py-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-800 dark:text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.eveningEnabled}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, eveningEnabled: e.target.checked })
                    }
                    className="accent-[#B91C1C]"
                  />
                  <span>{lang === 'vi' ? 'Tổng kết tối' : 'Evening edition'}</span>
                </label>
                <input
                  type="time"
                  value={settings.eveningTime}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, eveningTime: e.target.value })
                  }
                  className="bg-transparent font-mono text-xs text-stone-900 dark:text-stone-100 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Personalized 5-Story Edition Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                {lang === 'vi'
                  ? `Số ${isMorningNow ? 'Sáng' : 'Tối'} hôm nay · 5 tin dành riêng cho bạn`
                  : `Today's ${isMorningNow ? 'Morning' : 'Evening'} Edition · Top 5 for you`}
              </h3>
              <button
                type="button"
                onClick={() => onSendTestDigest(activeEdition, digestStories)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Gửi thử thông báo' : 'Send test alert'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
              {digestStories.map((art, i) => {
                const cat = CATEGORIES.find((c) => c.id === art.category);
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenArticle(art);
                    }}
                    className="w-full px-4 py-3 text-left flex items-start gap-3 hover:bg-[#FAF8F4] dark:hover:bg-stone-800/60 transition-colors"
                  >
                    <span className="font-mono text-xs font-bold text-[#B91C1C] dark:text-[#F87171] mt-0.5 tabular-nums shrink-0">
                      0{i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-sm font-semibold text-stone-950 dark:text-stone-50 leading-snug line-clamp-2">
                        {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                        {lang === 'vi' ? cat?.labelVi || art.category : cat?.labelEn || art.category}{' '}
                        · {art.sourceName}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="flex items-start gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
            <BellRing className="w-3.5 h-3.5 shrink-0 mt-0.5 text-stone-400" />
            <span>
              {lang === 'vi'
                ? 'Khi ứng dụng hoặc tab trình duyệt mở trong khung giờ 7h / 21h, TinMới24 sẽ tự động gửi thông báo điểm tin đúng 1 lần mỗi buổi.'
                : 'When the app or tab is open during your scheduled window, TinMới24 sends one concise digest notification per edition.'}
            </span>
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
};
