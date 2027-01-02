import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  Globe2,
  Lock,
  RefreshCw,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import {
  COUNTRY_PARITY_MATRIX,
  DEFAULT_SUPER_APP_FLAGS,
  EXTENDED_COUNTRY_CATALOG,
  VISTA_GAMES_CATALOG,
  VISTA_LEARN_LESSONS,
  type SuperAppFeatureFlag,
} from '../../lib/superAppConfig';
import { PLANNED_EXPANSION_MARKETS } from '../../lib/market';
import { ONE_ID_CONTRACT } from '../../lib/oneId';
import { loadVistaXp } from '../../lib/vistaXp';

const STATUS_BADGE: Record<'live' | 'partial' | 'planned', string> = {
  live: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  partial: 'bg-amber-50 text-amber-800 border-amber-200',
  planned: 'bg-stone-100 text-stone-600 border-stone-200',
};

type AdminSubTab = 'flags' | 'feeds' | 'catalog' | 'expansion';

interface LiveFeedHealthItem {
  code: 'VN' | 'TH' | 'ID';
  availability: string;
  freshness: string;
  healthyFeeds: number;
  verifiedArticles: number;
  publishedEditions: number;
  cacheAgeSec: number | null;
  persistenceMode: string;
}

interface HealthSummary {
  cachedCount: number;
  revocationCheckActive: boolean;
  distributedActive: boolean;
  primaryCache: string;
  healthyRss: number;
}

export const SuperAppAdminTab: React.FC = () => {
  const [subTab, setSubTab] = useState<AdminSubTab>('flags');
  const [flags, setFlags] = useState<SuperAppFeatureFlag[]>(DEFAULT_SUPER_APP_FLAGS);
  const [feedHealth, setFeedHealth] = useState<LiveFeedHealthItem[]>([]);
  const [sysHealth, setSysHealth] = useState<HealthSummary | null>(null);
  const [loadingFeeds, setLoadingFeeds] = useState(false);

  const loadLiveHealth = async () => {
    setLoadingFeeds(true);
    try {
      const [hRes, vnRes, thRes, idRes] = await Promise.allSettled([
        fetch('/api/health').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/vista/regional-feed?countryCode=VN&limit=1').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/vista/regional-feed?countryCode=TH&limit=1').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/vista/regional-feed?countryCode=ID&limit=1').then((r) => (r.ok ? r.json() : null)),
      ]);
      if (hRes.status === 'fulfilled' && hRes.value) {
        const hv = hRes.value;
        setSysHealth({
          cachedCount: Number(hv.cachedCount || 0),
          revocationCheckActive: Boolean(hv.services?.auth?.revocationCheckActive),
          distributedActive: Boolean(hv.services?.cache?.distributedActive),
          primaryCache: String(hv.services?.cache?.primary || 'memory-lru'),
          healthyRss: Number(hv.services?.rss?.healthy || 0),
        });
      }
      const next: LiveFeedHealthItem[] = [];
      for (const [code, settled] of [
        ['VN', vnRes],
        ['TH', thRes],
        ['ID', idRes],
      ] as const) {
        if (settled.status === 'fulfilled' && settled.value) {
          const v = settled.value;
          next.push({
            code,
            availability: String(v.readiness?.availability || 'unavailable'),
            freshness: String(v.readiness?.freshness || v.freshness || 'empty'),
            healthyFeeds: Number(v.readiness?.healthyFeedCount || 0),
            verifiedArticles: Number(v.readiness?.verifiedArticleCount || 0),
            publishedEditions: Number(v.readiness?.publishedEditionCount || 0),
            cacheAgeSec: typeof v.cacheAgeSec === 'number' ? v.cacheAgeSec : null,
            persistenceMode: String(v.persistenceMode || 'unknown'),
          });
        }
      }
      setFeedHealth(next);
    } finally {
      setLoadingFeeds(false);
    }
  };

  useEffect(() => {
    if (subTab === 'feeds' && feedHealth.length === 0 && !loadingFeeds) {
      void loadLiveHealth();
    }
  }, [subTab]);

  const togglePreviewFlag = (key: SuperAppFeatureFlag['key']) => {
    setFlags((prev) =>
      prev.map((f) => (f.key === key && !f.lockedOff ? { ...f, enabled: !f.enabled } : f)),
    );
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      flags,
      countries: EXTENDED_COUNTRY_CATALOG,
      plannedExpansion: PLANNED_EXPANSION_MARKETS,
      parityMatrix: COUNTRY_PARITY_MATRIX,
      oneIdContract: ONE_ID_CONTRACT,
      counts: { games: VISTA_GAMES_CATALOG.length, lessons: VISTA_LEARN_LESSONS.length },
      liveFeedHealth: feedHealth,
      localXpSnapshot: loadVistaXp(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-superapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: AdminSubTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'flags', label: 'Flags & Parity', Icon: ShieldCheck },
    { id: 'feeds', label: 'Nguồn tin VN/TH/ID', Icon: Activity },
    { id: 'catalog', label: 'Games (18) & Learn (15)', Icon: BookOpen },
    { id: 'expansion', label: 'PH/MY/KH & One ID', Icon: Globe2 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-red-700" /> CMS Đa Quốc Gia &amp; Super App Control
          </h3>
          <p className="text-xs text-stone-600 mt-0.5">
            {VISTA_GAMES_CATALOG.length} trò chơi · {VISTA_LEARN_LESSONS.length} lộ trình học · 6 thị trường (
            {EXTENDED_COUNTRY_CATALOG.filter((c) => c.status === 'active').length} active,{' '}
            {PLANNED_EXPANSION_MARKETS.length} planned).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Sao lưu JSON
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-stone-200 pb-2">
        {navItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subTab === id
                ? 'bg-red-700 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {subTab === 'flags' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 text-xs font-bold text-stone-800">
              Cờ tính năng phát hành (4 cổng rủi ro bị khóa TẮT cứng)
            </div>
            <div className="divide-y divide-stone-100">
              {flags.map((f) => (
                <div key={f.key} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-stone-900 flex items-center gap-1.5">
                      {f.labelVi}
                      {f.lockedOff && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold">
                          <Lock className="w-2.5 h-2.5" /> LOCKED OFF
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-stone-500">{f.noteVi}</p>
                  </div>
                  <button
                    type="button"
                    disabled={f.lockedOff}
                    onClick={() => togglePreviewFlag(f.key)}
                    className="inline-flex items-center gap-1 font-semibold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {f.enabled ? (
                      <>
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                        <span className="text-emerald-700">BẬT</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-5 h-5 text-stone-400" />
                        <span className="text-stone-500">TẮT</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 text-xs font-bold text-stone-800">
              Country Feature Parity Matrix (VN · TH · ID · PH · MY · KH)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/50 text-[11px] text-stone-600">
                    <th className="py-2 px-3 font-semibold">Tính năng</th>
                    <th className="py-2 px-2 font-semibold">Module</th>
                    {(['VN', 'TH', 'ID', 'PH', 'MY', 'KH'] as const).map((code) => (
                      <th key={code} className="py-2 px-2 font-semibold text-center">{code}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {COUNTRY_PARITY_MATRIX.map((row) => (
                    <tr key={row.featureEn}>
                      <td className="py-2 px-3 font-medium text-stone-800">{row.featureVi}</td>
                      <td className="py-2 px-2 text-[10px] font-bold text-stone-500">{row.module}</td>
                      {(['VN', 'TH', 'ID', 'PH', 'MY', 'KH'] as const).map((code) => (
                        <td key={code} className="py-2 px-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${STATUS_BADGE[row[code]]}`}>
                            {row[code]}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'feeds' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-stone-600">Dữ liệu đọc trực tiếp từ endpoint công khai, không seed giả.</p>
            <button
              type="button"
              disabled={loadingFeeds}
              onClick={() => void loadLiveHealth()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-stone-300 bg-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingFeeds ? 'animate-spin' : ''}`} /> Làm mới
            </button>
          </div>
          {sysHealth && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">Cache tin VN</p>
                <p className="text-base font-bold text-stone-900">{sysHealth.cachedCount} bài</p>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">Nguồn RSS khỏe</p>
                <p className="text-base font-bold text-emerald-700">{sysHealth.healthyRss}</p>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">Distributed Cache</p>
                <p className="text-sm font-bold text-stone-800">
                  {sysHealth.distributedActive ? 'Active' : `${sysHealth.primaryCache} (local)`}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">Token Revocation</p>
                <p className={`text-sm font-bold ${sysHealth.revocationCheckActive ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {sysHealth.revocationCheckActive ? 'Active (IAM)' : 'Chưa bật IAM'}
                </p>
              </div>
            </div>
          )}
          <div className="overflow-x-auto bg-white border border-stone-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-[11px] text-stone-600">
                  <th className="py-2 px-3">Thị trường</th>
                  <th className="py-2 px-3">Availability</th>
                  <th className="py-2 px-3">Freshness</th>
                  <th className="py-2 px-3">Nguồn khỏe</th>
                  <th className="py-2 px-3">Tin RSS thật</th>
                  <th className="py-2 px-3">Bản biên tập</th>
                  <th className="py-2 px-3">Lưu trữ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {feedHealth.map((row) => (
                  <tr key={row.code}>
                    <td className="py-2 px-3 font-bold">{row.code}</td>
                    <td className="py-2 px-3 uppercase text-[10px] font-semibold">{row.availability}</td>
                    <td className="py-2 px-3 uppercase text-[10px]">{row.freshness}</td>
                    <td className="py-2 px-3">{row.healthyFeeds}</td>
                    <td className="py-2 px-3 font-semibold">{row.verifiedArticles}</td>
                    <td className="py-2 px-3">{row.publishedEditions}</td>
                    <td className="py-2 px-3 font-mono text-[10px] text-stone-600">{row.persistenceMode}</td>
                  </tr>
                ))}
                {feedHealth.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-4 px-3 text-center text-stone-500">
                      {loadingFeeds ? 'Đang kiểm tra nguồn tin...' : 'Bấm Làm mới để đọc trạng thái thực tế.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-stone-900">VISTA Play ({VISTA_GAMES_CATALOG.length} trò chơi)</h4>
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100 text-xs">
              {VISTA_GAMES_CATALOG.map((g) => (
                <div key={g.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-stone-800">{g.titleVi}</span>
                  <span className="text-[10px] font-mono text-stone-500 uppercase">{g.category} · +{g.xpReward} XP</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-stone-900">VISTA Learn ({VISTA_LEARN_LESSONS.length} lộ trình — VN/EN/TH/ID)</h4>
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100 text-xs">
              {VISTA_LEARN_LESSONS.map((l) => (
                <div key={l.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="font-medium text-stone-800 truncate">{l.trackLabelVi}</span>
                  <span className="text-[10px] font-mono text-emerald-700 shrink-0">{l.durationMin}m</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'expansion' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PLANNED_EXPANSION_MARKETS.map((m) => (
              <div key={m.code} className="bg-white border border-stone-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">{m.code} · {m.nameVi}</span>
                  <span className="px-2 py-0.5 rounded border border-stone-300 bg-stone-100 text-[10px] font-semibold uppercase">
                    {m.status}
                  </span>
                </div>
                <p className="text-[11px] text-stone-600">
                  {m.nameNative} · {m.routePath} · {m.currency} · {m.provinces.length} vùng
                </p>
                <p className="text-[10px] font-mono text-amber-700">feedReady: false · editorialReady: false</p>
                <ul className="list-disc list-inside space-y-0.5 text-[11px] text-stone-600">
                  {m.readinessChecklist.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-xs space-y-1.5">
            <p className="font-bold text-stone-900">TIM Ecosystem One ID (Read-Only Readiness Contract)</p>
            <p className="text-stone-600 font-mono text-[11px]">
              Project: {ONE_ID_CONTRACT.pinnedFirebaseProjectId} · DB: {ONE_ID_CONTRACT.pinnedFirestoreDatabaseId}
            </p>
            <p className="text-stone-600">
              Apps: {ONE_ID_CONTRACT.allowedApps.join(', ')} · autoMergeCrossProject: false · weakensFirebaseAuth: false
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
