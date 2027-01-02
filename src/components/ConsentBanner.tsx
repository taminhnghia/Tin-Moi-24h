import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { Lang } from '../types';
import type { UiLocale } from '../lib/i18n';
import {
  CONSENT_OPEN_EVENT,
  setConsentChoices,
  shouldSuppressBuiltInBanner,
  useConsentState,
  withdrawAllConsent,
} from '../lib/consent';

interface ConsentBannerProps {
  lang: Lang;
  locale?: UiLocale;
  cmpEnabled?: boolean;
  onOpenPolicies: () => void;
}

const CONSENT_COPY: Record<UiLocale, {
  title: string;
  dismiss: string;
  body: string;
  policyLink: string;
  analyticsLabel: string;
  storageBlocked: string;
  tcfDetected: string;
  tcfNote: string;
  acceptAll: string;
  nonPersonalized: string;
  reject: string;
}> = {
  vi: {
    title: 'Quyền riêng tư & Cookie',
    dismiss: 'Đóng',
    body: 'Quảng cáo và đo lường mặc định TẮT cho đến khi bạn chọn. Bạn có thể thay đổi hoặc rút lại đồng thuận bất kỳ lúc nào qua mục "Cài đặt Cookie" ở chân trang. Xem ',
    policyLink: 'Chính sách Cookie & Quyền riêng tư',
    analyticsLabel: 'Cho phép đo lường lưu lượng ẩn danh (GA4/nội bộ)',
    storageBlocked: 'Trình duyệt đang chặn bộ nhớ cục bộ (localStorage); lựa chọn chỉ áp dụng trong phiên hiện tại.',
    tcfDetected: 'Đã phát hiện __tcfapi nhưng chưa nhận sự kiện đồng thuận TCF v2.2 hợp lệ (tcloaded/useractioncomplete).',
    tcfNote: 'Lưu ý: Giao diện này là điều khiển cục bộ của VISTA24 — chưa phải CMP được Google chứng nhận TCF v2.2 cho lưu lượng EEA/UK/CH.',
    acceptAll: 'Chấp nhận tất cả',
    nonPersonalized: 'Không cá nhân hóa',
    reject: 'Chỉ thiết yếu / Từ chối',
  },
  en: {
    title: 'Privacy & Cookie Preferences',
    dismiss: 'Dismiss',
    body: 'Advertising and analytics stay OFF until you choose. You can change or withdraw consent anytime from "Cookie Preferences" in the footer. Review our ',
    policyLink: 'Cookie & Privacy Policy',
    analyticsLabel: 'Allow anonymous traffic analytics (GA4/first-party)',
    storageBlocked: 'Browser localStorage is blocked; consent preference cannot persist across reloads.',
    tcfDetected: '__tcfapi detected, waiting for a valid TCF v2.2 consent event (tcloaded/useractioncomplete).',
    tcfNote: 'Note: This dialog is local consent storage, not a Google-certified TCF v2.2 CMP for EEA/UK/CH traffic.',
    acceptAll: 'Accept all',
    nonPersonalized: 'Non-personalized',
    reject: 'Essential only / Reject',
  },
  th: {
    title: 'ความเป็นส่วนตัวและคุกกี้',
    dismiss: 'ปิด',
    body: 'โฆษณาและการวัดผลถูกปิดไว้ตามค่าเริ่มต้นจนกว่าคุณจะเลือก คุณสามารถเปลี่ยนหรือถอนความยินยอมได้ตลอดเวลาที่เมนู "ตั้งค่าคุกกี้" ด้านล่าง อ่าน ',
    policyLink: 'นโยบายคุกกี้และความเป็นส่วนตัว',
    analyticsLabel: 'อนุญาตการวัดผลผู้เข้าชมแบบไม่ระบุตัวตน (GA4/ภายใน)',
    storageBlocked: 'เบราว์เซอร์บล็อก localStorage ตัวเลือกจะมีผลเฉพาะเซสชันนี้เท่านั้น',
    tcfDetected: 'พบ __tcfapi แล้ว แต่ยังรอเหตุการณ์ความยินยอม TCF v2.2 ที่ถูกต้อง',
    tcfNote: 'หมายเหตุ: กล่องโต้ตอบนี้เป็นการบันทึกความยินยอมเฉพาะเครื่อง ยังไม่ใช่ CMP มาตรฐาน TCF v2.2 สำหรับ EEA/UK/CH',
    acceptAll: 'ยอมรับทั้งหมด',
    nonPersonalized: 'แบบไม่ปรับตามบุคคล',
    reject: 'เฉพาะที่จำเป็น / ปฏิเสธ',
  },
  id: {
    title: 'Privasi & Preferensi Cookie',
    dismiss: 'Tutup',
    body: 'Iklan dan analitik tetap NONAKTIF hingga Anda memilih. Anda dapat mengubah atau menarik persetujuan kapan saja lewat "Preferensi Cookie" di bagian bawah. Lihat ',
    policyLink: 'Kebijakan Cookie & Privasi',
    analyticsLabel: 'Izinkan analitik trafik anonim (GA4/pihak pertama)',
    storageBlocked: 'localStorage diblokir peramban; pilihan hanya berlaku selama sesi ini.',
    tcfDetected: '__tcfapi terdeteksi, menunggu sinyal persetujuan TCF v2.2 yang valid.',
    tcfNote: 'Catatan: Dialog ini adalah penyimpanan persetujuan lokal, bukan CMP tersertifikasi TCF v2.2 untuk trafik EEA/UK/CH.',
    acceptAll: 'Terima semua',
    nonPersonalized: 'Non-personal',
    reject: 'Esensial saja / Tolak',
  },
};

export const ConsentBanner: React.FC<ConsentBannerProps> = ({
  lang,
  locale,
  cmpEnabled = true,
  onOpenPolicies,
}) => {
  const activeLocale: UiLocale = locale || (lang === 'en' ? 'en' : 'vi');
  const copy = CONSENT_COPY[activeLocale];
  const consent = useConsentState();
  const [forceOpen, setForceOpen] = useState(false);
  const [dismissedForSession, setDismissedForSession] = useState(false);
  const [analyticsDraft, setAnalyticsDraft] = useState(consent.analytics);

  useEffect(() => {
    setAnalyticsDraft(consent.analytics);
  }, [consent.analytics]);

  useEffect(() => {
    const onOpen = () => {
      setDismissedForSession(false);
      setForceOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, onOpen);
  }, []);

  const suppressedByCertifiedCmp = !forceOpen && shouldSuppressBuiltInBanner();
  const isVisible =
    !suppressedByCertifiedCmp &&
    (forceOpen || (cmpEnabled && consent.ads === 'unset' && !dismissedForSession));
  if (!isVisible) return null;

  const choose = (ads: 'all' | 'non_personalized' | 'rejected', analytics: boolean) => {
    setConsentChoices({ ads, analytics });
    setForceOpen(false);
    setDismissedForSession(false);
  };

  return (
    <div
      role="dialog"
      lang={activeLocale}
      aria-label={copy.title}
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-50 rounded-xl border border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-[#191614]/95 backdrop-blur-md shadow-xl p-4 text-xs text-stone-700 dark:text-stone-300"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
          <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
          <span>{copy.title}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setForceOpen(false);
            setDismissedForSession(true);
          }}
          className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          aria-label={copy.dismiss}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="leading-relaxed mb-2.5">
        {copy.body}
        <button
          type="button"
          onClick={onOpenPolicies}
          className="underline font-semibold text-[#B91C1C] dark:text-red-400"
        >
          {copy.policyLink}
        </button>
        .
      </p>

      <label className="flex items-center justify-between gap-2 py-2 px-2.5 mb-3 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 cursor-pointer">
        <span className="text-[11px] font-medium text-stone-800 dark:text-stone-200">
          {copy.analyticsLabel}
        </span>
        <input
          type="checkbox"
          checked={analyticsDraft}
          onChange={(e) => setAnalyticsDraft(e.target.checked)}
          className="accent-[#B91C1C]"
        />
      </label>

      {!consent.storageAvailable && (
        <p className="text-[10px] text-amber-700 dark:text-amber-400 mb-2">
          {copy.storageBlocked}
        </p>
      )}

      {!consent.tcf.hasValidTcfSignal && (
        <p className="text-[10px] text-stone-500 dark:text-stone-400 mb-2.5">
          {consent.certifiedCmpDetected ? copy.tcfDetected : copy.tcfNote}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose('all', true)}
          className="px-3 py-1.5 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold hover:opacity-90"
        >
          {copy.acceptAll}
        </button>
        <button
          type="button"
          onClick={() => choose('non_personalized', analyticsDraft)}
          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          {copy.nonPersonalized}
        </button>
        <button
          type="button"
          onClick={() => {
            withdrawAllConsent();
            setForceOpen(false);
            setDismissedForSession(false);
          }}
          className="px-2.5 py-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 font-medium"
        >
          {copy.reject}
        </button>
      </div>
    </div>
  );
};
