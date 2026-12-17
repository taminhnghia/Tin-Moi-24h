import React, { useEffect, useMemo, useState } from 'react';
import { Cloud, CloudRain, Headphones, Sun } from 'lucide-react';
import { Lang } from '../types';
import { formatVietnamSolarAndLunar } from '../lib/vietnameseLunar';

interface DailyUtilitiesPayload {
  city: { id: string; nameVi: string; nameEn: string };
  cities: { id: string; nameVi: string; nameEn: string }[];
  weather: { tempC: number; humidity: number; weatherCode: number; windKmh: number } | null;
  fx: { usdVnd: number; eurVnd: number; updatedAt: string } | null;
}

const DEFAULT_CITIES = [
  { id: 'hcm', nameVi: 'TP.HCM', nameEn: 'Ho Chi Minh City' },
  { id: 'hanoi', nameVi: 'Hà Nội', nameEn: 'Hanoi' },
  { id: 'danang', nameVi: 'Đà Nẵng', nameEn: 'Da Nang' },
  { id: 'haiphong', nameVi: 'Hải Phòng', nameEn: 'Hai Phong' },
  { id: 'cantho', nameVi: 'Cần Thơ', nameEn: 'Can Tho' },
  { id: 'nhatrang', nameVi: 'Nha Trang', nameEn: 'Nha Trang' },
];

function describeWeatherCode(code: number, lang: Lang): { label: string; kind: 'sun' | 'cloud' | 'rain' } {
  if (code === 0 || code === 1) {
    return { label: lang === 'vi' ? 'Trời quang' : 'Clear', kind: 'sun' };
  }
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return { label: lang === 'vi' ? 'Nhiều mây' : 'Cloudy', kind: 'cloud' };
  }
  return { label: lang === 'vi' ? 'Có mưa' : 'Rain', kind: 'rain' };
}

interface DailyUtilitiesBarProps {
  lang: Lang;
  briefingCount: number;
  onOpenBriefing: () => void;
}

export const DailyUtilitiesBar: React.FC<DailyUtilitiesBarProps> = ({
  lang,
  briefingCount,
  onOpenBriefing,
}) => {
  const [cityId, setCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('tm24_city') || 'hcm';
    } catch {
      return 'hcm';
    }
  });
  const [data, setData] = useState<DailyUtilitiesPayload | null>(null);

  const dateInfo = useMemo(() => formatVietnamSolarAndLunar(new Date(), lang), [lang]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/utilities/daily?city=${encodeURIComponent(cityId)}`);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return;
        const json = (await res.json()) as DailyUtilitiesPayload;
        if (active) setData(json);
      } catch {
        // Keep clean calendar + briefing strip when offline
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [cityId]);

  const handleCityChange = (nextCity: string) => {
    setCityId(nextCity);
    try {
      localStorage.setItem('tm24_city', nextCity);
    } catch {
      // Ignore
    }
  };

  const cities = data?.cities && data.cities.length > 0 ? data.cities : DEFAULT_CITIES;
  const weatherMeta = data?.weather ? describeWeatherCode(data.weather.weatherCode, lang) : null;

  return (
    <div className="border-b border-stone-200 dark:border-stone-800 bg-[#F4F1EA] dark:bg-stone-900/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 sm:py-2 flex flex-nowrap items-center justify-between gap-4 overflow-x-auto no-scrollbar text-[11px] sm:text-xs text-stone-600 dark:text-stone-300">
        {/* Left: Solar + Vietnamese Lunar Date · Live Weather · Live USD/EUR FX */}
        <div className="flex flex-nowrap items-center gap-x-2.5 sm:gap-x-3 shrink-0">
          <span className="font-medium text-stone-800 dark:text-stone-100 whitespace-nowrap">
            {dateInfo.solarLabel}
          </span>
          <span aria-hidden="true" className="text-stone-400">·</span>
          <span className="text-stone-600 dark:text-stone-400 whitespace-nowrap">
            {dateInfo.lunarLabel}
          </span>

          <span aria-hidden="true" className="text-stone-400">·</span>

          {/* City Selector + Live Temperature */}
          <div className="inline-flex items-center gap-1 whitespace-nowrap">
            <select
              aria-label={lang === 'vi' ? 'Chọn thành phố xem thời tiết' : 'Select city for weather'}
              value={cityId}
              onChange={(e) => handleCityChange(e.target.value)}
              className="bg-transparent text-[11px] sm:text-xs font-medium text-stone-800 dark:text-stone-100 focus:outline-none cursor-pointer pr-0.5"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                  {lang === 'vi' ? c.nameVi : c.nameEn}
                </option>
              ))}
            </select>
            {data?.weather && weatherMeta && (
              <span className="inline-flex items-center gap-1 tabular-nums text-stone-700 dark:text-stone-200">
                {weatherMeta.kind === 'sun' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                ) : weatherMeta.kind === 'rain' ? (
                  <CloudRain className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                )}
                <strong className="font-mono font-medium">{data.weather.tempC}°C</strong>
                <span className="hidden md:inline text-stone-500 dark:text-stone-400">{weatherMeta.label}</span>
              </span>
            )}
          </div>

          {data?.fx && (
            <>
              <span aria-hidden="true" className="hidden lg:inline text-stone-400">·</span>
              <span className="hidden lg:inline-flex items-center gap-2 font-mono tabular-nums text-[11px] text-stone-600 dark:text-stone-400 whitespace-nowrap">
                <span>
                  USD <strong className="text-stone-800 dark:text-stone-200">{data.fx.usdVnd.toLocaleString('vi-VN')}₫</strong>
                </span>
                <span aria-hidden="true">/</span>
                <span>
                  EUR <strong className="text-stone-800 dark:text-stone-200">{data.fx.eurVnd.toLocaleString('vi-VN')}₫</strong>
                </span>
              </span>
            </>
          )}
        </div>

        {/* Right: 60-Second Daily Audio/Visual Briefing Trigger */}
        {briefingCount > 0 && (
          <button
            type="button"
            onClick={onOpenBriefing}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-red-700 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>
              {lang === 'vi'
                ? `Bản tin 60s (${briefingCount})`
                : `60s Briefing (${briefingCount})`}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
