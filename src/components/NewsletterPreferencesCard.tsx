import React, { useEffect, useState } from 'react';
import { BellOff, CheckCircle2, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import type { Lang } from '../types';
import { trackNewsletterSignup } from '../lib/analytics';

const EDITIONS = [
  { id: 'daily_morning', vi: 'Bản tin sáng (07:00)', en: 'Daily Morning Brief' },
  { id: 'evening_digest', vi: 'Điểm tin tối (19:00)', en: 'Evening Digest' },
  { id: 'weekly_business_radar', vi: 'Radar Kinh doanh tuần', en: 'Weekly Business Radar' },
  { id: 'weekly_tech_review', vi: 'Tổng quan Công nghệ tuần', en: 'Weekly Tech Review' },
  { id: 'topic_specific', vi: 'Chuyên đề theo lĩnh vực', en: 'Topic-Specific Alerts' },
] as const;

export const NewsletterPreferencesCard: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [email, setEmail] = useState('');
  const [editions, setEditions] = useState<string[]>(['daily_morning']);
  const [consent, setConsent] = useState(false);
  const [signupsEnabled, setSignupsEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/vista/newsletter/editions')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { signupsEnabled?: boolean } | null) => {
        if (active && data) setSignupsEnabled(Boolean(data.signupsEnabled));
      })
      .catch(() => {
        if (active) setSignupsEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleEdition = (id: string) => {
    setEditions((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupsEnabled) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/vista/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, lang, consentGiven: consent, editions, source: 'audience_panel' }),
      });
      const json = (await res.json()) as { error?: string; deliveryProviderStatus?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      trackNewsletterSignup();
      setMsg(
        lang === 'vi'
          ? 'Đã ghi nhận đăng ký (trạng thái chờ xác nhận).'
          : 'Subscription recorded (pending confirmation).',
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Subscription failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (path: '/api/vista/newsletter/unsubscribe' | '/api/vista/newsletter/deletion-request') => {
    if (!email.trim()) {
      setErr(lang === 'vi' ? 'Vui lòng nhập email để thực hiện.' : 'Please enter your email first.');
      return;
    }
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, suppress: true }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setMsg(
        path.includes('unsubscribe')
          ? lang === 'vi'
            ? 'Đã hủy đăng ký & đưa vào danh sách chặn gửi lại.'
            : 'Unsubscribed and added to suppression list.'
          : lang === 'vi'
            ? 'Đã ghi nhận & hoàn tất yêu cầu xóa email khỏi danh sách bản tin.'
            : 'Deletion request recorded and completed.',
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-100">
          <Mail className="w-4 h-4 text-[#B91C1C]" />
          {lang === 'vi' ? 'Bản tin VISTA24 (5 ấn bản)' : 'VISTA24 Newsletter (5 editions)'}
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-stone-500">
          <BellOff className="w-3 h-3" /> Push: OFF
        </span>
      </div>

      {signupsEnabled ? (
        <form onSubmit={handleSubscribe} className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {EDITIONS.map((ed) => {
              const active = editions.includes(ed.id);
              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => toggleEdition(ed.id)}
                  className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C] dark:text-red-300'
                      : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {lang === 'vi' ? ed.vi : ed.en}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-1.5 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold disabled:opacity-60"
            >
              {lang === 'vi' ? 'Đăng ký' : 'Subscribe'}
            </button>
          </div>

          <label className="flex items-start gap-2 text-[11px] text-stone-600 dark:text-stone-400 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 accent-[#B91C1C]"
            />
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#047857]" />
              {lang === 'vi'
                ? 'Tôi đồng ý nhận bản tin VISTA24 đã chọn và có thể hủy bất kỳ lúc nào.'
                : 'I agree to receive the selected VISTA24 newsletter editions and can unsubscribe anytime.'}
            </span>
          </label>
        </form>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
            {lang === 'vi'
              ? 'Đăng ký bản tin mới tạm đóng cho đến khi hoàn tất xác minh máy chủ gửi email. Nếu bạn đã đăng ký trước đó, vẫn có thể hủy đăng ký hoặc yêu cầu xóa dữ liệu bên dưới.'
              : 'New newsletter signups are paused while email delivery is disabled. Existing subscribers can still unsubscribe or request data deletion below.'}
          </p>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={lang === 'vi' ? 'Email đã đăng ký (để hủy hoặc xóa)' : 'Existing email (unsubscribe/erase)'}
            className="w-full px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-stone-100 dark:border-stone-800 text-[11px]">
        <button
          type="button"
          onClick={() => void handleAction('/api/vista/newsletter/unsubscribe')}
          className="text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 underline"
        >
          {lang === 'vi' ? 'Hủy đăng ký' : 'Unsubscribe'}
        </button>
        <button
          type="button"
          onClick={() => void handleAction('/api/vista/newsletter/deletion-request')}
          className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 hover:underline"
        >
          <Trash2 className="w-3 h-3" />
          {lang === 'vi' ? 'Yêu cầu xóa dữ liệu email' : 'Request data deletion'}
        </button>
      </div>

      {msg && (
        <p className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {msg}
        </p>
      )}
      {err && <p className="text-[11px] text-red-600 dark:text-red-400">{err}</p>}
    </div>
  );
};
