import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Calculator,
  Cloud,
  CloudRain,
  Fuel,
  Headphones,
  Sun,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { Lang } from '../types';
import { formatVietnamSolarAndLunar } from '../lib/vietnameseLunar';
import type { DailyUtilitiesPayload, HubTab } from './DailyLifeHubModal';

const DailyLifeHubModal = lazy(() =>
  import('./DailyLifeHubModal').then((m) => ({ default: m.DailyLifeHubModal }))
);

const DEFAULT_CITIES = [
  { id: 'hcm', nameVi: 'TP.HCM', nameEn: 'Ho Chi Minh City' },
  { id: 'hanoi', nameVi: 'Hà Nội', nameEn: 'Hanoi' },
  { id: 'danang', nameVi: 'Đà Nẵng', nameEn: 'Da Nang' },
  { id: 'haiphong', nameVi: 'Hải Phòng', nameEn: 'Hai Phong' },
  { id: 'cantho', nameVi: 'Cần Thơ', nameEn: 'Can Tho' },
  { id: 'nhatrang', nameVi: 'Nha Trang', nameEn: 'Nha Trang' },
];

function describeWeatherCode(code: number, lang: Lang): { label: string; kind: 'sun' | 'cloud' | 'rain' } {
  if (code === 0 || code === 1) return { label: lang === 'vi' ? 'Trời quang' : 'Clear', kind: 'sun' };
  if (code === 2 || code === 3 || code === 45 || code === 48) return { label: lang === 'vi' ? 'Nhiều mây' : 'Cloudy', kind: 'cloud' };
  return { label: lang === 'vi' ? 'Có mưa' : 'Rain', kind: 'rain' };
}

function describeAqi(usAqi: number, lang: Lang): { label: string; colorClass: string } {
  if (usAqi <= 50) return { label: lang === 'vi' ? 'Tốt' : 'Good', colorClass: 'text-emerald-700 dark:text-emerald-400' };
  if (usAqi <= 100) return { label: lang === 'vi' ? 'TB' : 'Moderate', colorClass: 'text-amber-700 dark:text-amber-400' };
  if (usAqi <= 150) return { label: lang === 'vi' ? 'Kém' : 'Sensitive', colorClass: 'text-orange-700 dark:text-orange-400' };
  return { label: lang === 'vi' ? 'Xấu' : 'Unhealthy', colorClass: 'text-[#B91C1C] dark:text-[#F87171]' };
}

interface DailyUtilitiesBarProps {
  lang: Lang;
  briefingCount: number;
  onOpenBriefing: () => void;
  cityId?: string;
  onCityChange?: (nextCity: string) => void;
  externalOpenTab?: HubTab | null;
  onExternalHubClosed?: () => void;
  onDataLoaded?: (payload: DailyUtilitiesPayload) => void;
  onOpenMarketAlerts?: () => void;
  alertHitCount?: number;
}

export const DailyUtilitiesBar: React.FC<DailyUtilitiesBarProps> = ({
  lang,
  briefingCount,
  onOpenBriefing,
  cityId: controlledCityId,
  onCityChange,
  externalOpenTab,
  onExternalHubClosed,
  onDataLoaded,
  onOpenMarketAlerts,
  alertHitCount = 0,
}) => {
  const [internalCityId, setInternalCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('tm24_city') || 'hcm';
    } catch {
      return 'hcm';
    }
  });
  const cityId = controlledCityId || internalCityId;

  const [data, setData] = useState<DailyUtilitiesPayload | null>(null);
  const [hubTab, setHubTab] = useState<HubTab>('market');
  const [showDetailModal, setShowDetailModal] = useState(false);

  const dateInfo = useMemo(() => formatVietnamSolarAndLunar(new Date(), lang), [lang]);

  useEffect(() => {
    if (externalOpenTab) {
      setHubTab(externalOpenTab);
      setShowDetailModal(true);
    }
  }, [externalOpenTab]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/utilities/daily?city=${encodeURIComponent(cityId)}`);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return;
        const json = (await res.json()) as DailyUtilitiesPayload;
        if (active) {
          setData(json);
          onDataLoaded?.(json);
        }
      } catch {
        // Keep clean calendar + briefing strip when offline
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [cityId, onDataLoaded]);

  const handleCityChange = (nextCity: string) => {
    setInternalCityId(nextCity);
    onCityChange?.(nextCity);
    try {
      localStorage.setItem('tm24_city', nextCity);
    } catch {
      // Ignore
    }
  };

  const openHub = (tab: HubTab) => {
    setHubTab(tab);
    setShowDetailModal(true);
  };

  const closeHub = () => {
    setShowDetailModal(false);
    onExternalHubClosed?.();
  };

  const cities = data?.cities && data.cities.length > 0 ? data.cities : DEFAULT_CITIES;
  const weatherMeta = data?.weather ? describeWeatherCode(data.weather.weatherCode, lang) : null;
  const aqi = data?.aqi ?? null;
  const aqiMeta = aqi ? describeAqi(aqi.usAqi, lang) : null;
  const fuel = data?.fuel ?? null;
  const vnIndex = data?.vnIndex ?? null;
  const gold = data?.gold ?? null;
  const vnUp = (vnIndex?.change ?? 0) >= 0;

  return (
    <div className="border-b border-stone-200/90 dark:border-stone-800/80 bg-[#F4F1EA] dark:bg-[#13110F]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1 flex flex-nowrap items-center justify-between gap-2 overflow-x-auto no-scrollbar text-[11px] text-stone-600 dark:text-stone-300">
        {/* Left: Compact Solar/Lunar · Weather + AQI · Fuel · VN-Index · Gold · Football · Tools */}
        <div className="flex flex-nowrap items-center gap-x-2 sm:gap-x-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openHub('weather')}
            title={lang === 'vi' ? 'Xem Lịch Vạn Niên, Thời tiết 7 ngày & AQI' : 'Open Weather & Lunar Calendar'}
            className="inline-flex items-center gap-1.5 text-left hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors whitespace-nowrap"
          >
            <span className="font-medium text-stone-800 dark:text-stone-100">{dateInfo.solarLabel}</span>
            <span aria-hidden="true" className="hidden xl:inline text-stone-400">·</span>
            <span className="hidden xl:inline text-stone-600 dark:text-stone-400">{dateInfo.lunarLabel}</span>
          </button>

          <span aria-hidden="true" className="text-stone-400">·</span>

          {/* City Selector + Live Temperature + Live AQI */}
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <select
              aria-label={lang === 'vi' ? 'Chọn thành phố xem thời tiết & AQI' : 'Select city for weather & AQI'}
              value={cityId}
              onChange={(e) => handleCityChange(e.target.value)}
              className="bg-transparent text-[11px] font-medium text-stone-800 dark:text-stone-100 focus:outline-none cursor-pointer pr-0.5"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                  {lang === 'vi' ? c.nameVi : c.nameEn}
                </option>
              ))}
            </select>
            {data?.weather && weatherMeta && (
              <button
                type="button"
                onClick={() => openHub('weather')}
                className="inline-flex items-center gap-1 tabular-nums text-stone-700 dark:text-stone-200 hover:opacity-80"
              >
                {weatherMeta.kind === 'sun' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                ) : weatherMeta.kind === 'rain' ? (
                  <CloudRain className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                )}
                <strong className="font-mono font-medium">{data.weather.tempC}°C</strong>
              </button>
            )}
            {aqi && aqiMeta && (
              <button
                type="button"
                onClick={() => openHub('weather')}
                title={`US AQI ${aqi.usAqi} (${aqiMeta.label}) · PM2.5: ${aqi.pm25} µg/m³`}
                className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums hover:underline ${aqiMeta.colorClass}`}
              >
                <span>AQI {aqi.usAqi}</span>
              </button>
            )}
          </div>

          {/* Vietnam Retail Fuel RON95-III (wide screens only to prevent clipping) */}
          {fuel && (
            <>
              <span aria-hidden="true" className="hidden 2xl:inline text-stone-400">·</span>
              <button
                type="button"
                onClick={() => openHub('weather')}
                className="hidden 2xl:inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100"
              >
                <Fuel className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                <span className="font-sans font-semibold text-stone-700 dark:text-stone-300">RON95</span>
                <strong className="text-stone-900 dark:text-stone-100">{fuel.ron95Vnd.toLocaleString('vi-VN')}₫</strong>
              </button>
            </>
          )}

          {/* Live HOSE VN-Index */}
          {vnIndex && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <button
                type="button"
                onClick={() => openHub('market')}
                className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap"
              >
                <span className="font-sans font-semibold text-stone-700 dark:text-stone-300">VN-Index</span>
                <strong className="text-stone-900 dark:text-stone-100">
                  {vnIndex.value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </strong>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${
                    vnUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {vnUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  <span>
                    {vnUp ? '+' : ''}
                    {vnIndex.changePercent.toFixed(2)}%
                  </span>
                </span>
              </button>
            </>
          )}

          {/* Live Gold SJC / XAU */}
          {gold && (
            <>
              <span aria-hidden="true" className="hidden md:inline text-stone-400">·</span>
              <button
                type="button"
                onClick={() => openHub('market')}
                className="hidden md:inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100"
              >
                <span className="font-sans font-semibold text-amber-800 dark:text-amber-400">
                  {lang === 'vi' ? 'Vàng' : 'Gold'}
                </span>
                <strong className="text-stone-900 dark:text-stone-100">
                  {lang === 'vi' && (gold.sjcSellMil || gold.vndPerTaelMil)
                    ? `${(gold.sjcSellMil || gold.vndPerTaelMil)!.toFixed(1)}tr`
                    : `$${Math.round(gold.usdPerOz).toLocaleString('en-US')}`}
                </strong>
              </button>
            </>
          )}

          {/* Quick Jump: Football & Calculators */}
          <span aria-hidden="true" className="text-stone-400">·</span>
          <button
            type="button"
            onClick={() => openHub('football')}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-700 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171] whitespace-nowrap"
          >
            <Trophy className="w-3 h-3 text-amber-700 dark:text-amber-400" />
            <span>{lang === 'vi' ? 'Bóng đá' : 'Football'}</span>
          </button>

          <span aria-hidden="true" className="text-stone-400">·</span>
          <button
            type="button"
            onClick={() => openHub('tools')}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-700 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171] whitespace-nowrap"
          >
            <Calculator className="w-3 h-3 text-stone-600 dark:text-stone-400" />
            <span className="xl:hidden">{lang === 'vi' ? 'Công cụ' : 'Tools'}</span>
            <span className="hidden xl:inline">{lang === 'vi' ? 'Tính lương · Phạt' : 'Calculators'}</span>
          </button>
        </div>

        {/* Right: Threshold Alerts + 60-Second Daily Briefing */}
        <div className="inline-flex items-center gap-2.5 shrink-0">
          {onOpenMarketAlerts && (
            <button
              type="button"
              onClick={onOpenMarketAlerts}
              title={
                lang === 'vi'
                  ? 'Cảnh báo giá Vàng, Xăng, Tỷ giá, AQI & VN-Index'
                  : 'Threshold alerts for Gold, Fuel, FX, AQI & VN-Index'
              }
              className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                alertHitCount > 0
                  ? 'text-[#B91C1C] dark:text-[#F87171] font-semibold'
                  : 'text-stone-600 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              {alertHitCount > 0 ? (
                <span className="font-mono tabular-nums">{alertHitCount}</span>
              ) : (
                <span className="hidden lg:inline">{lang === 'vi' ? 'Cảnh báo' : 'Alerts'}</span>
              )}
            </button>
          )}
          {briefingCount > 0 && (
            <button
              type="button"
              onClick={onOpenBriefing}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:text-[#991B1B] dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>
                {lang === 'vi' ? `Bản tin 60s (${briefingCount})` : `60s (${briefingCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {showDetailModal && (
        <Suspense fallback={null}>
          <DailyLifeHubModal
            open={showDetailModal}
            initialTab={hubTab}
            onClose={closeHub}
            lang={lang}
            cityId={cityId}
            cities={cities}
            onCityChange={handleCityChange}
            data={data}
          />
        </Suspense>
      )}
    </div>
  );
};
