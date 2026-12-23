/* -------------------------------------------------------------------------- */
/* VISTA24 Monetization & Google AdSense Core (Client-Safe, Zero Fake Data)   */
/* -------------------------------------------------------------------------- */

export type AdPlacementId =
  | 'homepage_top'
  | 'homepage_infeed'
  | 'desktop_sidebar'
  | 'category_infeed'
  | 'article_incontent'
  | 'article_bottom'
  | 'footer_banner'
  | 'mobile_responsive';

export type LegacyPlacementKey = 'topBanner' | 'inFeed' | 'sidebar' | 'inArticle';

export type AdProvider = 'adsense' | 'direct' | 'hybrid';
export type AdDeviceTarget = 'all' | 'desktop' | 'mobile' | 'tablet';
export type CampaignType = 'banner' | 'sponsored_article';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'ended';
export type ContractStatus = 'draft' | 'signed' | 'active' | 'completed' | 'cancelled';
export type InvoiceStatus = 'unbilled' | 'invoiced' | 'partially_paid' | 'paid' | 'overdue';

export interface AdPlacementConfig {
  id: AdPlacementId;
  labelVi: string;
  labelEn: string;
  slotId: string;
  provider: AdProvider;
  responsiveSize: string;
  minHeightPx: number;
  deviceTarget: AdDeviceTarget;
  enabled: boolean;
  pageExclusions: string[];
  priority: number;
  startDate: string;
  endDate: string;
  format: 'horizontal' | 'fluid' | 'rectangle' | 'auto';
}

export interface AdsTxtPartner {
  id: string;
  domain: string;
  publisherId: string;
  relationship: 'DIRECT' | 'RESELLER';
  certAuthorityId?: string;
  enabled: boolean;
}

export interface DirectAdvertiser {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  website: string;
  contractValueVnd: number;
  contractStart: string;
  contractEnd: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface DirectAdCampaign {
  id: string;
  advertiserId: string;
  advertiserName: string;
  title: string;
  type: CampaignType;
  status: CampaignStatus;
  placementId: AdPlacementId;
  imageUrl: string;
  targetUrl: string;
  sponsorLabel: string;
  summary: string;
  categories: string[];
  budgetVnd: number;
  startDate: string;
  endDate: string;
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface DirectAdContract {
  id: string;
  advertiserId: string;
  advertiserName: string;
  contractNumber: string;
  title: string;
  status: ContractStatus;
  invoiceStatus: InvoiceStatus;
  contractedAmountVnd: number;
  invoicedAmountVnd: number;
  collectedAmountVnd: number;
  startDate: string;
  endDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonetizationConfig {
  globalEnabled: boolean;
  publisherId: string;
  autoAdsEnabled: boolean;
  testMode: boolean;
  allowInPreview: false;
  inFeedFrequency: number;
  cmpEnabled: boolean;
  cmpScriptUrl?: string;
  disabledCategories: string[];
  disabledDevices: ('desktop' | 'mobile' | 'tablet')[];
  placements: AdPlacementConfig[];
  adsTxtPartners: AdsTxtPartner[];
  updatedAt: string;
  updatedBy: string;
}

export interface MonetizationAuditEntry {
  id: string;
  actor: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface RevenueApiStatus {
  adsenseManagementApi: {
    status:
      | 'connected'
      | 'not_connected'
      | 'unauthorized'
      | 'forbidden'
      | 'quota_exceeded'
      | 'account_mismatch'
      | 'pending_approval'
      | 'zero_revenue'
      | 'unavailable';
    reason: string;
    requiredEnvVars: string[];
    metrics: null | {
      estimatedEarningsUsd: number;
      pageViews: number;
      adImpressions: number;
      pageRpm: number;
      impressionRpm: number;
      ctr: number;
      byDate: { date: string; earningsUsd: number; pageViews: number; impressions: number }[];
      byDevice: { device: string; earningsUsd: number; impressions: number }[];
      byCategory: { category: string; earningsUsd: number; impressions: number }[];
    };
  };
  directAdvertising: {
    advertiserCount: number;
    campaignCount: number;
    activeCampaigns: number;
    contractCount?: number;
    totalContractValueVnd: number;
    contractedRevenueVnd: number;
    invoicedRevenueVnd: number;
    collectedRevenueVnd: number;
    totalBudgetVnd: number;
    totalImpressions: number;
    totalClicks: number;
    ctrPercent: number;
  };
}

export const DEFAULT_PUBLISHER_ID = 'ca-pub-3643806559525282';
export const GOOGLE_ADSENSE_CERT_ID = 'f08c47fec0942fa0';

export const PRODUCTION_AD_HOSTS = new Set(['vista24.asia', 'www.vista24.asia']);

export const DEFAULT_AD_PLACEMENTS: AdPlacementConfig[] = [
  {
    id: 'homepage_top',
    labelVi: 'Banner đầu trang chủ',
    labelEn: 'Homepage Top Banner',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: '728×90 / Responsive',
    minHeightPx: 92,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 10,
    startDate: '',
    endDate: '',
    format: 'horizontal',
  },
  {
    id: 'homepage_infeed',
    labelVi: 'Xen kẽ dòng tin trang chủ',
    labelEn: 'Homepage In-feed',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: 'Fluid Native',
    minHeightPx: 116,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 20,
    startDate: '',
    endDate: '',
    format: 'fluid',
  },
  {
    id: 'desktop_sidebar',
    labelVi: 'Cột bên Desktop',
    labelEn: 'Desktop Sidebar',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: '300×250 / 300×600',
    minHeightPx: 250,
    deviceTarget: 'desktop',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 30,
    startDate: '',
    endDate: '',
    format: 'rectangle',
  },
  {
    id: 'category_infeed',
    labelVi: 'Xen kẽ chuyên mục',
    labelEn: 'Category In-feed',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: 'Fluid Native',
    minHeightPx: 116,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 40,
    startDate: '',
    endDate: '',
    format: 'fluid',
  },
  {
    id: 'article_incontent',
    labelVi: 'Giữa nội dung bài viết',
    labelEn: 'Article In-content',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: 'Fluid In-Article',
    minHeightPx: 120,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 50,
    startDate: '',
    endDate: '',
    format: 'fluid',
  },
  {
    id: 'article_bottom',
    labelVi: 'Cuối bài viết',
    labelEn: 'Article Bottom',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: 'Responsive Horizontal',
    minHeightPx: 100,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 60,
    startDate: '',
    endDate: '',
    format: 'auto',
  },
  {
    id: 'footer_banner',
    labelVi: 'Banner chân trang',
    labelEn: 'Footer Banner',
    slotId: '',
    provider: 'hybrid',
    responsiveSize: '728×90 / Responsive',
    minHeightPx: 92,
    deviceTarget: 'all',
    enabled: true,
    pageExclusions: ['/admin', '/error'],
    priority: 70,
    startDate: '',
    endDate: '',
    format: 'horizontal',
  },
  {
    id: 'mobile_responsive',
    labelVi: 'Quảng cáo di động Responsive',
    labelEn: 'Mobile Responsive Ads',
    slotId: '',
    provider: 'adsense',
    responsiveSize: '320×100 / Responsive',
    minHeightPx: 100,
    deviceTarget: 'mobile',
    enabled: false,
    pageExclusions: ['/admin', '/policies', '/error'],
    priority: 80,
    startDate: '',
    endDate: '',
    format: 'auto',
  },
];

export const LEGACY_TO_PLACEMENT_ID: Record<LegacyPlacementKey, AdPlacementId> = {
  topBanner: 'homepage_top',
  inFeed: 'homepage_infeed',
  sidebar: 'desktop_sidebar',
  inArticle: 'article_incontent',
};

export function resolveEnvPublisherId(): string {
  try {
    const envVal = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ADSENSE_CLIENT_ID;
    if (envVal && isValidPublisherId(envVal.trim())) return envVal.trim();
  } catch {
    // ignore outside Vite
  }
  return DEFAULT_PUBLISHER_ID;
}

export function isValidPublisherId(pubId: string | undefined | null): boolean {
  const cleaned = String(pubId || '').trim();
  return /^ca-pub-\d{16}$/.test(cleaned) && cleaned !== 'ca-pub-0000000000000000';
}

export function isValidSlotId(slotId: string | undefined | null): boolean {
  return /^\d{8,14}$/.test(String(slotId || '').trim());
}

export function toAdsTxtPublisherNumber(pubId: string): string {
  const cleaned = String(pubId || '').trim();
  if (cleaned.startsWith('ca-pub-')) return cleaned.slice(3);
  if (/^pub-\d{16}$/.test(cleaned)) return cleaned;
  return '';
}

export function isProductionAdHost(hostname?: string): boolean {
  const host = String(hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase();
  return PRODUCTION_AD_HOSTS.has(host);
}

export function isAdminOrExcludedPath(pathname: string, exclusions: string[] = []): boolean {
  const p = String(pathname || '/').toLowerCase();
  if (p.startsWith('/admin') || p.startsWith('/cms') || p.startsWith('/404') || p.startsWith('/error')) {
    return true;
  }
  return exclusions.some((ex) => {
    const clean = String(ex || '').trim().toLowerCase();
    return clean.length > 0 && (p === clean || p.startsWith(`${clean}/`));
  });
}

export function detectClientDevice(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function isWithinSchedule(startDate?: string, endDate?: string, nowMs = Date.now()): boolean {
  if (startDate) {
    const startMs = Date.parse(startDate);
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (endDate) {
    const endMs = Date.parse(endDate);
    if (!Number.isNaN(endMs) && nowMs > endMs + 24 * 60 * 60 * 1000 - 1) return false;
  }
  return true;
}

export function isSafeExternalUrl(raw: string | undefined | null): boolean {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isAllowedCertifiedCmpUrl(raw: string | undefined | null): boolean {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    return parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'fundingchoicesmessages.google.com';
  } catch {
    return false;
  }
}

export function loadCertifiedCmpScriptOnce(cmpScriptUrl: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (!isProductionAdHost(window.location.hostname)) return false;
  if (isAdminOrExcludedPath(window.location.pathname)) return false;
  if (!isAllowedCertifiedCmpUrl(cmpScriptUrl)) return false;

  const existing = document.querySelector('script[data-vista24-cmp="true"]');
  if (existing) return true;

  const script = document.createElement('script');
  script.async = true;
  script.dataset.vista24Cmp = 'true';
  script.src = cmpScriptUrl.trim();
  document.head.appendChild(script);
  return true;
}

export type ConsentChoice = 'all' | 'non_personalized' | 'rejected' | 'unset';

export const CONSENT_STORAGE_KEY = 'tm24_consent_ads_v1';

export function hasAdConsent(choice: ConsentChoice): boolean {
  return choice === 'all' || choice === 'non_personalized';
}

export function loadAdSenseScriptOnce(
  publisherId: string,
  options?: { consent?: ConsentChoice; globalEnabled?: boolean },
): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (options?.globalEnabled === false) return false;
  if (!isValidPublisherId(publisherId)) return false;
  if (!isProductionAdHost(window.location.hostname)) return false;
  if (isAdminOrExcludedPath(window.location.pathname)) return false;

  const effectiveConsent = options?.consent ?? readConsentChoice();
  // Strictly refuse to load AdSense when consent is 'unset' or 'rejected'
  if (!hasAdConsent(effectiveConsent)) return false;

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-vista24-adsense="true"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]',
  );
  if (existing) return true;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.vista24Adsense = 'true';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    publisherId.trim(),
  )}`;
  document.head.appendChild(script);
  return true;
}

export function readConsentChoice(): ConsentChoice {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (raw === 'all' || raw === 'non_personalized' || raw === 'rejected') return raw;
  } catch {
    // ignore
  }
  return 'unset';
}

export function writeConsentChoice(choice: Exclude<ConsentChoice, 'unset'>): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    window.dispatchEvent(new CustomEvent('vista24:consent-changed', { detail: { choice } }));
  } catch {
    // ignore
  }
}

export function formatVnd(amount: number): string {
  return `${Math.round(Number(amount || 0)).toLocaleString('vi-VN')} ₫`;
}

export function detectAutoAdsOverlap(config: MonetizationConfig): string[] {
  const warnings: string[] = [];
  if (!config.autoAdsEnabled) return warnings;
  const activeManual = config.placements.filter(
    (p) => p.enabled && (p.provider === 'adsense' || p.provider === 'hybrid') && isValidSlotId(p.slotId),
  );
  if (activeManual.length > 0) {
    warnings.push(
      `Auto Ads is ON while ${activeManual.length} manual AdSense unit(s) are active. In Google AdSense Auto Ads settings, disable overlapping in-page formats or limit manual units to avoid dense layouts.`,
    );
  }
  return warnings;
}

export const COMPLIANCE_CHECKLIST = [
  { id: 'about', labelVi: 'Giới thiệu (About Us)', labelEn: 'About Us', tab: 'about' },
  { id: 'contact', labelVi: 'Liên hệ (Contact)', labelEn: 'Contact', tab: 'contact' },
  { id: 'privacy', labelVi: 'Chính sách quyền riêng tư', labelEn: 'Privacy Policy', tab: 'privacy' },
  { id: 'terms', labelVi: 'Điều khoản sử dụng', labelEn: 'Terms of Use', tab: 'terms' },
  { id: 'cookies', labelVi: 'Chính sách Cookie & CMP', labelEn: 'Cookie Policy & CMP', tab: 'cookies' },
  { id: 'editorial', labelVi: 'Chính sách biên tập', labelEn: 'Editorial Policy', tab: 'editorial' },
  { id: 'copyright', labelVi: 'Chính sách bản quyền', labelEn: 'Copyright Policy', tab: 'copyright' },
  { id: 'attribution', labelVi: 'Ghi nguồn nội dung', labelEn: 'Content Source Attribution', tab: 'attribution' },
  { id: 'corrections', labelVi: 'Chính sách đính chính', labelEn: 'Content Correction Policy', tab: 'corrections' },
  { id: 'advertising', labelVi: 'Công bố quảng cáo & tài trợ', labelEn: 'Advertising Disclosure', tab: 'advertising' },
  { id: 'complaints', labelVi: 'Biểu mẫu khiếu nại & đính chính', labelEn: 'Complaints Intake', tab: 'complaints' },
] as const;
