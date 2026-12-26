import {
  INVENTORY_CATALOG,
  calculateInvoiceTotals,
  canTransitionLifecycle,
  datesOverlap,
  type AdvertisingPackage,
  type AdvertiserProfile,
  type AffiliatePartner,
  type AgencyRecord,
  type CommercialCampaignRequest,
  type CommercialInquiry,
  type CommercialInvoice,
  type CommercialSettings,
  type InventoryBooking,
  type InventorySlotId,
  type LifecycleStage,
  type PricingModel,
} from '../src/lib/commercial.js';
import { isSafeExternalUrl } from '../src/lib/monetization.js';
import { assertFinancialWriteAllowed, registerRetentionCleanupHandler } from './vistaPersistence.js';
import { getRevenueSummary } from './vistaMonetization.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 V4.8 — Commercial Hub, Inventory Engine & Advertiser Portal Store  */
/* - Zero fabricated revenue, audience numbers, or unapproved public prices.  */
/* - Strict advertiser tenant isolation on every self-service endpoint.       */
/* - Explicit financial write durability guard (no silent prod fallback).     */
/* -------------------------------------------------------------------------- */

const VALID_SLOTS = new Set<string>(INVENTORY_CATALOG.map((s) => s.id));
const VALID_PRICING = new Set<string>(['fixed_price', 'cpm', 'cpc', 'sponsorship']);
const VALID_STAGES = new Set<string>([
  'draft',
  'submitted',
  'under_review',
  'approved',
  'awaiting_payment',
  'scheduled',
  'active',
  'completed',
  'reported',
  'archived',
]);

let commercialSettings: CommercialSettings = {
  defaultCurrency: 'VND',
  defaultTaxRatePct: 8,
  companyLegalName: 'VISTA24 Digital Media & Intelligence',
  companyTaxCode: '',
  supportEmail: 'partners@vista24.asia',
  requireSponsorDisclosure: true,
  autoPaymentEnabled: false,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

// Packages describe real formats with priceApproved=false & priceVnd=null until admin approves pricing.
const packages = new Map<string, AdvertisingPackage>([
  [
    'pkg-brand-banner',
    {
      id: 'pkg-brand-banner',
      nameVi: 'Gói Hiển thị Thương hiệu (Display)',
      nameEn: 'Brand Display Package',
      descriptionVi: 'Banner đầu trang chủ, cột bên Desktop và chân trang với giới hạn tần suất an toàn.',
      descriptionEn: 'Homepage top, desktop sidebar, and footer placements with frequency caps.',
      placementIds: ['homepage_top', 'desktop_sidebar', 'footer_banner'],
      pricingModel: 'cpm',
      priceVnd: null,
      priceApproved: false,
      durationDays: 30,
      estimatedImpressionsLabel: 'Báo giá theo kế hoạch thực tế',
      active: true,
      updatedAt: new Date().toISOString(),
    },
  ],
  [
    'pkg-sponsored-story',
    {
      id: 'pkg-sponsored-story',
      nameVi: 'Gói Nội dung Tài trợ (Branded Content)',
      nameEn: 'Sponsored Article Package',
      descriptionVi: 'Bài phân tích hợp tác thương hiệu có biên tập kiểm duyệt và nhãn tài trợ minh bạch.',
      descriptionEn: 'Editorial-reviewed branded feature with explicit sponsorship disclosure.',
      placementIds: ['sponsored_article', 'native_card'],
      pricingModel: 'sponsorship',
      priceVnd: null,
      priceApproved: false,
      durationDays: 30,
      estimatedImpressionsLabel: 'Tùy chỉnh theo chuyên mục',
      active: true,
      updatedAt: new Date().toISOString(),
    },
  ],
  [
    'pkg-newsletter-sponsor',
    {
      id: 'pkg-newsletter-sponsor',
      nameVi: 'Gói Tài trợ Bản tin VISTA Daily',
      nameEn: 'VISTA Daily Newsletter Sponsorship',
      descriptionVi: 'Tài trợ độc quyền 1 trong 5 ấn phẩm bản tin email (kích hoạt khi hoàn tất xác thực SMTP/Resend).',
      descriptionEn: 'Exclusive sponsorship inside one of five newsletter editions (live after verified sender domain).',
      placementIds: ['newsletter_sponsorship'],
      pricingModel: 'sponsorship',
      priceVnd: null,
      priceApproved: false,
      durationDays: 7,
      estimatedImpressionsLabel: 'Theo lượng đăng ký đã xác nhận',
      active: true,
      updatedAt: new Date().toISOString(),
    },
  ],
]);

const agencies = new Map<string, AgencyRecord>();
const advertiserProfiles = new Map<string, AdvertiserProfile>();
const campaignRequests = new Map<string, CommercialCampaignRequest>();
const bookings = new Map<string, InventoryBooking>();
const invoices = new Map<string, CommercialInvoice>();
const affiliates = new Map<string, AffiliatePartner>();
const inquiries: CommercialInquiry[] = [];

const MAX_RECORDS = 500;
const MAX_INQUIRIES = 300;

registerRetentionCleanupHandler(() => {
  // Release archived/expired inquiries older than 180 days
  const cutoff = Date.now() - 180 * 86_400_000;
  const before = inquiries.length;
  for (let i = inquiries.length - 1; i >= 0; i--) {
    if (inquiries[i].status === 'closed' && Date.parse(inquiries[i].createdAt) < cutoff) {
      inquiries.splice(i, 1);
    }
  }
  return before - inquiries.length;
});

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ----------------------------- Settings & Media Kit ----------------------------- */

export function getCommercialSettings(): CommercialSettings {
  return commercialSettings;
}

export function updateCommercialSettings(
  patch: Partial<CommercialSettings>,
  actor: string,
): CommercialSettings {
  commercialSettings = {
    ...commercialSettings,
    defaultCurrency: patch.defaultCurrency === 'USD' ? 'USD' : 'VND',
    defaultTaxRatePct:
      patch.defaultTaxRatePct !== undefined
        ? Math.max(0, Math.min(30, Number(patch.defaultTaxRatePct) || 0))
        : commercialSettings.defaultTaxRatePct,
    companyLegalName: String(patch.companyLegalName ?? commercialSettings.companyLegalName).trim().slice(0, 140),
    companyTaxCode: String(patch.companyTaxCode ?? commercialSettings.companyTaxCode).trim().slice(0, 40),
    supportEmail: String(patch.supportEmail ?? commercialSettings.supportEmail).trim().slice(0, 120),
    requireSponsorDisclosure: true,
    autoPaymentEnabled: false,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };
  return commercialSettings;
}

export function listPackages(activeOnly = false): AdvertisingPackage[] {
  const list = Array.from(packages.values());
  return (activeOnly ? list.filter((p) => p.active) : list).sort((a, b) =>
    a.nameVi.localeCompare(b.nameVi),
  );
}

export function upsertPackage(input: Partial<AdvertisingPackage>): {
  ok: boolean;
  error?: string;
  pkg?: AdvertisingPackage;
} {
  if (!input.id && packages.size >= 100) {
    return { ok: false, error: 'Đạt giới hạn gói quảng cáo.' };
  }
  const nameVi = String(input.nameVi || '').trim().slice(0, 120);
  if (nameVi.length < 3) return { ok: false, error: 'Tên gói quảng cáo cần tối thiểu 3 ký tự.' };
  const id = String(input.id || genId('pkg')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const existing = packages.get(id);
  const placementIds = Array.isArray(input.placementIds)
    ? input.placementIds.filter((p): p is InventorySlotId => VALID_SLOTS.has(String(p)))
    : existing?.placementIds || ['homepage_top'];
  const pricingModel: PricingModel = VALID_PRICING.has(String(input.pricingModel))
    ? (input.pricingModel as PricingModel)
    : existing?.pricingModel || 'fixed_price';
  const rawPrice = input.priceVnd;
  const priceVnd =
    rawPrice === null || rawPrice === undefined || rawPrice === ('' as unknown)
      ? null
      : Math.max(0, Math.round(Number(rawPrice) || 0));

  const pkg: AdvertisingPackage = {
    id,
    nameVi,
    nameEn: String(input.nameEn ?? existing?.nameEn ?? nameVi).trim().slice(0, 120),
    descriptionVi: String(input.descriptionVi ?? existing?.descriptionVi ?? '').trim().slice(0, 400),
    descriptionEn: String(input.descriptionEn ?? existing?.descriptionEn ?? '').trim().slice(0, 400),
    placementIds: placementIds.length > 0 ? placementIds : ['homepage_top'],
    pricingModel,
    priceVnd,
    priceApproved: priceVnd !== null ? Boolean(input.priceApproved) : false,
    durationDays: Math.max(1, Math.min(365, Math.round(Number(input.durationDays ?? existing?.durationDays ?? 30)))),
    estimatedImpressionsLabel: String(
      input.estimatedImpressionsLabel ?? existing?.estimatedImpressionsLabel ?? 'Báo giá theo kế hoạch',
    )
      .trim()
      .slice(0, 80),
    active: input.active !== undefined ? Boolean(input.active) : existing?.active ?? true,
    updatedAt: new Date().toISOString(),
  };
  packages.set(id, pkg);
  return { ok: true, pkg };
}

export function deletePackage(id: string): boolean {
  return packages.delete(id);
}

/* ---------------------------------- Agencies ---------------------------------- */

export function listAgencies(): AgencyRecord[] {
  return Array.from(agencies.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertAgency(input: Partial<AgencyRecord>): {
  ok: boolean;
  error?: string;
  agency?: AgencyRecord;
} {
  if (!input.id && agencies.size >= MAX_RECORDS) return { ok: false, error: 'Agency store limit reached.' };
  const name = String(input.name || '').trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: 'Tên agency cần tối thiểu 2 ký tự.' };
  const id = String(input.id || genId('ag')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const existing = agencies.get(id);
  const now = new Date().toISOString();
  const agency: AgencyRecord = {
    id,
    name,
    taxCode: String(input.taxCode ?? existing?.taxCode ?? '').trim().slice(0, 40),
    contactName: String(input.contactName ?? existing?.contactName ?? '').trim().slice(0, 100),
    contactEmail: String(input.contactEmail ?? existing?.contactEmail ?? '').trim().slice(0, 160),
    commissionPct: Math.max(0, Math.min(50, Number(input.commissionPct ?? existing?.commissionPct ?? 0))),
    status:
      input.status === 'active' || input.status === 'pending' || input.status === 'paused'
        ? input.status
        : existing?.status || 'pending',
    notes: String(input.notes ?? existing?.notes ?? '').trim().slice(0, 400),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  agencies.set(id, agency);
  return { ok: true, agency };
}

export function deleteAgency(id: string): boolean {
  return agencies.delete(id);
}

/* ---------------------------- Advertiser Self-Service ---------------------------- */

export function getAdvertiserProfileByOwner(ownerUid: string): AdvertiserProfile | null {
  for (const p of advertiserProfiles.values()) {
    if (p.ownerUid === ownerUid) return p;
  }
  return null;
}

export function listAdvertiserProfiles(): AdvertiserProfile[] {
  return Array.from(advertiserProfiles.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertAdvertiserProfile(
  ownerUid: string,
  input: Partial<AdvertiserProfile>,
  isStaffReviewer = false,
): { ok: boolean; error?: string; profile?: AdvertiserProfile } {
  const companyName = String(input.companyName || '').trim().slice(0, 140);
  if (companyName.length < 2) return { ok: false, error: 'Tên doanh nghiệp cần tối thiểu 2 ký tự.' };
  const contactEmail = String(input.contactEmail || '').trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactEmail)) {
    return { ok: false, error: 'Email doanh nghiệp không hợp lệ.' };
  }
  const existing = getAdvertiserProfileByOwner(ownerUid) || (input.id ? advertiserProfiles.get(input.id) : null) || null;
  if (existing && existing.ownerUid !== ownerUid && !isStaffReviewer) {
    return { ok: false, error: 'Không có quyền truy cập hồ sơ nhà quảng cáo khác.' };
  }
  if (!existing && advertiserProfiles.size >= MAX_RECORDS) {
    return { ok: false, error: 'Đã đạt giới hạn hồ sơ nhà quảng cáo trên instance hiện tại.' };
  }

  const website = String(input.website ?? existing?.website ?? '').trim();
  const safeWebsite = website && isSafeExternalUrl(website) ? website.slice(0, 240) : '';
  const now = new Date().toISOString();
  const id = existing?.id || genId('advp');
  const nextStatus: AdvertiserProfile['verificationStatus'] =
    isStaffReviewer &&
    input.verificationStatus &&
    ['unverified', 'pending', 'verified', 'rejected'].includes(input.verificationStatus)
      ? input.verificationStatus
      : existing?.verificationStatus === 'verified'
        ? 'verified'
        : input.taxCode
          ? 'pending'
          : 'unverified';

  const profile: AdvertiserProfile = {
    id,
    ownerUid: existing?.ownerUid || ownerUid,
    companyName,
    businessType:
      input.businessType === 'agency' ||
      input.businessType === 'sme' ||
      input.businessType === 'startup' ||
      input.businessType === 'enterprise'
        ? input.businessType
        : existing?.businessType || 'direct_brand',
    taxCode: String(input.taxCode ?? existing?.taxCode ?? '').trim().slice(0, 40),
    website: safeWebsite,
    contactName: String(input.contactName ?? existing?.contactName ?? '').trim().slice(0, 100),
    contactEmail,
    contactPhone: String(input.contactPhone ?? existing?.contactPhone ?? '').trim().slice(0, 30),
    address: String(input.address ?? existing?.address ?? '').trim().slice(0, 240),
    verificationStatus: nextStatus,
    verificationNote: isStaffReviewer
      ? String(input.verificationNote ?? existing?.verificationNote ?? '').trim().slice(0, 300)
      : existing?.verificationNote || '',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  advertiserProfiles.set(id, profile);
  return { ok: true, profile };
}

/* --------------------- Inventory Availability & Conflict Check --------------------- */

export function checkInventoryAvailability(params: {
  placementId: InventorySlotId;
  startDate: string;
  endDate: string;
  excludeCampaignId?: string;
}): {
  available: boolean;
  maxConcurrent: number;
  overlappingCount: number;
  conflictingCampaigns: { id: string; title: string; startDate: string; endDate: string }[];
} {
  const slot = INVENTORY_CATALOG.find((s) => s.id === params.placementId);
  const maxConcurrent = slot?.maxConcurrentBookings ?? 2;
  const conflicts: { id: string; title: string; startDate: string; endDate: string }[] = [];

  for (const b of bookings.values()) {
    if (b.status === 'released') continue;
    if (params.excludeCampaignId && b.campaignId === params.excludeCampaignId) continue;
    if (b.placementId !== params.placementId) continue;
    if (datesOverlap(b.startDate, b.endDate, params.startDate, params.endDate)) {
      conflicts.push({
        id: b.campaignId,
        title: b.campaignTitle,
        startDate: b.startDate,
        endDate: b.endDate,
      });
    }
  }

  return {
    available: conflicts.length < maxConcurrent,
    maxConcurrent,
    overlappingCount: conflicts.length,
    conflictingCampaigns: conflicts,
  };
}

export function listBookings(): InventoryBooking[] {
  return Array.from(bookings.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ----------------------- Campaign Lifecycle & Tenant Isolation ---------------------- */

export function listCampaignRequests(opts?: { ownerUid?: string; isStaff?: boolean }): CommercialCampaignRequest[] {
  const list = Array.from(campaignRequests.values());
  const filtered = opts?.isStaff
    ? list
    : list.filter((c) => opts?.ownerUid && c.ownerUid === opts.ownerUid);
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getCampaignRequestById(
  id: string,
  actor: { uid: string; isStaff: boolean },
): { ok: boolean; status: number; item?: CommercialCampaignRequest; error?: string } {
  const item = campaignRequests.get(id);
  if (!item) return { ok: false, status: 404, error: 'Không tìm thấy chiến dịch.' };
  if (!actor.isStaff && item.ownerUid !== actor.uid) {
    return { ok: false, status: 403, error: 'Không có quyền truy cập chiến dịch của nhà quảng cáo khác.' };
  }
  return { ok: true, status: 200, item };
}

export function createCampaignRequest(
  ownerUid: string,
  input: Partial<CommercialCampaignRequest>,
  isStaff = false,
): { ok: boolean; status?: number; error?: string; item?: CommercialCampaignRequest; availability?: ReturnType<typeof checkInventoryAvailability> } {
  if (campaignRequests.size >= MAX_RECORDS) {
    return { ok: false, status: 429, error: 'Đã đạt giới hạn chiến dịch trên instance hiện tại.' };
  }
  const title = String(input.title || '').trim().slice(0, 140);
  if (title.length < 3) return { ok: false, status: 400, error: 'Tên chiến dịch cần tối thiểu 3 ký tự.' };
  const placementId: InventorySlotId = VALID_SLOTS.has(String(input.placementId))
    ? (input.placementId as InventorySlotId)
    : 'homepage_top';
  const startDate = String(input.startDate || '').trim().slice(0, 10);
  const endDate = String(input.endDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate) {
    return { ok: false, status: 400, error: 'Khoảng thời gian chiến dịch không hợp lệ (YYYY-MM-DD).' };
  }
  const targetUrl = String(input.targetUrl || '').trim();
  if (targetUrl && !isSafeExternalUrl(targetUrl)) {
    return { ok: false, status: 400, error: 'URL đích phải dùng http/https công khai hợp lệ.' };
  }
  const creativeImageUrl = String(input.creativeImageUrl || '').trim();
  if (creativeImageUrl && !isSafeExternalUrl(creativeImageUrl) && !creativeImageUrl.startsWith('data:image/')) {
    return { ok: false, status: 400, error: 'URL ảnh creative không hợp lệ.' };
  }

  const availability = checkInventoryAvailability({ placementId, startDate, endDate });
  if (!availability.available) {
    return {
      ok: false,
      status: 409,
      error: `Vị trí ${placementId} đã kín lịch trong khoảng thời gian ${startDate} → ${endDate}.`,
      availability,
    };
  }

  const profile = getAdvertiserProfileByOwner(ownerUid);
  const requestedStage: LifecycleStage =
    input.lifecycleStage === 'submitted' ? 'submitted' : 'draft';
  const slotMeta = INVENTORY_CATALOG.find((s) => s.id === placementId);
  const now = new Date().toISOString();
  const id = genId('cmp');

  const item: CommercialCampaignRequest = {
    id,
    ownerUid: isStaff && input.ownerUid ? String(input.ownerUid).slice(0, 128) : ownerUid,
    advertiserId: profile?.id || String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(profile?.companyName || input.advertiserName || 'Nhà quảng cáo').trim().slice(0, 120),
    agencyId: input.agencyId ? String(input.agencyId).slice(0, 64) : null,
    packageId: input.packageId ? String(input.packageId).slice(0, 64) : null,
    title,
    lifecycleStage: requestedStage,
    pricingModel: VALID_PRICING.has(String(input.pricingModel)) ? (input.pricingModel as PricingModel) : 'fixed_price',
    placementId,
    categories: Array.isArray(input.categories)
      ? input.categories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : [],
    creativeHeadline: String(input.creativeHeadline || title).trim().slice(0, 120),
    creativeSummary: String(input.creativeSummary || '').trim().slice(0, 320),
    creativeImageUrl: creativeImageUrl.slice(0, 600),
    targetUrl: targetUrl.slice(0, 500),
    sponsorLabel: String(input.sponsorLabel || 'Được tài trợ').trim().slice(0, 40) || 'Được tài trợ',
    startDate,
    endDate,
    budgetVnd: Math.max(0, Math.min(100_000_000_000, Math.round(Number(input.budgetVnd) || 0))),
    frequencyCapPerDay: Math.max(
      1,
      Math.min(50, Math.round(Number(input.frequencyCapPerDay) || slotMeta?.defaultFrequencyCapPerDay || 4)),
    ),
    dailyDeliveryLimit: Math.max(0, Math.round(Number(input.dailyDeliveryLimit) || 0)),
    pacing: input.pacing === 'accelerated' ? 'accelerated' : 'even',
    impressions: 0,
    clicks: 0,
    reviewNote: '',
    reviewedBy: null,
    createdAt: now,
    updatedAt: now,
  };

  campaignRequests.set(id, item);
  return { ok: true, status: 201, item, availability };
}

export function transitionCampaignLifecycle(
  id: string,
  targetStage: LifecycleStage,
  actor: { uid: string; name: string; isStaff: boolean },
  note = '',
): { ok: boolean; status: number; error?: string; item?: CommercialCampaignRequest } {
  const existing = campaignRequests.get(id);
  if (!existing) return { ok: false, status: 404, error: 'Không tìm thấy chiến dịch.' };
  if (!VALID_STAGES.has(targetStage)) {
    return { ok: false, status: 400, error: `Trạng thái không hợp lệ: ${targetStage}` };
  }
  if (!actor.isStaff) {
    if (existing.ownerUid !== actor.uid) {
      return { ok: false, status: 403, error: 'Không có quyền thao tác chiến dịch của tài khoản khác.' };
    }
    if (targetStage !== 'submitted' && targetStage !== 'archived' && targetStage !== 'draft') {
      return { ok: false, status: 403, error: 'Chỉ quản trị thương mại VISTA24 mới được duyệt hoặc kích hoạt chiến dịch.' };
    }
  }
  if (!canTransitionLifecycle(existing.lifecycleStage, targetStage)) {
    return {
      ok: false,
      status: 409,
      error: `Không thể chuyển trạng thái từ "${existing.lifecycleStage}" sang "${targetStage}".`,
    };
  }

  // Reserve booking when approved/scheduled/active and verify no conflict
  if (targetStage === 'approved' || targetStage === 'scheduled' || targetStage === 'active') {
    const avail = checkInventoryAvailability({
      placementId: existing.placementId,
      startDate: existing.startDate,
      endDate: existing.endDate,
      excludeCampaignId: existing.id,
    });
    if (!avail.available) {
      return {
        ok: false,
        status: 409,
        error: `Xung đột lịch vị trí ${existing.placementId} (${avail.overlappingCount}/${avail.maxConcurrent}).`,
      };
    }
    const existingBooking = Array.from(bookings.values()).find((b) => b.campaignId === existing.id);
    if (existingBooking) {
      existingBooking.status = targetStage === 'approved' ? 'reserved' : 'confirmed';
    } else {
      const bId = genId('bk');
      bookings.set(bId, {
        id: bId,
        campaignId: existing.id,
        campaignTitle: existing.title,
        advertiserName: existing.advertiserName,
        placementId: existing.placementId,
        startDate: existing.startDate,
        endDate: existing.endDate,
        status: targetStage === 'approved' ? 'reserved' : 'confirmed',
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (targetStage === 'completed' || targetStage === 'archived') {
    for (const b of bookings.values()) {
      if (b.campaignId === existing.id) b.status = 'released';
    }
  }

  existing.lifecycleStage = targetStage;
  existing.reviewNote = String(note || existing.reviewNote).trim().slice(0, 300);
  if (actor.isStaff) existing.reviewedBy = actor.name;
  existing.updatedAt = new Date().toISOString();
  return { ok: true, status: 200, item: existing };
}

/* ---------------------------- Invoices & Affiliates ---------------------------- */

export function listCommercialInvoices(opts?: { ownerUid?: string; isStaff?: boolean }): CommercialInvoice[] {
  const list = Array.from(invoices.values());
  const filtered = opts?.isStaff
    ? list
    : list.filter((inv) => opts?.ownerUid && inv.ownerUid === opts.ownerUid);
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createCommercialInvoice(input: {
  ownerUid: string;
  advertiserId: string;
  advertiserName: string;
  campaignId?: string | null;
  subtotalVnd: number;
  taxRatePct?: number;
  dueDate?: string;
  notes?: string;
  source?: 'client_firestore' | 'server_api';
  allowDegradedDraft?: boolean;
}): { ok: boolean; status: number; error?: string; invoice?: CommercialInvoice; warning?: string } {
  const guard = assertFinancialWriteAllowed({
    source: input.source,
    allowDegradedDraft: input.allowDegradedDraft,
  });
  if (!guard.allowed) {
    return { ok: false, status: 503, error: guard.reason };
  }
  const totals = calculateInvoiceTotals(
    input.subtotalVnd,
    input.taxRatePct ?? commercialSettings.defaultTaxRatePct,
  );
  const now = new Date().toISOString();
  const id = genId('inv');
  const invoiceNumber = `V24-${new Date().getFullYear()}-${String(invoices.size + 1).padStart(4, '0')}`;
  const invoice: CommercialInvoice = {
    id,
    invoiceNumber,
    ownerUid: String(input.ownerUid || '').slice(0, 128),
    advertiserId: String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(input.advertiserName || 'Nhà quảng cáo').trim().slice(0, 120),
    campaignId: input.campaignId ? String(input.campaignId).slice(0, 64) : null,
    currency: commercialSettings.defaultCurrency,
    ...totals,
    status: 'draft',
    paymentMode: 'disabled_unconfigured',
    dueDate: String(input.dueDate || '').trim().slice(0, 20),
    notes: String(input.notes || '').trim().slice(0, 300),
    persistenceMode: guard.mode === 'durable' ? 'durable' : 'draft_pending_sync',
    createdAt: now,
    updatedAt: now,
  };
  invoices.set(id, invoice);
  return { ok: true, status: 201, invoice, warning: guard.reason };
}

/**
 * Authoritative server-side invoice lookup for payment webhooks.
 * Matches exact invoice id, invoiceNumber, or numeric orderCode suffix.
 */
export function findCommercialInvoiceByOrderCode(orderCode: string): CommercialInvoice | null {
  const needle = String(orderCode || '').trim();
  if (!needle) return null;
  const direct = invoices.get(needle);
  if (direct) return direct;
  const lower = needle.toLowerCase();
  for (const inv of invoices.values()) {
    if (inv.invoiceNumber.toLowerCase() === lower) return inv;
    const digits = inv.invoiceNumber.replace(/[^0-9]/g, '');
    if (digits && digits === needle.replace(/[^0-9]/g, '') && needle.replace(/[^0-9]/g, '').length >= 4) {
      return inv;
    }
  }
  return null;
}

/**
 * Settles a server-side invoice idempotently from a verified PayOS webhook.
 * Rejects wrong currency, non-integer/mismatched amounts, cancelled invoices,
 * and conflicting double-settlements with different references.
 */
export function settleCommercialInvoiceFromWebhook(opts: {
  orderCode: string;
  amountVnd: number;
  currency: string;
  reference: string;
}): {
  ok: boolean;
  status: number;
  duplicate?: boolean;
  error?: string;
  invoice?: CommercialInvoice;
} {
  const inv = findCommercialInvoiceByOrderCode(opts.orderCode);
  if (!inv) {
    return { ok: false, status: 404, error: 'Không tìm thấy hóa đơn/đơn hàng tương ứng trên máy chủ.' };
  }
  if (inv.currency.toUpperCase() !== opts.currency.toUpperCase()) {
    return { ok: false, status: 400, error: 'Đơn vị tiền tệ giao dịch không khớp với hóa đơn.' };
  }
  if (!Number.isInteger(opts.amountVnd) || opts.amountVnd <= 0 || opts.amountVnd !== inv.totalVnd) {
    return { ok: false, status: 409, error: 'Số tiền thanh toán không khớp chính xác với giá trị hóa đơn.' };
  }
  if (inv.status === 'cancelled') {
    return { ok: false, status: 409, error: 'Hóa đơn đã bị hủy; không thể đối soát thanh toán.' };
  }
  const refMarker = `[payos_ref:${opts.reference}]`;
  if (inv.status === 'paid') {
    if (inv.notes.includes(refMarker)) {
      return { ok: true, status: 200, duplicate: true, invoice: inv };
    }
    return { ok: false, status: 409, error: 'Hóa đơn đã được thanh toán bởi một giao dịch khác.' };
  }
  inv.status = 'paid';
  inv.notes = `${inv.notes ? `${inv.notes} ` : ''}${refMarker}`.slice(0, 300);
  inv.updatedAt = new Date().toISOString();
  invoices.set(inv.id, inv);
  return { ok: true, status: 200, duplicate: false, invoice: inv };
}

export function listAffiliates(): AffiliatePartner[] {
  return Array.from(affiliates.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertAffiliate(input: Partial<AffiliatePartner>): {
  ok: boolean;
  error?: string;
  affiliate?: AffiliatePartner;
} {
  const name = String(input.name || '').trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: 'Tên đối tác affiliate cần tối thiểu 2 ký tự.' };
  const trackingUrl = String(input.trackingUrl || '').trim();
  if (trackingUrl && !isSafeExternalUrl(trackingUrl)) {
    return { ok: false, error: 'URL theo dõi affiliate không hợp lệ.' };
  }
  const id = String(input.id || genId('aff')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const existing = affiliates.get(id);
  const now = new Date().toISOString();
  const affiliate: AffiliatePartner = {
    id,
    name,
    program: String(input.program ?? existing?.program ?? '').trim().slice(0, 100),
    trackingUrl: trackingUrl.slice(0, 400),
    commissionModel:
      input.commissionModel === 'cpa' ||
      input.commissionModel === 'cps' ||
      input.commissionModel === 'cpl' ||
      input.commissionModel === 'flat'
        ? input.commissionModel
        : existing?.commissionModel || 'cps',
    commissionRateLabel: String(input.commissionRateLabel ?? existing?.commissionRateLabel ?? '').trim().slice(0, 40),
    status:
      input.status === 'active' || input.status === 'pending' || input.status === 'paused'
        ? input.status
        : existing?.status || 'pending',
    disclosureText:
      String(input.disclosureText ?? existing?.disclosureText ?? 'Liên kết tiếp thị liên kết — VISTA24 có thể nhận hoa hồng không làm tăng giá của bạn.').slice(0, 200),
    verifiedConversions: Math.max(0, Math.round(Number(existing?.verifiedConversions ?? 0))),
    verifiedRevenueVnd: Math.max(0, Math.round(Number(existing?.verifiedRevenueVnd ?? 0))),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  affiliates.set(id, affiliate);
  return { ok: true, affiliate };
}

/* ------------------------------- Inquiries & Overview ------------------------------- */

export function submitCommercialInquiry(input: Partial<CommercialInquiry>): {
  ok: boolean;
  error?: string;
  inquiry?: CommercialInquiry;
} {
  const companyName = String(input.companyName || '').trim().slice(0, 140);
  const contactName = String(input.contactName || '').trim().slice(0, 100);
  const email = String(input.email || '').trim().toLowerCase().slice(0, 160);
  if (companyName.length < 2 || contactName.length < 2) {
    return { ok: false, error: 'Vui lòng nhập tên công ty và người liên hệ.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email liên hệ không hợp lệ.' };
  }
  const inquiry: CommercialInquiry = {
    id: genId('inq'),
    companyName,
    contactName,
    email,
    phone: String(input.phone || '').trim().slice(0, 30),
    packageId: String(input.packageId || '').trim().slice(0, 64),
    budgetRange: String(input.budgetRange || '').trim().slice(0, 60),
    message: String(input.message || '').trim().slice(0, 1000),
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  inquiries.unshift(inquiry);
  if (inquiries.length > MAX_INQUIRIES) inquiries.length = MAX_INQUIRIES;
  return { ok: true, inquiry };
}

export function listCommercialInquiries(): CommercialInquiry[] {
  return [...inquiries];
}

export function getCommercialOverview() {
  const revenue = getRevenueSummary();
  const invList = Array.from(invoices.values());
  const cmpList = Array.from(campaignRequests.values());
  return {
    settings: commercialSettings,
    counts: {
      advertiserProfiles: advertiserProfiles.size,
      agencies: agencies.size,
      inventorySlots: INVENTORY_CATALOG.length,
      packages: packages.size,
      campaignRequests: cmpList.length,
      pendingReview: cmpList.filter((c) => c.lifecycleStage === 'submitted' || c.lifecycleStage === 'under_review').length,
      activeBookings: Array.from(bookings.values()).filter((b) => b.status !== 'released').length,
      invoices: invList.length,
      affiliates: affiliates.size,
      inquiries: inquiries.length,
    },
    financials: {
      currency: commercialSettings.defaultCurrency,
      directContractedVnd: revenue.directAdvertising.contractedRevenueVnd,
      directInvoicedVnd: revenue.directAdvertising.invoicedRevenueVnd,
      directCollectedVnd: revenue.directAdvertising.collectedRevenueVnd,
      commercialDraftInvoicesVnd: invList.reduce((s, i) => s + i.totalVnd, 0),
      affiliateVerifiedRevenueVnd: Array.from(affiliates.values()).reduce((s, a) => s + a.verifiedRevenueVnd, 0),
      autoPaymentEnabled: false,
      note: 'All figures reflect real recorded entries only. Automated online billing stays disabled.',
    },
  };
}

/* ----------------------- Coupons/Promotions & Refund Ledger ----------------------- */

export interface CommercialCoupon {
  code: string;
  discountPct: number;
  maxDiscountVnd: number;
  minSubtotalVnd: number;
  active: boolean;
  expiresAt: string | null;
  note: string;
  updatedAt: string;
}

export interface RefundRequestRecord {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  requestedByUid: string;
  amountVnd: number;
  reason: string;
  status: 'requested' | 'under_review' | 'approved_manual' | 'rejected' | 'completed_manual';
  reviewedBy: string | null;
  executionMode: 'manual_only_billing_disabled';
  createdAt: string;
  updatedAt: string;
}

const coupons = new Map<string, CommercialCoupon>();
const refundRequests = new Map<string, RefundRequestRecord>();

export function listCoupons(): CommercialCoupon[] {
  return Array.from(coupons.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertCoupon(input: Partial<CommercialCoupon>): {
  ok: boolean;
  status: number;
  error?: string;
  coupon?: CommercialCoupon;
} {
  const code = String(input.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  if (code.length < 3) {
    return { ok: false, status: 400, error: 'Mã ưu đãi cần tối thiểu 3 ký tự chữ/số.' };
  }
  const discountPct = Math.max(0, Math.min(100, Number(input.discountPct ?? 0)));
  if (discountPct <= 0) {
    return { ok: false, status: 400, error: 'Tỷ lệ giảm giá phải lớn hơn 0%.' };
  }
  const coupon: CommercialCoupon = {
    code,
    discountPct,
    maxDiscountVnd: Math.max(0, Math.round(Number(input.maxDiscountVnd ?? 0))),
    minSubtotalVnd: Math.max(0, Math.round(Number(input.minSubtotalVnd ?? 0))),
    active: input.active !== undefined ? Boolean(input.active) : true,
    expiresAt: input.expiresAt ? String(input.expiresAt).slice(0, 32) : null,
    note: String(input.note || '').trim().slice(0, 200),
    updatedAt: new Date().toISOString(),
  };
  coupons.set(code, coupon);
  return { ok: true, status: 200, coupon };
}

export function validateCouponCode(
  rawCode: string,
  subtotalVnd: number,
  env = process.env,
): {
  valid: boolean;
  billingActive: boolean;
  discountVnd: number;
  finalSubtotalVnd: number;
  error?: string;
  coupon?: CommercialCoupon;
} {
  const billingActive = String(env.VISTA_ENABLE_BILLING || '').trim().toLowerCase() === 'true';
  const code = String(rawCode || '').trim().toUpperCase();
  const safeSubtotal = Math.max(0, Math.round(Number(subtotalVnd) || 0));
  const coupon = coupons.get(code);
  if (!coupon || !coupon.active) {
    return {
      valid: false,
      billingActive,
      discountVnd: 0,
      finalSubtotalVnd: safeSubtotal,
      error: 'Mã ưu đãi không tồn tại hoặc đã ngừng áp dụng.',
    };
  }
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now()) {
    return {
      valid: false,
      billingActive,
      discountVnd: 0,
      finalSubtotalVnd: safeSubtotal,
      error: 'Mã ưu đãi đã hết hạn.',
    };
  }
  if (safeSubtotal < coupon.minSubtotalVnd) {
    return {
      valid: false,
      billingActive,
      discountVnd: 0,
      finalSubtotalVnd: safeSubtotal,
      error: `Giá trị đơn tối thiểu để áp dụng mã là ${coupon.minSubtotalVnd.toLocaleString('vi-VN')} VND.`,
    };
  }
  const rawDiscount = Math.round((safeSubtotal * coupon.discountPct) / 100);
  const discountVnd = coupon.maxDiscountVnd > 0 ? Math.min(rawDiscount, coupon.maxDiscountVnd) : rawDiscount;
  return {
    valid: true,
    billingActive,
    discountVnd,
    finalSubtotalVnd: Math.max(0, safeSubtotal - discountVnd),
    coupon,
  };
}

export function listRefundRequests(opts?: { ownerUid?: string; isStaff?: boolean }): RefundRequestRecord[] {
  const list = Array.from(refundRequests.values());
  const filtered = opts?.isStaff
    ? list
    : list.filter((r) => opts?.ownerUid && r.requestedByUid === opts.ownerUid);
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createRefundRequest(input: {
  invoiceId: string;
  requestedByUid: string;
  reason: string;
  isStaff?: boolean;
  source?: 'client_firestore' | 'server_api';
  allowDegradedDraft?: boolean;
}): { ok: boolean; status: number; error?: string; refund?: RefundRequestRecord } {
  const guard = assertFinancialWriteAllowed({
    source: input.source,
    allowDegradedDraft: input.allowDegradedDraft,
  });
  if (!guard.allowed) {
    return { ok: false, status: 503, error: guard.reason };
  }
  const inv = invoices.get(String(input.invoiceId || '').trim());
  if (!inv) {
    return { ok: false, status: 404, error: 'Không tìm thấy hóa đơn cần hoàn tiền.' };
  }
  if (!input.isStaff && inv.ownerUid !== input.requestedByUid) {
    return { ok: false, status: 403, error: 'Không có quyền yêu cầu hoàn tiền cho hóa đơn của tài khoản khác.' };
  }
  if (inv.status !== 'paid') {
    return { ok: false, status: 409, error: 'Chỉ có thể tạo yêu cầu hoàn tiền cho hóa đơn đã thanh toán.' };
  }
  const reason = String(input.reason || '').trim().slice(0, 300);
  if (reason.length < 5) {
    return { ok: false, status: 400, error: 'Vui lòng nêu rõ lý do hoàn tiền (tối thiểu 5 ký tự).' };
  }
  const now = new Date().toISOString();
  const refund: RefundRequestRecord = {
    id: genId('ref'),
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    requestedByUid: input.requestedByUid,
    amountVnd: inv.totalVnd,
    reason,
    status: 'requested',
    reviewedBy: null,
    executionMode: 'manual_only_billing_disabled',
    createdAt: now,
    updatedAt: now,
  };
  refundRequests.set(refund.id, refund);
  return { ok: true, status: 201, refund };
}

export function updateRefundRequestStatus(
  id: string,
  status: RefundRequestRecord['status'],
  actorName: string,
): { ok: boolean; status: number; error?: string; refund?: RefundRequestRecord } {
  const existing = refundRequests.get(id);
  if (!existing) return { ok: false, status: 404, error: 'Không tìm thấy yêu cầu hoàn tiền.' };
  if (!['requested', 'under_review', 'approved_manual', 'rejected', 'completed_manual'].includes(status)) {
    return { ok: false, status: 400, error: 'Trạng thái hoàn tiền không hợp lệ.' };
  }
  existing.status = status;
  existing.reviewedBy = String(actorName || 'staff').slice(0, 100);
  existing.updatedAt = new Date().toISOString();
  return { ok: true, status: 200, refund: { ...existing } };
}

export function resetCommercialForTests(): void {
  agencies.clear();
  advertiserProfiles.clear();
  campaignRequests.clear();
  bookings.clear();
  invoices.clear();
  affiliates.clear();
  coupons.clear();
  refundRequests.clear();
  inquiries.length = 0;
}
