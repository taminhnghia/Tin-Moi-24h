import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Calculator,
  Calendar,
  Car,
  Cloud,
  CloudRain,
  Coins,
  Droplets,
  Fuel,
  Loader2,
  Search,
  Sun,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import { Lang } from '../types';
import { formatVietnamSolarAndLunar, getVietnameseLunarDate } from '../lib/vietnameseLunar';

export type HubTab = 'market' | 'weather' | 'football' | 'tools';

export interface Weather7DayItem {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  rainProb: number;
}

export interface DailyUtilitiesPayload {
  city: { id: string; nameVi: string; nameEn: string };
  cities: { id: string; nameVi: string; nameEn: string }[];
  weather: {
    tempC: number;
    humidity: number;
    weatherCode: number;
    windKmh: number;
    daily7d?: Weather7DayItem[];
  } | null;
  aqi?: { usAqi: number; pm25: number } | null;
  fuel?: {
    ron95Vnd: number;
    e5Ron92Vnd: number;
    dieselVnd: number;
    region2DeltaVnd: number;
    source: string;
    updatedAt: string;
  } | null;
  fx: {
    usdVnd: number;
    eurVnd: number;
    jpyVnd?: number;
    cnyVnd?: number;
    gbpVnd?: number;
    krwVnd?: number;
    audVnd?: number;
    sgdVnd?: number;
    updatedAt: string;
  } | null;
  vnIndex?: {
    value: number;
    change: number;
    changePercent: number;
    sparkline7d?: number[];
    updatedAt: string;
  } | null;
  gold?: {
    usdPerOz: number;
    vndPerTaelMil: number | null;
    sjcSellMil?: number | null;
    ring9999Mil?: number | null;
    domesticSource?: string;
    updatedAt: string;
  } | null;
  crypto?: {
    btcUsd: number;
    btcChange24h: number;
    ethUsd: number;
    ethChange24h: number;
    updatedAt: string;
  } | null;
}

interface FootballMatchItem {
  id: string;
  leagueId: string;
  leagueName: string;
  date: string;
  statusState: 'pre' | 'in' | 'post';
  statusText: string;
  homeTeam: string;
  homeAbbr: string;
  homeScore: string;
  awayTeam: string;
  awayAbbr: string;
  awayScore: string;
}

interface TrafficFineItem {
  id: string;
  vehicle: 'car' | 'bike';
  titleVi: string;
  fineRange: string;
  points: string;
  keywords: string;
}

// Reference Decree 168/2024/NĐ-CP common Vietnam traffic violations
const TRAFFIC_FINES_168: TrafficFineItem[] = [
  {
    id: 'car-redlight',
    vehicle: 'car',
    titleVi: 'Không chấp hành tín hiệu đèn giao thông (vượt đèn đỏ)',
    fineRange: '18 – 20 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'vuot den do tin hieu giao thong',
  },
  {
    id: 'car-wrongway',
    vehicle: 'car',
    titleVi: 'Đi ngược chiều đường một chiều / đường cấm',
    fineRange: '18 – 20 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'di nguoc chieu duong cam',
  },
  {
    id: 'car-highway-reverse',
    vehicle: 'car',
    titleVi: 'Đi ngược chiều, lùi xe hoặc quay đầu trên cao tốc',
    fineRange: '30 – 40 triệu đồng',
    points: 'Trừ 10 điểm GPLX',
    keywords: 'cao toc lui xe quay dau nguoc chieu',
  },
  {
    id: 'car-alcohol-1',
    vehicle: 'car',
    titleVi: 'Nồng độ cồn mức 1 (chưa vượt 50mg/100ml máu)',
    fineRange: '6 – 8 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'nong do con ruou bia',
  },
  {
    id: 'car-alcohol-3',
    vehicle: 'car',
    titleVi: 'Nồng độ cồn mức cao nhất (> 80mg/100ml máu)',
    fineRange: '30 – 40 triệu đồng',
    points: 'Tước GPLX 22 – 24 tháng',
    keywords: 'nong do con ruou bia kich khung',
  },
  {
    id: 'car-phone',
    vehicle: 'car',
    titleVi: 'Dùng tay cầm và sử dụng điện thoại khi đang lái ô tô',
    fineRange: '4 – 6 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'dien thoai nghe goi cam tay',
  },
  {
    id: 'car-speed-20',
    vehicle: 'car',
    titleVi: 'Chạy quá tốc độ quy định từ 10 – 20 km/h',
    fineRange: '4 – 6 triệu đồng',
    points: 'Trừ 2 điểm GPLX',
    keywords: 'qua toc do ban toc do',
  },
  {
    id: 'car-door',
    vehicle: 'car',
    titleVi: 'Mở cửa xe không bảo đảm an toàn gây tai nạn',
    fineRange: '20 – 22 triệu đồng',
    points: 'Trừ 10 điểm GPLX',
    keywords: 'mo cua xe tai nan',
  },
  {
    id: 'bike-redlight',
    vehicle: 'bike',
    titleVi: 'Xe máy vượt đèn đỏ, không chấp hành hiệu lệnh đèn',
    fineRange: '4 – 6 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'vuot den do xe may',
  },
  {
    id: 'bike-sidewalk',
    vehicle: 'bike',
    titleVi: 'Đi xe máy trên vỉa hè (trừ đi qua vỉa hè vào nhà)',
    fineRange: '4 – 6 triệu đồng',
    points: 'Trừ 2 điểm GPLX',
    keywords: 'via he leo le xe may',
  },
  {
    id: 'bike-wrongway',
    vehicle: 'bike',
    titleVi: 'Đi ngược chiều của đường một chiều / đường cấm',
    fineRange: '4 – 6 triệu đồng',
    points: 'Trừ 2 điểm GPLX',
    keywords: 'di nguoc chieu xe may',
  },
  {
    id: 'bike-alcohol-1',
    vehicle: 'bike',
    titleVi: 'Nồng độ cồn mức 1 khi lái xe máy',
    fineRange: '2 – 3 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'nong do con ruou bia xe may',
  },
  {
    id: 'bike-helmet',
    vehicle: 'bike',
    titleVi: 'Không đội mũ bảo hiểm hoặc cài quai không đúng quy cách',
    fineRange: '400 – 600 nghìn đồng',
    points: 'Không trừ điểm',
    keywords: 'mu bao hiem non bao hiem',
  },
  {
    id: 'bike-phone',
    vehicle: 'bike',
    titleVi: 'Sử dụng điện thoại hoặc ô (dù) khi đang chạy xe máy',
    fineRange: '800 nghìn – 1 triệu đồng',
    points: 'Trừ 4 điểm GPLX',
    keywords: 'dien thoai nghe goi xe may',
  },
];

// Vietnamese 7-bracket Progressive Personal Income Tax (Luật Thuế TNCN)
function calculateVietnamGrossToNet(grossVnd: number, dependents: number, regionMinSalary = 4960000) {
  const bhxhCap = 46800000; // 20 x 2.34tr lương cơ sở
  const bhtnCap = regionMinSalary * 20;
  const bhxh = Math.min(grossVnd, bhxhCap) * 0.08;
  const bhyt = Math.min(grossVnd, bhxhCap) * 0.015;
  const bhtn = Math.min(grossVnd, bhtnCap) * 0.01;
  const totalInsurance = Math.round(bhxh + bhyt + bhtn);

  const personalDeduction = 11000000;
  const dependentDeduction = Math.max(0, dependents) * 4400000;
  const taxableIncome = Math.max(0, grossVnd - totalInsurance - personalDeduction - dependentDeduction);

  const brackets: [number, number][] = [
    [5000000, 0.05],
    [10000000, 0.1],
    [18000000, 0.15],
    [32000000, 0.2],
    [52000000, 0.25],
    [80000000, 0.3],
    [Infinity, 0.35],
  ];

  let pit = 0;
  let prevCap = 0;
  for (const [cap, rate] of brackets) {
    if (taxableIncome <= prevCap) break;
    const chunk = Math.min(taxableIncome, cap) - prevCap;
    pit += chunk * rate;
    prevCap = cap;
  }
  const pitRounded = Math.round(pit);
  const netVnd = Math.max(0, Math.round(grossVnd - totalInsurance - pitRounded));
  return { totalInsurance, bhxh: Math.round(bhxh), bhyt: Math.round(bhyt), bhtn: Math.round(bhtn), taxableIncome, pit: pitRounded, netVnd };
}

function getAuspiciousHours(date: Date): string[] {
  const schedules = [
    ['Tý (23h-1h)', 'Sửu (1h-3h)', 'Mão (5h-7h)', 'Ngọ (11h-13h)', 'Thân (15h-17h)', 'Dậu (17h-19h)'],
    ['Dần (3h-5h)', 'Mão (5h-7h)', 'Tỵ (9h-11h)', 'Thân (15h-17h)', 'Tuất (19h-21h)', 'Hợi (21h-23h)'],
    ['Tý (23h-1h)', 'Sửu (1h-3h)', 'Thìn (7h-9h)', 'Tỵ (9h-11h)', 'Mùi (13h-15h)', 'Tuất (19h-21h)'],
    ['Tý (23h-1h)', 'Dần (3h-5h)', 'Mão (5h-7h)', 'Ngọ (11h-13h)', 'Mùi (13h-15h)', 'Dậu (17h-19h)'],
    ['Dần (3h-5h)', 'Thìn (7h-9h)', 'Tỵ (9h-11h)', 'Thân (15h-17h)', 'Dậu (17h-19h)', 'Hợi (21h-23h)'],
    ['Sửu (1h-3h)', 'Thìn (7h-9h)', 'Ngọ (11h-13h)', 'Mùi (13h-15h)', 'Tuất (19h-21h)', 'Hợi (21h-23h)'],
  ];
  const dayNum = Math.floor(date.getTime() / 86400000);
  return schedules[((dayNum % 6) + 6) % 6];
}

function describeWeatherCode(code: number, lang: Lang): { label: string; kind: 'sun' | 'cloud' | 'rain' } {
  if (code === 0 || code === 1) return { label: lang === 'vi' ? 'Trời quang' : 'Clear', kind: 'sun' };
  if (code === 2 || code === 3 || code === 45 || code === 48) return { label: lang === 'vi' ? 'Nhiều mây' : 'Cloudy', kind: 'cloud' };
  return { label: lang === 'vi' ? 'Có mưa' : 'Rain', kind: 'rain' };
}

function describeAqi(usAqi: number, lang: Lang): { label: string; advice: string; colorClass: string } {
  if (usAqi <= 50) {
    return {
      label: lang === 'vi' ? 'Tốt' : 'Good',
      advice: lang === 'vi' ? 'Không khí trong lành, lý tưởng cho hoạt động ngoài trời.' : 'Clean air, ideal for outdoor activities.',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (usAqi <= 100) {
    return {
      label: lang === 'vi' ? 'Trung bình' : 'Moderate',
      advice: lang === 'vi' ? 'Không khí ở mức chấp nhận được; nhóm nhạy cảm nên hạn chế vận động mạnh ngoài trời.' : 'Acceptable air quality; sensitive groups should moderate outdoor exertion.',
      colorClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  if (usAqi <= 150) {
    return {
      label: lang === 'vi' ? 'Kém' : 'Sensitive',
      advice: lang === 'vi' ? 'Nên đeo khẩu trang lọc bụi mịn PM2.5 khi di chuyển ngoài đường.' : 'Wear a PM2.5 mask while commuting outdoors.',
      colorClass: 'text-orange-700 dark:text-orange-400',
    };
  }
  return {
    label: lang === 'vi' ? 'Xấu' : 'Unhealthy',
    advice: lang === 'vi' ? 'Bụi mịn ở mức cao — hạn chế ra ngoài và bật máy lọc không khí.' : 'Elevated PM2.5 — limit outdoor exposure.',
    colorClass: 'text-[#B91C1C] dark:text-[#F87171]',
  };
}

function SparklineSvg({ values, positive }: { values: number[]; positive: boolean }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(0.01, max - min);
  const w = 112;
  const h = 32;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2;
      const y = h - 4 - ((v - min) / range) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const stroke = positive ? '#047857' : '#B91C1C';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0" aria-hidden="true">
      <polyline fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

interface DailyLifeHubModalProps {
  open: boolean;
  initialTab: HubTab;
  onClose: () => void;
  lang: Lang;
  cityId: string;
  cities: { id: string; nameVi: string; nameEn: string }[];
  onCityChange: (cityId: string) => void;
  data: DailyUtilitiesPayload | null;
}

export const DailyLifeHubModal: React.FC<DailyLifeHubModalProps> = ({
  open,
  initialTab,
  onClose,
  lang,
  cityId,
  cities,
  onCityChange,
  data,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);

  // Market Converter State
  const [fxAmount, setFxAmount] = useState<string>('100');
  const [fxCode, setFxCode] = useState<'USD' | 'EUR' | 'JPY' | 'CNY' | 'GBP' | 'KRW' | 'AUD' | 'SGD'>('USD');
  const [goldTaels, setGoldTaels] = useState<string>('1');

  // Football State
  const [footballMatches, setFootballMatches] = useState<FootballMatchItem[]>([]);
  const [loadingFootball, setLoadingFootball] = useState(false);
  const [footballLeague, setFootballLeague] = useState<string>('all');

  // Tools Sub-Tab State
  const [toolMode, setToolMode] = useState<'salary' | 'loan' | 'traffic'>('salary');
  const [grossMil, setGrossMil] = useState<string>('25');
  const [dependents, setDependents] = useState<number>(0);

  const [loanPrincipalMil, setLoanPrincipalMil] = useState<string>('1500');
  const [loanRatePct, setLoanRatePct] = useState<string>('8.5');
  const [loanYears, setLoanYears] = useState<string>('15');
  const [loanKind, setLoanKind] = useState<'mortgage' | 'savings'>('mortgage');

  const [trafficVehicle, setTrafficVehicle] = useState<'car' | 'bike'>('car');
  const [trafficQuery, setTrafficQuery] = useState<string>('');

  useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || activeTab !== 'football' || footballMatches.length > 0) return;
    let mounted = true;
    setLoadingFootball(true);
    fetch('/api/utilities/football')
      .then((r) => r.json())
      .then((json) => {
        if (mounted && Array.isArray(json.matches)) {
          setFootballMatches(json.matches);
        }
      })
      .catch(() => {
        // Silent graceful fallback
      })
      .finally(() => {
        if (mounted) setLoadingFootball(false);
      });
    return () => {
      mounted = false;
    };
  }, [open, activeTab, footballMatches.length]);

  const today = useMemo(() => new Date(), []);
  const dateInfo = useMemo(() => formatVietnamSolarAndLunar(today, lang), [today, lang]);
  const lunarRaw = useMemo(() => getVietnameseLunarDate(today), [today]);
  const auspiciousHours = useMemo(() => getAuspiciousHours(today), [today]);

  const fxRatesList = useMemo(() => {
    const fx = data?.fx;
    return [
      { code: 'USD' as const, name: 'Đô la Mỹ', rate: fx?.usdVnd || 25450 },
      { code: 'EUR' as const, name: 'Euro', rate: fx?.eurVnd || 27600 },
      { code: 'JPY' as const, name: 'Yên Nhật', rate: fx?.jpyVnd || 168 },
      { code: 'CNY' as const, name: 'Nhân dân tệ', rate: fx?.cnyVnd || 3520 },
      { code: 'GBP' as const, name: 'Bảng Anh', rate: fx?.gbpVnd || 32400 },
      { code: 'KRW' as const, name: 'Won Hàn Quốc', rate: fx?.krwVnd || 18.2 },
      { code: 'AUD' as const, name: 'Đô la Úc', rate: fx?.audVnd || 16400 },
      { code: 'SGD' as const, name: 'Đô la Singapore', rate: fx?.sgdVnd || 19100 },
    ];
  }, [data?.fx]);

  const convertedVnd = useMemo(() => {
    const amt = Math.max(0, Number(fxAmount) || 0);
    const rate = fxRatesList.find((r) => r.code === fxCode)?.rate || 25450;
    return Math.round(amt * rate);
  }, [fxAmount, fxCode, fxRatesList]);

  const salaryCalc = useMemo(() => {
    const grossVnd = Math.max(0, (Number(grossMil) || 0) * 1_000_000);
    return calculateVietnamGrossToNet(grossVnd, dependents);
  }, [grossMil, dependents]);

  const financeCalc = useMemo(() => {
    const principal = Math.max(0, (Number(loanPrincipalMil) || 0) * 1_000_000);
    const rateYear = Math.max(0, Number(loanRatePct) || 0) / 100;
    const years = Math.max(1, Math.min(40, Number(loanYears) || 1));
    const months = years * 12;
    const r = rateYear / 12;
    if (loanKind === 'savings') {
      const interestSimple = Math.round(principal * rateYear * years);
      const compoundTotal = Math.round(principal * Math.pow(1 + rateYear, years));
      return {
        primaryLabel: lang === 'vi' ? 'Tổng tiền nhận (lãi nhập gốc)' : 'Total Maturity (Compound)',
        primaryValue: compoundTotal,
        secondaryLabel: lang === 'vi' ? 'Tiền lãi sinh ra' : 'Total Interest Earned',
        secondaryValue: Math.max(0, compoundTotal - principal),
        extraNote:
          lang === 'vi'
            ? `Lãi đơn theo năm: +${interestSimple.toLocaleString('vi-VN')}₫ (${years} năm)`
            : `Simple interest: +${interestSimple.toLocaleString('vi-VN')}₫`,
      };
    }
    const monthlyPayment =
      r > 0 ? Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)) : Math.round(principal / months);
    const totalPaid = monthlyPayment * months;
    const totalInterest = Math.max(0, totalPaid - principal);
    return {
      primaryLabel: lang === 'vi' ? 'Trả góp mỗi tháng (dư nợ giảm dần)' : 'Monthly Installment',
      primaryValue: monthlyPayment,
      secondaryLabel: lang === 'vi' ? 'Tổng tiền lãi dự kiến' : 'Total Interest',
      secondaryValue: totalInterest,
      extraNote:
        lang === 'vi'
          ? `Tổng gốc + lãi sau ${years} năm: ${(totalPaid / 1_000_000).toFixed(1)} triệu đồng`
          : `Total repaid over ${years}y: ${(totalPaid / 1_000_000).toFixed(1)}M VND`,
    };
  }, [loanPrincipalMil, loanRatePct, loanYears, loanKind, lang]);

  const filteredFines = useMemo(() => {
    const norm = trafficQuery
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
    return TRAFFIC_FINES_168.filter((item) => {
      if (item.vehicle !== trafficVehicle) return false;
      if (!norm) return true;
      const hay = `${item.titleVi} ${item.keywords}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
      return hay.includes(norm);
    });
  }, [trafficVehicle, trafficQuery]);

  if (!open || typeof document === 'undefined') return null;

  const activeCityObj = cities.find((c) => c.id === cityId) || cities[0];
  const weatherMeta = data?.weather ? describeWeatherCode(data.weather.weatherCode, lang) : null;
  const aqi = data?.aqi ?? null;
  const aqiMeta = aqi ? describeAqi(aqi.usAqi, lang) : null;
  const vnIndex = data?.vnIndex ?? null;
  const vnUp = (vnIndex?.change ?? 0) >= 0;
  const gold = data?.gold ?? null;
  const crypto = data?.crypto ?? null;
  const fuel = data?.fuel ?? null;
  const goldSpreadMil =
    gold?.sjcSellMil && gold?.vndPerTaelMil ? Number((gold.sjcSellMil - gold.vndPerTaelMil).toFixed(2)) : null;

  const visibleMatches =
    footballLeague === 'all' ? footballMatches : footballMatches.filter((m) => m.leagueId === footballLeague);

  const tabs: { id: HubTab; labelVi: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'market', labelVi: 'Thị trường', labelEn: 'Markets', icon: <Coins className="w-3.5 h-3.5" /> },
    { id: 'weather', labelVi: 'Thời tiết · Lịch', labelEn: 'Weather & Lunar', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'football', labelVi: 'Bóng đá', labelEn: 'Football', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'tools', labelVi: 'Công cụ · Phạt nguội', labelEn: 'Calculators', icon: <Calculator className="w-3.5 h-3.5" /> },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Trung tâm Tiện ích Hàng ngày TinMới24' : 'TinMoi24 Daily Life Hub'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
              {lang === 'vi' ? 'Trung tâm Tiện ích Đời sống & Tài chính' : 'Daily Life & Market Hub'}
            </p>
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {dateInfo.solarLabel} · {dateInfo.lunarLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean Segmented Tabs */}
        <div className="px-5 py-2.5 border-b border-stone-200/80 dark:border-stone-800 bg-[#F4F1EA]/70 dark:bg-stone-900/70 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-950'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-800'
              }`}
            >
              {tab.icon}
              <span>{lang === 'vi' ? tab.labelVi : tab.labelEn}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* ================= TAB 1: MARKET HUB ================= */}
          {activeTab === 'market' && (
            <>
              {/* Row 1: VN-Index (with 7d sparkline) + Gold SJC/9999/XAU + Crypto */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-semibold">HOSE VN-Index</span>
                    <span>7 ngày</span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="font-mono text-xl font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {vnIndex ? vnIndex.value.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '--'}
                      </p>
                      {vnIndex && (
                        <p className={`text-xs font-mono font-semibold tabular-nums flex items-center gap-1 ${vnUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'}`}>
                          {vnUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                          {vnUp ? '+' : ''}{vnIndex.change.toFixed(2)} ({vnUp ? '+' : ''}{vnIndex.changePercent.toFixed(2)}%)
                        </p>
                      )}
                    </div>
                    {vnIndex?.sparkline7d && vnIndex.sparkline7d.length >= 2 && (
                      <SparklineSvg values={vnIndex.sparkline7d} positive={vnUp} />
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-800 dark:text-amber-400">
                      {lang === 'vi' ? 'Vàng SJC · Nhẫn 9999' : 'Gold SJC & XAU'}
                    </span>
                    <span className="font-mono text-[11px] text-stone-500">
                      XAU ${gold ? Math.round(gold.usdPerOz).toLocaleString('en-US') : '--'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <div>
                      <p className="text-[11px] text-stone-500">SJC miếng</p>
                      <p className="font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {gold?.sjcSellMil ? `${gold.sjcSellMil.toFixed(1)}tr` : '--'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-stone-500">Nhẫn 9999</p>
                      <p className="font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {gold?.ring9999Mil ? `${gold.ring9999Mil.toFixed(1)}tr` : '--'}
                      </p>
                    </div>
                  </div>
                  {goldSpreadMil !== null && (
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                      Chênh thế giới: <strong className="text-amber-800 dark:text-amber-300">{goldSpreadMil >= 0 ? '+' : ''}{goldSpreadMil} tr/lượng</strong>
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-semibold">Crypto 24h</span>
                    <span>USD</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-700 dark:text-stone-300">BTC</span>
                      <span className="font-mono font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {crypto ? `$${crypto.btcUsd.toLocaleString('en-US')}` : '--'}
                      </span>
                      {crypto && (
                        <span className={`font-mono font-semibold tabular-nums ${crypto.btcChange24h >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'}`}>
                          {crypto.btcChange24h >= 0 ? '+' : ''}{crypto.btcChange24h}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-700 dark:text-stone-300">ETH</span>
                      <span className="font-mono font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {crypto && crypto.ethUsd > 0 ? `$${crypto.ethUsd.toLocaleString('en-US')}` : '--'}
                      </span>
                      {crypto && (
                        <span className={`font-mono font-semibold tabular-nums ${crypto.ethChange24h >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#B91C1C] dark:text-[#F87171]'}`}>
                          {crypto.ethChange24h >= 0 ? '+' : ''}{crypto.ethChange24h}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Instant Currency & Gold Converter */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                  <span>{lang === 'vi' ? 'Quy đổi Ngoại tệ & Tính giá Vàng nhanh' : 'Instant FX & Gold Converter'}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* FX Converter */}
                  <div className="rounded-lg border border-stone-200/80 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={fxAmount}
                        onChange={(e) => setFxAmount(e.target.value)}
                        aria-label="Amount"
                        className="w-full h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-sm font-semibold text-stone-950 dark:text-stone-50 focus:outline-none focus:ring-2 focus:ring-red-700/25"
                      />
                      <select
                        value={fxCode}
                        onChange={(e) => setFxCode(e.target.value as typeof fxCode)}
                        aria-label="Currency"
                        className="h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-bold text-stone-900 dark:text-stone-100"
                      >
                        {fxRatesList.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="font-mono text-base font-bold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                      = {convertedVnd.toLocaleString('vi-VN')} ₫
                    </p>
                  </div>

                  {/* Gold Tael Calculator */}
                  <div className="rounded-lg border border-stone-200/80 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={goldTaels}
                        onChange={(e) => setGoldTaels(e.target.value)}
                        aria-label="Gold taels"
                        className="w-full h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-sm font-semibold text-stone-950 dark:text-stone-50 focus:outline-none focus:ring-2 focus:ring-amber-700/25"
                      />
                      <span className="text-xs font-semibold text-stone-600 dark:text-stone-300 whitespace-nowrap">
                        {lang === 'vi' ? 'Lượng (cây)' : 'Taels'}
                      </span>
                    </div>
                    <p className="font-mono text-sm font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                      SJC: {gold?.sjcSellMil ? `${((Number(goldTaels) || 0) * gold.sjcSellMil).toFixed(2)} triệu ₫` : '--'}
                      <span className="font-normal text-stone-500 ml-2">
                        · 9999: {gold?.ring9999Mil ? `${((Number(goldTaels) || 0) * gold.ring9999Mil).toFixed(2)}tr` : '--'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* 8-Currency Reference Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {fxRatesList.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setFxCode(item.code)}
                      className={`text-left rounded-lg border px-2.5 py-2 transition-colors ${
                        fxCode === item.code
                          ? 'border-[#B91C1C]/60 bg-red-50/50 dark:bg-red-950/30'
                          : 'border-stone-200/70 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-stone-800 dark:text-stone-100">{item.code}</span>
                        <span className="text-stone-400 truncate max-w-[72px]">{item.name}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                        {item.rate.toLocaleString('vi-VN')}₫
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ================= TAB 2: WEATHER 7D, AQI, LUNAR & FUEL ================= */}
          {activeTab === 'weather' && (
            <>
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200">
                    <Wind className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                    <span>{lang === 'vi' ? 'Thời tiết 7 ngày & Chỉ số bụi mịn AQI' : '7-Day Weather & Air Quality'}</span>
                  </div>
                  <select
                    aria-label="City"
                    value={cityId}
                    onChange={(e) => onCityChange(e.target.value)}
                    className="h-8 text-xs font-semibold text-stone-800 dark:text-stone-100 bg-stone-100 dark:bg-stone-800 rounded-lg px-2.5 focus:outline-none"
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
                    <p className="text-[11px] text-stone-500">{lang === 'vi' ? activeCityObj?.nameVi : activeCityObj?.nameEn}</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-2xl font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {data?.weather ? `${data.weather.tempC}°C` : '--'}
                      </span>
                      <span className="text-xs text-stone-600 dark:text-stone-300">{weatherMeta?.label || ''}</span>
                    </div>
                    {data?.weather && (
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-stone-500 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1"><Droplets className="w-3 h-3" />{data.weather.humidity}%</span>
                        <span>{data.weather.windKmh} km/h</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-3 border border-stone-200/70 dark:border-stone-800">
                    <p className="text-[11px] text-stone-500">US AQI · PM2.5</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className={`font-mono text-2xl font-bold tabular-nums ${aqiMeta?.colorClass || 'text-stone-900 dark:text-stone-100'}`}>
                        {aqi ? aqi.usAqi : '--'}
                      </span>
                      <span className={`text-xs font-semibold ${aqiMeta?.colorClass || ''}`}>{aqiMeta?.label || ''}</span>
                    </div>
                    {aqi && (
                      <p className="mt-1 text-[11px] font-mono text-stone-500 tabular-nums">
                        PM2.5: <strong className="text-stone-800 dark:text-stone-200">{aqi.pm25}</strong> µg/m³
                      </p>
                    )}
                  </div>
                </div>

                {aqiMeta && <p className="text-xs text-stone-600 dark:text-stone-300">{aqiMeta.advice}</p>}

                {/* 7-day Forecast Strip */}
                {data?.weather?.daily7d && data.weather.daily7d.length > 0 && (
                  <div className="grid grid-cols-7 gap-1.5 pt-1">
                    {data.weather.daily7d.map((day, idx) => {
                      const dm = describeWeatherCode(day.weatherCode, lang);
                      const dObj = new Date(`${day.date}T12:00:00+07:00`);
                      const dayLabel =
                        idx === 0
                          ? lang === 'vi'
                            ? 'Hôm nay'
                            : 'Today'
                          : new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { weekday: 'short' }).format(dObj);
                      return (
                        <div
                          key={day.date}
                          className="rounded-lg border border-stone-200/70 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 px-1.5 py-2 text-center space-y-1"
                        >
                          <p className="text-[10px] font-semibold text-stone-600 dark:text-stone-300 truncate">{dayLabel}</p>
                          <div className="flex justify-center">
                            {dm.kind === 'sun' ? (
                              <Sun className="w-4 h-4 text-amber-500" />
                            ) : dm.kind === 'rain' ? (
                              <CloudRain className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            ) : (
                              <Cloud className="w-4 h-4 text-stone-400" />
                            )}
                          </div>
                          <p className="font-mono text-[11px] font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                            {day.tempMax}° <span className="font-normal text-stone-400">{day.tempMin}°</span>
                          </p>
                          <p className="font-mono text-[10px] text-sky-700 dark:text-sky-400 tabular-nums">{day.rainProb}%</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Lunar Calendar + Auspicious Hours */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200">
                      <Calendar className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Lịch Vạn Niên & Giờ Hoàng Đạo' : 'Vietnamese Lunar Calendar'}</span>
                    </div>
                    <p className="font-serif text-base font-semibold text-stone-950 dark:text-stone-50">
                      {dateInfo.lunarLabel} ({lunarRaw.canChiYear})
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-[#F4F1EA] dark:bg-stone-800 text-right shrink-0">
                    <div className="font-mono text-xl font-bold text-[#B91C1C] dark:text-[#F87171] leading-none tabular-nums">
                      {lunarRaw.day}/{lunarRaw.month}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5">Âm lịch</div>
                  </div>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  <strong className="text-stone-900 dark:text-stone-100">Giờ Hoàng Đạo hôm nay: </strong>
                  {auspiciousHours.join(' · ')}
                </p>
              </div>

              {/* Fuel Prices */}
              {fuel && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-200">
                      <Fuel className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      {lang === 'vi' ? 'Giá bán lẻ Xăng dầu Việt Nam' : 'Vietnam Retail Fuel'}
                    </span>
                    <span className="text-[11px] text-stone-400">{fuel.source}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: 'RON95-III', price: fuel.ron95Vnd },
                      { label: 'E5 RON92', price: fuel.e5Ron92Vnd },
                      { label: 'Diesel DO', price: fuel.dieselVnd },
                    ].map((f) => (
                      <div key={f.label} className="rounded-lg bg-[#F9F8F6] dark:bg-stone-950 p-2.5 border border-stone-200/70 dark:border-stone-800">
                        <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">{f.label}</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                          {f.price.toLocaleString('vi-VN')}₫
                        </p>
                        <p className="text-[10px] text-stone-400 font-mono tabular-nums">
                          V2: {(f.price + fuel.region2DeltaVnd).toLocaleString('vi-VN')}₫
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================= TAB 3: FOOTBALL LIVE SCORES & SCHEDULE ================= */}
          {activeTab === 'football' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all', label: lang === 'vi' ? 'Tất cả giải' : 'All Leagues' },
                    { id: 'eng.1', label: 'Ngoại Hạng Anh' },
                    { id: 'uefa.champions', label: 'Champions League' },
                    { id: 'esp.1', label: 'La Liga' },
                  ].map((lg) => (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => setFootballLeague(lg.id)}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        footballLeague === lg.id
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      {lg.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-stone-500">Giờ Việt Nam (GMT+7)</span>
              </div>

              {loadingFootball ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-stone-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#B91C1C]" />
                  <span>{lang === 'vi' ? 'Đang tải lịch thi đấu & tỷ số trực tiếp...' : 'Loading live fixtures...'}</span>
                </div>
              ) : visibleMatches.length === 0 ? (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center text-sm text-stone-500">
                  {lang === 'vi'
                    ? 'Hiện chưa có trận đấu trong khung giờ hôm nay của giải này. Vui lòng chọn giải khác hoặc xem tin Thể thao.'
                    : 'No fixtures scheduled in the current matchday window.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {visibleMatches.map((m) => {
                    const kickoff = new Intl.DateTimeFormat('vi-VN', {
                      timeZone: 'Asia/Ho_Chi_Minh',
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(m.date));
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span className="font-semibold text-stone-700 dark:text-stone-300">{m.leagueName}</span>
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              m.statusState === 'in'
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-stone-500 dark:text-stone-400'
                            }`}
                          >
                            {m.statusState === 'pre' ? kickoff : m.statusText}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-stone-900 dark:text-stone-100 truncate pr-2">{m.homeTeam}</span>
                            <span className="font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">{m.homeScore}</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-stone-900 dark:text-stone-100 truncate pr-2">{m.awayTeam}</span>
                            <span className="font-mono text-base font-bold text-stone-950 dark:text-stone-50 tabular-nums">{m.awayScore}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 4: FINANCIAL & TRAFFIC FINE CALCULATORS ================= */}
          {activeTab === 'tools' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'salary' as const, labelVi: 'Lương Gross → Net', labelEn: 'Gross → Net Salary' },
                  { id: 'loan' as const, labelVi: 'Vay mua nhà & Tiết kiệm', labelEn: 'Loan & Savings' },
                  { id: 'traffic' as const, labelVi: 'Tra cứu Phạt nguội (NĐ 168)', labelEn: 'Traffic Fines (VN)' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setToolMode(sub.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      toolMode === sub.id
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {lang === 'vi' ? sub.labelVi : sub.labelEn}
                  </button>
                ))}
              </div>

              {/* Tool A: Vietnam Gross -> Net Salary Calculator */}
              {toolMode === 'salary' && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                        {lang === 'vi' ? 'Lương Gross (triệu đồng / tháng)' : 'Monthly Gross (million VND)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={grossMil}
                        onChange={(e) => setGrossMil(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 font-mono text-sm font-bold text-stone-950 dark:text-stone-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                        {lang === 'vi' ? 'Số người phụ thuộc (4,4tr/người)' : 'Dependents (4.4M/person)'}
                      </label>
                      <div className="flex items-center gap-2">
                        {[0, 1, 2, 3, 4].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDependents(n)}
                            className={`flex-1 h-10 rounded-lg border font-mono text-sm font-bold transition-colors ${
                              dependents === n
                                ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                                : 'border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F1EA] dark:bg-stone-950 border border-stone-200/80 dark:border-stone-800 p-3.5 flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                      {lang === 'vi' ? 'Lương Net thực nhận hàng tháng' : 'Estimated Net Take-Home'}
                    </span>
                    <span className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {salaryCalc.netVnd.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-lg border border-stone-200/70 dark:border-stone-800 p-2.5">
                      <p className="text-stone-500">BHXH · BHYT · BHTN</p>
                      <p className="mt-0.5 font-mono font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                        -{salaryCalc.totalInsurance.toLocaleString('vi-VN')}₫
                      </p>
                    </div>
                    <div className="rounded-lg border border-stone-200/70 dark:border-stone-800 p-2.5">
                      <p className="text-stone-500">Thu nhập tính thuế</p>
                      <p className="mt-0.5 font-mono font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                        {salaryCalc.taxableIncome.toLocaleString('vi-VN')}₫
                      </p>
                    </div>
                    <div className="rounded-lg border border-stone-200/70 dark:border-stone-800 p-2.5">
                      <p className="text-stone-500">Thuế TNCN</p>
                      <p className="mt-0.5 font-mono font-bold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                        -{salaryCalc.pit.toLocaleString('vi-VN')}₫
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Tool B: Mortgage / Savings Calculator */}
              {toolMode === 'loan' && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoanKind('mortgage');
                        setLoanRatePct('8.5');
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border ${
                        loanKind === 'mortgage'
                          ? 'border-stone-900 dark:border-stone-100 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950'
                          : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      Vay mua nhà / ô tô
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoanKind('savings');
                        setLoanRatePct('5.8');
                      }}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border ${
                        loanKind === 'savings'
                          ? 'border-stone-900 dark:border-stone-100 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950'
                          : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      Gửi tiết kiệm ngân hàng
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 mb-1">Số tiền (triệu ₫)</label>
                      <input
                        type="number"
                        min={1}
                        value={loanPrincipalMil}
                        onChange={(e) => setLoanPrincipalMil(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 font-mono text-sm font-bold text-stone-950 dark:text-stone-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 mb-1">Lãi suất (%/năm)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={loanRatePct}
                        onChange={(e) => setLoanRatePct(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 font-mono text-sm font-bold text-stone-950 dark:text-stone-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 mb-1">Thời hạn (năm)</label>
                      <input
                        type="number"
                        min={1}
                        max={40}
                        value={loanYears}
                        onChange={(e) => setLoanYears(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 font-mono text-sm font-bold text-stone-950 dark:text-stone-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#F4F1EA] dark:bg-stone-950 border border-stone-200/80 dark:border-stone-800 p-3">
                      <p className="text-[11px] text-stone-500">{financeCalc.primaryLabel}</p>
                      <p className="mt-1 font-mono text-xl font-bold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                        {financeCalc.primaryValue.toLocaleString('vi-VN')} ₫
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F4F1EA] dark:bg-stone-950 border border-stone-200/80 dark:border-stone-800 p-3">
                      <p className="text-[11px] text-stone-500">{financeCalc.secondaryLabel}</p>
                      <p className="mt-1 font-mono text-xl font-bold text-stone-950 dark:text-stone-50 tabular-nums">
                        {financeCalc.secondaryValue.toLocaleString('vi-VN')} ₫
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-stone-500">{financeCalc.extraNote}</p>
                </div>
              )}

              {/* Tool C: Traffic Fine Lookup (Nghị định 168/2024/NĐ-CP) */}
              {toolMode === 'traffic' && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-800 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTrafficVehicle('car')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold ${
                          trafficVehicle === 'car'
                            ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-xs'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        <Car className="w-3.5 h-3.5" />
                        Ô tô
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrafficVehicle('bike')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold ${
                          trafficVehicle === 'bike'
                            ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-xs'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        Xe máy
                      </button>
                    </div>
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={trafficQuery}
                        onChange={(e) => setTrafficQuery(e.target.value)}
                        placeholder="Tìm lỗi: vượt đèn đỏ, nồng độ cồn, tốc độ, vỉa hè..."
                        className="w-full h-9 pl-8 pr-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-red-700/25"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-stone-200/70 dark:divide-stone-800 max-h-64 overflow-y-auto pr-1">
                    {filteredFines.map((item) => (
                      <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <p className="text-xs font-medium text-stone-800 dark:text-stone-200 leading-snug">
                          {item.titleVi}
                        </p>
                        <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
                          <span className="font-bold text-[#B91C1C] dark:text-[#F87171]">{item.fineRange}</span>
                          <span className="text-stone-400">·</span>
                          <span className="text-stone-600 dark:text-stone-400 font-sans font-medium">{item.points}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
