import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CATEGORIES, type Lang } from '../types';
import {
  INVENTORY_CATALOG,
  formatCommercialMoney,
  type AdvertisingPackage,
  type InventorySlotDefinition,
} from '../lib/commercial';

interface MediaKitPayload {
  brand: string;
  taglineVi: string;
  taglineEn: string;
  siteUrl: string;
  supportEmail: string;
  defaultCurrency: 'VND' | 'USD';
  inventory: InventorySlotDefinition[];
  packages: AdvertisingPackage[];
  audienceStats: {
    verified: boolean;
    status: string;
    note: string;
  };
  policies: {
    sponsorDisclosureRequired: boolean;
    editorialIndependence: boolean;
    noFabricatedMetrics: boolean;
    adsTxtUrl: string;
    publisherId: string;
  };
}

interface MediaKitViewProps {
  lang: Lang;
  onOpenAdvertiserPortal: () => void;
  onBackHome: () => void;
}

export const MediaKitView: React.FC<MediaKitViewProps> = ({
  lang,
  onOpenAdvertiserPortal,
  onBackHome,
}) => {
  const isVi = lang === 'vi';
  const [data, setData] = useState<MediaKitPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    packageId: '',
    budgetRange: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/media-kit')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const packages = data?.packages || [];
  const inventory = data?.inventory || INVENTORY_CATALOG;

  const handleDownloadMediaKit = () => {
    const safeEsc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const pkgRows = packages
      .map(
        (p) =>
          `<tr><td><strong>${safeEsc(isVi ? p.nameVi : p.nameEn)}</strong><br/>${safeEsc(isVi ? p.descriptionVi : p.descriptionEn)}</td><td>${safeEsc(p.pricingModel.toUpperCase())}</td><td>${p.priceApproved && p.priceVnd !== null ? safeEsc(formatCommercialMoney(p.priceVnd, data?.defaultCurrency || 'VND')) : isVi ? 'Liên hệ báo giá' : 'Contact for quote'}</td></tr>`,
      )
      .join('');
    const html = `<!doctype html><html lang="${isVi ? 'vi' : 'en'}"><head><meta charset="utf-8"/><title>VISTA24 Media Kit</title><style>body{font-family:system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 24px;color:#141210;line-height:1.55}h1{border-bottom:3px solid #B91C1C;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #d6d3d1;padding:10px;text-align:left;font-size:14px}th{background:#f5f5f4}.note{background:#fef2f2;border-left:4px solid #B91C1C;padding:12px 16px;font-size:13px}</style></head><body><h1>VISTA24 — Media Kit</h1><p><strong>${safeEsc(data?.taglineVi || 'Hiểu thế giới. Nắm cơ hội.')}</strong> · ${safeEsc(data?.siteUrl || 'https://vista24.asia')}</p><div class="note">${safeEsc(data?.audienceStats.note || 'VISTA24 does not publish unverified audience figures.')}</div><h2>${isVi ? 'Gói hợp tác & Quảng cáo' : 'Advertising Packages'}</h2><table><thead><tr><th>${isVi ? 'Gói' : 'Package'}</th><th>${isVi ? 'Mô hình' : 'Model'}</th><th>${isVi ? 'Giá niêm yết' : 'Price'}</th></tr></thead><tbody>${pkgRows}</tbody></table><p>${isVi ? 'Liên hệ:' : 'Contact:'} ${safeEsc(data?.supportEmail || 'partners@vista24.asia')} · Publisher ID: ${safeEsc(data?.policies.publisherId || 'ca-pub-3643806559525282')}</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VISTA24-Media-Kit.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/media-kit/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || (isVi ? 'Không gửi được yêu cầu.' : 'Submission failed.') });
      } else {
        setFeedback({
          ok: true,
          text: isVi
            ? 'Đã tiếp nhận yêu cầu hợp tác. Đội ngũ VISTA24 sẽ phản hồi qua email.'
            : 'Inquiry received. Our partnerships team will reply by email.',
        });
        setForm({ companyName: '', contactName: '', email: '', phone: '', packageId: '', budgetRange: '', message: '' });
      }
    } catch {
      setFeedback({ ok: false, text: isVi ? 'Lỗi kết nối máy chủ.' : 'Network error.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      <section className="border-b border-stone-200 dark:border-stone-800 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-3xl">
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500 hover:text-[#B91C1C]"
          >
            ← {isVi ? 'Về trang chủ VISTA24' : 'Back to VISTA24'}
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B91C1C]">
            VISTA24 MEDIA KIT
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#141210] dark:text-[#F4F2ED]">
            {isVi ? 'Quảng cáo & Hợp tác Truyền thông Minh bạch' : 'Transparent Advertising & Media Partnerships'}
          </h1>
          <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
            {isVi
              ? 'Kết nối thương hiệu của bạn với độc giả quan tâm kinh tế, công nghệ, tài chính và thị trường Việt Nam. Mọi định dạng đều tách biệt rõ ràng với nội dung biên tập và tuân thủ nghiêm ngặt chính sách Google AdSense.'
              : 'Reach readers following Vietnamese economy, business, technology, and markets. Every placement is clearly labeled, separated from editorial journalism, and aligned with Google AdSense policies.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={handleDownloadMediaKit}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <Download className="w-4 h-4" />
            {isVi ? 'Tải Media Kit' : 'Download Media Kit'}
          </button>
          <button
            type="button"
            onClick={onOpenAdvertiserPortal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B] transition-colors"
          >
            {isVi ? 'Mở Cổng Nhà quảng cáo' : 'Advertiser Portal'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Honest Audience & Positioning */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <ShieldCheck className="w-5 h-5 text-[#B91C1C] mb-3" />
          <h2 className="font-serif font-bold text-lg mb-1">
            {isVi ? 'Định vị biên tập' : 'Editorial Positioning'}
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {isVi
              ? 'Nền tảng tổng hợp thông tin & phân tích AI song ngữ VI/EN có trích dẫn nguồn gốc. Không phải cơ quan báo chí được cấp phép.'
              : 'Bilingual VI/EN AI information & intelligence aggregator linking back to original publishers. Not a licensed press outlet.'}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <Building2 className="w-5 h-5 text-[#B91C1C] mb-3" />
          <h2 className="font-serif font-bold text-lg mb-1">
            {isVi ? 'Thống kê độc giả' : 'Audience Metrics'}
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {data?.audienceStats.note ||
              (isVi
                ? 'Chỉ công bố số liệu độc giả đã xác minh từ GA4/BigQuery. Không hiển thị số liệu giả lập.'
                : 'Only verified audience figures from GA4/BigQuery are published. Never fabricated.')}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <CheckCircle2 className="w-5 h-5 text-[#B91C1C] mb-3" />
          <h2 className="font-serif font-bold text-lg mb-1">
            {isVi ? 'Minh bạch AdSense & ads.txt' : 'AdSense & ads.txt'}
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed mb-2">
            Publisher: <span className="font-mono">{data?.policies.publisherId || 'ca-pub-3643806559525282'}</span>
          </p>
          <a
            href="/ads.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
          >
            {isVi ? 'Kiểm tra /ads.txt' : 'Verify /ads.txt'} <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      {/* Content Categories */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-bold">{isVi ? 'Chuyên mục nội dung' : 'Content Categories'}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {CATEGORIES.map((c) => (
            <div
              key={c.id}
              className="px-4 py-3 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#161412] text-sm font-medium"
            >
              {isVi ? c.labelVi : c.labelEn}
            </div>
          ))}
        </div>
      </section>

      {/* Packages */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-serif text-2xl font-bold">
            {isVi ? 'Gói hợp tác & Quảng cáo' : 'Advertising Packages'}
          </h2>
          <span className="text-xs text-stone-500">
            {isVi ? 'Mọi mức giá chưa duyệt hiển thị “Liên hệ báo giá”.' : 'Unapproved rates show “Contact for quote”.'}
          </span>
        </div>
        {loading ? (
          <div className="text-sm text-stone-500">{isVi ? 'Đang tải danh mục...' : 'Loading packages...'}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]"
              >
                <div className="space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#B91C1C]">
                    {pkg.pricingModel.replace('_', ' ')}
                  </p>
                  <h3 className="font-serif text-lg font-bold">{isVi ? pkg.nameVi : pkg.nameEn}</h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isVi ? pkg.descriptionVi : pkg.descriptionEn}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-stone-100 dark:border-stone-800 space-y-2">
                  <p className="text-base font-bold text-[#141210] dark:text-[#F4F2ED]">
                    {pkg.priceApproved && pkg.priceVnd !== null
                      ? formatCommercialMoney(pkg.priceVnd, data?.defaultCurrency || 'VND')
                      : isVi
                        ? 'Liên hệ báo giá'
                        : 'Contact for quote'}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {pkg.durationDays} {isVi ? 'ngày' : 'days'} · {pkg.estimatedImpressionsLabel}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Inventory Formats Table */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-bold">
          {isVi ? 'Danh mục vị trí quảng cáo (Inventory)' : 'Advertising Inventory Formats'}
        </h2>
        <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#161412]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/50 text-stone-600 dark:text-stone-300">
              <tr>
                <th className="py-3 px-4 font-semibold">{isVi ? 'Vị trí' : 'Placement'}</th>
                <th className="py-3 px-4 font-semibold">{isVi ? 'Kích thước / Định dạng' : 'Format'}</th>
                <th className="py-3 px-4 font-semibold">{isVi ? 'Mô hình giá' : 'Pricing'}</th>
                <th className="py-3 px-4 font-semibold">{isVi ? 'Giới hạn tần suất' : 'Freq Cap'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {inventory.map((slot) => (
                <tr key={slot.id}>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#141210] dark:text-[#F4F2ED]">
                      {isVi ? slot.labelVi : slot.labelEn}
                    </div>
                    <div className="text-[11px] text-stone-500">{isVi ? slot.descriptionVi : slot.descriptionEn}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]">{slot.format}</td>
                  <td className="py-3 px-4">{slot.pricingModels.join(', ')}</td>
                  <td className="py-3 px-4">{slot.defaultFrequencyCapPerDay}/day</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Campaign Inquiry Form */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-8 border-t border-stone-200 dark:border-stone-800 pt-10">
        <div className="lg:col-span-2 space-y-3">
          <h2 className="font-serif text-2xl font-bold">
            {isVi ? 'Gửi yêu cầu hợp tác chiến dịch' : 'Submit a Campaign Inquiry'}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
            {isVi
              ? 'Đội ngũ thương mại sẽ tư vấn lịch trống vị trí, chính sách gắn nhãn tài trợ và hợp đồng VND phù hợp.'
              : 'Our commercial team will advise on slot availability, disclosure requirements, and VND contracting.'}
          </p>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-[#141210] dark:text-[#F4F2ED]">
            <Mail className="w-4 h-4 text-[#B91C1C]" />
            {data?.supportEmail || 'partners@vista24.asia'}
          </p>
        </div>
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 space-y-4 p-6 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Tên doanh nghiệp *' : 'Company Name *'}</span>
              <input
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Người liên hệ *' : 'Contact Person *'}</span>
              <input
                required
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>Email *</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Số điện thoại' : 'Phone'}</span>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Gói quan tâm' : 'Interested Package'}</span>
              <select
                value={form.packageId}
                onChange={(e) => setForm({ ...form, packageId: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412]"
              >
                <option value="">{isVi ? 'Tư vấn gói phù hợp' : 'Recommend a package'}</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isVi ? p.nameVi : p.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold space-y-1">
              <span>{isVi ? 'Ngân sách dự kiến (VND)' : 'Estimated Budget (VND)'}</span>
              <input
                value={form.budgetRange}
                onChange={(e) => setForm({ ...form, budgetRange: e.target.value })}
                placeholder="VD: 20 - 50 triệu VND"
                className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold space-y-1">
            <span>{isVi ? 'Nội dung yêu cầu' : 'Message'}</span>
            <textarea
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
            />
          </label>
          {feedback && (
            <p className={`text-xs font-medium ${feedback.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
              {feedback.text}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B] disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? (isVi ? 'Đang gửi...' : 'Sending...') : isVi ? 'Gửi yêu cầu hợp tác' : 'Submit Inquiry'}
          </button>
        </form>
      </section>
    </div>
  );
};
