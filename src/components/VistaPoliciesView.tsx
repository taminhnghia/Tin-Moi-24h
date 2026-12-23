import React, { useState } from 'react';
import { ArrowLeft, Download, ShieldCheck, Trash2, Send } from 'lucide-react';
import type { Lang } from '../types';
import { clearLocalUserData, exportLocalUserDataJson } from '../lib/vistaPlatform';
import {
  openConsentPreferences,
  setAnalyticsConsentOnly,
  useConsentState,
  withdrawAllConsent,
} from '../lib/consent';

interface VistaPoliciesViewProps {
  lang: Lang;
  onBack: () => void;
  userEmail?: string | null;
  getIdToken?: () => Promise<string | null>;
}

type PolicyTab =
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'editorial'
  | 'copyright'
  | 'attribution'
  | 'corrections'
  | 'advertising'
  | 'ai'
  | 'complaints'
  | 'data';

export const VistaPoliciesView: React.FC<VistaPoliciesViewProps> = ({
  lang,
  onBack,
  userEmail,
  getIdToken,
}) => {
  const [tab, setTab] = useState<PolicyTab>('privacy');
  const consentState = useConsentState();
  const analyticsConsent = consentState.analytics;
  const [complaintType, setComplaintType] = useState<'correction' | 'retraction' | 'clarification' | 'complaint'>('correction');
  const [complaintUrl, setComplaintUrl] = useState('');
  const [complaintSummary, setComplaintSummary] = useState('');
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [dataMessage, setDataMessage] = useState<string | null>(null);

  const tabs: { id: PolicyTab; vi: string; en: string }[] = [
    { id: 'about', vi: 'Giới thiệu', en: 'About Us' },
    { id: 'contact', vi: 'Liên hệ', en: 'Contact' },
    { id: 'privacy', vi: 'Quyền riêng tư', en: 'Privacy Policy' },
    { id: 'terms', vi: 'Điều khoản', en: 'Terms of Use' },
    { id: 'cookies', vi: 'Cookie & CMP', en: 'Cookie Policy' },
    { id: 'editorial', vi: 'Biên tập', en: 'Editorial Policy' },
    { id: 'copyright', vi: 'Bản quyền', en: 'Copyright' },
    { id: 'attribution', vi: 'Ghi nguồn', en: 'Attribution' },
    { id: 'corrections', vi: 'Đính chính', en: 'Corrections Policy' },
    { id: 'advertising', vi: 'Công bố quảng cáo', en: 'Advertising Disclosure' },
    { id: 'ai', vi: 'Minh bạch AI', en: 'AI Disclosure' },
    { id: 'complaints', vi: 'Gửi khiếu nại', en: 'Complaints' },
    { id: 'data', vi: 'Dữ liệu cá nhân', en: 'Your Data' },
  ];

  const handleToggleConsent = () => {
    setAnalyticsConsentOnly(!analyticsConsent);
  };

  const handleExport = () => {
    const json = exportLocalUserDataJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDataMessage(
      lang === 'en' ? 'Exported your local browser data to JSON.' : 'Đã xuất toàn bộ dữ liệu cá nhân cục bộ ra tệp JSON.',
    );
  };

  const handleClearLocal = () => {
    const removed = clearLocalUserData();
    setDataMessage(
      lang === 'en'
        ? `Cleared ${removed} local storage entries.`
        : `Đã xóa ${removed} mục dữ liệu lưu trên trình duyệt.`,
    );
  };

  const handleServerDeleteRequest = async () => {
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') {
      setDataMessage(lang === 'en' ? 'Please type DELETE to confirm.' : 'Vui lòng nhập DELETE để xác nhận.');
      return;
    }
    try {
      const token = getIdToken ? await getIdToken() : null;
      if (!token) {
        setDataMessage(
          lang === 'en'
            ? 'Sign in first to submit a verified account deletion request.'
            : 'Vui lòng đăng nhập để gửi yêu cầu xóa tài khoản đã xác minh.',
        );
        return;
      }
      const resp = await fetch('/api/account/delete-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      const body = (await resp.json()) as { note?: string; error?: string };
      setDataMessage(body.note || body.error || `HTTP ${resp.status}`);
    } catch {
      setDataMessage(lang === 'en' ? 'Request failed.' : 'Không thể gửi yêu cầu lúc này.');
    }
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMessage(null);
    if (complaintSummary.trim().length < 8) {
      setSubmitMessage(
        lang === 'en'
          ? 'Please enter at least 8 characters describing the issue.'
          : 'Vui lòng mô tả ít nhất 8 ký tự.',
      );
      return;
    }
    try {
      const resp = await fetch('/api/vista/corrections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: complaintType,
          sourceUrl: complaintUrl,
          summary: complaintSummary,
        }),
      });
      const body = (await resp.json()) as { record?: { id: string }; error?: string };
      if (!resp.ok) {
        setSubmitMessage(body.error || 'Submission failed.');
        return;
      }
      setComplaintUrl('');
      setComplaintSummary('');
      setSubmitMessage(
        lang === 'en'
          ? `Recorded under reference ${body.record?.id || ''}.`
          : `Đã ghi nhận yêu cầu với mã ${body.record?.id || ''}.`,
      );
    } catch {
      setSubmitMessage(lang === 'en' ? 'Network error.' : 'Lỗi kết nối.');
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 tm24-fade-in">
      <div className="pb-5 border-b border-stone-200 dark:border-stone-800">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 mb-3 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {lang === 'en' ? 'Back to Discover' : 'Quay lại Trang chủ'}
        </button>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#B91C1C] dark:text-red-400 font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>VISTA24 · {lang === 'en' ? 'Transparency & Legal Readiness' : 'Minh bạch & Chính sách'}</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
          {lang === 'en' ? 'Policies, Privacy & Trust Center' : 'Chính sách, Quyền riêng tư & Minh bạch'}
        </h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 py-3 border-b border-stone-200 dark:border-stone-800">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`text-sm pb-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'border-[#B91C1C] text-stone-900 dark:text-stone-100 font-semibold'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {lang === 'en' ? item.en : item.vi}
          </button>
        ))}
      </div>

      <div className="py-6 max-w-3xl space-y-4 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
        {tab === 'about' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'About VISTA24' : 'Giới thiệu về VISTA24'}
            </h2>
            <p>
              {lang === 'en'
                ? 'VISTA24 (https://vista24.asia/) is a bilingual Vietnamese/English AI Information & Intelligence Platform that helps readers understand current events through transparent source aggregation, context summaries, Event Graphs, and Business Radar.'
                : 'VISTA24 (https://vista24.asia/) là nền tảng thông tin và phân tích AI song ngữ Việt/Anh giúp độc giả nắm bắt tin tức qua tổng hợp nguồn minh bạch, tóm tắt bối cảnh, Sơ đồ sự kiện và Business Radar.'}
            </p>
            <p>
              {lang === 'en'
                ? 'We are an information aggregation and research platform — not a licensed press organization. Every external headline links directly to the original publisher.'
                : 'VISTA24 là công cụ tổng hợp thông tin và nghiên cứu — không phải cơ quan báo chí được cấp phép. Mọi tin tức bên ngoài đều ghi nguồn và dẫn trực tiếp về nhà xuất bản gốc.'}
            </p>
          </>
        )}

        {tab === 'contact' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Contact VISTA24' : 'Liên hệ VISTA24'}
            </h2>
            <p>
              {lang === 'en'
                ? 'For editorial inquiries, publisher attribution requests, copyright notices, or direct advertising partnerships, please reach us at:'
                : 'Mọi yêu cầu về nội dung, ghi nhận nguồn báo chí, khiếu nại bản quyền hoặc hợp tác quảng cáo trực tiếp, vui lòng liên hệ:'}
            </p>
            <div className="p-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-lg space-y-1 text-xs font-mono">
              <div>Website: https://vista24.asia/</div>
              <div>Email: keita2610.vn@gmail.com</div>
              <div>{lang === 'en' ? 'Corrections form: Use the "Complaints" tab on this page.' : 'Biểu mẫu đính chính: Chuyển sang mục "Gửi khiếu nại" ngay trên trang này.'}</div>
            </div>
          </>
        )}

        {tab === 'cookies' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Cookie Policy & Consent Management' : 'Chính sách Cookie & Quản lý Đồng thuận (CMP)'}
            </h2>
            <p>
              {lang === 'en'
                ? 'VISTA24 uses essential browser storage for reading preferences, bookmarks, theme, and language. Advertising scripts (Google AdSense) and optional analytics remain blocked until you explicitly grant consent.'
                : 'VISTA24 sử dụng bộ nhớ trình duyệt thiết yếu cho giao diện, ngôn ngữ và bài đã lưu. Mã quảng cáo (Google AdSense) và phân tích tùy chọn luôn bị chặn cho đến khi bạn chủ động đồng ý.'}
            </p>
            <div className="p-3.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs space-y-1">
              <div className="font-mono">
                {lang === 'en' ? 'Ad consent status:' : 'Trạng thái đồng thuận quảng cáo:'}{' '}
                <strong className="uppercase">{consentState.ads}</strong> ·{' '}
                {lang === 'en' ? 'Analytics:' : 'Phân tích:'}{' '}
                <strong>{consentState.analytics ? 'ON' : 'OFF'}</strong>
              </div>
              <p className="text-stone-500 dark:text-stone-400">
                {consentState.certifiedCmpDetected
                  ? lang === 'en'
                    ? 'A Google-certified CMP framework (__tcfapi) was detected on this page.'
                    : 'Đã phát hiện khung CMP đạt chứng nhận (__tcfapi) trên trang.'
                  : lang === 'en'
                    ? 'Note: The built-in preference banner stores choices locally on your browser and is not a Google-certified TCF v2.2 CMP.'
                    : 'Lưu ý: Hộp thoại mặc định chỉ lưu lựa chọn trên trình duyệt của bạn, chưa phải CMP đạt chứng nhận Google TCF v2.2.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openConsentPreferences()}
                className="px-4 py-2 text-xs font-semibold bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] rounded-md cursor-pointer"
              >
                {lang === 'en' ? 'Manage cookie preferences' : 'Mở tùy chọn Cookie'}
              </button>
              <button
                type="button"
                onClick={() => withdrawAllConsent()}
                className="px-4 py-2 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                {lang === 'en' ? 'Withdraw all consent' : 'Rút lại toàn bộ đồng thuận'}
              </button>
            </div>
          </>
        )}

        {tab === 'editorial' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Editorial Policy' : 'Chính sách Biên tập'}
            </h2>
            <p>
              {lang === 'en'
                ? 'VISTA24 prioritizes verifiable sources, neutral summarization, and clear separation between original publisher excerpts, AI-assisted context notes, and paid sponsored placements. Unattended auto-publishing remains disabled by default.'
                : 'VISTA24 ưu tiên nguồn tin xác thực, tóm tắt trung lập và tách biệt rõ ràng giữa trích đoạn báo gốc, ghi chú AI hỗ trợ và nội dung tài trợ trả phí. Tự động xuất bản không kiểm duyệt luôn mặc định tắt.'}
            </p>
          </>
        )}

        {tab === 'copyright' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Copyright & Takedown Policy' : 'Chính sách Bản quyền & Gỡ bỏ Nội dung'}
            </h2>
            <p>
              {lang === 'en'
                ? 'All headlines, excerpts, and linked media remain the property of their respective copyright holders. We do not scrape behind paywalls or republish full copyrighted articles without authorization. Rights holders may request prompt removal or attribution correction via our Complaints tab or contact email.'
                : 'Mọi tiêu đề, đoạn trích và hình ảnh dẫn nguồn đều thuộc quyền sở hữu của nhà xuất bản tương ứng. Chúng tôi không vượt tường phí hoặc sao chép toàn văn bài báo có bản quyền khi chưa được phép. Chủ sở hữu bản quyền có thể yêu cầu gỡ bỏ hoặc chỉnh sửa nhanh qua mục Gửi khiếu nại.'}
            </p>
          </>
        )}

        {tab === 'corrections' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Content Correction Policy' : 'Chính sách Đính chính Nội dung'}
            </h2>
            <p>
              {lang === 'en'
                ? 'When a factual error, outdated link, or misattribution is reported through our intake form, editors review the claim against the original publisher record and update or retract the item promptly.'
                : 'Khi nhận được phản ánh về sai sót thông tin, liên kết lỗi hoặc ghi nguồn chưa chính xác qua biểu mẫu tiếp nhận, đội ngũ sẽ đối chiếu bài gốc để cập nhật hoặc thu hồi kịp thời.'}
            </p>
          </>
        )}

        {tab === 'advertising' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Advertising & Sponsorship Disclosure' : 'Công bố Quảng cáo & Nội dung Tài trợ'}
            </h2>
            <p>
              {lang === 'en'
                ? 'To keep core reading free, VISTA24 may display Google AdSense units (authorized publisher ca-pub-3643806559525282, declared at /ads.txt) and clearly labeled direct advertising or sponsored content on the production domain only. Ads are never placed on admin, error, or empty pages, and we never encourage accidental clicks.'
                : 'Để duy trì trải nghiệm đọc miễn phí, VISTA24 có thể hiển thị quảng cáo Google AdSense (mã nhà xuất bản ca-pub-3643806559525282, khai báo tại /ads.txt) và quảng cáo trực tiếp có gắn nhãn rõ "Tài trợ / Sponsored" trên tên miền chính thức. Không hiển thị quảng cáo trên trang quản trị, trang lỗi hay trang trống.'}
            </p>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Privacy Policy & Consent' : 'Chính sách Quyền riêng tư & Đồng thuận'}
            </h2>
            <p>
              {lang === 'en'
                ? 'VISTA24 operates guest-first. Reading history, bookmarks, research folders, and preferences stay in your browser unless you sign in with Firebase Authentication.'
                : 'VISTA24 ưu tiên trải nghiệm khách. Lịch sử đọc, bài đã lưu, thư mục nghiên cứu và tùy chọn cá nhân được lưu ngay trên trình duyệt trừ khi bạn chủ động đăng nhập Firebase.'}
            </p>
            <p>
              {lang === 'en'
                ? 'Vietnam Decree 13/2023/ND-CP readiness note: Formal legal counsel review is required before launching commercial subscriptions, targeted advertising, or cross-border data processing.'
                : 'Lưu ý tuân thủ Nghị định 13/2023/NĐ-CP: Cần rà soát pháp lý chính thức trước khi bật thu phí thương mại, quảng cáo cá nhân hóa hoặc xử lý dữ liệu xuyên biên giới.'}
            </p>
            <label className="flex items-center justify-between p-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 cursor-pointer mt-4">
              <div>
                <div className="font-medium text-stone-900 dark:text-stone-100">
                  {lang === 'en' ? 'Optional usage analytics consent' : 'Đồng thuận thống kê sử dụng tùy chọn'}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  {lang === 'en'
                    ? 'Stored locally only. Disabled by default.'
                    : 'Chỉ lưu cục bộ trên thiết bị của bạn. Mặc định tắt.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={analyticsConsent}
                onChange={handleToggleConsent}
                className="w-4 h-4 accent-[#B91C1C]"
              />
            </label>
          </>
        )}

        {tab === 'terms' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Terms of Service' : 'Điều khoản Sử dụng'}
            </h2>
            <p>
              {lang === 'en'
                ? 'VISTA24 is an AI-assisted information and intelligence platform — NOT a licensed press organization. All commercial billing and automated publishing remain disabled by default.'
                : 'VISTA24 là nền tảng tổng hợp và phân tích thông tin có hỗ trợ AI — KHÔNG phải cơ quan báo chí được cấp phép. Thu phí thương mại và tự động xuất bản đều mặc định tắt.'}
            </p>
            <p>
              {lang === 'en'
                ? 'Critical financial, legal, medical, or business decisions should always be verified against original publishers and qualified advisors.'
                : 'Mọi quyết định tài chính, pháp lý, y tế hoặc kinh doanh quan trọng cần được kiểm chứng trực tiếp tại nguồn gốc và chuyên gia có thẩm quyền.'}
            </p>
          </>
        )}

        {tab === 'attribution' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Source Attribution & Licensing Policy' : 'Chính sách Ghi nguồn & Bản quyền'}
            </h2>
            <p>
              {lang === 'en'
                ? 'Every aggregated headline and excerpt credits the original publisher and links directly back to the source URL. VISTA24 does not bypass paywalls or publisher restrictions.'
                : 'Mỗi tiêu đề và đoạn trích đều ghi rõ tên cơ quan báo chí gốc và gắn liên kết trực tiếp về bài gốc. VISTA24 không vượt tường phí (paywall) hay hạn chế truy cập của nhà xuất bản.'}
            </p>
          </>
        )}

        {tab === 'ai' && (
          <>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'AI Disclosure & Limitations' : 'Minh bạch & Giới hạn của AI'}
            </h2>
            <p>
              {lang === 'en'
                ? 'AI-generated summaries, translations, and Trust Lens comparisons are explicitly labeled to distinguish them from original publisher reporting. External content is treated as untrusted data to resist prompt injection.'
                : 'Các phần tóm tắt, dịch thuật và đối chiếu Trust Lens do AI hỗ trợ đều được gắn nhãn rõ ràng để tách biệt với nội dung gốc của báo chí. Văn bản bên ngoài được xử lý như dữ liệu không tin cậy để phòng vệ chèn lệnh.'}
            </p>
            <p>
              {lang === 'en'
                ? 'When no server AI key is configured, VISTA24 honestly indicates unavailability and shows direct source excerpts instead of fabricating AI text.'
                : 'Khi máy chủ chưa cấu hình khóa AI, VISTA24 thông báo rõ trạng thái và chỉ hiển thị trích đoạn nguồn gốc thay vì bịa đặt nội dung.'}
            </p>
          </>
        )}

        {tab === 'complaints' && (
          <form onSubmit={(e) => void handleComplaintSubmit(e)} className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Content Correction & Complaint Intake' : 'Gửi yêu cầu Đính chính / Khiếu nại nội dung'}
            </h2>
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
                {lang === 'en' ? 'Request type' : 'Loại yêu cầu'}
              </label>
              <select
                value={complaintType}
                onChange={(e) => setComplaintType(e.target.value as typeof complaintType)}
                className="w-full p-2.5 text-sm border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md"
              >
                <option value="correction">{lang === 'en' ? 'Factual correction' : 'Đính chính thông tin'}</option>
                <option value="clarification">{lang === 'en' ? 'Context clarification' : 'Làm rõ bối cảnh'}</option>
                <option value="retraction">{lang === 'en' ? 'Removal / retraction request' : 'Yêu cầu gỡ bỏ / thu hồi'}</option>
                <option value="complaint">{lang === 'en' ? 'Copyright / legal complaint' : 'Khiếu nại bản quyền / pháp lý'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
                {lang === 'en' ? 'Source URL (optional)' : 'Đường dẫn bài viết (nếu có)'}
              </label>
              <input
                type="url"
                value={complaintUrl}
                onChange={(e) => setComplaintUrl(e.target.value)}
                placeholder="https://..."
                className="w-full p-2.5 text-sm border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
                {lang === 'en' ? 'Details' : 'Nội dung chi tiết'}
              </label>
              <textarea
                rows={4}
                value={complaintSummary}
                onChange={(e) => setComplaintSummary(e.target.value)}
                className="w-full p-2.5 text-sm border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {lang === 'en' ? 'Submit request' : 'Gửi yêu cầu'}
            </button>
            {submitMessage && (
              <p className="text-xs text-stone-700 dark:text-stone-300 pt-1">{submitMessage}</p>
            )}
          </form>
        )}

        {tab === 'data' && (
          <div className="space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {lang === 'en' ? 'Export Data & Account Deletion' : 'Xuất dữ liệu & Xóa tài khoản'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {lang === 'en'
                ? 'Active session:'
                : 'Tài khoản hiện tại:'}{' '}
              {userEmail || (lang === 'en' ? 'Guest (local browser only)' : 'Khách (chỉ lưu cục bộ)')}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {lang === 'en' ? 'Export JSON' : 'Xuất dữ liệu JSON'}
              </button>
              <button
                type="button"
                onClick={handleClearLocal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 bg-white dark:bg-stone-900 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                {lang === 'en' ? 'Clear local data' : 'Xóa dữ liệu trình duyệt'}
              </button>
            </div>

            <div className="border-t border-stone-200 dark:border-stone-800 pt-5 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {lang === 'en'
                  ? 'Request Authenticated Account Deletion'
                  : 'Gửi yêu cầu xóa tài khoản đã xác minh'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {lang === 'en'
                  ? 'Type DELETE and submit. Note: automatic removal of Firebase Auth user accounts requires IAM-backed Admin Auth on an upgraded project.'
                  : 'Nhập DELETE để xác nhận. Lưu ý: việc xóa tự động bản ghi Firebase Auth cần quyền IAM Admin Auth trên dự án đã nâng cấp.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  className="px-3 py-1.5 text-sm font-mono border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-md w-40"
                />
                <button
                  type="button"
                  onClick={() => void handleServerDeleteRequest()}
                  className="px-4 py-1.5 text-sm font-medium bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-md cursor-pointer"
                >
                  {lang === 'en' ? 'Submit deletion request' : 'Gửi yêu cầu xóa'}
                </button>
              </div>
            </div>

            {dataMessage && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-2">{dataMessage}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
