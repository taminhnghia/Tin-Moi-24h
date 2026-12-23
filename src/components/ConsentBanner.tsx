import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { Lang } from '../types';
import { readConsentChoice, writeConsentChoice, type ConsentChoice } from '../lib/monetization';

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
  const [choice, setChoice] = useState<ConsentChoice>(() => readConsentChoice());
  const [dismissedForSession, setDismissedForSession] = useState(false);

  useEffect(() => {
    const onChanged = () => setChoice(readConsentChoice());
    window.addEventListener('vista24:consent-changed', onChanged);
    return () => window.removeEventListener('vista24:consent-changed', onChanged);
  }, []);

  if (!cmpEnabled || choice !== 'unset' || dismissedForSession) return null;

  const choose = (next: Exclude<ConsentChoice, 'unset'>) => {
    writeConsentChoice(next);
    setChoice(next);
    try {
      window.localStorage.setItem('tm24_consent_analytics', String(next === 'all'));
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-label={lang === 'vi' ? 'Cài đặt quyền riêng tư & Cookie' : 'Privacy & Cookie Preferences'}
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-40 rounded-xl border border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-[#191614]/95 backdrop-blur-md shadow-xl p-4 text-xs text-stone-700 dark:text-stone-300"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
          <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
          <span>{lang === 'vi' ? 'Quyền riêng tư & Cookie' : 'Privacy & Cookie Consent'}</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissedForSession(true)}
          className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          aria-label={lang === 'vi' ? 'Đóng' : 'Dismiss'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="leading-relaxed mb-3">
        {lang === 'vi'
          ? 'VISTA24 sử dụng cookie thiết yếu và tùy chọn quảng cáo/đo lường (khi được bật trên production) để duy trì trải nghiệm đọc miễn phí. Bạn có thể chọn quảng cáo không cá nhân hóa hoặc xem '
          : 'VISTA24 uses essential storage and optional advertising/analytics cookies (on production only) to keep reading free. Choose non-personalized ads or review our '}
        <button
          type="button"
          onClick={onOpenPolicies}
          className="underline font-semibold text-[#B91C1C] dark:text-red-400"
        >
          {lang === 'vi' ? 'Chính sách Cookie & Quyền riêng tư' : 'Cookie & Privacy Policy'}
        </button>
        .
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose('all')}
          className="px-3 py-1.5 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold hover:opacity-90"
        >
          {lang === 'vi' ? 'Chấp nhận tất cả' : 'Accept all'}
        </button>
        <button
          type="button"
          onClick={() => choose('non_personalized')}
          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          {lang === 'vi' ? 'Không cá nhân hóa' : 'Non-personalized'}
        </button>
        <button
          type="button"
          onClick={() => choose('rejected')}
          className="px-2.5 py-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 font-medium"
        >
          {lang === 'vi' ? 'Chỉ thiết yếu' : 'Essential only'}
        </button>
      </div>
    </div>
  );
};
