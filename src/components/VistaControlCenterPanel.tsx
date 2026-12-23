import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Lang } from '../types';
import { loadAuditLogs, type AuditLogEntry } from '../lib/vistaPlatform';

interface VistaStatusResponse {
  brand: string;
  version: string;
  runtimeMode: string;
  auth?: {
    enforcing: boolean;
    mode: string;
    serverAuthStrictMode: boolean;
    revocationCheckActive: boolean;
    note: string;
  };
  storage?: {
    activePrimary: string;
    circuitBreakers: { totalTracked: number; openCount: number; halfOpenCount: number };
  };
  aiGateway?: {
    quotaScope: string;
    globalUsed: number;
    globalDailyCap: number;
    cacheHits: number;
    dedupHits: number;
    providersConfigured: { gemini: boolean; groq: boolean; openrouter: boolean };
  };
  integrations?: Record<string, 'ACTIVE' | 'DEGRADED' | 'OPTIONAL' | 'NOT_CONFIGURED' | 'DISABLED' | string>;
  featureFlags: Record<string, boolean>;
  entitlements: Record<
    string,
    {
      tier: string;
      labelVi: string;
      labelEn: string;
      monthlyPriceLabel: string;
      billingActive: boolean;
      dailyAiRequests: number;
      maxWatchKeywords: number;
      maxResearchFolders: number;
      apiAccess: boolean;
    }
  >;
  aiUsage: {
    dayKey: string;
    dailyQuota: number;
    requests: number;
    cacheHits: number;
    errors: number;
    quotaExceeded: number;
    estimatedInputTokens: number;
    estimatedOutputTokens: number;
    ephemeralNote: string;
  };
  sourceHealth: {
    totalTracked: number;
    healthy: number;
    degraded: number;
  };
  compliance: {
    isLicensedPressOrganization: boolean;
    roleNotice: string;
    automatedPublishingDefault: string;
    billingDefault: string;
  };
}

interface SourceRegistryResponse {
  totalConfigured: number;
  trackedHealthy: number;
  trackedDegraded: number;
  sources: {
    id: string;
    name: string;
    domain: string;
    category: string;
    accessType: string;
    attributionRequired: boolean;
    paywallBypass: boolean;
    health: {
      ok: boolean;
      itemCount: number;
      latencyMs: number;
      lastCheckedAt: string;
      error?: string;
    } | null;
  }[];
}

export const VistaControlCenterPanel: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [status, setStatus] = useState<VistaStatusResponse | null>(null);
  const [sources, setSources] = useState<SourceRegistryResponse | null>(null);
  const [corrections, setCorrections] = useState<{ id: string; type: string; status: string; summary: string; createdAt: string }[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => loadAuditLogs());
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setErr('');
    try {
      const [stRes, srcRes, corrRes] = await Promise.all([
        fetch('/api/vista/status'),
        fetch('/api/vista/sources'),
        fetch('/api/vista/corrections'),
      ]);
      if (!stRes.ok || !srcRes.ok) throw new Error('Failed to load platform status');
      setStatus((await stRes.json()) as VistaStatusResponse);
      setSources((await srcRes.json()) as SourceRegistryResponse);
      if (corrRes.ok) {
        const corrJson = (await corrRes.json()) as { records?: typeof corrections };
        setCorrections(Array.isArray(corrJson.records) ? corrJson.records : []);
      }
      setAuditLogs(loadAuditLogs());
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to reach /api/vista/status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED]">
            {lang === 'vi'
              ? 'VISTA Control Center — Trạng thái Hệ thống & Quy chuẩn V4.5'
              : 'VISTA Control Center — System Health & V4.5 Governance'}
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {status
              ? `${status.brand} v${status.version} · ${status.runtimeMode}`
              : lang === 'vi'
                ? 'Đang tải thông tin vận hành...'
                : 'Loading runtime diagnostics...'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {lang === 'vi' ? 'Làm mới' : 'Refresh'}
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {status && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614]">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                {lang === 'vi' ? 'Nguồn khỏe mạnh' : 'Healthy Sources'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {status.sourceHealth.healthy}
                <span className="text-sm text-stone-400 font-normal">
                  /{status.sourceHealth.totalTracked || sources?.totalConfigured || 0}
                </span>
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614]">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                {lang === 'vi' ? 'AI hôm nay' : 'AI Usage Today'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {status.aiUsage.requests}
                <span className="text-sm text-stone-400 font-normal">/{status.aiUsage.dailyQuota}</span>
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {lang === 'vi' ? 'Token ước tính' : 'Est. Tokens'}
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {(status.aiUsage.estimatedInputTokens + status.aiUsage.estimatedOutputTokens).toLocaleString()}
              </div>
            </div>
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {lang === 'vi' ? 'Lỗi / Vượt hạn mức' : 'Errors / Cap Hits'}
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {status.aiUsage.errors} / {status.aiUsage.quotaExceeded}
              </div>
            </div>
          </div>

          {/* Compliance & Feature Flags */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
                <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
                {lang === 'vi' ? 'Cờ tính năng & An toàn xuất bản' : 'Feature Flags & Safety Gates'}
              </div>
              <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
                {Object.entries(status.featureFlags).map(([flag, val]) => (
                  <div key={flag} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-stone-700 dark:text-stone-300">{flag}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        val ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500'
                      }`}
                    >
                      {val ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {val ? 'ON' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed pt-1">
                {status.compliance.roleNotice}
              </p>
            </div>

            <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
                <Database className="w-4 h-4 text-stone-600" />
                {lang === 'vi' ? 'Ma trận Gói thương mại (Chưa kích hoạt thu phí)' : 'Entitlements Matrix (Billing Off)'}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="text-stone-500 border-b border-stone-200 dark:border-stone-800">
                    <tr>
                      <th className="py-1.5 pr-2">Tier</th>
                      <th className="py-1.5 px-2">AI/day</th>
                      <th className="py-1.5 px-2">Folders</th>
                      <th className="py-1.5 pl-2">API</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 font-mono tabular-nums">
                    {Object.values(status.entitlements).map((tier) => (
                      <tr key={tier.tier}>
                        <td className="py-1.5 pr-2 font-sans font-semibold">{tier.labelEn}</td>
                        <td className="py-1.5 px-2">{tier.dailyAiRequests}</td>
                        <td className="py-1.5 px-2">{tier.maxResearchFolders}</td>
                        <td className="py-1.5 pl-2">{tier.apiAccess ? 'Yes' : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                {lang === 'vi'
                  ? 'Thanh toán thực tế đang tắt (VISTA_ENABLE_BILLING=false).'
                  : 'Real billing remains disabled (VISTA_ENABLE_BILLING=false).'}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Source Registry Table */}
      {sources && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              {lang === 'vi'
                ? `Sổ đăng ký Nguồn dữ liệu (${sources.totalConfigured})`
                : `Source Registry & Licensing (${sources.totalConfigured})`}
            </h4>
            <span className="text-[11px] text-stone-500">
              {lang === 'vi' ? 'Không vượt tường phí · Luôn dẫn nguồn' : 'No paywall bypass · Attribution enforced'}
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-stone-50 dark:bg-stone-900 text-stone-500 border-b border-stone-200 dark:border-stone-800">
                <tr>
                  <th className="py-2 px-3">Source</th>
                  <th className="py-2 px-3">Domain</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {sources.sources.map((s) => (
                  <tr key={s.id}>
                    <td className="py-1.5 px-3 font-medium">{s.name}</td>
                    <td className="py-1.5 px-3 font-mono text-stone-500">{s.domain}</td>
                    <td className="py-1.5 px-3 text-stone-500">{s.category}</td>
                    <td className="py-1.5 px-3">
                      {s.health ? (
                        <span
                          className={`font-semibold ${
                            s.health.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {s.health.ok ? `OK (${s.health.itemCount})` : 'Degraded'}
                        </span>
                      ) : (
                        <span className="text-stone-400">Pending</span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-stone-500">
                      {s.health ? `${s.health.latencyMs}ms` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* V4 Auth, Cache Circuit Breakers & AI Gateway Summary */}
      {status && (status.auth || status.storage || status.aiGateway) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] space-y-1">
            <div className="font-bold uppercase tracking-wider text-stone-500 text-[11px]">
              {lang === 'vi' ? 'Xác thực máy chủ' : 'Server Auth'}
            </div>
            <div className="font-mono font-semibold text-stone-900 dark:text-stone-100">
              {status.auth?.mode || '—'} · strict:{String(Boolean(status.auth?.serverAuthStrictMode))}
            </div>
            <div className="text-[11px] text-stone-500">
              revocationCheck: {String(Boolean(status.auth?.revocationCheckActive))}
            </div>
          </div>
          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] space-y-1">
            <div className="font-bold uppercase tracking-wider text-stone-500 text-[11px]">
              {lang === 'vi' ? 'Bộ nhớ đệm & Circuit Breaker' : 'Cache & Circuit Breakers'}
            </div>
            <div className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
              {status.storage?.activePrimary || 'memory-lru'} · open:{status.storage?.circuitBreakers.openCount ?? 0}
            </div>
            <div className="text-[11px] text-stone-500 tabular-nums">
              tracked: {status.storage?.circuitBreakers.totalTracked ?? 0} · half-open:{' '}
              {status.storage?.circuitBreakers.halfOpenCount ?? 0}
            </div>
          </div>
          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] space-y-1">
            <div className="font-bold uppercase tracking-wider text-stone-500 text-[11px]">
              AI Gateway ({status.aiGateway?.quotaScope || 'per-instance'})
            </div>
            <div className="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
              {status.aiGateway?.globalUsed ?? 0}/{status.aiGateway?.globalDailyCap ?? 0} · cache:{status.aiGateway?.cacheHits ?? 0}
            </div>
            <div className="text-[11px] text-stone-500">
              G:{status.aiGateway?.providersConfigured.gemini ? 'Y' : 'N'} · Groq:{status.aiGateway?.providersConfigured.groq ? 'Y' : 'N'} · OR:{status.aiGateway?.providersConfigured.openrouter ? 'Y' : 'N'}
            </div>
          </div>
        </div>
      )}

      {/* V4.5 Honest Integration Status Matrix */}
      {status?.integrations && (
        <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              {lang === 'vi'
                ? 'Ma trận Trạng thái Tích hợp (Thời gian thực)'
                : 'Integration Status Matrix (Runtime Truth)'}
            </h4>
            <span className="text-[11px] text-stone-500">
              {lang === 'vi'
                ? 'Báo cáo đúng trạng thái máy chủ, không giả lập adapter chưa kích hoạt'
                : 'Reflects live server configuration; inactive adapters marked honestly'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-stone-100 dark:bg-stone-800 text-xs">
            {Object.entries(status.integrations).map(([key, state]) => {
              const tone =
                state === 'ACTIVE'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : state === 'DEGRADED'
                    ? 'text-red-700 dark:text-red-400'
                    : state === 'OPTIONAL'
                      ? 'text-blue-700 dark:text-blue-400'
                      : state === 'DISABLED'
                        ? 'text-stone-500 dark:text-stone-400'
                        : 'text-amber-700 dark:text-amber-400';
              return (
                <div
                  key={key}
                  className="px-4 py-2.5 bg-white dark:bg-[#191614] flex items-center justify-between gap-2"
                >
                  <span className="font-mono text-[11px] text-stone-700 dark:text-stone-300 truncate">
                    {key}
                  </span>
                  <span className={`font-mono text-[10px] font-bold tracking-wider shrink-0 ${tone}`}>
                    {state}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Corrections & Legal Complaints Log */}
      <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
          {lang === 'vi' ? `Đính chính & Khiếu nại (${corrections.length})` : `Corrections & Complaints (${corrections.length})`}
        </div>
        {corrections.length === 0 ? (
          <div className="p-4 text-xs text-stone-500">
            {lang === 'vi' ? 'Chưa có yêu cầu đính chính hoặc khiếu nại nào.' : 'No corrections or complaints submitted.'}
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-48 overflow-y-auto text-xs">
            {corrections.map((c) => (
              <div key={c.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[#B91C1C] mr-2">[{c.type}/{c.status}]</span>
                  <span className="text-stone-700 dark:text-stone-300">{c.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-stone-400 tabular-nums">
                  {new Date(c.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Session Audit Log */}
      <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
          {lang === 'vi' ? 'Nhật ký Thao tác gần đây (Audit Log cục bộ)' : 'Recent Audit Log (local session)'}
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-4 text-xs text-stone-500">
            {lang === 'vi' ? 'Chưa có thao tác quản trị nào được ghi nhận.' : 'No administrative actions recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-48 overflow-y-auto text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#B91C1C] mr-2">{log.action}</span>
                  <span className="text-stone-700 dark:text-stone-300">{log.detail}</span>
                </div>
                <span className="font-mono text-[10px] text-stone-400">
                  {log.actor} · {new Date(log.timestamp).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
