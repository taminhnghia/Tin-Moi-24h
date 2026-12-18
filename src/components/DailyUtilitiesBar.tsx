import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Cloud,
  CloudRain,
  Droplets,
  Fuel,
  Headphones,
  Sun,
  TrendingDown,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import { Lang } from '../types';
import { formatVietnamSolarAndLunar, getVietnameseLunarDate } from '../lib/vietnameseLunar';

interface DailyUtilitiesPayload {
  city: { id: string; nameVi: string; nameEn: string };
  cities: { id: string; nameVi: string; nameEn: string }[];
  weather: { tempC: number; humidity: number; weatherCode: number; windKmh: number } | null;
  aqi?: { usAqi: number; pm25: number } | null;
  fuel?: {
    ron95Vnd: number;
    e5Ron92Vnd: number;
    dieselVnd: number;
    region2DeltaVnd: number;
    source: string;
    updatedAt: string;
  } | null;
  fx: { usdVnd: number; eurVnd: number; updatedAt: string } | null;
  vnIndex?: {
    value: number;
    change: number;
    changePercent: number;
    updatedAt: string;
  } | null;
  gold?: {
    usdPerOz: number;
    vndPerTaelMil: number | null;
    updatedAt: string;
  } | null;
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

function describeAqi(usAqi: number, lang: Lang): { label: string; advice: string; colorClass: string } {
  if (usAqi <= 50) {
    return {
      label: lang === 'vi' ? 'Tốt' : 'Good',
      advice:
        lang === 'vi'
          ? 'Không khí trong lành, lý tưởng cho hoạt động ngoài trời.'
          : 'Clean air, ideal for outdoor activities.',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (usAqi <= 100) {
    return {
      label: lang === 'vi' ? 'TB' : 'Moderate',
      advice:
        lang === 'vi'
          ? 'Chất lượng không khí chấp nhận được; nhóm nhạy cảm nên hạn chế vận động mạnh ngoài trời.'
          : 'Acceptable air quality; sensitive groups should moderate intense outdoor exertion.',
      colorClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  if (usAqi <= 150) {
    return {
      label: lang === 'vi' ? 'Kém' : 'Sensitive',
      advice:
        lang === 'vi'
          ? 'Nên đeo khẩu trang lọc bụi mịn PM2.5 khi di chuyển ngoài đường.'
          : 'Consider wearing a PM2.5 mask while commuting outdoors.',
      colorClass: 'text-orange-700 dark:text-orange-400',
    };
  }
  return {
    label: lang === 'vi' ? 'Xấu' : 'Unhealthy',
    advice:
      lang === 'vi'
        ? 'Bụi mịn ở mức cao — hạn chế hoạt động ngoài trời và bật máy lọc không khí.'
        : 'Elevated fine particulate levels — limit outdoor exposure.',
    colorClass: 'text-[#B91C1C] dark:text-[#F87171]',
  };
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
  const [showDetailModal, setShowDetailModal] = useState(false);

  const dateInfo = useMemo(() => formatVietnamSolarAndLunar(new Date(), lang), [lang]);
  const lunarRaw = useMemo(() => getVietnameseLunarDate(new Date()), []);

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

  useEffect(() => {
    if (!showDetailModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDetailModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDetailModal]);

  const handleCityChange = (nextCity: string) => {
    setCityId(nextCity);
    try {
      localStorage.setItem('tm24_city', nextCity);
    } catch {
      // Ignore
    }
  };

  const cities = data?.cities && data.cities.length > 0 ? data.cities : DEFAULT_CITIES;
  const activeCityObj = cities.find((c) => c.id === cityId) || cities[0];
  const weatherMeta = data?.weather ? describeWeatherCode(data.weather.weatherCode, lang) : null;
  const aqi = data?.aqi ?? null;
  const aqiMeta = aqi ? describeAqi(aqi.usAqi, lang) : null;
  const fuel = data?.fuel ?? null;
  const vnIndex = data?.vnIndex ?? null;
  const gold = data?.gold ?? null;
  const vnUp = (vnIndex?.change ?? 0) >= 0;

  const isLunarMilestone = lunarRaw.day === 1 || lunarRaw.day === 15;

  const detailModal =
    showDetailModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[88] flex items-end sm:items-center justify-center bg-stone-950/70 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'vi' ? 'Bảng Tiện ích Đời sống Việt Nam' : 'Vietnam Daily Life Dashboard'}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowDetailModal(false);
            }}
          >
            <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl">
              <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C] dark:text-[#F87171]">
                    {lang === 'vi' ? 'Tiện ích Đời sống Việt Nam' : 'Vietnam Daily Utilities'}
                  </p>
                  <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
                    {dateInfo.solarLabel}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailModal(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* 1. Vietnamese Solar & Lunar Calendar */}
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      <Calendar className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Lịch Âm Dương hôm nay' : 'Solar & Lunar Calendar'}</span>
                    </div>
                    <p className="font-serif text-base font-semibold text-stone-950 dark:text-stone-50">
                      {dateInfo.lunarLabel}
                    </p>
                    {isLunarMilestone && (
                      <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                        {lunarRaw.day === 1
                          ? lang === 'vi'
                            ? 'Hôm nay là ngày Mùng 1 đầu tháng Âm lịch'
                            : 'Today is the 1st day of the Lunar month'
                          : lang === 'vi'
                            ? 'Hôm nay là ngày Rằm Âm lịch'
                            : 'Today is the Full Moon (15th) of the Lunar month'}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 px-3 py-2 rounded-xl bg-[#F4F1EA] dark:bg-stone-800/80 border border-stone-200/80 dark:border-stone-700">
                    <div className="font-mono text-2xl font-bold text-[#B91C1C] dark:text-[#F87171] leading-none">
                      {lunarRaw.day}/{lunarRaw.month}
                    </div>
                    <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                      {lunarRaw.canChiYear}
                    </div>
                  </div>
                </div>

                {/* 2. Weather & Air Quality (AQI + PM2.5) */}
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      <Wind className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                      <span>
                        {lang === 'vi' ? 'Thời tiết & Chất lượng không khí (AQI)' : 'Weather & Air Quality (AQI)'}
                      </span>
                    </div>
                    <select
                      aria-label="City"
                      value={cityId}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className="text-xs font-semibold text-stone-800 dark:text-stone-100 bg-stone-100 dark:bg-stone-800 rounded-lg px-2.5 py-1 focus:outline-none"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'vi' ? c.nameVi : c.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {lang === 'vi' ? activeCityObj?.nameVi : activeCityObj?.nameEn}
                      </p>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-mono text-2xl font-bold text-stone-950 dark:text-stone-50">
                          {data?.weather ? `${data.weather.tempC}°C` : '--'}
                        </span>
                        <span className="text-xs text-stone-600 dark:text-stone-300">
                          {weatherMeta?.label || ''}
                        </span>
                      </div>
                      {data?.weather && (
                        <div className="mt-1.5 flex items-center gap-3 text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                          <span className="inline-flex items-center gap-1">
                            <Droplets className="w-3 h-3" />
                            {data.weather.humidity}%
                          </span>
                          <span>{data.weather.windKmh} km/h</span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {lang === 'vi' ? 'Chỉ số không khí US AQI' : 'US Air Quality Index'}
                      </p>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className={`font-mono text-2xl font-bold ${aqiMeta?.colorClass || 'text-stone-900 dark:text-stone-100'}`}>
                          {aqi ? aqi.usAqi : '--'}
                        </span>
                        <span className={`text-xs font-semibold ${aqiMeta?.colorClass || ''}`}>
                          {aqiMeta?.label || ''}
                        </span>
                      </div>
                      {aqi && (
                        <p className="mt-1.5 text-[11px] font-mono text-stone-500 dark:text-stone-400">
                          PM2.5: <strong className="text-stone-800 dark:text-stone-200">{aqi.pm25}</strong> µg/m³
                        </p>
                      )}
                    </div>
                  </div>

                  {aqiMeta && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                      {aqiMeta.advice}
                    </p>
                  )}
                </div>

                {/* 3. Vietnam Retail Fuel Prices (RON95-III, E5 RON92, Diesel) */}
                {fuel && (
                  <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        <Fuel className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                        <span>{lang === 'vi' ? 'Giá bán lẻ Xăng dầu Việt Nam' : 'Vietnam Retail Fuel Prices'}</span>
                      </div>
                      <span className="text-[10px] text-stone-400">{fuel.source}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                        <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">RON95-III</p>
                        <p className="mt-1 font-mono text-sm sm:text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          {fuel.ron95Vnd.toLocaleString('vi-VN')}₫
                        </p>
                        <p className="text-[10px] text-stone-400 font-mono">
                          V2: {(fuel.ron95Vnd + fuel.region2DeltaVnd).toLocaleString('vi-VN')}₫
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                        <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">E5 RON92</p>
                        <p className="mt-1 font-mono text-sm sm:text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          {fuel.e5Ron92Vnd.toLocaleString('vi-VN')}₫
                        </p>
                        <p className="text-[10px] text-stone-400 font-mono">
                          V2: {(fuel.e5Ron92Vnd + fuel.region2DeltaVnd).toLocaleString('vi-VN')}₫
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                        <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">Diesel DO</p>
                        <p className="mt-1 font-mono text-sm sm:text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          {fuel.dieselVnd.toLocaleString('vi-VN')}₫
                        </p>
                        <p className="text-[10px] text-stone-400 font-mono">
                          V2: {(fuel.dieselVnd + fuel.region2DeltaVnd).toLocaleString('vi-VN')}₫
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Financial Markets (VN-Index, Gold, FX) */}
                {(vnIndex || gold || data?.fx) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {vnIndex && (
                      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3">
                        <p className="text-[11px] font-semibold text-stone-500">HOSE VN-Index</p>
                        <p className="mt-1 font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          {vnIndex.value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                        <p className={`text-xs font-mono font-semibold ${vnUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'}`}>
                          {vnUp ? '+' : ''}{vnIndex.change.toFixed(2)} ({vnUp ? '+' : ''}{vnIndex.changePercent.toFixed(2)}%)
                        </p>
                      </div>
                    )}
                    {gold && (
                      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3">
                        <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-400">
                          {lang === 'vi' ? 'Vàng thế giới XAU' : 'Gold Spot XAU'}
                        </p>
                        <p className="mt-1 font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          ${Math.round(gold.usdPerOz).toLocaleString('en-US')}/oz
                        </p>
                        {gold.vndPerTaelMil && (
                          <p className="text-xs font-mono text-stone-500">~{gold.vndPerTaelMil.toFixed(2)} tr/lượng</p>
                        )}
                      </div>
                    )}
                    {data?.fx && (
                      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3">
                        <p className="text-[11px] font-semibold text-stone-500">
                          {lang === 'vi' ? 'Tỷ giá tham khảo' : 'FX Rates'}
                        </p>
                        <p className="mt-1 font-mono text-sm font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          USD {data.fx.usdVnd.toLocaleString('vi-VN')}₫
                        </p>
                        <p className="text-xs font-mono text-stone-500 tabular-nums">
                          EUR {data.fx.eurVnd.toLocaleString('vi-VN')}₫
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="border-b border-stone-200/90 dark:border-stone-800/80 bg-[#F4F1EA] dark:bg-[#13110F]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-nowrap items-center justify-between gap-3 overflow-x-auto no-scrollbar text-[11px] sm:text-xs text-stone-600 dark:text-stone-300">
        {/* Left: Solar + Lunar · Weather + AQI · Fuel RON95 · Live VN-Index · Gold · USD */}
        <div className="flex flex-nowrap items-center gap-x-2.5 sm:gap-x-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowDetailModal(true)}
            title={lang === 'vi' ? 'Xem chi tiết Lịch Âm, AQI & Giá xăng dầu' : 'Open Daily Utilities Dashboard'}
            className="inline-flex items-center gap-1.5 text-left hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors whitespace-nowrap"
          >
            <span className="font-medium text-stone-800 dark:text-stone-100">{dateInfo.solarLabel}</span>
            <span aria-hidden="true" className="hidden sm:inline text-stone-400">·</span>
            <span className="hidden sm:inline text-stone-600 dark:text-stone-400">
              {dateInfo.lunarLabel}
            </span>
          </button>

          <span aria-hidden="true" className="text-stone-400">·</span>

          {/* City Selector + Live Temperature + Live AQI */}
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <select
              aria-label={lang === 'vi' ? 'Chọn thành phố xem thời tiết & AQI' : 'Select city for weather & AQI'}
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
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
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
                onClick={() => setShowDetailModal(true)}
                title={`US AQI ${aqi.usAqi} (${aqiMeta.label}) · PM2.5: ${aqi.pm25} µg/m³`}
                className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums hover:underline ${aqiMeta.colorClass}`}
              >
                <span>AQI {aqi.usAqi}</span>
                <span className="hidden xl:inline font-sans font-medium opacity-85">({aqiMeta.label})</span>
              </button>
            )}
          </div>

          {/* Vietnam Retail Fuel RON95-III */}
          {fuel && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
                title={`RON95-III: ${fuel.ron95Vnd.toLocaleString('vi-VN')}₫ · E5 RON92: ${fuel.e5Ron92Vnd.toLocaleString('vi-VN')}₫ · DO: ${fuel.dieselVnd.toLocaleString('vi-VN')}₫`}
                className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100"
              >
                <Fuel className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                <span className="font-sans font-semibold text-stone-700 dark:text-stone-300">RON95</span>
                <strong className="text-stone-900 dark:text-stone-100">
                  {fuel.ron95Vnd.toLocaleString('vi-VN')}₫
                </strong>
              </button>
            </>
          )}

          {/* Live HOSE VN-Index */}
          {vnIndex && (
            <>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
                title={`HOSE VN-Index: ${vnIndex.value.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${vnUp ? '+' : ''}${vnIndex.change.toFixed(2)} / ${vnUp ? '+' : ''}${vnIndex.changePercent.toFixed(2)}%)`}
                className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap"
              >
                <span className="font-sans font-semibold text-stone-700 dark:text-stone-300">VN-Index</span>
                <strong className="text-stone-900 dark:text-stone-100">
                  {vnIndex.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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

          {/* Live Gold (XAU Spot + Estimated VND/tael) */}
          {gold && (
            <>
              <span aria-hidden="true" className="hidden md:inline text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
                title={
                  lang === 'vi'
                    ? `Vàng thế giới XAU: $${gold.usdPerOz.toLocaleString('en-US')}/oz${gold.vndPerTaelMil ? ` (~${gold.vndPerTaelMil} triệu VND/lượng quy đổi)` : ''}`
                    : `Gold Spot XAU: $${gold.usdPerOz.toLocaleString('en-US')}/oz`
                }
                className="hidden md:inline-flex items-center gap-1 font-mono tabular-nums text-[11px] whitespace-nowrap text-stone-600 dark:text-stone-400"
              >
                <span className="font-sans font-semibold text-amber-800 dark:text-amber-400">
                  {lang === 'vi' ? 'Vàng' : 'Gold'}
                </span>
                <strong className="text-stone-900 dark:text-stone-100">
                  {lang === 'vi' && gold.vndPerTaelMil
                    ? `~${gold.vndPerTaelMil.toFixed(1)}tr`
                    : `$${Math.round(gold.usdPerOz).toLocaleString('en-US')}`}
                </strong>
              </button>
            </>
          )}

          {/* Live USD */}
          {data?.fx && (
            <>
              <span aria-hidden="true" className="hidden xl:inline text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
                className="hidden xl:inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-stone-600 dark:text-stone-400 whitespace-nowrap"
              >
                <span>
                  USD <strong className="text-stone-800 dark:text-stone-200">{data.fx.usdVnd.toLocaleString('vi-VN')}₫</strong>
                </span>
              </button>
            </>
          )}
        </div>

        {/* Right: 60-Second Daily Audio/Visual Briefing Trigger */}
        {briefingCount > 0 && (
          <button
            type="button"
            onClick={onOpenBriefing}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:text-[#991B1B] dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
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
      {detailModal}
    </div>
  );
};
