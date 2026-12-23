import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { Lang } from '../types';
import {
  CONSENT_OPEN_EVENT,
  setConsentChoices,
  shouldSuppressBuiltInBanner,
  useConsentState,
  withdrawAllConsent,
} from '../lib/consent';

interface ConsentBannerProps {
  lang: Lang;
  cmpEnabled?: boolean;
  onOpenPolicies: () => void;
}

export const ConsentBanner: React.FC<ConsentBannerProps> = ({
  lang,
  cmpEnabled = true,
  onOpenPolicies,
}) => {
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
      aria-label={lang === 'vi' ? 'Cài đặt quyền riêng tư & Cookie' : 'Privacy & Cookie Preferences'}
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-50 rounded-xl border border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-[#191614]/95 backdrop-blur-md shadow-xl p-4 text-xs text-stone-700 dark:text-stone-300"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
          <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
          <span>{lang === 'vi' ? 'Quyền riêng tư & Cookie' : 'Privacy & Cookie Preferences'}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setForceOpen(false);
            setDismissedForSession(true);
          }}
          className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          aria-label={lang === 'vi' ? 'Đóng' : 'Dismiss'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="leading-relaxed mb-2.5">
        {lang === 'vi'
          ? 'Quảng cáo và đo lường mặc định TẮT cho đến khi bạn chọn. Bạn có thể thay đổi hoặc rút lại đồng thuận bất kỳ lúc nào qua mục "Cài đặt Cookie" ở chân trang. Xem '
          : 'Advertising and analytics stay OFF until you choose. You can change or withdraw consent anytime from "Cookie Preferences" in the footer. Review our '}
        <button
          type="button"
          onClick={onOpenPolicies}
          className="underline font-semibold text-[#B91C1C] dark:text-red-400"
        >
          {lang === 'vi' ? 'Chính sách Cookie & Quyền riêng tư' : 'Cookie & Privacy Policy'}
        </button>
        .
      </p>

      <label className="flex items-center justify-between gap-2 py-2 px-2.5 mb-3 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 cursor-pointer">
        <span className="text-[11px] font-medium text-stone-800 dark:text-stone-200">
          {lang === 'vi' ? 'Cho phép đo lường lưu lượng ẩn danh (GA4/nội bộ)' : 'Allow anonymous traffic analytics (GA4/first-party)'}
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
          {lang === 'vi'
            ? 'Trình duyệt đang chặn bộ nhớ cục bộ (localStorage); lựa chọn chỉ áp dụng trong phiên hiện tại.'
            : 'Browser localStorage is blocked; consent preference cannot persist across reloads.'}
        </p>
      )}

      {!consent.tcf.hasValidTcfSignal && (
        <p className="text-[10px] text-stone-500 dark:text-stone-400 mb-2.5">
          {consent.certifiedCmpDetected
            ? lang === 'vi'
              ? 'Đã phát hiện __tcfapi nhưng chưa nhận sự kiện đồng thuận TCF v2.2 hợp lệ (tcloaded/useractioncomplete).'
              : '__tcfapi detected, waiting for a valid TCF v2.2 consent event (tcloaded/useractioncomplete).'
            : lang === 'vi'
              ? 'Lưu ý: Giao diện này là điều khiển cục bộ của VISTA24 — chưa phải CMP được Google chứng nhận TCF v2.2 cho lưu lượng EEA/UK/CH.'
              : 'Note: This dialog is local consent storage, not a Google-certified TCF v2.2 CMP for EEA/UK/CH traffic.'}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose('all', true)}
          className="px-3 py-1.5 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold hover:opacity-90"
        >
          {lang === 'vi' ? 'Chấp nhận tất cả' : 'Accept all'}
        </button>
        <button
          type="button"
          onClick={() => choose('non_personalized', analyticsDraft)}
          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          {lang === 'vi' ? 'Không cá nhân hóa' : 'Non-personalized'}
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
          {lang === 'vi' ? 'Chỉ thiết yếu / Từ chối' : 'Essential only / Reject'}
        </button>
      </div>
    </div>
  );
};
