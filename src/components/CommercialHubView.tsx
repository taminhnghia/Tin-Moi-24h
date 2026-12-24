import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Inbox,
  Layers,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type { Lang, UserProfile } from '../types';
import { auth } from '../lib/firebase';
import {
  CAMPAIGN_LIFECYCLE,
  INVENTORY_CATALOG,
  LIFECYCLE_MAP,
  formatCommercialMoney,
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
} from '../lib/commercial';

interface CommercialHubViewProps {
  lang: Lang;
  user: UserProfile;
  onOpenAdSenseCenter: () => void;
}

type HubTab =
  | 'overview'
  | 'packages'
  | 'agencies'
  | 'inventory'
  | 'advertisers'
  | 'campaigns'
  | 'affiliates'
  | 'invoices'
  | 'inquiries'
  | 'settings';

interface OverviewPayload {
  settings: CommercialSettings;
  counts: {
    advertiserProfiles: number;
    agencies: number;
    inventorySlots: number;
    packages: number;
    campaignRequests: number;
    pendingReview: number;
    activeBookings: number;
    invoices: number;
    affiliates: number;
    inquiries: number;
  };
  financials: {
    currency: 'VND' | 'USD';
    directContractedVnd: number;
    directInvoicedVnd: number;
    directCollectedVnd: number;
    commercialDraftInvoicesVnd: number;
    affiliateVerifiedRevenueVnd: number;
    autoPaymentEnabled: boolean;
    note: string;
  };
}

interface PersistenceHealth {
  status?: {
    financialMemoryFallbackBlocked?: boolean;
    senderDomainVerified?: boolean;
    paymentsConfigured?: boolean;
    gscConfigured?: boolean;
  };
  health?: {
    redis?: { configured: boolean; reachable: boolean; latencyMs: number | null; error?: string };
    firestore?: { configured: boolean; reachable: boolean; latencyMs: number | null; error?: string };
    checkedAt?: string;
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  } catch {
    return { 'Content-Type': 'application/json' };
  }
}

export const CommercialHubView: React.FC<CommercialHubViewProps> = ({
  lang,
  user,
  onOpenAdSenseCenter,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<HubTab>('overview');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [packages, setPackages] = useState<AdvertisingPackage[]>([]);
  const [agencies, setAgencies] = useState<AgencyRecord[]>([]);
  const [bookings, setBookings] = useState<InventoryBooking[]>([]);
  const [advertisers, setAdvertisers] = useState<AdvertiserProfile[]>([]);
  const [campaigns, setCampaigns] = useState<CommercialCampaignRequest[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliatePartner[]>([]);
  const [invoices, setInvoices] = useState<CommercialInvoice[]>([]);
  const [inquiries, setInquiries] = useState<CommercialInquiry[]>([]);
  const [settings, setSettings] = useState<CommercialSettings | null>(null);
  const [persistenceHealth, setPersistenceHealth] = useState<PersistenceHealth | null>(null);

  // Package form
  const [pkgForm, setPkgForm] = useState({
    nameVi: '',
    nameEn: '',
    descriptionVi: '',
    pricingModel: 'cpm' as PricingModel,
    priceVnd: '',
    priceApproved: false,
    durationDays: '30',
    placementIds: ['homepage_top'] as InventorySlotId[],
  });

  // Agency form
  const [agencyForm, setAgencyForm] = useState({
    name: '',
    taxCode: '',
    contactName: '',
    contactEmail: '',
    commissionPct: '10',
  });

  // Availability checker
  const [availSlot, setAvailSlot] = useState<InventorySlotId>('homepage_top');
  const [availStart, setAvailStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [availEnd, setAvailEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [availResult, setAvailResult] = useState<{
    available: boolean;
    overlappingCount: number;
    maxConcurrent: number;
  } | null>(null);

  // Affiliate form
  const [affForm, setAffForm] = useState({
    name: '',
    program: '',
    trackingUrl: '',
    commissionModel: 'cps' as 'cpa' | 'cps' | 'cpl' | 'flat',
    commissionRateLabel: '',
  });

  // Invoice form
  const [invForm, setInvForm] = useState({
    advertiserId: '',
    advertiserName: '',
    ownerUid: '',
    campaignId: '',
    subtotalVnd: '',
    dueDate: '',
    notes: '',
    allowDegradedDraft: true,
  });

  const flash = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const [ov, pkg, ag, bk, adv, cmp, aff, inv, inq, setRes, healthRes] = await Promise.all([
        fetch('/api/commercial/overview', { headers }),
        fetch('/api/commercial/packages', { headers }),
        fetch('/api/commercial/agencies', { headers }),
        fetch('/api/commercial/bookings', { headers }),
        fetch('/api/commercial/advertisers', { headers }),
        fetch('/api/commercial/campaigns', { headers }),
        fetch('/api/commercial/affiliates', { headers }),
        fetch('/api/commercial/invoices', { headers }),
        fetch('/api/commercial/inquiries', { headers }),
        fetch('/api/commercial/settings', { headers }),
        fetch('/api/vista/persistence/health', { headers }),
      ]);
      if (ov.ok) setOverview(await ov.json());
      if (pkg.ok) setPackages((await pkg.json()).packages || []);
      if (ag.ok) setAgencies((await ag.json()).agencies || []);
      if (bk.ok) setBookings((await bk.json()).bookings || []);
      if (adv.ok) setAdvertisers((await adv.json()).advertisers || []);
      if (cmp.ok) setCampaigns((await cmp.json()).campaigns || []);
      if (aff.ok) setAffiliates((await aff.json()).affiliates || []);
      if (inv.ok) setInvoices((await inv.json()).invoices || []);
      if (inq.ok) setInquiries((await inq.json()).inquiries || []);
      if (setRes.ok) setSettings((await setRes.json()).settings || null);
      if (healthRes.ok) setPersistenceHealth(await healthRes.json());
    } catch {
      flash('err', isVi ? 'Không thể tải dữ liệu Commercial Hub.' : 'Failed to load Commercial Hub data.');
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, user.uid]);

  const checkAvailability = async () => {
    const res = await fetch(
      `/api/commercial/inventory/availability?placementId=${encodeURIComponent(availSlot)}&startDate=${encodeURIComponent(availStart)}&endDate=${encodeURIComponent(availEnd)}`,
    );
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Error checking availability');
      return;
    }
    setAvailResult(json);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    const res = await fetch('/api/commercial/packages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        nameVi: pkgForm.nameVi,
        nameEn: pkgForm.nameEn || pkgForm.nameVi,
        descriptionVi: pkgForm.descriptionVi,
        pricingModel: pkgForm.pricingModel,
        priceVnd: pkgForm.priceVnd ? Number(pkgForm.priceVnd) : null,
        priceApproved: pkgForm.priceApproved,
        durationDays: Number(pkgForm.durationDays) || 30,
        placementIds: pkgForm.placementIds,
        active: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Failed to save package');
      return;
    }
    setPkgForm({
      nameVi: '',
      nameEn: '',
      descriptionVi: '',
      pricingModel: 'cpm',
      priceVnd: '',
      priceApproved: false,
      durationDays: '30',
      placementIds: ['homepage_top'],
    });
    flash('ok', isVi ? 'Đã lưu gói quảng cáo.' : 'Package saved.');
    void loadAll();
  };

  const handleDeletePackage = async (id: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/commercial/packages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      flash('ok', isVi ? 'Đã xóa gói quảng cáo.' : 'Package deleted.');
      void loadAll();
    }
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    const res = await fetch('/api/commercial/agencies', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...agencyForm,
        commissionPct: Number(agencyForm.commissionPct) || 0,
        status: 'active',
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Failed to save agency');
      return;
    }
    setAgencyForm({ name: '', taxCode: '', contactName: '', contactEmail: '', commissionPct: '10' });
    flash('ok', isVi ? 'Đã lưu đại lý quảng cáo.' : 'Agency saved.');
    void loadAll();
  };

  const handleVerifyAdvertiser = async (id: string, verificationStatus: 'verified' | 'rejected') => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/commercial/advertisers/${encodeURIComponent(id)}/verify`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        verificationStatus,
        verificationNote: verificationStatus === 'verified' ? 'Verified by VISTA24 Commercial Hub' : 'Rejected — please review tax/contact details',
      }),
    });
    if (res.ok) {
      flash('ok', isVi ? 'Đã cập nhật trạng thái xác minh.' : 'Verification status updated.');
      void loadAll();
    } else {
      const json = await res.json();
      flash('err', json.error || 'Failed to update advertiser');
    }
  };

  const handleCampaignTransition = async (id: string, targetStage: LifecycleStage) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/commercial/campaigns/${encodeURIComponent(id)}/lifecycle`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ targetStage }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Lifecycle transition blocked');
      return;
    }
    flash('ok', `${isVi ? 'Đã chuyển sang' : 'Moved to'} ${LIFECYCLE_MAP[targetStage]?.labelVi || targetStage}`);
    void loadAll();
  };

  const handleSaveAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    const res = await fetch('/api/commercial/affiliates', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...affForm, status: 'pending' }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Failed to save affiliate');
      return;
    }
    setAffForm({ name: '', program: '', trackingUrl: '', commissionModel: 'cps', commissionRateLabel: '' });
    flash('ok', isVi ? 'Đã lưu đối tác affiliate.' : 'Affiliate saved.');
    void loadAll();
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    const res = await fetch('/api/commercial/invoices', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ownerUid: invForm.ownerUid || user.uid,
        advertiserId: invForm.advertiserId || 'manual',
        advertiserName: invForm.advertiserName,
        campaignId: invForm.campaignId || null,
        subtotalVnd: Number(invForm.subtotalVnd) || 0,
        dueDate: invForm.dueDate,
        notes: invForm.notes,
        allowDegradedDraft: invForm.allowDegradedDraft,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Invoice creation blocked');
      return;
    }
    setInvForm({
      advertiserId: '',
      advertiserName: '',
      ownerUid: '',
      campaignId: '',
      subtotalVnd: '',
      dueDate: '',
      notes: '',
      allowDegradedDraft: true,
    });
    flash(
      'ok',
      json.warning
        ? `${isVi ? 'Đã tạo hóa đơn nháp' : 'Draft invoice created'} (${json.invoice?.persistenceMode}): ${json.warning}`
        : isVi
          ? 'Đã tạo hóa đơn nháp.'
          : 'Draft invoice created.',
    );
    void loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const headers = await getAuthHeaders();
    const res = await fetch('/api/commercial/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify(settings),
    });
    const json = await res.json();
    if (!res.ok) {
      flash('err', json.error || 'Failed to save settings');
      return;
    }
    setSettings(json.settings);
    flash('ok', isVi ? 'Đã lưu cấu hình thương mại.' : 'Commercial settings saved.');
    void loadAll();
  };

  const runCleanup = async () => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/vista/persistence/cleanup', { method: 'POST', headers });
    const json = await res.json();
    if (res.ok) {
      flash(
        'ok',
        isVi
          ? `Đã dọn dữ liệu hết hạn: ${json.removedCount} mục (${json.handlerCount} bộ xử lý).`
          : `Retention cleanup complete: ${json.removedCount} removed (${json.handlerCount} handlers).`,
      );
    } else {
      flash('err', json.error || 'Cleanup failed');
    }
  };

  const tabs: { id: HubTab; labelVi: string; labelEn: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', labelVi: 'Tổng quan', labelEn: 'Overview', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'packages', labelVi: 'Gói QC', labelEn: 'Packages', icon: <Layers className="w-3.5 h-3.5" />, count: packages.length },
    { id: 'inventory', labelVi: 'Kho vị trí & Booking', labelEn: 'Inventory & Bookings', icon: <CalendarCheck className="w-3.5 h-3.5" />, count: bookings.length },
    { id: 'advertisers', labelVi: 'Nhà QC', labelEn: 'Advertisers', icon: <Building2 className="w-3.5 h-3.5" />, count: advertisers.length },
    { id: 'agencies', labelVi: 'Đại lý', labelEn: 'Agencies', icon: <Users className="w-3.5 h-3.5" />, count: agencies.length },
    { id: 'campaigns', labelVi: 'Chiến dịch', labelEn: 'Campaigns', icon: <Globe className="w-3.5 h-3.5" />, count: campaigns.length },
    { id: 'affiliates', labelVi: 'Affiliate', labelEn: 'Affiliates', icon: <Link2 className="w-3.5 h-3.5" />, count: affiliates.length },
    { id: 'invoices', labelVi: 'Hóa đơn', labelEn: 'Invoices', icon: <FileText className="w-3.5 h-3.5" />, count: invoices.length },
    { id: 'inquiries', labelVi: 'Yêu cầu báo giá', labelEn: 'Inquiries', icon: <Inbox className="w-3.5 h-3.5" />, count: inquiries.length },
    { id: 'settings', labelVi: 'Cài đặt', labelEn: 'Settings', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  const currency = overview?.financials.currency || settings?.defaultCurrency || 'VND';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
            {isVi ? 'VISTA Commercial Hub — Hệ sinh thái Thương mại V4.8' : 'VISTA Commercial Hub — V4.8 Ecosystem'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {isVi
              ? 'Quản lý tập trung gói quảng cáo, kho vị trí, nhà quảng cáo, đại lý, booking, affiliate và hóa đơn VAT (tiền tệ mặc định VND, thu phí tự động đang tắt).'
              : 'Unified workspace for packages, inventory, advertisers, agencies, bookings, affiliates, and VAT invoices (VND default, automated billing disabled).'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAdSenseCenter}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {isVi ? 'Mở AdSense & Đặt vị trí' : 'Open AdSense & Placements'}
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-medium disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isVi ? 'Làm mới' : 'Refresh'}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            notice.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-stone-200 dark:border-stone-800">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
              tab === item.id
                ? 'border-[#B91C1C] text-[#B91C1C] dark:text-[#F87171] bg-stone-50 dark:bg-stone-900'
                : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            {item.icon}
            <span>{isVi ? item.labelVi : item.labelEn}</span>
            {typeof item.count === 'number' && (
              <span className="font-mono text-[10px] opacity-70 tabular-nums">{item.count}</span>
            )}
          </button>
        ))}
      </div>

      {loading && !overview && (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          {isVi ? 'Đang tải dữ liệu...' : 'Loading commercial data...'}
        </div>
      )}

      {/* OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {isVi ? 'Doanh thu hợp đồng' : 'Contracted'}
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                {formatCommercialMoney(overview.financials.directContractedVnd, currency)}
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {isVi ? 'Đã xuất hóa đơn' : 'Invoiced'}
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                {formatCommercialMoney(overview.financials.directInvoicedVnd, currency)}
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {isVi ? 'Thực thu' : 'Collected'}
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCommercialMoney(overview.financials.directCollectedVnd, currency)}
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {isVi ? 'Hóa đơn nháp' : 'Draft Invoices'}
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                {formatCommercialMoney(overview.financials.commercialDraftInvoicesVnd, currency)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-2 text-xs">
              <div className="font-semibold text-stone-900 dark:text-stone-100">
                {isVi ? 'Quy mô vận hành thực tế' : 'Live Ecosystem Counts'}
              </div>
              <div className="grid grid-cols-2 gap-y-2 pt-1 font-mono tabular-nums text-stone-700 dark:text-stone-300">
                <span>{isVi ? 'Vị trí quảng cáo:' : 'Inventory slots:'} {overview.counts.inventorySlots}</span>
                <span>{isVi ? 'Gói thương mại:' : 'Packages:'} {overview.counts.packages}</span>
                <span>{isVi ? 'Nhà quảng cáo:' : 'Advertisers:'} {overview.counts.advertiserProfiles}</span>
                <span>{isVi ? 'Đại lý:' : 'Agencies:'} {overview.counts.agencies}</span>
                <span>{isVi ? 'Chờ thẩm định:' : 'Pending review:'} {overview.counts.pendingReview}</span>
                <span>{isVi ? 'Booking đang giữ:' : 'Active bookings:'} {overview.counts.activeBookings}</span>
                <span>{isVi ? 'Affiliate:' : 'Affiliates:'} {overview.counts.affiliates}</span>
                <span>{isVi ? 'Yêu cầu báo giá:' : 'Inquiries:'} {overview.counts.inquiries}</span>
              </div>
            </div>

            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {isVi ? 'Sức khỏe lưu trữ & An toàn tài chính' : 'Persistence Health & Financial Safety'}
                </span>
                <button
                  type="button"
                  onClick={() => void runCleanup()}
                  className="text-[11px] font-medium text-[#B91C1C] hover:underline"
                >
                  {isVi ? 'Dọn dữ liệu hết hạn' : 'Run retention cleanup'}
                </button>
              </div>
              <div className="space-y-1 text-stone-600 dark:text-stone-300">
                <div>
                  Redis:{' '}
                  <strong className={persistenceHealth?.health?.redis?.reachable ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                    {persistenceHealth?.health?.redis?.configured
                      ? persistenceHealth.health.redis.reachable
                        ? `REACHABLE (${persistenceHealth.health.redis.latencyMs ?? 0}ms)`
                        : `UNREACHABLE (${persistenceHealth.health.redis.error || 'error'})`
                      : 'NOT_CONFIGURED'}
                  </strong>
                </div>
                <div>
                  Firestore:{' '}
                  <strong className={persistenceHealth?.health?.firestore?.reachable ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                    {persistenceHealth?.health?.firestore?.configured
                      ? persistenceHealth.health.firestore.reachable
                        ? `REACHABLE (${persistenceHealth.health.firestore.latencyMs ?? 0}ms)`
                        : `UNREACHABLE (${persistenceHealth.health.firestore.error || 'error'})`
                      : 'NOT_CONFIGURED'}
                  </strong>
                </div>
                <div>
                  {isVi ? 'Chặn fallback RAM cho tài chính:' : 'Prod financial RAM fallback blocked:'}{' '}
                  <strong>{persistenceHealth?.status?.financialMemoryFallbackBlocked ? 'YES' : 'NO'}</strong>
                </div>
                <div>
                  {isVi ? 'Thanh toán trực tuyến:' : 'Automated payments:'}{' '}
                  <strong>{persistenceHealth?.status?.paymentsConfigured ? 'CONFIGURED' : 'DISABLED'}</strong>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            {overview.financials.note}
          </p>
        </div>
      )}

      {/* PACKAGES */}
      {tab === 'packages' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {packages.map((pkg) => (
              <div key={pkg.id} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm text-stone-950 dark:text-stone-50">{isVi ? pkg.nameVi : pkg.nameEn}</h3>
                    <span className="text-[11px] font-mono text-stone-500 uppercase">{pkg.pricingModel} · {pkg.durationDays}d</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeletePackage(pkg.id)}
                    className="p-1 text-stone-400 hover:text-red-600"
                    title={isVi ? 'Xóa gói' : 'Delete package'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400">{isVi ? pkg.descriptionVi : pkg.descriptionEn}</p>
                <div className="text-xs font-mono font-semibold">
                  {pkg.priceApproved && pkg.priceVnd !== null
                    ? formatCommercialMoney(pkg.priceVnd, currency)
                    : isVi
                      ? 'Chưa duyệt giá (Liên hệ báo giá)'
                      : 'Unapproved (Contact for quote)'}
                </div>
                <div className="text-[11px] text-stone-500">{pkg.placementIds.join(', ')}</div>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void handleSavePackage(e)} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#B91C1C]" />
              {isVi ? 'Thêm / Cập nhật gói quảng cáo' : 'Add Advertising Package'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input
                required
                value={pkgForm.nameVi}
                onChange={(e) => setPkgForm((p) => ({ ...p, nameVi: e.target.value }))}
                placeholder={isVi ? 'Tên gói (VI)' : 'Package Name (VI)'}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
              <select
                value={pkgForm.pricingModel}
                onChange={(e) => setPkgForm((p) => ({ ...p, pricingModel: e.target.value as PricingModel }))}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900"
              >
                <option value="cpm">CPM</option>
                <option value="cpc">CPC</option>
                <option value="fixed_price">Fixed Price</option>
                <option value="sponsorship">Sponsorship</option>
              </select>
              <input
                type="number"
                min={0}
                value={pkgForm.priceVnd}
                onChange={(e) => setPkgForm((p) => ({ ...p, priceVnd: e.target.value }))}
                placeholder={isVi ? 'Giá VND (để trống nếu chưa chốt)' : 'Price VND (blank = quote)'}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
              <input
                type="number"
                min={1}
                value={pkgForm.durationDays}
                onChange={(e) => setPkgForm((p) => ({ ...p, durationDays: e.target.value }))}
                placeholder="30"
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkgForm.priceApproved}
                  onChange={(e) => setPkgForm((p) => ({ ...p, priceApproved: e.target.checked }))}
                  className="accent-[#B91C1C]"
                />
                {isVi ? 'Công khai giá đã phê duyệt trên Media Kit' : 'Publish approved price on Media Kit'}
              </label>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-medium">
                {isVi ? 'Lưu gói' : 'Save Package'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INVENTORY & BOOKINGS */}
      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-3">
            <h3 className="font-semibold text-sm">{isVi ? 'Kiểm tra lịch trống vị trí' : 'Availability Conflict Checker'}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={availSlot}
                onChange={(e) => setAvailSlot(e.target.value as InventorySlotId)}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900"
              >
                {INVENTORY_CATALOG.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {isVi ? slot.labelVi : slot.labelEn}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={availStart}
                onChange={(e) => setAvailStart(e.target.value)}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
              <input
                type="date"
                value={availEnd}
                onChange={(e) => setAvailEnd(e.target.value)}
                className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
              <button
                type="button"
                onClick={() => void checkAvailability()}
                className="px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-medium"
              >
                {isVi ? 'Kiểm tra' : 'Check'}
              </button>
              {availResult && (
                <span className={`font-medium ${availResult.available ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                  {availResult.available ? 'AVAILABLE' : 'FULL'} ({availResult.overlappingCount}/{availResult.maxConcurrent})
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-stone-800 text-stone-500">
                <tr>
                  <th className="p-3">{isVi ? 'Vị trí' : 'Slot'}</th>
                  <th className="p-3">{isVi ? 'Định dạng' : 'Format'}</th>
                  <th className="p-3">{isVi ? 'Tối đa đồng thời' : 'Max Concurrent'}</th>
                  <th className="p-3">{isVi ? 'Cap/ngày' : 'Cap/day'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {INVENTORY_CATALOG.map((slot) => (
                  <tr key={slot.id}>
                    <td className="p-3 font-medium">{isVi ? slot.labelVi : slot.labelEn}</td>
                    <td className="p-3 text-stone-500">{slot.format}</td>
                    <td className="p-3 font-mono">{slot.maxConcurrentBookings}</td>
                    <td className="p-3 font-mono">{slot.defaultFrequencyCapPerDay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900">
            <h3 className="font-semibold text-sm mb-2">{isVi ? 'Lịch Booking hiện tại' : 'Active Bookings'} ({bookings.length})</h3>
            {bookings.length === 0 ? (
              <p className="text-xs text-stone-500">{isVi ? 'Chưa có booking nào.' : 'No bookings recorded yet.'}</p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
                {bookings.map((bk) => (
                  <div key={bk.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{bk.campaignTitle}</strong> · {bk.advertiserName} ({bk.placementId})
                    </div>
                    <div className="font-mono text-[11px] text-stone-500">
                      {bk.startDate} → {bk.endDate} · <strong>{bk.status}</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADVERTISERS */}
      {tab === 'advertisers' && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4 space-y-3">
          <h3 className="font-semibold text-sm">{isVi ? 'Hồ sơ nhà quảng cáo & xác minh' : 'Advertiser Verification Queue'}</h3>
          {advertisers.length === 0 ? (
            <p className="text-xs text-stone-500">{isVi ? 'Chưa có nhà quảng cáo nào đăng ký qua /advertiser.' : 'No advertiser profiles submitted yet.'}</p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
              {advertisers.map((adv) => (
                <div key={adv.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">{adv.companyName}</div>
                    <div className="text-stone-500">
                      {adv.contactName} · {adv.contactEmail} · MST: {adv.taxCode || '—'} · <strong>{adv.verificationStatus}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleVerifyAdvertiser(adv.id, 'verified')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white"
                    >
                      <CheckCircle2 className="w-3 h-3" /> {isVi ? 'Duyệt' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleVerifyAdvertiser(adv.id, 'rejected')}
                      className="px-2.5 py-1 rounded border border-red-300 text-red-700 dark:text-red-300"
                    >
                      {isVi ? 'Từ chối' : 'Reject'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AGENCIES */}
      {tab === 'agencies' && (
        <div className="space-y-4">
          <form onSubmit={(e) => void handleSaveAgency(e)} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
            <input required value={agencyForm.name} onChange={(e) => setAgencyForm((a) => ({ ...a, name: e.target.value }))} placeholder={isVi ? 'Tên đại lý' : 'Agency Name'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={agencyForm.taxCode} onChange={(e) => setAgencyForm((a) => ({ ...a, taxCode: e.target.value }))} placeholder={isVi ? 'Mã số thuế' : 'Tax Code'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input required value={agencyForm.contactEmail} onChange={(e) => setAgencyForm((a) => ({ ...a, contactEmail: e.target.value }))} placeholder="Email" className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input type="number" min={0} max={50} value={agencyForm.commissionPct} onChange={(e) => setAgencyForm((a) => ({ ...a, commissionPct: e.target.value }))} placeholder="%" className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-medium">{isVi ? 'Thêm đại lý' : 'Add Agency'}</button>
          </form>
          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4 text-xs">
            {agencies.length === 0 ? (
              <p className="text-stone-500">{isVi ? 'Chưa có đại lý.' : 'No agencies yet.'}</p>
            ) : (
              agencies.map((ag) => (
                <div key={ag.id} className="py-2 flex justify-between border-b last:border-b-0 border-stone-100 dark:border-stone-800">
                  <span><strong>{ag.name}</strong> · {ag.contactEmail} · MST {ag.taxCode || '—'}</span>
                  <span className="font-mono">{ag.commissionPct}% · {ag.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CAMPAIGNS */}
      {tab === 'campaigns' && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4 space-y-3 text-xs">
          <h3 className="font-semibold text-sm">{isVi ? 'Phê duyệt & Vòng đời chiến dịch (10 giai đoạn)' : 'Campaign Approval & 10-Stage Lifecycle'}</h3>
          {campaigns.length === 0 ? (
            <p className="text-stone-500">{isVi ? 'Chưa có yêu cầu chiến dịch nào.' : 'No campaign requests yet.'}</p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {campaigns.map((cmp) => {
                const stageMeta = LIFECYCLE_MAP[cmp.lifecycleStage];
                return (
                  <div key={cmp.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-stone-900 dark:text-stone-100">{cmp.title}</div>
                      <div className="text-stone-500">
                        {cmp.advertiserName} · {cmp.placementId} · {cmp.startDate}→{cmp.endDate} · {formatCommercialMoney(cmp.budgetVnd, currency)}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[#B91C1C]">
                        {isVi ? stageMeta?.labelVi : stageMeta?.labelEn} ({cmp.lifecycleStage})
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(stageMeta?.next || []).map((nextStage) => {
                        const meta = CAMPAIGN_LIFECYCLE.find((s) => s.id === nextStage);
                        return (
                          <button
                            key={nextStage}
                            type="button"
                            onClick={() => void handleCampaignTransition(cmp.id, nextStage)}
                            className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                          >
                            → {isVi ? meta?.labelVi : meta?.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AFFILIATES */}
      {tab === 'affiliates' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => void handleSaveAffiliate(e)} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 grid grid-cols-1 md:grid-cols-5 gap-2">
            <input required value={affForm.name} onChange={(e) => setAffForm((a) => ({ ...a, name: e.target.value }))} placeholder={isVi ? 'Tên đối tác' : 'Partner Name'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={affForm.program} onChange={(e) => setAffForm((a) => ({ ...a, program: e.target.value }))} placeholder={isVi ? 'Chương trình' : 'Program'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={affForm.trackingUrl} onChange={(e) => setAffForm((a) => ({ ...a, trackingUrl: e.target.value }))} placeholder="https://..." className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <input value={affForm.commissionRateLabel} onChange={(e) => setAffForm((a) => ({ ...a, commissionRateLabel: e.target.value }))} placeholder={isVi ? 'Tỷ lệ hoa hồng' : 'Commission'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-medium">{isVi ? 'Lưu Affiliate' : 'Save Affiliate'}</button>
          </form>
          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4">
            {affiliates.length === 0 ? (
              <p className="text-stone-500">{isVi ? 'Chưa có đối tác affiliate.' : 'No affiliate partners yet.'}</p>
            ) : (
              affiliates.map((aff) => (
                <div key={aff.id} className="py-2 flex justify-between border-b last:border-b-0 border-stone-100 dark:border-stone-800">
                  <span><strong>{aff.name}</strong> · {aff.program} · {aff.commissionRateLabel}</span>
                  <span className="font-mono">{aff.verifiedConversions} conv · {formatCommercialMoney(aff.verifiedRevenueVnd, currency)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* INVOICES */}
      {tab === 'invoices' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={(e) => void handleCreateInvoice(e)} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 space-y-3">
            <h3 className="font-semibold text-sm">{isVi ? 'Lập hóa đơn nháp (VAT tự động, chưa bật cổng thanh toán)' : 'Create Draft Invoice (Auto VAT, Payments Disabled)'}</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input required value={invForm.advertiserName} onChange={(e) => setInvForm((i) => ({ ...i, advertiserName: e.target.value }))} placeholder={isVi ? 'Tên doanh nghiệp' : 'Advertiser Name'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              <input required type="number" min={0} value={invForm.subtotalVnd} onChange={(e) => setInvForm((i) => ({ ...i, subtotalVnd: e.target.value }))} placeholder={isVi ? 'Giá trị trước thuế (VND)' : 'Subtotal VND'} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              <input type="date" value={invForm.dueDate} onChange={(e) => setInvForm((i) => ({ ...i, dueDate: e.target.value }))} className="px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-medium">{isVi ? 'Tạo hóa đơn nháp' : 'Create Draft'}</button>
            </div>
          </form>
          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4">
            {invoices.length === 0 ? (
              <p className="text-stone-500">{isVi ? 'Chưa có hóa đơn.' : 'No invoices created yet.'}</p>
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} className="py-2 flex flex-wrap justify-between gap-2 border-b last:border-b-0 border-stone-100 dark:border-stone-800">
                  <span>
                    <strong className="font-mono">{inv.invoiceNumber}</strong> · {inv.advertiserName} ·{' '}
                    <span className="text-amber-700 dark:text-amber-400">{inv.persistenceMode}</span>
                  </span>
                  <span className="font-mono">
                    {formatCommercialMoney(inv.totalVnd, inv.currency)} (VAT {inv.taxRatePct}%) · {inv.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* INQUIRIES */}
      {tab === 'inquiries' && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4 text-xs space-y-2">
          <h3 className="font-semibold text-sm">{isVi ? 'Yêu cầu báo giá từ trang Media Kit' : 'Media Kit Inquiries'}</h3>
          {inquiries.length === 0 ? (
            <p className="text-stone-500">{isVi ? 'Chưa có yêu cầu báo giá nào.' : 'No inquiries received yet.'}</p>
          ) : (
            inquiries.map((inq) => (
              <div key={inq.id} className="py-2.5 border-b last:border-b-0 border-stone-100 dark:border-stone-800">
                <div className="font-semibold">{inq.companyName} — {inq.contactName} ({inq.email})</div>
                <div className="text-stone-500">{inq.budgetRange || '—'} · {inq.phone || '—'} · {inq.createdAt.slice(0, 10)}</div>
                {inq.message && <p className="mt-1 text-stone-700 dark:text-stone-300">{inq.message}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && settings && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 p-4 space-y-3 text-xs">
          <h3 className="font-semibold text-sm">{isVi ? 'Cấu hình thương mại & thuế' : 'Commercial & Tax Settings'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-stone-500">{isVi ? 'Đơn vị tiền tệ mặc định' : 'Default Currency'}</span>
              <select
                value={settings.defaultCurrency}
                onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value as 'VND' | 'USD' })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900"
              >
                <option value="VND">VND (₫)</option>
                <option value="USD">USD ($)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">{isVi ? 'Thuế VAT mặc định (%)' : 'Default VAT Rate (%)'}</span>
              <input
                type="number"
                min={0}
                max={30}
                value={settings.defaultTaxRatePct}
                onChange={(e) => setSettings({ ...settings, defaultTaxRatePct: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">{isVi ? 'Tên pháp nhân' : 'Company Legal Name'}</span>
              <input
                value={settings.companyLegalName}
                onChange={(e) => setSettings({ ...settings, companyLegalName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">{isVi ? 'Email hỗ trợ đối tác' : 'Partner Support Email'}</span>
              <input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
          </div>
          <div className="pt-2 flex items-center justify-between">
            <span className="text-stone-500">
              {isVi ? 'Thu phí tự động (Stripe/VNPay/MoMo): Đang tắt' : 'Automated Payments (Stripe/VNPay/MoMo): Disabled'}
            </span>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#B91C1C] text-white font-medium">
              {isVi ? 'Lưu cài đặt' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
