import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Megaphone,
  Plus,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { Lang, UserProfile } from '../types';
import { auth } from '../lib/firebase';
import {
  CAMPAIGN_LIFECYCLE,
  INVENTORY_CATALOG,
  formatCommercialMoney,
  type AdvertiserProfile,
  type CommercialCampaignRequest,
  type CommercialInvoice,
  type InventorySlotId,
  type PricingModel,
} from '../lib/commercial';

interface AdvertiserPortalViewProps {
  lang: Lang;
  user: UserProfile | null;
  onSignIn: () => void;
  onBackMediaKit: () => void;
}

type PortalTab = 'profile' | 'campaigns' | 'new_campaign' | 'invoices';

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const AdvertiserPortalView: React.FC<AdvertiserPortalViewProps> = ({
  lang,
  user,
  onSignIn,
  onBackMediaKit,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<PortalTab>('profile');
  const [profile, setProfile] = useState<Partial<AdvertiserProfile>>({
    companyName: '',
    businessType: 'direct_brand',
    taxCode: '',
    website: '',
    contactName: user?.displayName || '',
    contactEmail: user?.email || '',
    contactPhone: '',
    address: '',
  });
  const [campaigns, setCampaigns] = useState<CommercialCampaignRequest[]>([]);
  const [invoices, setInvoices] = useState<CommercialInvoice[]>([]);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState({
    title: '',
    placementId: 'homepage_top' as InventorySlotId,
    pricingModel: 'fixed_price' as PricingModel,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
    budgetVnd: 0,
    creativeHeadline: '',
    creativeSummary: '',
    creativeImageUrl: '',
    targetUrl: 'https://',
    sponsorLabel: 'Được tài trợ',
  });
  const [availMsg, setAvailMsg] = useState<string | null>(null);

  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => '');
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const headers = await authHeaders();
    const [pRes, cRes, iRes] = await Promise.all([
      fetch('/api/advertiser/profile', { headers }).catch(() => null),
      fetch('/api/advertiser/campaigns', { headers }).catch(() => null),
      fetch('/api/advertiser/invoices', { headers }).catch(() => null),
    ]);
    if (pRes?.ok) {
      const pj = await pRes.json();
      if (pj.profile) setProfile(pj.profile);
    }
    if (cRes?.ok) {
      const cj = await cRes.json();
      setCampaigns(cj.campaigns || []);
    }
    if (iRes?.ok) {
      const ij = await iRes.json();
      setInvoices(ij.invoices || []);
    }
  }, [user, authHeaders]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const checkAvail = async () => {
    setAvailMsg(null);
    const res = await fetch(
      `/api/commercial/inventory/availability?placementId=${encodeURIComponent(draft.placementId)}&startDate=${encodeURIComponent(draft.startDate)}&endDate=${encodeURIComponent(draft.endDate)}`,
    );
    if (!res.ok) return;
    const json = await res.json();
    setAvailMsg(
      json.available
        ? isVi
          ? `Còn trống (${json.overlappingCount}/${json.maxConcurrent} lịch đặt).`
          : `Available (${json.overlappingCount}/${json.maxConcurrent} booked).`
        : isVi
          ? `Đã kín lịch (${json.overlappingCount}/${json.maxConcurrent}).`
          : `Fully booked (${json.overlappingCount}/${json.maxConcurrent}).`,
    );
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const headers = await authHeaders();
    const res = await fetch('/api/advertiser/profile', {
      method: 'PUT',
      headers,
      body: JSON.stringify(profile),
    });
    const json = await res.json();
    if (!res.ok) return setNotice({ ok: false, text: json.error || 'Lỗi lưu hồ sơ.' });
    setProfile(json.profile);
    setNotice({ ok: true, text: isVi ? 'Đã lưu hồ sơ doanh nghiệp.' : 'Business profile saved.' });
  };

  const submitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const headers = await authHeaders();
    const res = await fetch('/api/advertiser/campaigns', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...draft, lifecycleStage: 'submitted' }),
    });
    const json = await res.json();
    if (!res.ok) return setNotice({ ok: false, text: json.error || 'Không tạo được chiến dịch.' });
    setNotice({ ok: true, text: isVi ? 'Đã gửi chiến dịch chờ thẩm định.' : 'Campaign submitted for review.' });
    await loadAll();
    setTab('campaigns');
  };

  const exportCampaignsCsv = () => {
    const rows = [
      ['ID', 'Title', 'Stage', 'Placement', 'Start', 'End', 'BudgetVND', 'Impressions', 'Clicks'].map(csvCell).join(','),
      ...campaigns.map((c) =>
        [c.id, c.title, c.lifecycleStage, c.placementId, c.startDate, c.endDate, c.budgetVnd, c.impressions, c.clicks]
          .map(csvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vista24-campaigns-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <Megaphone className="w-10 h-10 text-[#B91C1C] mx-auto" />
        <h1 className="font-serif text-3xl font-bold">
          {isVi ? 'Cổng Nhà quảng cáo VISTA24' : 'VISTA24 Advertiser Portal'}
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {isVi
            ? 'Đăng nhập để đăng ký doanh nghiệp, gửi chiến dịch, xem trước creative và theo dõi hợp đồng/báo cáo tách biệt theo từng tài khoản.'
            : 'Sign in to verify your business, submit campaigns, preview creatives, and track tenant-isolated reports.'}
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B]"
          >
            {isVi ? 'Đăng nhập bằng Google' : 'Sign in with Google'}
          </button>
          <button
            type="button"
            onClick={onBackMediaKit}
            className="px-4 py-2.5 text-sm font-semibold border border-stone-300 dark:border-stone-700 rounded-lg"
          >
            Media Kit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
        <div>
          <button type="button" onClick={onBackMediaKit} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
            ← Media Kit
          </button>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold mt-1">
            {isVi ? 'Cổng Nhà quảng cáo (Self-Service)' : 'Advertiser Self-Service Portal'}
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            {isVi
              ? 'Dữ liệu chiến dịch và hóa đơn được cách ly riêng theo tài khoản. Thanh toán trực tuyến tự động đang TẮT cho đến khi cấu hình cổng thanh toán.'
              : 'Campaigns and invoices are tenant-isolated to your account. Automated online billing stays OFF until verified payment credentials are configured.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#B91C1C]" />
          <span className="font-semibold uppercase">
            {profile.verificationStatus || 'unverified'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
        {(
          [
            ['profile', isVi ? 'Hồ sơ doanh nghiệp' : 'Business Profile', Building2],
            ['campaigns', isVi ? `Chiến dịch (${campaigns.length})` : `Campaigns (${campaigns.length})`, Megaphone],
            ['new_campaign', isVi ? 'Tạo chiến dịch' : 'New Campaign', Plus],
            ['invoices', isVi ? `Hóa đơn (${invoices.length})` : `Invoices (${invoices.length})`, FileText],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              tab === id
                ? 'bg-[#B91C1C] text-white'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`px-4 py-2.5 text-xs font-medium rounded-lg border ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={saveProfile}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-6 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]"
        >
          <label className="text-xs font-semibold space-y-1">
            <span>{isVi ? 'Tên công ty *' : 'Company Name *'}</span>
            <input required value={profile.companyName || ''} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>{isVi ? 'Mã số thuế' : 'Tax Code'}</span>
            <input value={profile.taxCode || ''} onChange={(e) => setProfile({ ...profile, taxCode: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>{isVi ? 'Email doanh nghiệp *' : 'Business Email *'}</span>
            <input required type="email" value={profile.contactEmail || ''} onChange={(e) => setProfile({ ...profile, contactEmail: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Website</span>
            <input value={profile.website || ''} onChange={(e) => setProfile({ ...profile, website: e.target.value })} placeholder="https://" className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>{isVi ? 'Người liên hệ' : 'Contact Name'}</span>
            <input value={profile.contactName || ''} onChange={(e) => setProfile({ ...profile, contactName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>{isVi ? 'Số điện thoại' : 'Phone'}</span>
            <input value={profile.contactPhone || ''} onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
          </label>
          <div className="sm:col-span-2 flex justify-end pt-2">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
              {isVi ? 'Lưu & gửi xác minh' : 'Save & Request Verification'}
            </button>
          </div>
        </form>
      )}

      {tab === 'new_campaign' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form onSubmit={submitCampaign} className="lg:col-span-3 space-y-4 p-6 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Tên chiến dịch *' : 'Campaign Title *'}</span>
              <input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'Vị trí quảng cáo' : 'Placement'}</span>
                <select value={draft.placementId} onChange={(e) => setDraft({ ...draft, placementId: e.target.value as InventorySlotId })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]">
                  {INVENTORY_CATALOG.map((slot) => (
                    <option key={slot.id} value={slot.id}>{isVi ? slot.labelVi : slot.labelEn}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'Mô hình giá' : 'Pricing Model'}</span>
                <select value={draft.pricingModel} onChange={(e) => setDraft({ ...draft, pricingModel: e.target.value as PricingModel })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]">
                  <option value="fixed_price">Fixed Price</option>
                  <option value="cpm">CPM</option>
                  <option value="cpc">CPC</option>
                  <option value="sponsorship">Sponsorship</option>
                </select>
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'Ngày bắt đầu' : 'Start Date'}</span>
                <input type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'Ngày kết thúc' : 'End Date'}</span>
                <input type="date" value={draft.endDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={checkAvail} className="text-xs font-semibold text-[#B91C1C] hover:underline">
                {isVi ? 'Kiểm tra lịch trống' : 'Check Availability'}
              </button>
              {availMsg && <span className="text-xs text-stone-600 dark:text-stone-300">{availMsg}</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'Ngân sách (VND)' : 'Budget (VND)'}</span>
                <input type="number" min={0} value={draft.budgetVnd} onChange={(e) => setDraft({ ...draft, budgetVnd: Number(e.target.value) || 0 })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>
              <label className="block text-xs font-semibold space-y-1">
                <span>{isVi ? 'URL đích' : 'Landing URL'}</span>
                <input value={draft.targetUrl} onChange={(e) => setDraft({ ...draft, targetUrl: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
              </label>
            </div>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Tiêu đề creative' : 'Creative Headline'}</span>
              <input value={draft.creativeHeadline} onChange={(e) => setDraft({ ...draft, creativeHeadline: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'URL ảnh creative (https://)' : 'Creative Image URL (https://)'}</span>
              <input value={draft.creativeImageUrl} onChange={(e) => setDraft({ ...draft, creativeImageUrl: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent" />
            </label>
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-lg">
              <Send className="w-4 h-4" />
              {isVi ? 'Gửi chiến dịch duyệt' : 'Submit for Approval'}
            </button>
          </form>

          {/* Live Creative Preview */}
          <div className="lg:col-span-2 p-5 rounded-xl border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-[#141210] space-y-3 h-fit">
            <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
              {isVi ? 'Xem trước quảng cáo (bắt buộc nhãn tài trợ)' : 'Ad Preview (Mandatory Disclosure)'}
            </p>
            <div className="p-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1B1815] space-y-2">
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                {draft.sponsorLabel || 'Được tài trợ'}
              </span>
              {draft.creativeImageUrl && /^https?:\/\//i.test(draft.creativeImageUrl) && (
                <img src={draft.creativeImageUrl} alt="Creative preview" className="w-full h-36 object-cover rounded" />
              )}
              <p className="font-serif font-bold text-base">{draft.creativeHeadline || draft.title || (isVi ? 'Tiêu đề quảng cáo của bạn' : 'Your campaign headline')}</p>
              <p className="text-xs text-stone-500">{draft.placementId} · {formatCommercialMoney(draft.budgetVnd)}</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={exportCampaignsCsv} disabled={campaigns.length === 0} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg disabled:opacity-40">
              <Download className="w-3.5 h-3.5" />
              {isVi ? 'Xuất CSV' : 'Export CSV'}
            </button>
          </div>
          {campaigns.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 border border-stone-200 dark:border-stone-800 rounded-xl">
              {isVi ? 'Chưa có chiến dịch nào.' : 'No campaigns submitted yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c) => {
                const stageMeta = CAMPAIGN_LIFECYCLE.find((s) => s.id === c.lifecycleStage);
                return (
                  <div key={c.id} className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm">{c.title}</p>
                      <p className="text-xs text-stone-500">
                        {c.placementId} · {c.startDate} → {c.endDate} · {formatCommercialMoney(c.budgetVnd)}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider border border-stone-300 dark:border-stone-700 rounded">
                        {isVi ? stageMeta?.labelVi || c.lifecycleStage : stageMeta?.labelEn || c.lifecycleStage}
                      </span>
                      <p className="text-[11px] text-stone-500">
                        {c.impressions} imp · {c.clicks} clicks
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'invoices' && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#161412] overflow-x-auto">
          {invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500">
              {isVi ? 'Chưa có hóa đơn phát sinh.' : 'No invoices issued yet.'}
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50">
                <tr>
                  <th className="py-3 px-4">Số hóa đơn</th>
                  <th className="py-3 px-4">Tạm tính</th>
                  <th className="py-3 px-4">VAT</th>
                  <th className="py-3 px-4">Tổng cộng</th>
                  <th className="py-3 px-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 px-4 font-mono">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4">{formatCommercialMoney(inv.subtotalVnd, inv.currency)}</td>
                    <td className="py-3 px-4">{inv.taxRatePct}%</td>
                    <td className="py-3 px-4 font-semibold">{formatCommercialMoney(inv.totalVnd, inv.currency)}</td>
                    <td className="py-3 px-4 uppercase">{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
