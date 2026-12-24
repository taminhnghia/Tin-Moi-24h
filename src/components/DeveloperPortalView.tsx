import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, KeyRound, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import type { Lang, UserProfile } from '../types';
import { auth } from '../lib/firebase';

type DevTab = 'membership' | 'keys' | 'docs';

interface MembershipPlan {
  id: 'free' | 'plus' | 'pro' | 'business';
  name: string;
  taglineVi: string;
  taglineEn: string;
  monthlyPriceVnd: number | null;
  priceApproved: boolean;
  billingActive: false;
  quotas: {
    dailyAiRequests: number;
    maxWatchKeywords: number;
    maxResearchProjects: number;
    apiRequestsPerDay: number;
    alertRules: number;
  };
  featuresVi: string[];
  featuresEn: string[];
}

interface ApiKeyRecord {
  id: string;
  label: string;
  keyPrefix: string;
  scopes: string[];
  dailyQuota: number;
  requestsToday: number;
  totalRequests: number;
  revoked: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

interface DeveloperPortalViewProps {
  lang: Lang;
  user: UserProfile | null;
  onSignIn: () => void;
  onBackHome: () => void;
}

export const DeveloperPortalView: React.FC<DeveloperPortalViewProps> = ({
  lang,
  user,
  onSignIn,
  onBackHome,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<DevTab>('membership');
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [plansNote, setPlansNote] = useState('');
  const [allowedScopes, setAllowedScopes] = useState<string[]>([
    'intelligence:read',
    'industries:read',
    'market:status',
    'sources:read',
  ]);
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [persistenceNote, setPersistenceNote] = useState('');
  const [label, setLabel] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['intelligence:read', 'industries:read', 'market:status']);
  const [createdKeyOnce, setCreatedKeyOnce] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingKeys, setLoadingKeys] = useState(false);

  const getToken = async (): Promise<string | null> => {
    try {
      return (await auth.currentUser?.getIdToken()) || null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/membership/plans');
        if (res.ok) {
          const json = await res.json();
          setPlans(Array.isArray(json.plans) ? json.plans : []);
          setPlansNote(String(json.note || ''));
        }
      } catch {
        // leave empty gracefully
      }
    })();
  }, []);

  const loadKeys = async () => {
    if (!user) return;
    setLoadingKeys(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError(isVi ? 'Không lấy được phiên đăng nhập Firebase.' : 'Unable to obtain auth token.');
        return;
      }
      const res = await fetch('/api/developer/keys', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Failed to load API keys');
      else {
        setKeys(Array.isArray(json.keys) ? json.keys : []);
        if (Array.isArray(json.allowedScopes)) setAllowedScopes(json.allowedScopes);
        setPersistenceNote(String(json.persistenceNote || ''));
      }
    } catch {
      setError(isVi ? 'Không thể kết nối máy chủ API.' : 'Unable to reach developer API.');
    } finally {
      setLoadingKeys(false);
    }
  };

  useEffect(() => {
    if (tab === 'keys' && user) void loadKeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, user?.uid]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedKeyOnce(null);
    const token = await getToken();
    if (!token) return;
    try {
      const res = await fetch('/api/developer/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          label: label.trim() || 'Production Key',
          scopes: selectedScopes,
          dailyQuota: 250,
        }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || 'Unable to create key');
      else {
        setCreatedKeyOnce(String(json.apiKey || ''));
        setLabel('');
        void loadKeys();
      }
    } catch {
      setError(isVi ? 'Không thể tạo API key lúc này.' : 'Unable to create API key.');
    }
  };

  const handleRevoke = async (id: string) => {
    const token = await getToken();
    if (!token) return;
    try {
      const res = await fetch(`/api/developer/keys/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json();
        setError(json.error || 'Unable to revoke key');
      } else {
        void loadKeys();
      }
    } catch {
      setError(isVi ? 'Không thể thu hồi key lúc này.' : 'Unable to revoke key.');
    }
  };

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const copyKey = async () => {
    if (!createdKeyOnce) return;
    try {
      await navigator.clipboard.writeText(createdKeyOnce);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-5">
        <button type="button" onClick={onBackHome} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
          ← {isVi ? 'Trang chủ' : 'Home'}
        </button>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B91C1C] mt-1">
          VISTA MEMBERSHIP & DATA API V1
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold">
          {isVi ? 'Gói Thành viên & Cổng Dữ liệu B2B' : 'Membership Plans & Developer Portal'}
        </h1>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('membership')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border ${
            tab === 'membership' ? 'bg-[#B91C1C] border-[#B91C1C] text-white' : 'border-stone-300 dark:border-stone-700'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          VISTA Membership
        </button>
        <button
          type="button"
          onClick={() => setTab('keys')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border ${
            tab === 'keys' ? 'bg-[#B91C1C] border-[#B91C1C] text-white' : 'border-stone-300 dark:border-stone-700'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          {isVi ? 'Quản lý API Key' : 'API Keys'}
        </button>
        <button
          type="button"
          onClick={() => setTab('docs')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border ${
            tab === 'docs' ? 'bg-[#B91C1C] border-[#B91C1C] text-white' : 'border-stone-300 dark:border-stone-700'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          {isVi ? 'Tài liệu Data API v1' : 'Data API v1 Docs'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* TAB 1: MEMBERSHIP */}
      {tab === 'membership' && (
        <div className="space-y-4">
          {plansNote && (
            <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-[#161412] text-xs text-stone-600 dark:text-stone-400">
              {plansNote}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <h2 className="font-serif text-lg font-bold">{p.name}</h2>
                  <p className="text-xs text-stone-500">{isVi ? p.taglineVi : p.taglineEn}</p>
                  <p className="text-sm font-bold text-[#B91C1C]">
                    {p.priceApproved && p.monthlyPriceVnd === 0
                      ? '0₫'
                      : isVi ? 'Liên hệ báo giá' : 'Contact for Quote'}
                  </p>
                  <ul className="space-y-1.5 text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                    {(isVi ? p.featuresVi : p.featuresEn).map((feat) => (
                      <li key={feat}>• {feat}</li>
                    ))}
                  </ul>
                </div>
                <div className="text-[11px] font-mono text-stone-500 pt-2 border-t border-stone-100 dark:border-stone-800">
                  AI/day: {p.quotas.dailyAiRequests} · API/day: {p.quotas.apiRequestsPerDay}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: API KEYS */}
      {tab === 'keys' && (
        <div className="space-y-4">
          {!user ? (
            <div className="p-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-center space-y-3">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {isVi
                  ? 'Đăng nhập bằng tài khoản VISTA24 để tạo và quản lý API key riêng của bạn.'
                  : 'Sign in with your VISTA24 account to create and manage API keys.'}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white"
              >
                {isVi ? 'Đăng nhập' : 'Sign in'}
              </button>
            </div>
          ) : (
            <>
              {persistenceNote && (
                <p className="text-xs text-stone-500">{persistenceNote}</p>
              )}

              {createdKeyOnce && (
                <div className="p-4 rounded-xl border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 space-y-2 text-xs">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    {isVi
                      ? 'Sao chép API key ngay bây giờ — hệ thống chỉ hiển thị một lần duy nhất:'
                      : 'Copy this API key now — it will only be shown once:'}
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 p-2 rounded bg-white dark:bg-black/40 border border-emerald-300 break-all">
                      {createdKeyOnce}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyKey()}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-700 text-white font-semibold"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Sao chép' : 'Copy')}
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateKey} className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-3">
                <h2 className="text-sm font-bold">{isVi ? 'Tạo API key mới' : 'Create new API key'}</h2>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={isVi ? 'Tên key (vd: Dashboard nội bộ)' : 'Key label (e.g. Internal Dashboard)'}
                  className="w-full max-w-md px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent"
                />
                <div className="flex flex-wrap gap-3 text-xs">
                  {allowedScopes.map((scope) => (
                    <label key={scope} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedScopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                      />
                      <span className="font-mono">{scope}</span>
                    </label>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={selectedScopes.length === 0}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#B91C1C] text-white disabled:opacity-50"
                >
                  {isVi ? 'Tạo key' : 'Generate Key'}
                </button>
              </form>

              <div className="space-y-2">
                {loadingKeys ? (
                  <div className="h-20 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
                ) : keys.length === 0 ? (
                  <p className="text-xs text-stone-500">{isVi ? 'Chưa có API key nào.' : 'No API keys created yet.'}</p>
                ) : (
                  keys.map((k) => (
                    <div
                      key={k.id}
                      className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold">
                          {k.label}{' '}
                          <span className="font-mono font-normal text-stone-500">({k.keyPrefix}_••••)</span>
                          {k.revoked && (
                            <span className="ml-2 text-[#B91C1C] uppercase">[{isVi ? 'Đã thu hồi' : 'Revoked'}]</span>
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-stone-500">
                          {k.scopes.join(', ')} · {k.requestsToday}/{k.dailyQuota} today
                        </p>
                      </div>
                      {!k.revoked && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(k.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 hover:border-[#B91C1C] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {isVi ? 'Thu hồi' : 'Revoke'}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: DOCS */}
      {tab === 'docs' && (
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-4 text-xs">
          <p className="text-stone-600 dark:text-stone-400">
            {isVi
              ? 'B2B Data API v1 chỉ trả về siêu dữ liệu phân loại và đường dẫn nguồn gốc (header X-Vista-License: metadata-attribution-only). Không tái phân phối toàn văn bài báo có bản quyền.'
              : 'B2B Data API v1 serves structured metadata and publisher attribution links only (X-Vista-License: metadata-attribution-only). Full copyrighted article bodies are never redistributed.'}
          </p>
          <div className="space-y-2 font-mono">
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-black/30 border border-stone-200 dark:border-stone-800">
              GET /api/v1/meta — {isVi ? 'Thông tin phiên bản & chính sách bản quyền (công khai)' : 'Service metadata & license policy (public)'}
            </div>
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-black/30 border border-stone-200 dark:border-stone-800">
              GET /api/v1/intelligence?sector=all — Header: X-Vista-API-Key (scope: intelligence:read)
            </div>
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-black/30 border border-stone-200 dark:border-stone-800">
              GET /api/v1/industries — Header: X-Vista-API-Key (scope: industries:read)
            </div>
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-black/30 border border-stone-200 dark:border-stone-800">
              GET /api/v1/market-status — Header: X-Vista-API-Key (scope: market:status)
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
