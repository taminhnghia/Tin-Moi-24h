/* -------------------------------------------------------------------------- */
/* VISTA24 V4.8 — Commercial Ecosystem, Inventory & Advertiser Types          */
/* Shared client/server domain model (Zero fake revenue or audience numbers). */
/* -------------------------------------------------------------------------- */

export type CommercialCurrency = 'VND' | 'USD';

export type PricingModel = 'fixed_price' | 'cpm' | 'cpc' | 'sponsorship';

export type InventorySlotId =
  | 'homepage_top'
  | 'homepage_infeed'
  | 'desktop_sidebar'
  | 'category_infeed'
  | 'article_incontent'
  | 'article_bottom'
  | 'footer_banner'
  | 'mobile_responsive'
  | 'newsletter_sponsorship'
  | 'sponsored_article'
  | 'native_card';

export type LifecycleStage =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'awaiting_payment'
  | 'scheduled'
  | 'active'
  | 'completed'
  | 'reported'
  | 'archived';

export const CAMPAIGN_LIFECYCLE: {
  id: LifecycleStage;
  labelVi: string;
  labelEn: string;
  next: LifecycleStage[];
}[] = [
  { id: 'draft', labelVi: 'Nháp', labelEn: 'Draft', next: ['submitted', 'archived'] },
  { id: 'submitted', labelVi: 'Đã gửi duyệt', labelEn: 'Submitted', next: ['under_review', 'draft', 'archived'] },
  { id: 'under_review', labelVi: 'Đang thẩm định', labelEn: 'Under Review', next: ['approved', 'draft', 'archived'] },
  { id: 'approved', labelVi: 'Đã phê duyệt', labelEn: 'Approved', next: ['awaiting_payment', 'scheduled', 'archived'] },
  { id: 'awaiting_payment', labelVi: 'Chờ thanh toán', labelEn: 'Awaiting Payment', next: ['scheduled', 'archived'] },
  { id: 'scheduled', labelVi: 'Đã lên lịch', labelEn: 'Scheduled', next: ['active', 'archived'] },
  { id: 'active', labelVi: 'Đang chạy', labelEn: 'Active', next: ['completed', 'archived'] },
  { id: 'completed', labelVi: 'Hoàn tất', labelEn: 'Completed', next: ['reported', 'archived'] },
  { id: 'reported', labelVi: 'Đã báo cáo', labelEn: 'Reported', next: ['archived'] },
  { id: 'archived', labelVi: 'Lưu trữ', labelEn: 'Archived', next: [] },
];

export const LIFECYCLE_MAP = Object.fromEntries(CAMPAIGN_LIFECYCLE.map((s) => [s.id, s])) as Record<
  LifecycleStage,
  (typeof CAMPAIGN_LIFECYCLE)[number]
>;

export interface InventorySlotDefinition {
  id: InventorySlotId;
  labelVi: string;
  labelEn: string;
  format: string;
  pricingModels: PricingModel[];
  maxConcurrentBookings: number;
  defaultFrequencyCapPerDay: number;
  requiresSponsorLabel: true;
  adsensePolicySafe: true;
  descriptionVi: string;
  descriptionEn: string;
}

export const INVENTORY_CATALOG: InventorySlotDefinition[] = [
  {
    id: 'homepage_top',
    labelVi: 'Banner đầu trang chủ',
    labelEn: 'Homepage Top Banner',
    format: '728×90 / 970×90 / Responsive',
    pricingModels: ['fixed_price', 'cpm', 'sponsorship'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 5,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Vị trí hiển thị nổi bật đầu trang chủ, luôn tách biệt với nội dung biên tập.',
    descriptionEn: 'Above-the-fold homepage banner clearly separated from editorial stories.',
  },
  {
    id: 'homepage_infeed',
    labelVi: 'Native xen kẽ dòng tin trang chủ',
    labelEn: 'Homepage In-Feed Native',
    format: 'Fluid Native Card',
    pricingModels: ['cpm', 'cpc', 'fixed_price'],
    maxConcurrentBookings: 3,
    defaultFrequencyCapPerDay: 4,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Thẻ nội dung tài trợ xen kẽ dòng tin với nhãn “Được tài trợ” rõ ràng.',
    descriptionEn: 'Native card within homepage feed with explicit Sponsored label.',
  },
  {
    id: 'desktop_sidebar',
    labelVi: 'Cột bên Desktop',
    labelEn: 'Desktop Sidebar',
    format: '300×250 / 300×600',
    pricingModels: ['fixed_price', 'cpm', 'cpc'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 6,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Khung cố định trên cột bên máy tính để bàn.',
    descriptionEn: 'Dedicated desktop right-rail placement.',
  },
  {
    id: 'category_infeed',
    labelVi: 'Banner chuyên mục',
    labelEn: 'Category In-Feed Banner',
    format: 'Fluid / Responsive',
    pricingModels: ['fixed_price', 'cpm', 'sponsorship'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 4,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Hiển thị theo chuyên mục mục tiêu như Kinh doanh, Công nghệ, Bất động sản.',
    descriptionEn: 'Targeted category feed placement (Business, Tech, Real Estate, etc.).',
  },
  {
    id: 'article_incontent',
    labelVi: 'Giữa nội dung bài viết',
    labelEn: 'Article In-Content',
    format: 'Responsive In-Article',
    pricingModels: ['cpm', 'cpc'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 3,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Chèn giữa đoạn đọc với khoảng trống an toàn tránh nhấn nhầm.',
    descriptionEn: 'Mid-article placement with safe spacing to prevent accidental clicks.',
  },
  {
    id: 'article_bottom',
    labelVi: 'Cuối bài viết',
    labelEn: 'Article Bottom',
    format: '728×90 / Responsive',
    pricingModels: ['fixed_price', 'cpm', 'cpc'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 4,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Vị trí sau khi độc giả hoàn tất bài viết.',
    descriptionEn: 'Post-article placement below editorial content.',
  },
  {
    id: 'footer_banner',
    labelVi: 'Banner chân trang',
    labelEn: 'Footer Banner',
    format: '970×90 / Responsive',
    pricingModels: ['fixed_price', 'cpm'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 5,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Hiển thị toàn trang tại khu vực chân trang.',
    descriptionEn: 'Site-wide footer placement.',
  },
  {
    id: 'mobile_responsive',
    labelVi: 'Responsive di động',
    labelEn: 'Mobile Responsive Placement',
    format: '320×100 / Fluid',
    pricingModels: ['cpm', 'cpc', 'fixed_price'],
    maxConcurrentBookings: 2,
    defaultFrequencyCapPerDay: 3,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Thiết kế riêng cho màn hình điện thoại, giữ ổn định bố cục CLS.',
    descriptionEn: 'Mobile-first placement preserving layout stability.',
  },
  {
    id: 'newsletter_sponsorship',
    labelVi: 'Tài trợ bản tin (Newsletter)',
    labelEn: 'Newsletter Sponsorship',
    format: 'Header + Mid-box Sponsor',
    pricingModels: ['sponsorship', 'fixed_price'],
    maxConcurrentBookings: 1,
    defaultFrequencyCapPerDay: 1,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Tài trợ độc quyền từng kỳ Daily Morning, Evening Digest hoặc Weekly Radar.',
    descriptionEn: 'Exclusive sponsor slot inside VISTA Daily / Weekly newsletter editions.',
  },
  {
    id: 'sponsored_article',
    labelVi: 'Bài viết tài trợ (Branded Content)',
    labelEn: 'Sponsored Article Placement',
    format: 'Full Editorial-Layout Feature',
    pricingModels: ['sponsorship', 'fixed_price'],
    maxConcurrentBookings: 4,
    defaultFrequencyCapPerDay: 2,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Bài phân tích hợp tác thương hiệu có nhãn công bố tài trợ và duyệt biên tập.',
    descriptionEn: 'Branded editorial feature with mandatory sponsorship disclosure and editor review.',
  },
  {
    id: 'native_card',
    labelVi: 'Thẻ Native thương hiệu',
    labelEn: 'Native Advertising Card',
    format: 'Editorial Card + Disclosure',
    pricingModels: ['cpm', 'cpc', 'sponsorship'],
    maxConcurrentBookings: 3,
    defaultFrequencyCapPerDay: 3,
    requiresSponsorLabel: true,
    adsensePolicySafe: true,
    descriptionVi: 'Thẻ quảng cáo tự nhiên có huy hiệu phân biệt rõ với bài tin tức.',
    descriptionEn: 'Native discovery card with clear visual separation from news items.',
  },
];

export interface AdvertisingPackage {
  id: string;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  placementIds: InventorySlotId[];
  pricingModel: PricingModel;
  /** Null means "Contact for quote / Unapproved" — never fabricate public prices. */
  priceVnd: number | null;
  priceApproved: boolean;
  durationDays: number;
  estimatedImpressionsLabel: string;
  active: boolean;
  updatedAt: string;
}

export interface AgencyRecord {
  id: string;
  name: string;
  taxCode: string;
  contactName: string;
  contactEmail: string;
  commissionPct: number;
  status: 'active' | 'pending' | 'paused';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertiserProfile {
  id: string;
  ownerUid: string;
  companyName: string;
  businessType: 'direct_brand' | 'agency' | 'sme' | 'startup' | 'enterprise';
  taxCode: string;
  website: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  verificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommercialCampaignRequest {
  id: string;
  ownerUid: string;
  advertiserId: string;
  advertiserName: string;
  agencyId: string | null;
  packageId: string | null;
  title: string;
  lifecycleStage: LifecycleStage;
  pricingModel: PricingModel;
  placementId: InventorySlotId;
  categories: string[];
  creativeHeadline: string;
  creativeSummary: string;
  creativeImageUrl: string;
  targetUrl: string;
  sponsorLabel: string;
  startDate: string;
  endDate: string;
  budgetVnd: number;
  frequencyCapPerDay: number;
  dailyDeliveryLimit: number;
  pacing: 'even' | 'accelerated';
  impressions: number;
  clicks: number;
  reviewNote: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryBooking {
  id: string;
  campaignId: string;
  campaignTitle: string;
  advertiserName: string;
  placementId: InventorySlotId;
  startDate: string;
  endDate: string;
  status: 'reserved' | 'confirmed' | 'released';
  createdAt: string;
}

export interface CommercialInvoice {
  id: string;
  invoiceNumber: string;
  ownerUid: string;
  advertiserId: string;
  advertiserName: string;
  campaignId: string | null;
  currency: CommercialCurrency;
  subtotalVnd: number;
  taxRatePct: number;
  taxAmountVnd: number;
  totalVnd: number;
  status: 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';
  paymentMode: 'manual_bank_transfer_only' | 'disabled_unconfigured';
  dueDate: string;
  notes: string;
  persistenceMode: 'durable' | 'draft_pending_sync';
  createdAt: string;
  updatedAt: string;
}

export interface AffiliatePartner {
  id: string;
  name: string;
  program: string;
  trackingUrl: string;
  commissionModel: 'cpa' | 'cps' | 'cpl' | 'flat';
  commissionRateLabel: string;
  status: 'active' | 'pending' | 'paused';
  disclosureText: string;
  verifiedConversions: number;
  verifiedRevenueVnd: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommercialInquiry {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  packageId: string;
  budgetRange: string;
  message: string;
  status: 'new' | 'contacted' | 'qualified' | 'closed';
  createdAt: string;
}

export interface CommercialSettings {
  defaultCurrency: CommercialCurrency;
  defaultTaxRatePct: number;
  companyLegalName: string;
  companyTaxCode: string;
  supportEmail: string;
  requireSponsorDisclosure: true;
  autoPaymentEnabled: false;
  updatedAt: string;
  updatedBy: string;
}

export function canTransitionLifecycle(from: LifecycleStage, to: LifecycleStage): boolean {
  if (from === to) return true;
  const meta = LIFECYCLE_MAP[from];
  return Boolean(meta && meta.next.includes(to));
}

export function calculateInvoiceTotals(subtotalVnd: number, taxRatePct: number): {
  subtotalVnd: number;
  taxRatePct: number;
  taxAmountVnd: number;
  totalVnd: number;
} {
  const safeSub = Math.max(0, Math.round(Number(subtotalVnd) || 0));
  const safeRate = Math.max(0, Math.min(30, Number(taxRatePct) || 0));
  const taxAmountVnd = Math.round((safeSub * safeRate) / 100);
  return {
    subtotalVnd: safeSub,
    taxRatePct: safeRate,
    taxAmountVnd,
    totalVnd: safeSub + taxAmountVnd,
  };
}

export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && startB <= endA;
}

export function formatCommercialMoney(amountVnd: number, currency: CommercialCurrency = 'VND'): string {
  const safe = Number(amountVnd) || 0;
  if (currency === 'USD') {
    return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${Math.round(safe).toLocaleString('vi-VN')} ₫`;
}
