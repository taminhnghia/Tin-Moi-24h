import React, { useState } from 'react';
import { ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Lang } from '../types';

export interface SetupProviderItem {
  id: string;
  priority: 'P0' | 'P1' | 'P2';
  name: string;
  category: string;
  registrationUrl: string;
  status: 'NOT CONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'DEGRADED' | 'FAILED' | 'DISABLED';
  purpose: string;
  requiredEnv: string[];
  requiredOrOptional: 'required' | 'recommended' | 'optional';
  howToObtain: string;
  vercelPlacement: string;
  envSeparationNote: string;
  freeTierNote: string;
  commercialLimitNote: string;
  estimatedCostNote: string;
  troubleshooting: string;
  requiresOwnerApproval: boolean;
  lastSuccessAt: string | null;
  lastError: string | null;
  detail: string;
}

interface OwnerSetupWizardProps {
  lang: Lang;
  providers: SetupProviderItem[];
  onTest: (id: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const STATUS_STYLE: Record<SetupProviderItem['status'], string> = {
  VERIFIED: 'border-emerald-400 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/20',
  CONFIGURED: 'border-sky-400 text-sky-700 dark:text-sky-300 bg-sky-50/70 dark:bg-sky-950/20',
  DEGRADED: 'border-amber-400 text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/20',
  FAILED: 'border-red-400 text-red-700 dark:text-red-300 bg-red-50/70 dark:bg-red-950/20',
  DISABLED: 'border-stone-400 text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800/60',
  'NOT CONFIGURED': 'border-stone-300 text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-900',
};

export const OwnerSetupWizard: React.FC<OwnerSetupWizardProps> = ({
  lang,
  providers,
  onTest,
  onRefresh,
}) => {
  const isVi = lang === 'vi';
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'P0' | 'P1' | 'P2'>('P0');
  const [query, setQuery] = useState('');
  const [testingId, setTestingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const visible = providers.filter((p) => {
    if (priorityFilter !== 'ALL' && p.priority !== priorityFilter) return false;
    if (!normalizedQuery) return true;
    return (
      p.name.toLowerCase().includes(normalizedQuery) ||
      p.category.toLowerCase().includes(normalizedQuery) ||
      p.requiredEnv.some((e) => e.toLowerCase().includes(normalizedQuery))
    );
  });

  const counts = {
    ALL: providers.length,
    P0: providers.filter((p) => p.priority === 'P0').length,
    P1: providers.filter((p) => p.priority === 'P1').length,
    P2: providers.filter((p) => p.priority === 'P2').length,
  };

  const statusCounts = {
    VERIFIED: providers.filter((p) => p.status === 'VERIFIED').length,
    CONFIGURED: providers.filter((p) => p.status === 'CONFIGURED').length,
    DEGRADED: providers.filter((p) => p.status === 'DEGRADED').length,
    FAILED: providers.filter((p) => p.status === 'FAILED').length,
    DISABLED: providers.filter((p) => p.status === 'DISABLED').length,
    'NOT CONFIGURED': providers.filter((p) => p.status === 'NOT CONFIGURED').length,
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      await onTest(id);
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
            {isVi ? 'Trình thiết lập dịch vụ ngoài (One-Time Owner Setup Wizard)' : 'One-Time Owner Setup Wizard'}
          </p>
          <p className="text-stone-600 dark:text-stone-300">
            {isVi
              ? 'Không tự tạo gói trả phí, không lưu khóa bí mật trên trình duyệt. Cấu hình một lần theo thứ tự P0 → P1 → P2.'
              : 'No paid subscriptions are created automatically and no secrets are exposed in the browser. Configure once in P0 → P1 → P2 order.'}
          </p>
          <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px]">
            <span className="text-emerald-700 dark:text-emerald-300">VERIFIED: {statusCounts.VERIFIED}</span>
            <span className="text-sky-700 dark:text-sky-300">CONFIGURED: {statusCounts.CONFIGURED}</span>
            <span className="text-amber-700 dark:text-amber-300">DEGRADED: {statusCounts.DEGRADED}</span>
            <span className="text-red-700 dark:text-red-300">FAILED: {statusCounts.FAILED}</span>
            <span className="text-stone-500">DISABLED: {statusCounts.DISABLED}</span>
            <span className="text-stone-500">NOT CONFIGURED: {statusCounts['NOT CONFIGURED']}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {isVi ? 'Làm mới' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['P0', 'P1', 'P2', 'ALL'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setPriorityFilter(tier)}
              className={`px-3 py-1.5 rounded-lg border font-semibold ${
                priorityFilter === tier
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900'
                  : 'border-stone-300 dark:border-stone-700'
              }`}
            >
              {tier === 'ALL' ? (isVi ? `Tất cả (${counts.ALL})` : `All (${counts.ALL})`) : `${tier} (${counts[tier]})`}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isVi ? 'Tìm dịch vụ hoặc biến môi trường...' : 'Search provider or env var...'}
          aria-label={isVi ? 'Tìm dịch vụ' : 'Search providers'}
          className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412] w-full sm:w-64 text-xs"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {visible.map((p) => (
          <div
            key={p.id}
            className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-sm flex items-center gap-1.5">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800">
                    {p.priority}
                  </span>
                  {p.name}
                </p>
                <p className="text-[11px] text-stone-500">
                  {p.category} · {p.requiredOrOptional}
                </p>
              </div>
              <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_STYLE[p.status]}`}>
                {p.status}
              </span>
            </div>

            <p className="text-stone-700 dark:text-stone-200">{p.purpose}</p>
            <p className="text-stone-500">{p.detail}</p>

            <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-stone-900/60 space-y-1 text-[11px]">
              <p><strong>Env vars:</strong> <span className="font-mono">{p.requiredEnv.join(', ')}</span></p>
              <p><strong>{isVi ? 'Cách lấy:' : 'How to obtain:'}</strong> {p.howToObtain}</p>
              <p><strong>{isVi ? 'Vị trí trên Vercel:' : 'Vercel placement:'}</strong> {p.vercelPlacement}</p>
              <p><strong>Preview / Prod:</strong> {p.envSeparationNote}</p>
              <p><strong>{isVi ? 'Miễn phí / Thương mại:' : 'Free / Commercial:'}</strong> {p.freeTierNote} {p.commercialLimitNote}</p>
              <p><strong>{isVi ? 'Chi phí dự kiến:' : 'Est. cost:'}</strong> {p.estimatedCostNote}</p>
              <p><strong>{isVi ? 'Xử lý lỗi:' : 'Troubleshooting:'}</strong> {p.troubleshooting}</p>
              <p>
                <strong>{isVi ? 'Xác minh gần nhất:' : 'Last verified:'}</strong>{' '}
                {p.lastSuccessAt ? p.lastSuccessAt : (isVi ? 'Chưa chạy kiểm tra' : 'Not yet verified')}
              </p>
            </div>

            {p.lastError && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                <strong>{isVi ? 'Lỗi gần nhất:' : 'Last error:'}</strong> {p.lastError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-3">
                <a
                  href={p.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline"
                >
                  {isVi ? 'Mở trang đăng ký' : 'Open Console'}
                  <ExternalLink className="w-3 h-3" />
                </a>
                {p.requiresOwnerApproval && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    <ShieldAlert className="w-3 h-3" />
                    {isVi ? 'Cần chủ sở hữu duyệt' : 'Owner approval'}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={testingId === p.id}
                onClick={() => void handleTest(p.id)}
                className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"
              >
                {testingId === p.id ? (isVi ? 'Đang test...' : 'Testing...') : (isVi ? 'Kiểm tra kết nối' : 'Test Connection')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
