import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  DollarSign,
  FileText,
  Layers,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AdSenseSettings, CATEGORIES, Lang, UserProfile } from '../types';
import { auth } from '../lib/firebase';
import {
  COMPLIANCE_CHECKLIST,
  DEFAULT_AD_PLACEMENTS,
  DEFAULT_PUBLISHER_ID,
  detectAutoAdsOverlap,
  formatVnd,
  isValidPublisherId,
  type AdPlacementConfig,
  type DirectAdCampaign,
  type DirectAdvertiser,
  type MonetizationAuditEntry,
  type MonetizationConfig,
  type RevenueApiStatus,
} from '../lib/monetization';
import { AdSenseSlot } from './AdSenseSlot';

interface MonetizationCenterProps {
  lang: Lang;
  user: UserProfile;
  legacyAdSense: AdSenseSettings;
  onLegacyAdSenseChange: (next: AdSenseSettings) => void;
  onSaveLegacyFirestore: (cfg: AdSenseSettings) => Promise<void>;
}

type MonTab =
  | 'overview'
  | 'adsense'
  | 'placements'
  | 'direct'
  | 'campaigns'
  | 'advertisers'
  | 'revenue'
  | 'policy'
  | 'diagnostics';

interface DiagnosticsPayload {
  publisherId: string;
  publisherIdValid: boolean;
  envPublisherConfigured: boolean;
  adsTxtPreview: string;
  adsTxtHasGoogleEntry: boolean;
  globalEnabled: boolean;
  autoAdsEnabled: boolean;
  testMode: boolean;
  allowInPreview: boolean;
  activePlacements: number;
  activePlacementsWithSlotId: number;
  overlapWarnings: string[];
  storageScope: string;
  adsenseApiConnected: boolean;
  checkedAt: string;
}

const DEFAULT_CONFIG: MonetizationConfig = {
  globalEnabled: true,
  publisherId: DEFAULT_PUBLISHER_ID,
  autoAdsEnabled: true,
  testMode: true,
  allowInPreview: false,
  inFeedFrequency: 4,
  cmpEnabled: true,
  disabledCategories: [],
  disabledDevices: [],
  placements: DEFAULT_AD_PLACEMENTS,
  adsTxtPartners: [],
  updatedAt: '',
  updatedBy: '',
};

export const MonetizationCenter: React.FC<MonetizationCenterProps> = ({
  lang,
  legacyAdSense,
  onLegacyAdSenseChange,
  onSaveLegacyFirestore,
}) => {
  const [tab, setTab] = useState<MonTab>('overview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [config, setConfig] = useState<MonetizationConfig>({
    ...DEFAULT_CONFIG,
    publisherId: legacyAdSense.publisherId || DEFAULT_PUBLISHER_ID,
    globalEnabled: legacyAdSense.enabled,
    testMode: legacyAdSense.testMode,
    inFeedFrequency: legacyAdSense.inFeedFrequency,
  });
  const [advertisers, setAdvertisers] = useState<DirectAdvertiser[]>([]);
  const [campaigns, setCampaigns] = useState<DirectAdCampaign[]>([]);
  const [revenue, setRevenue] = useState<RevenueApiStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsPayload | null>(null);
  const [auditLog, setAuditLog] = useState<MonetizationAuditEntry[]>([]);
  const [liveAdsTxtCheck, setLiveAdsTxtCheck] = useState<{
    status: number;
    contentType: string;
    body: string;
  } | null>(null);

  const [newPartner, setNewPartner] = useState({
    domain: '',
    publisherId: '',
    relationship: 'DIRECT' as 'DIRECT' | 'RESELLER',
    certAuthorityId: '',
  });

  const [advForm, setAdvForm] = useState({
    name: '',
    contactName: '',
    contactEmail: '',
    website: '',
    contractValueVnd: 0,
    contractStart: '',
    contractEnd: '',
    notes: '',
  });

  const [campForm, setCampForm] = useState({
    advertiserId: '',
    title: '',
    type: 'banner' as 'banner' | 'sponsored_article',
    status: 'draft' as 'draft' | 'active' | 'paused' | 'ended',
    placementId: 'homepage_top' as AdPlacementConfig['id'],
    imageUrl: '',
    targetUrl: '',
    sponsorLabel: 'Tài trợ / Sponsored',
    summary: '',
    budgetVnd: 0,
    startDate: '',
    endDate: '',
  });

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const getToken = async (): Promise<string | null> => {
    try {
      return (await auth.currentUser?.getIdToken()) || null;
    } catch {
      return null;
    }
  };

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        flash('err', lang === 'vi' ? 'Không thể lấy phiên đăng nhập quản trị.' : 'Admin auth token unavailable.');
        return;
      }
      const res = await fetch('/api/monetization/admin', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        config: MonetizationConfig;
        advertisers: DirectAdvertiser[];
        campaigns: DirectAdCampaign[];
        revenue: RevenueApiStatus;
        diagnostics: DiagnosticsPayload;
        auditLog: MonetizationAuditEntry[];
      };
      setConfig(data.config);
      setAdvertisers(data.advertisers);
      setCampaigns(data.campaigns);
      setRevenue(data.revenue);
      setDiagnostics(data.diagnostics);
      setAuditLog(data.auditLog);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to load monetization state.');
    } finally {
      setLoading(false);
    }
  };

  const checkLiveAdsTxt = async () => {
    try {
      const res = await fetch('/ads.txt');
      const body = await res.text();
      setLiveAdsTxtCheck({
        status: res.status,
        contentType: res.headers.get('content-type') || 'unknown',
        body: body.slice(0, 1200),
      });
    } catch {
      setLiveAdsTxtCheck({ status: 0, contentType: 'error', body: 'Fetch failed' });
    }
  };

  useEffect(() => {
    void loadAdminData();
    void checkLiveAdsTxt();
  }, []);

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isValidPublisherId(config.publisherId)) {
      flash('err', lang === 'vi' ? 'Publisher ID không đúng định dạng ca-pub-XXXXXXXXXXXXXXXX (16 số).' : 'Invalid Publisher ID format.');
      return;
    }
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Missing admin token');
      const res = await fetch('/api/monetization/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(config),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; config?: MonetizationConfig; diagnostics?: DiagnosticsPayload };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.config) setConfig(json.config);
      if (json.diagnostics) setDiagnostics(json.diagnostics);

      // Sync legacy settings/adsense document in Firestore for full backward compatibility
      const byId = (id: AdPlacementConfig['id']) => json.config?.placements.find((p) => p.id === id)?.slotId || '';
      const syncedLegacy: AdSenseSettings = {
        enabled: config.globalEnabled,
        publisherId: config.publisherId,
        testMode: config.testMode,
        topBannerSlot: byId('homepage_top') || legacyAdSense.topBannerSlot,
        inFeedSlot: byId('homepage_infeed') || legacyAdSense.inFeedSlot,
        sidebarSlot: byId('desktop_sidebar') || legacyAdSense.sidebarSlot,
        inArticleSlot: byId('article_incontent') || legacyAdSense.inArticleSlot,
        inFeedFrequency: config.inFeedFrequency,
      };
      onLegacyAdSenseChange(syncedLegacy);
      await onSaveLegacyFirestore(syncedLegacy);
      await checkLiveAdsTxt();
      flash('ok', lang === 'vi' ? 'Đã lưu cấu hình Monetization & đồng bộ AdSense.' : 'Monetization settings saved & synced.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlacement = async (pl: AdPlacementConfig) => {
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Missing admin token');
      const res = await fetch(`/api/monetization/placements/${pl.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(pl),
      });
      const json = (await res.json()) as { error?: string; placement?: AdPlacementConfig };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.placement) {
        setConfig((prev) => ({
          ...prev,
          placements: prev.placements.map((item) => (item.id === pl.id ? json.placement! : item)),
        }));
      }
      flash('ok', lang === 'vi' ? `Đã cập nhật vị trí ${pl.labelVi}.` : `Updated placement ${pl.id}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Placement update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAdvertiser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (!token) throw new Error('Missing admin token');
      const res = await fetch('/api/monetization/advertisers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(advForm),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setAdvForm({ name: '', contactName: '', contactEmail: '', website: '', contractValueVnd: 0, contractStart: '', contractEnd: '', notes: '' });
      await loadAdminData();
      flash('ok', lang === 'vi' ? 'Đã thêm khách hàng quảng cáo.' : 'Advertiser added.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteAdvertiser = async (id: string) => {
    const token = await getToken();
    if (!token) return;
    await fetch(`/api/monetization/advertisers/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    await loadAdminData();
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      if (!token) throw new Error('Missing admin token');
      const res = await fetch('/api/monetization/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(campForm),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setCampForm({
        advertiserId: '',
        title: '',
        type: 'banner',
        status: 'draft',
        placementId: 'homepage_top',
        imageUrl: '',
        targetUrl: '',
        sponsorLabel: 'Tài trợ / Sponsored',
        summary: '',
        budgetVnd: 0,
        startDate: '',
        endDate: '',
      });
      await loadAdminData();
      flash('ok', lang === 'vi' ? 'Đã tạo chiến dịch quảng cáo.' : 'Campaign created.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    const token = await getToken();
    if (!token) return;
    await fetch(`/api/monetization/campaigns/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    await loadAdminData();
  };

  const overlapWarnings = detectAutoAdsOverlap(config);

  const tabs: { id: MonTab; vi: string; en: string; icon: React.ReactNode }[] = [
    { id: 'overview', vi: 'Tổng quan', en: 'Overview', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'adsense', vi: 'Cài đặt AdSense', en: 'AdSense Settings', icon: <Settings className="w-3.5 h-3.5" /> },
    { id: 'placements', vi: 'Vị trí quảng cáo', en: 'Ad Placements', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'direct', vi: 'Quảng cáo trực tiếp', en: 'Direct Ads', icon: <Megaphone className="w-3.5 h-3.5" /> },
    { id: 'campaigns', vi: 'Chiến dịch', en: 'Campaigns', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'advertisers', vi: 'Khách hàng', en: 'Advertisers', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'revenue', vi: 'Doanh thu', en: 'Revenue Reports', icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'policy', vi: 'Chính sách & Tuân thủ', en: 'Policy & Compliance', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'diagnostics', vi: 'Chẩn đoán tích hợp', en: 'Diagnostics', icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  const toggleCategory = (catId: string) => {
    setConfig((prev) => ({
      ...prev,
      disabledCategories: prev.disabledCategories.includes(catId)
        ? prev.disabledCategories.filter((c) => c !== catId)
        : [...prev.disabledCategories, catId],
    }));
  };

  const toggleDevice = (dev: 'desktop' | 'mobile' | 'tablet') => {
    setConfig((prev) => ({
      ...prev,
      disabledDevices: prev.disabledDevices.includes(dev)
        ? prev.disabledDevices.filter((d) => d !== dev)
        : [...prev.disabledDevices, dev],
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B91C1C]">
            VISTA24 · Monetization System V1.0
          </p>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {lang === 'vi' ? 'Trung tâm Quản trị Quảng cáo & Kiếm tiền' : 'Advertisement & Monetization Center'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {lang === 'vi'
              ? 'Không tạo doanh thu giả. AdSense Management API hiển thị Not Connected cho đến khi gắn OAuth hợp lệ.'
              : 'Zero fake revenue. AdSense Management API reports Not Connected until valid OAuth credentials are linked.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadAdminData();
            void checkLiveAdsTxt();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {lang === 'vi' ? 'Làm mới' : 'Refresh'}
        </button>
      </div>

      {notice && (
        <div
          className={`px-4 py-2.5 text-xs rounded-lg border ${
            notice.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 9-Tab Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone-200 dark:border-stone-800 pb-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210]'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {item.icon}
            <span>{lang === 'vi' ? item.vi : item.en}</span>
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Publisher ID',
                value: config.publisherId || 'Unset',
                sub: isValidPublisherId(config.publisherId) ? 'Valid format' : 'Invalid',
                tone: isValidPublisherId(config.publisherId) ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700',
              },
              {
                label: '/ads.txt',
                value: liveAdsTxtCheck ? `HTTP ${liveAdsTxtCheck.status}` : 'Checking...',
                sub: liveAdsTxtCheck?.contentType || 'text/plain',
                tone: liveAdsTxtCheck?.status === 200 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700',
              },
              {
                label: lang === 'vi' ? 'Vị trí đang bật' : 'Active Placements',
                value: `${config.placements.filter((p) => p.enabled).length}/${config.placements.length}`,
                sub: config.autoAdsEnabled ? 'Auto Ads ON' : 'Auto Ads OFF',
                tone: 'text-stone-900 dark:text-stone-100',
              },
              {
                label: 'AdSense Revenue API',
                value: 'NOT CONNECTED',
                sub: lang === 'vi' ? 'Cần OAuth server-side' : 'Server OAuth required',
                tone: 'text-amber-700 dark:text-amber-400',
              },
            ].map((card) => (
              <div key={card.label} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">{card.label}</div>
                <div className={`mt-1 font-mono text-sm font-bold break-all ${card.tone}`}>{card.value}</div>
                <div className="text-[11px] text-stone-500 mt-0.5">{card.sub}</div>
              </div>
            ))}
          </div>

          <div className="p-4 border border-amber-500/30 bg-amber-500/5 rounded-xl text-xs text-stone-700 dark:text-stone-300 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              {lang === 'vi' ? 'Trạng thái duyệt Google AdSense' : 'Google AdSense Approval Status'}
            </div>
            <p>
              {lang === 'vi'
                ? 'Hệ thống đã sẵn sàng kỹ thuật trên https://vista24.asia/ với mã Publisher ca-pub-3643806559525282 và /ads.txt. Không tự tải quảng cáo ở môi trường dev/preview hoặc /admin. Vui lòng chờ Google xác nhận phê duyệt thực tế trong bảng điều khiển AdSense.'
                : 'Technical integration is ready for https://vista24.asia/ with ca-pub-3643806559525282 and /ads.txt. Ads never load in dev, preview, or /admin. Final approval must be confirmed directly inside your Google AdSense account.'}
            </p>
          </div>
        </div>
      )}

      {/* 2. GOOGLE ADSENSE SETTINGS */}
      {tab === 'adsense' && (
        <form onSubmit={handleSaveSettings} className="space-y-5 p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
            <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? 'Cấu hình Google AdSense' : 'Google AdSense Settings'}</h3>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {lang === 'vi' ? 'Lưu cấu hình' : 'Save Settings'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              { key: 'globalEnabled', labelVi: 'Bật quảng cáo toàn hệ thống', labelEn: 'Master Ad Switch' },
              { key: 'autoAdsEnabled', labelVi: 'Bật Auto Ads', labelEn: 'Enable Auto Ads' },
              { key: 'testMode', labelVi: 'Chế độ thử nghiệm (Chặn ads thật)', labelEn: 'Test Mode (Block live ads)' },
              { key: 'cmpEnabled', labelVi: 'Hiển thị biểu ngữ Cookie/CMP', labelEn: 'Show CMP Consent Banner' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-2 p-3 border border-stone-200 dark:border-stone-800 rounded-lg cursor-pointer">
                <span className="font-medium">{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                <input
                  type="checkbox"
                  checked={Boolean(config[item.key as keyof MonetizationConfig])}
                  onChange={(e) => setConfig({ ...config, [item.key]: e.target.checked })}
                  className="w-4 h-4 accent-[#B91C1C]"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Publisher ID (ca-pub-XXXXXXXXXXXXXXXX)</label>
              <input
                type="text"
                value={config.publisherId}
                onChange={(e) => setConfig({ ...config, publisherId: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-transparent font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{lang === 'vi' ? 'Tần suất In-feed (mỗi N bài)' : 'In-feed Frequency (every N stories)'}</label>
              <input
                type="number"
                min={2}
                max={20}
                value={config.inFeedFrequency}
                onChange={(e) => setConfig({ ...config, inFeedFrequency: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-transparent font-mono"
              />
            </div>
          </div>

          {/* Disable by device / category */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold">{lang === 'vi' ? 'Tắt quảng cáo trên thiết bị:' : 'Disable ads on devices:'}</div>
              <div className="flex flex-wrap gap-2">
                {(['desktop', 'tablet', 'mobile'] as const).map((dev) => (
                  <button
                    key={dev}
                    type="button"
                    onClick={() => toggleDevice(dev)}
                    className={`px-3 py-1 rounded-md border font-medium capitalize ${
                      config.disabledDevices.includes(dev)
                        ? 'bg-red-700 text-white border-red-700'
                        : 'border-stone-300 dark:border-stone-700'
                    }`}
                  >
                    {dev} {config.disabledDevices.includes(dev) ? '(OFF)' : '(ON)'}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-semibold">{lang === 'vi' ? 'Chuyên mục đang tắt quảng cáo:' : 'Disabled categories:'}</div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.filter((c) => c.id !== 'all').map((c) => {
                  const off = config.disabledCategories.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCategory(c.id)}
                      className={`px-2 py-1 text-[11px] rounded border ${
                        off ? 'bg-red-700 text-white border-red-700' : 'border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {lang === 'vi' ? c.labelVi : c.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Additional ads.txt partners */}
          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2 text-xs">
            <div className="font-semibold">{lang === 'vi' ? 'Đối tác bổ sung trong /ads.txt' : 'Additional /ads.txt Partners'}</div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input
                type="text"
                placeholder="domain.com"
                value={newPartner.domain}
                onChange={(e) => setNewPartner({ ...newPartner, domain: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <input
                type="text"
                placeholder="pub-xxxxxxxx"
                value={newPartner.publisherId}
                onChange={(e) => setNewPartner({ ...newPartner, publisherId: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <select
                value={newPartner.relationship}
                onChange={(e) => setNewPartner({ ...newPartner, relationship: e.target.value as 'DIRECT' | 'RESELLER' })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
              >
                <option value="DIRECT">DIRECT</option>
                <option value="RESELLER">RESELLER</option>
              </select>
              <input
                type="text"
                placeholder="TAG/Cert ID (optional)"
                value={newPartner.certAuthorityId}
                onChange={(e) => setNewPartner({ ...newPartner, certAuthorityId: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPartner.domain.trim() || !newPartner.publisherId.trim()) return;
                  setConfig({
                    ...config,
                    adsTxtPartners: [
                      ...config.adsTxtPartners,
                      { id: `pt-${Date.now()}`, ...newPartner, enabled: true },
                    ],
                  });
                  setNewPartner({ domain: '', publisherId: '', relationship: 'DIRECT', certAuthorityId: '' });
                }}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Thêm' : 'Add'}
              </button>
            </div>
            {config.adsTxtPartners.length > 0 && (
              <div className="space-y-1">
                {config.adsTxtPartners.map((pt) => (
                  <div key={pt.id} className="flex items-center justify-between px-3 py-1.5 bg-stone-50 dark:bg-stone-900 rounded font-mono text-[11px]">
                    <span>{`${pt.domain}, ${pt.publisherId}, ${pt.relationship}${pt.certAuthorityId ? `, ${pt.certAuthorityId}` : ''}`}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig({ ...config, adsTxtPartners: config.adsTxtPartners.filter((x) => x.id !== pt.id) })
                      }
                      className="text-red-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-stone-200 dark:border-stone-800">
            <AdSenseSlot config={{ ...legacyAdSense, publisherId: config.publisherId }} placement="homepage_top" lang={lang} previewInAdmin />
          </div>
        </form>
      )}

      {/* 3. AD PLACEMENTS (All 8 Units) */}
      {tab === 'placements' && (
        <div className="space-y-4">
          {overlapWarnings.map((w, i) => (
            <div key={i} className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
          <div className="space-y-3">
            {config.placements.map((pl) => (
              <div key={pl.id} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-[#141210] dark:text-[#F4F2ED]">
                      {lang === 'vi' ? pl.labelVi : pl.labelEn}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-stone-500">{pl.id} · {pl.responsiveSize}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pl.enabled}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            placements: config.placements.map((x) => (x.id === pl.id ? { ...x, enabled: e.target.checked } : x)),
                          })
                        }
                        className="accent-[#B91C1C]"
                      />
                      {pl.enabled ? 'ON' : 'OFF'}
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleSavePlacement(pl)}
                      className="px-3 py-1 rounded bg-[#B91C1C] text-white font-semibold hover:bg-red-800"
                    >
                      {lang === 'vi' ? 'Lưu vị trí' : 'Save'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <input
                    type="text"
                    placeholder="Slot ID (digits)"
                    value={pl.slotId}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) => (x.id === pl.id ? { ...x, slotId: e.target.value } : x)),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded font-mono bg-transparent"
                  />
                  <select
                    value={pl.provider}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) =>
                          x.id === pl.id ? { ...x, provider: e.target.value as AdPlacementConfig['provider'] } : x,
                        ),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
                  >
                    <option value="hybrid">hybrid</option>
                    <option value="adsense">adsense</option>
                    <option value="direct">direct</option>
                  </select>
                  <select
                    value={pl.deviceTarget}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) =>
                          x.id === pl.id ? { ...x, deviceTarget: e.target.value as AdPlacementConfig['deviceTarget'] } : x,
                        ),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
                  >
                    <option value="all">All devices</option>
                    <option value="desktop">Desktop</option>
                    <option value="tablet">Tablet</option>
                    <option value="mobile">Mobile</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    placeholder="Priority"
                    value={pl.priority}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) => (x.id === pl.id ? { ...x, priority: Number(e.target.value) } : x)),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded font-mono bg-transparent"
                  />
                  <input
                    type="date"
                    value={pl.startDate}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) => (x.id === pl.id ? { ...x, startDate: e.target.value } : x)),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent"
                  />
                  <input
                    type="date"
                    value={pl.endDate}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        placements: config.placements.map((x) => (x.id === pl.id ? { ...x, endDate: e.target.value } : x)),
                      })
                    }
                    className="px-2 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Page exclusions (comma-separated, e.g. /admin, /policies)"
                  value={pl.pageExclusions.join(', ')}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      placements: config.placements.map((x) =>
                        x.id === pl.id
                          ? { ...x, pageExclusions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }
                          : x,
                      ),
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-stone-200 dark:border-stone-800 rounded font-mono text-[11px] bg-transparent"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. DIRECT ADVERTISING */}
      {tab === 'direct' && (
        <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
          <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? 'Quảng cáo trực tiếp & Bài tài trợ' : 'Direct Advertising Hub'}</h3>
          <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
            {lang === 'vi'
              ? 'Mọi nội dung tài trợ hoặc banner đặt trực tiếp đều tự động gắn nhãn rõ ràng "Tài trợ / Sponsored" và rel="sponsored" để tách biệt với nội dung biên tập. Lượt hiển thị và nhấp chuột được đếm thực tế qua POST /api/monetization/track.'
              : 'All direct banners and sponsored articles automatically carry clear "Sponsored" labeling and rel="sponsored" attributes to separate paid placements from editorial reporting. Impressions and clicks are recorded live via POST /api/monetization/track.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
              <div className="text-[10px] uppercase text-stone-500 font-semibold">{lang === 'vi' ? 'Khách hàng' : 'Advertisers'}</div>
              <div className="font-mono text-2xl font-bold tabular-nums">{advertisers.length}</div>
            </div>
            <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
              <div className="text-[10px] uppercase text-stone-500 font-semibold">{lang === 'vi' ? 'Chiến dịch đang chạy' : 'Active Campaigns'}</div>
              <div className="font-mono text-2xl font-bold tabular-nums">{campaigns.filter((c) => c.status === 'active').length}</div>
            </div>
            <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
              <div className="text-[10px] uppercase text-stone-500 font-semibold">{lang === 'vi' ? 'Tổng giá trị hợp đồng' : 'Contract Value'}</div>
              <div className="font-mono text-lg font-bold tabular-nums">{formatVnd(revenue?.directAdvertising.totalContractValueVnd || 0)}</div>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setTab('advertisers')} className="px-3 py-1.5 rounded bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-semibold">
              {lang === 'vi' ? 'Quản lý khách hàng' : 'Manage Advertisers'}
            </button>
            <button type="button" onClick={() => setTab('campaigns')} className="px-3 py-1.5 rounded border border-stone-300 dark:border-stone-700 font-semibold">
              {lang === 'vi' ? 'Tạo chiến dịch mới' : 'Create Campaign'}
            </button>
          </div>
        </div>
      )}

      {/* 5. CAMPAIGN MANAGEMENT */}
      {tab === 'campaigns' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleCreateCampaign} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3">
            <h3 className="font-serif text-base font-bold">{lang === 'vi' ? 'Tạo chiến dịch / Booking mới' : 'New Direct Campaign / Booking'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input required placeholder={lang === 'vi' ? 'Tên chiến dịch' : 'Campaign title'} value={campForm.title} onChange={(e) => setCampForm({ ...campForm, title: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <select value={campForm.advertiserId} onChange={(e) => setCampForm({ ...campForm, advertiserId: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                <option value="">{lang === 'vi' ? 'Chọn khách hàng...' : 'Select advertiser...'}</option>
                {advertisers.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
              <select value={campForm.placementId} onChange={(e) => setCampForm({ ...campForm, placementId: e.target.value as AdPlacementConfig['id'] })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                {config.placements.map((p) => (<option key={p.id} value={p.id}>{lang === 'vi' ? p.labelVi : p.labelEn}</option>))}
              </select>
              <select value={campForm.type} onChange={(e) => setCampForm({ ...campForm, type: e.target.value as 'banner' | 'sponsored_article' })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                <option value="banner">Banner</option>
                <option value="sponsored_article">Sponsored Article</option>
              </select>
              <select value={campForm.status} onChange={(e) => setCampForm({ ...campForm, status: e.target.value as typeof campForm.status })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                <option value="draft">draft</option>
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="ended">ended</option>
              </select>
              <input type="number" placeholder="Budget VND" value={campForm.budgetVnd} onChange={(e) => setCampForm({ ...campForm, budgetVnd: Number(e.target.value) })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono" />
              <input placeholder="Target URL (https://...)" value={campForm.targetUrl} onChange={(e) => setCampForm({ ...campForm, targetUrl: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <input placeholder="Image URL (https://...)" value={campForm.imageUrl} onChange={(e) => setCampForm({ ...campForm, imageUrl: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <input placeholder="Sponsor label" value={campForm.sponsorLabel} onChange={(e) => setCampForm({ ...campForm, sponsorLabel: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <input type="date" value={campForm.startDate} onChange={(e) => setCampForm({ ...campForm, startDate: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <input type="date" value={campForm.endDate} onChange={(e) => setCampForm({ ...campForm, endDate: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
              <button type="submit" className="px-3 py-1.5 rounded bg-[#B91C1C] text-white font-semibold hover:bg-red-800">{lang === 'vi' ? 'Lưu chiến dịch' : 'Save Campaign'}</button>
            </div>
          </form>

          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-stone-500">
                <tr>
                  <th className="py-2 px-3">Title</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Placement</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Imp.</th>
                  <th className="py-2 px-3 text-right">Clicks</th>
                  <th className="py-2 px-3 text-right">Budget</th>
                  <th className="py-2 px-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {campaigns.length === 0 ? (
                  <tr><td colSpan={8} className="p-4 text-center text-stone-500">{lang === 'vi' ? 'Chưa có chiến dịch nào.' : 'No campaigns yet.'}</td></tr>
                ) : (
                  campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 px-3 font-semibold">{c.title}</td>
                      <td className="py-2 px-3 font-mono">{c.type}</td>
                      <td className="py-2 px-3 font-mono">{c.placementId}</td>
                      <td className="py-2 px-3 font-mono">{c.status}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{c.impressions}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{c.clicks}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatVnd(c.budgetVnd)}</td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" onClick={() => void handleDeleteCampaign(c.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. ADVERTISER MANAGEMENT */}
      {tab === 'advertisers' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleCreateAdvertiser} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input required placeholder={lang === 'vi' ? 'Tên doanh nghiệp' : 'Company name'} value={advForm.name} onChange={(e) => setAdvForm({ ...advForm, name: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <input placeholder={lang === 'vi' ? 'Người liên hệ' : 'Contact person'} value={advForm.contactName} onChange={(e) => setAdvForm({ ...advForm, contactName: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <input type="email" placeholder="Email" value={advForm.contactEmail} onChange={(e) => setAdvForm({ ...advForm, contactEmail: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <input type="number" placeholder="Contract VND" value={advForm.contractValueVnd} onChange={(e) => setAdvForm({ ...advForm, contractValueVnd: Number(e.target.value) })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono" />
            <input placeholder="Website (https://...)" value={advForm.website} onChange={(e) => setAdvForm({ ...advForm, website: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <input type="date" value={advForm.contractStart} onChange={(e) => setAdvForm({ ...advForm, contractStart: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <input type="date" value={advForm.contractEnd} onChange={(e) => setAdvForm({ ...advForm, contractEnd: e.target.value })} className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent" />
            <button type="submit" className="px-3 py-1.5 rounded bg-[#B91C1C] text-white font-semibold hover:bg-red-800">{lang === 'vi' ? 'Thêm khách hàng' : 'Add Advertiser'}</button>
          </form>
          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-stone-500">
                <tr>
                  <th className="py-2 px-3">Advertiser</th>
                  <th className="py-2 px-3">Contact</th>
                  <th className="py-2 px-3">Contract</th>
                  <th className="py-2 px-3 text-right">Value</th>
                  <th className="py-2 px-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {advertisers.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-center text-stone-500">{lang === 'vi' ? 'Chưa có khách hàng nào.' : 'No advertisers yet.'}</td></tr>
                ) : (
                  advertisers.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-semibold">{a.name}</td>
                      <td className="py-2 px-3">{a.contactName} {a.contactEmail ? `· ${a.contactEmail}` : ''}</td>
                      <td className="py-2 px-3 font-mono">{a.contractStart || '—'} → {a.contractEnd || '—'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatVnd(a.contractValueVnd)}</td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" onClick={() => void handleDeleteAdvertiser(a.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. REVENUE REPORTS (Honest Not Connected State) */}
      {tab === 'revenue' && (
        <div className="space-y-4">
          <div className="p-5 border border-amber-500/40 bg-amber-500/5 rounded-xl space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-base font-bold text-[#141210] dark:text-[#F4F2ED]">
                Google AdSense Management API
              </span>
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300">
                NOT CONNECTED
              </span>
            </div>
            <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
              {revenue?.adsenseManagementApi.reason ||
                'OAuth credentials are not configured. No simulated earnings, RPM, or CTR data are displayed.'}
            </p>
            <div className="font-mono text-[11px] text-stone-500">
              Required server-side env vars:{' '}
              {(revenue?.adsenseManagementApi.requiredEnvVars || [
                'ADSENSE_OAUTH_CLIENT_ID',
                'ADSENSE_OAUTH_CLIENT_SECRET',
                'ADSENSE_OAUTH_REFRESH_TOKEN',
                'ADSENSE_ACCOUNT_ID',
              ]).join(', ')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2">
              {['Estimated earnings', 'Page views', 'Ad impressions', 'Page RPM', 'Impression RPM', 'CTR'].map((m) => (
                <div key={m} className="p-3 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg">
                  <div className="text-[10px] text-stone-500">{m}</div>
                  <div className="font-mono text-sm font-bold text-stone-400 mt-1">—</div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
            <h4 className="font-serif text-base font-bold">{lang === 'vi' ? 'Doanh thu Quảng cáo trực tiếp (Thực tế)' : 'Direct Advertising Revenue (Real Tracked)'}</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Contract Value</div>
                <div className="text-base font-bold mt-1">{formatVnd(revenue?.directAdvertising.totalContractValueVnd || 0)}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Impressions</div>
                <div className="text-base font-bold mt-1">{revenue?.directAdvertising.totalImpressions || 0}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Clicks</div>
                <div className="text-base font-bold mt-1">{revenue?.directAdvertising.totalClicks || 0}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">CTR</div>
                <div className="text-base font-bold mt-1">{revenue?.directAdvertising.ctrPercent || 0}%</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. POLICY & COMPLIANCE */}
      {tab === 'policy' && (
        <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
          <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? 'Danh mục Tuân thủ Chính sách Google' : 'Google Policy Compliance Checklist'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {COMPLIANCE_CHECKLIST.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-3 py-2 border border-stone-200 dark:border-stone-800 rounded-lg">
                <span className="inline-flex items-center gap-2 font-medium">
                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  {lang === 'vi' ? item.labelVi : item.labelEn}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> READY
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-stone-500 pt-2">
            {lang === 'vi'
              ? 'Không quảng cáo trên /admin, trang lỗi hoặc trang trống. Không auto-refresh quảng cáo. Không khuyến khích người dùng nhấn quảng cáo.'
              : 'No ads on /admin, error, or empty pages. No automated ad refreshing. No click incentivization.'}
          </p>
        </div>
      )}

      {/* 9. INTEGRATION DIAGNOSTICS */}
      {tab === 'diagnostics' && (
        <div className="space-y-4 text-xs">
          <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3">
            <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? 'Chẩn đoán Tích hợp Thời gian thực' : 'Integration Diagnostics'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { label: 'Publisher ID Format', ok: Boolean(diagnostics?.publisherIdValid), val: diagnostics?.publisherId || config.publisherId },
                { label: '/ads.txt HTTP 200 text/plain', ok: liveAdsTxtCheck?.status === 200 && /text\/plain/i.test(liveAdsTxtCheck.contentType), val: liveAdsTxtCheck ? `${liveAdsTxtCheck.status} (${liveAdsTxtCheck.contentType})` : '—' },
                { label: 'Preview/Dev Ad Guard', ok: diagnostics?.allowInPreview === false, val: 'Blocked in dev, preview & /admin' },
                { label: 'AdSense Management API', ok: false, val: 'NOT CONNECTED (OAuth required)' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 px-3 py-2 border border-stone-200 dark:border-stone-800 rounded-lg">
                  <span className="font-medium">{row.label}</span>
                  <span className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${row.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {row.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {row.val}
                  </span>
                </div>
              ))}
            </div>
            {liveAdsTxtCheck && (
              <div>
                <div className="font-semibold mb-1">/ads.txt response preview:</div>
                <pre className="p-3 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded font-mono text-[11px] overflow-x-auto whitespace-pre-wrap">
                  {liveAdsTxtCheck.body}
                </pre>
              </div>
            )}
          </div>

          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-stone-200 dark:border-stone-800 font-bold uppercase tracking-wider text-[11px] text-stone-500">
              {lang === 'vi' ? `Nhật ký thay đổi Monetization (${auditLog.length})` : `Monetization Audit Log (${auditLog.length})`}
            </div>
            {auditLog.length === 0 ? (
              <div className="p-4 text-stone-500">{lang === 'vi' ? 'Chưa có thay đổi nào.' : 'No audit entries yet.'}</div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-56 overflow-y-auto">
                {auditLog.map((entry) => (
                  <div key={entry.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#B91C1C] mr-2">{entry.action}</span>
                      <span>{entry.detail}</span>
                    </div>
                    <span className="font-mono text-[10px] text-stone-400">{entry.actor} · {new Date(entry.timestamp).toLocaleString('vi-VN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
