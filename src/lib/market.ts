export type MarketCode = 'VN' | 'TH' | 'ID';
export type MarketLanguage = 'vi' | 'th' | 'id';

export interface MarketProvince {
  id: string;
  label: string;
}

export interface MarketConfig {
  code: MarketCode;
  flag: string;
  label: string;
  shortLabel: string;
  routePath: '/vi' | '/th' | '/id';
  language: MarketLanguage;
  htmlLang: string;
  status: 'active' | 'preparing';
  feedReady: boolean;
  nationalLabel: string;
  localLabel: string;
  allProvincesLabel: string;
  preparingTitle: string;
  preparingBody: string;
  preparingMeta: string;
  switchToVietnamLabel: string;
  publishedSectionTitle: string;
  provinces: MarketProvince[];
}

export const MARKET_STORAGE_KEY = 'vista24_market';

export const MARKET_ORDER: MarketCode[] = ['VN', 'TH', 'ID'];

export const MARKET_CONFIGS: Record<MarketCode, MarketConfig> = {
  VN: {
    code: 'VN',
    flag: '🇻🇳',
    label: 'Việt Nam',
    shortLabel: 'VN',
    routePath: '/vi',
    language: 'vi',
    htmlLang: 'vi',
    status: 'active',
    feedReady: true,
    nationalLabel: 'Toàn quốc',
    localLabel: 'Tỉnh / Thành',
    allProvincesLabel: 'Tất cả tỉnh/thành',
    preparingTitle: 'Đang chuẩn bị nguồn tin Việt Nam',
    preparingBody: 'Hệ thống chỉ hiển thị tin tức từ nguồn báo chí đã xác minh.',
    preparingMeta: 'Việt Nam · Tiếng Việt',
    switchToVietnamLabel: 'Xem tin Việt Nam',
    publishedSectionTitle: 'Bản tin VISTA24 đã xuất bản',
    provinces: [
      { id: 'all', label: 'Toàn quốc' },
      { id: 'hcm', label: 'TP.HCM' },
      { id: 'hanoi', label: 'Hà Nội' },
      { id: 'danang', label: 'Đà Nẵng' },
      { id: 'haiphong', label: 'Hải Phòng' },
      { id: 'cantho', label: 'Cần Thơ' },
      { id: 'binhduong', label: 'Bình Dương' },
      { id: 'dongnai', label: 'Đồng Nai' },
      { id: 'khanhhoa', label: 'Khánh Hòa' },
      { id: 'hue', label: 'Huế' },
      { id: 'nghean', label: 'Nghệ An' },
    ],
  },
  TH: {
    code: 'TH',
    flag: '🇹🇭',
    label: 'ประเทศไทย',
    shortLabel: 'TH',
    routePath: '/th',
    language: 'th',
    htmlLang: 'th',
    status: 'preparing',
    feedReady: false,
    nationalLabel: 'ทั่วประเทศ',
    localLabel: 'จังหวัด',
    allProvincesLabel: 'ทุกจังหวัด',
    preparingTitle: 'ยังไม่มีฉบับบรรณาธิการสำหรับพื้นที่นี้',
    preparingBody:
      'VISTA24 แสดงเฉพาะข่าวประเทศไทยที่ผ่านการตรวจสอบแหล่งข่าวและอนุมัติโดยบรรณาธิการแล้ว ไม่นำข่าวจากเวียดนามมาแสดงปนและไม่สร้างข่าวจำลอง',
    preparingMeta: 'ประเทศไทย · ภาษาไทย (TH)',
    switchToVietnamLabel: 'ไปที่ฉบับเวียดนาม (Việt Nam)',
    publishedSectionTitle: 'ฉบับบรรณาธิการ VISTA24 ประเทศไทย',
    provinces: [
      { id: 'all', label: 'ทั่วประเทศ' },
      { id: 'bangkok', label: 'กรุงเทพมหานคร' },
      { id: 'chiangmai', label: 'เชียงใหม่' },
      { id: 'phuket', label: 'ภูเก็ต' },
      { id: 'chonburi', label: 'ชลบุรี' },
      { id: 'khonkaen', label: 'ขอนแก่น' },
      { id: 'songkhla', label: 'สงขลา' },
      { id: 'nakhonratchasima', label: 'นครราชสีมา' },
    ],
  },
  ID: {
    code: 'ID',
    flag: '🇮🇩',
    label: 'Indonesia',
    shortLabel: 'ID',
    routePath: '/id',
    language: 'id',
    htmlLang: 'id',
    status: 'preparing',
    feedReady: false,
    nationalLabel: 'Nasional',
    localLabel: 'Provinsi',
    allProvincesLabel: 'Semua provinsi',
    preparingTitle: 'Belum ada edisi redaksi untuk wilayah ini',
    preparingBody:
      'VISTA24 hanya menampilkan berita Indonesia yang sumbernya telah terverifikasi dan disetujui editor. Tidak mencampur berita Vietnam dan tidak membuat berita buatan.',
    preparingMeta: 'Indonesia · Bahasa Indonesia (ID)',
    switchToVietnamLabel: 'Buka edisi Vietnam (Việt Nam)',
    publishedSectionTitle: 'Edisi Redaksi VISTA24 Indonesia',
    provinces: [
      { id: 'all', label: 'Nasional' },
      { id: 'jakarta', label: 'Jakarta' },
      { id: 'surabaya', label: 'Surabaya' },
      { id: 'bandung', label: 'Bandung' },
      { id: 'medan', label: 'Medan' },
      { id: 'bali', label: 'Bali' },
      { id: 'yogyakarta', label: 'Yogyakarta' },
      { id: 'makassar', label: 'Makassar' },
    ],
  },
};

export interface MarketReadinessSnapshot {
  healthyFeedCount?: number;
  verifiedArticleCount?: number;
  publishedEditionCount?: number;
  stale?: boolean;
  freshness?: 'fresh' | 'stale' | 'empty';
  cacheAgeSec?: number | null;
  lastGoodSnapshotAt?: string | null;
}

export interface MarketReadiness {
  status: 'active' | 'preparing';
  availability: 'ready' | 'degraded' | 'unavailable';
  freshness: 'fresh' | 'stale' | 'empty';
  feedReady: boolean;
  editorialReady: boolean;
  featureParityStatus: 'verified_partial' | 'preparing';
  healthyFeedCount: number;
  verifiedArticleCount: number;
  publishedEditionCount: number;
  cacheAgeSec: number | null;
  lastGoodSnapshotAt: string | null;
}

/**
 * Computes real market readiness from actual verified feed health and approved editions.
 * Separates availability, freshness, editorial readiness, and Super App feature parity.
 * Never claims 'active' when neither verified feeds nor published editions exist.
 */
export function resolveMarketReadiness(
  code: MarketCode,
  snapshot?: MarketReadinessSnapshot | null,
): MarketReadiness {
  const healthyFeedCount = Math.max(0, Number(snapshot?.healthyFeedCount || 0));
  const verifiedArticleCount = Math.max(0, Number(snapshot?.verifiedArticleCount || 0));
  const publishedEditionCount = Math.max(0, Number(snapshot?.publishedEditionCount || 0));
  const editorialReady = publishedEditionCount >= 1;
  const feedReady = healthyFeedCount >= 1 && verifiedArticleCount >= 1;
  const stale = Boolean(snapshot?.stale || snapshot?.freshness === 'stale');
  const freshness: MarketReadiness['freshness'] =
    snapshot?.freshness || (verifiedArticleCount > 0 ? (stale ? 'stale' : 'fresh') : 'empty');
  const availability: MarketReadiness['availability'] =
    !feedReady && !editorialReady
      ? 'unavailable'
      : stale || (!feedReady && editorialReady)
      ? 'degraded'
      : 'ready';
  const status: 'active' | 'preparing' =
    editorialReady || feedReady ? 'active' : MARKET_CONFIGS[code].status;
  const featureParityStatus: MarketReadiness['featureParityStatus'] =
    code === 'VN' ? 'verified_partial' : 'preparing';
  return {
    status,
    availability,
    freshness,
    feedReady,
    editorialReady,
    featureParityStatus,
    healthyFeedCount,
    verifiedArticleCount,
    publishedEditionCount,
    cacheAgeSec: typeof snapshot?.cacheAgeSec === 'number' ? snapshot.cacheAgeSec : null,
    lastGoodSnapshotAt: snapshot?.lastGoodSnapshotAt ?? null,
  };
}

export function parseMarketFromPath(pathname: string): MarketCode | null {
  const clean = String(pathname || '/').trim().toLowerCase();
  if (clean === '/vi' || clean.startsWith('/vi/')) return 'VN';
  if (clean === '/th' || clean.startsWith('/th/')) return 'TH';
  if (clean === '/id' || clean.startsWith('/id/')) return 'ID';
  return null;
}

export function buildMarketPath(code: MarketCode): '/vi' | '/th' | '/id' {
  return MARKET_CONFIGS[code].routePath;
}

export function isMarketCode(raw: unknown): raw is MarketCode {
  return raw === 'VN' || raw === 'TH' || raw === 'ID';
}

export function readSavedMarketPreference(): MarketCode | null {
  try {
    const val = localStorage.getItem(MARKET_STORAGE_KEY);
    if (val === 'VN' || val === 'TH' || val === 'ID') return val;
  } catch {
    // ignore storage failures
  }
  return null;
}

export function saveMarketPreference(code: MarketCode): void {
  try {
    localStorage.setItem(MARKET_STORAGE_KEY, code);
  } catch {
    // ignore storage failures
  }
}

export function detectMarketFromBrowserLocale(
  languages?: readonly string[],
  timeZone?: string,
): MarketCode {
  const tz = String(timeZone || '').toLowerCase();
  if (tz.includes('bangkok')) return 'TH';
  if (tz.includes('jakarta') || tz.includes('makassar') || tz.includes('jayapura') || tz.includes('pontianak')) {
    return 'ID';
  }
  if (tz.includes('ho_chi_minh') || tz.includes('saigon') || tz.includes('hanoi')) return 'VN';

  const list = Array.isArray(languages) ? languages : [];
  for (const l of list) {
    const lower = String(l || '').toLowerCase();
    if (lower.startsWith('th')) return 'TH';
    if (lower.startsWith('id')) return 'ID';
    if (lower.startsWith('vi')) return 'VN';
  }
  return 'VN';
}

/**
 * Resolves initial market on first render:
 * 1. Explicit URL market prefix (/vi, /th, /id) ALWAYS wins (never override direct link).
 * 2. Manual saved preference wins on neutral paths (/).
 * 3. Direct article/feature links (/tin/..., /original, ...) stay on saved market or VN (no forced redirect).
 * 4. First-time visit to "/" auto-detects from browser timezone/language.
 */
export function resolveInitialMarket(
  pathname: string,
  options?: {
    saved?: MarketCode | null;
    languages?: readonly string[];
    timeZone?: string;
  },
): MarketCode {
  const fromPath = parseMarketFromPath(pathname);
  if (fromPath) return fromPath;

  const saved = options?.saved !== undefined ? options.saved : readSavedMarketPreference();
  if (saved) return saved;

  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  if (clean !== '/') {
    // Direct link without market prefix — stay on VN default, never force redirect.
    return 'VN';
  }

  return detectMarketFromBrowserLocale(
    options?.languages ?? (typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : []),
    options?.timeZone ??
      (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''),
  );
}

export interface PlannedExpansionMarket {
  code: 'PH' | 'MY' | 'KH';
  nameNative: string;
  nameVi: string;
  routePath: '/ph' | '/my' | '/kh';
  language: 'en' | 'ms' | 'km';
  timeZone: string;
  currency: 'PHP' | 'MYR' | 'KHR';
  capital: string;
  status: 'planned';
  feedReady: false;
  editorialReady: false;
  provinces: MarketProvince[];
  readinessChecklist: readonly string[];
}

/**
 * Expansion architecture blueprint for Philippines, Malaysia, and Cambodia.
 * Strictly status='planned' with feedReady=false until verified licensed RSS sources
 * and native editorial reviewers are onboarded. Zero fake articles are ever seeded.
 */
export const PLANNED_EXPANSION_MARKETS: readonly PlannedExpansionMarket[] = [
  {
    code: 'PH',
    nameNative: 'Pilipinas',
    nameVi: 'Philippines',
    routePath: '/ph',
    language: 'en',
    timeZone: 'Asia/Manila',
    currency: 'PHP',
    capital: 'Manila',
    status: 'planned',
    feedReady: false,
    editorialReady: false,
    provinces: [
      { id: 'all', label: 'National' },
      { id: 'manila', label: 'Metro Manila' },
      { id: 'cebu', label: 'Cebu' },
      { id: 'davao', label: 'Davao' },
      { id: 'iloilo', label: 'Iloilo' },
      { id: 'baguio', label: 'Baguio' },
    ],
    readinessChecklist: [
      'Verify national & regional Philippine RSS feeds with written usage rights.',
      'Assign editorial reviewer scoped to countryCode=PH.',
      'Complete Tagalog/English UI dictionary & Explore heritage pack.',
    ],
  },
  {
    code: 'MY',
    nameNative: 'Malaysia',
    nameVi: 'Malaysia',
    routePath: '/my',
    language: 'ms',
    timeZone: 'Asia/Kuala_Lumpur',
    currency: 'MYR',
    capital: 'Kuala Lumpur',
    status: 'planned',
    feedReady: false,
    editorialReady: false,
    provinces: [
      { id: 'all', label: 'Nasional' },
      { id: 'kualalumpur', label: 'Kuala Lumpur' },
      { id: 'penang', label: 'Pulau Pinang' },
      { id: 'johor', label: 'Johor' },
      { id: 'selangor', label: 'Selangor' },
      { id: 'sabah', label: 'Sabah' },
      { id: 'sarawak', label: 'Sarawak' },
    ],
    readinessChecklist: [
      'Verify Bahasa Malaysia & English licensed RSS sources.',
      'Assign editorial reviewer scoped to countryCode=MY.',
      'Complete Bahasa Malaysia UI dictionary & Learn micro-tracks.',
    ],
  },
  {
    code: 'KH',
    nameNative: 'កម្ពុជា',
    nameVi: 'Campuchia',
    routePath: '/kh',
    language: 'km',
    timeZone: 'Asia/Phnom_Penh',
    currency: 'KHR',
    capital: 'Phnom Penh',
    status: 'planned',
    feedReady: false,
    editorialReady: false,
    provinces: [
      { id: 'all', label: 'ទូទាំងប្រទេស' },
      { id: 'phnompenh', label: 'ភ្នំពេញ' },
      { id: 'siemreap', label: 'សៀមរាប' },
      { id: 'battambang', label: 'បាត់ដំបង' },
      { id: 'sihanoukville', label: 'ព្រះសីហនុ' },
    ],
    readinessChecklist: [
      'Verify Khmer & English licensed RSS feeds.',
      'Confirm Khmer typography fallback and assign countryCode=KH reviewer.',
      'Complete Khmer UI dictionary & Angkor/Mekong Explore pack.',
    ],
  },
];

