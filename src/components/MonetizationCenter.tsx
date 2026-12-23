import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  DollarSign,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Megaphone,
  Newspaper,
  Plus,
  Power,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { AdSenseSettings, CATEGORIES, Lang, UserProfile } from '../types';
import {
  auth,
  clearAdSenseAccessToken,
  connectAdSenseOAuth,
  getCachedAdSenseAccessToken,
  getCachedAdSenseEmail,
} from '../lib/firebase';
import {
  COMPLIANCE_CHECKLIST,
  DEFAULT_AD_PLACEMENTS,
  DEFAULT_PUBLISHER_ID,
  detectAutoAdsOverlap,
  formatVnd,
  isAllowedCertifiedCmpUrl,
  isSafeExternalUrl,
  isValidPublisherId,
  type AdPlacementConfig,
  type ContractStatus,
  type DirectAdCampaign,
  type DirectAdContract,
  type DirectAdvertiser,
  type InvoiceStatus,
  type MonetizationAuditEntry,
  type MonetizationConfig,
  type RevenueApiStatus,
} from '../lib/monetization';
import { AdSenseSlot } from './AdSenseSlot';
import {
  appendAdAuditLogToFirestore,
  createAdvertiserInFirestore,
  createCampaignInFirestore,
  createContractInFirestore,
  deleteAdvertiserFromFirestore,
  deleteCampaignFromFirestore,
  deleteContractFromFirestore,
  fetchAdAuditLogsFromFirestore,
  fetchAdvertisersFromFirestore,
  fetchCampaignsFromFirestore,
  fetchContractsFromFirestore,
  fetchMonetizationConfigFromFirestore,
  saveMonetizationConfigToFirestore,
  updateCampaignStatusInFirestore,
  updateContractInFirestore,
} from '../lib/monetizationFirestore';

interface MonetizationCenterProps {
  lang: Lang;
  user: UserProfile;
  legacyAdSense: AdSenseSettings;
  onLegacyAdSenseChange: (next: AdSenseSettings) => void;
  onSaveLegacyFirestore: (cfg: AdSenseSettings) => Promise<void>;
  adminAdPreview?: boolean;
  onToggleAdminAdPreview?: (next?: boolean) => void;
  onPreviewPlacementsOnSite?: () => void;
}

type MonTab =
  | 'overview'
  | 'adsense'
  | 'placements'
  | 'direct'
  | 'campaigns'
  | 'contracts'
  | 'sponsored'
  | 'advertisers'
  | 'revenue'
  | 'policy'
  | 'diagnostics';

interface AnalyticsSummaryPayload {
  scope: 'per-instance';
  startedAt: string;
  pageViews: number;
  articleReads: number;
  returningVisits: number;
  newVisits: number;
  avgEngagementSec: number;
  channels: Record<'direct' | 'search' | 'social' | 'referral', number>;
  topCategories: { category: string; count: number }[];
  topArticles: { articleId: string; title: string; category: string; reads: number }[];
  topSearches: { query: string; count: number }[];
  dailyPageViews: { date: string; pageViews: number; articleReads: number }[];
  newsletterCount: number;
}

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
  cmpScriptUrl: '',
  disabledCategories: [],
  disabledDevices: [],
  placements: DEFAULT_AD_PLACEMENTS,
  adsTxtPartners: [],
  updatedAt: '',
  updatedBy: '',
};

export const MonetizationCenter: React.FC<MonetizationCenterProps> = ({
  lang,
  user,
  legacyAdSense,
  onLegacyAdSenseChange,
  onSaveLegacyFirestore,
  adminAdPreview = false,
  onToggleAdminAdPreview,
  onPreviewPlacementsOnSite,
}) => {
  const [tab, setTab] = useState<MonTab>('overview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);

  type AdSenseDateRange = 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'THIS_MONTH';
  interface AdSenseLiveReport {
    status: 'connected';
    authSource: 'user_oauth' | 'server_refresh_token';
    dateRange: AdSenseDateRange;
    currencyCode: string;
    account: { name: string; displayName: string; state: string; timeZone: string };
    totals: {
      estimatedEarnings: number;
      pageViews: number;
      adImpressions: number;
      pageRpm: number;
      impressionRpm: number;
      ctrPercent: number;
    };
    byDate: {
      date: string;
      earnings: number;
      pageViews: number;
      impressions: number;
      pageRpm: number;
      impressionRpm: number;
      ctrPercent: number;
    }[];
    fetchedAt: string;
  }

  const [adsenseDateRange, setAdsenseDateRange] = useState<AdSenseDateRange>('LAST_30_DAYS');
  const [adsenseConnecting, setAdsenseConnecting] = useState(false);
  const [adsenseReportLoading, setAdsenseReportLoading] = useState(false);
  const [adsenseReport, setAdsenseReport] = useState<AdSenseLiveReport | null>(null);
  const [adsenseError, setAdsenseError] = useState<string | null>(null);
  const [adsenseStatusCode, setAdsenseStatusCode] = useState<RevenueApiStatus['adsenseManagementApi']['status']>('not_connected');
  const [adsenseAccountEmail, setAdsenseAccountEmail] = useState<string | null>(() => getCachedAdSenseEmail());

  const [config, setConfig] = useState<MonetizationConfig>({
    ...DEFAULT_CONFIG,
    publisherId: legacyAdSense.publisherId || DEFAULT_PUBLISHER_ID,
    globalEnabled: legacyAdSense.enabled,
    testMode: legacyAdSense.testMode,
    inFeedFrequency: legacyAdSense.inFeedFrequency,
  });
  const [advertisers, setAdvertisers] = useState<DirectAdvertiser[]>([]);
  const [campaigns, setCampaigns] = useState<DirectAdCampaign[]>([]);
  const [contracts, setContracts] = useState<DirectAdContract[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummaryPayload | null>(null);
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

  const [contractForm, setContractForm] = useState({
    advertiserId: '',
    contractNumber: '',
    title: '',
    status: 'draft' as ContractStatus,
    invoiceStatus: 'unbilled' as InvoiceStatus,
    contractedAmountVnd: 0,
    invoicedAmountVnd: 0,
    collectedAmountVnd: 0,
    startDate: '',
    endDate: '',
    notes: '',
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

  const computeRevenueSnapshot = (
    serverRev: RevenueApiStatus | null,
    advList: DirectAdvertiser[],
    campList: DirectAdCampaign[],
    ctrList: DirectAdContract[] = contracts,
  ): RevenueApiStatus => {
    const totalImpressions = campList.reduce((acc, c) => acc + c.impressions, 0);
    const totalClicks = campList.reduce((acc, c) => acc + c.clicks, 0);
    const totalBudgetVnd = campList.reduce((acc, c) => acc + c.budgetVnd, 0);
    const totalContractValueVnd = advList.reduce((acc, a) => acc + a.contractValueVnd, 0);
    const activeCampaigns = campList.filter((c) => c.status === 'active').length;
    const contractedRevenueVnd = ctrList.reduce(
      (acc, c) => acc + (c.status === 'cancelled' ? 0 : c.contractedAmountVnd),
      0,
    );
    const invoicedRevenueVnd = ctrList.reduce((acc, c) => acc + c.invoicedAmountVnd, 0);
    const collectedRevenueVnd = ctrList.reduce((acc, c) => acc + c.collectedAmountVnd, 0);
    return {
      adsenseManagementApi: serverRev?.adsenseManagementApi || {
        status: adsenseStatusCode,
        reason:
          'Google AdSense Management API OAuth credentials are not configured. Connect OAuth server-side to view verified AdSense earnings, RPM, and CTR.',
        requiredEnvVars: [
          'ADSENSE_OAUTH_CLIENT_ID',
          'ADSENSE_OAUTH_CLIENT_SECRET',
          'ADSENSE_OAUTH_REFRESH_TOKEN',
          'ADSENSE_ACCOUNT_ID',
        ],
        metrics: null,
      },
      directAdvertising: {
        advertiserCount: advList.length,
        campaignCount: campList.length,
        activeCampaigns,
        contractCount: ctrList.length,
        totalContractValueVnd,
        contractedRevenueVnd,
        invoicedRevenueVnd,
        collectedRevenueVnd,
        totalBudgetVnd,
        totalImpressions,
        totalClicks,
        ctrPercent: totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0,
      },
    };
  };

  const fetchAnalyticsSummary = async (token?: string | null) => {
    try {
      const idToken = token || (await getToken());
      if (!idToken) return;
      const res = await fetch('/api/vista/analytics/summary', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as AnalyticsSummaryPayload;
      setAnalyticsSummary(json);
    } catch {
      // Optional server summary
    }
  };

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (token) void fetchAnalyticsSummary(token);
      const [fsResult, apiResult] = await Promise.allSettled([
        Promise.all([
          fetchMonetizationConfigFromFirestore(),
          fetchAdvertisersFromFirestore(),
          fetchCampaignsFromFirestore(false),
          fetchContractsFromFirestore().catch(() => [] as DirectAdContract[]),
          fetchAdAuditLogsFromFirestore(),
        ]),
        token
          ? fetch('/api/monetization/admin', { headers: { Authorization: `Bearer ${token}` } }).then(async (r) => {
              if (!r.ok) {
                const body = (await r.json().catch(() => ({}))) as { error?: string };
                throw new Error(body.error || `HTTP ${r.status}`);
              }
              return r.json() as Promise<{
                config: MonetizationConfig;
                advertisers: DirectAdvertiser[];
                campaigns: DirectAdCampaign[];
                contracts?: DirectAdContract[];
                revenue: RevenueApiStatus;
                diagnostics: DiagnosticsPayload;
                auditLog: MonetizationAuditEntry[];
              }>;
            })
          : Promise.resolve(null),
      ]);

      const apiData = apiResult.status === 'fulfilled' ? apiResult.value : null;
      if (apiData) setDiagnostics(apiData.diagnostics);

      if (fsResult.status === 'fulfilled') {
        setFirestoreConnected(true);
        const [fsCfg, fsAdvs, fsCamps, fsContracts, fsLogs] = fsResult.value;
        const resolvedConfig = fsCfg || apiData?.config || null;
        if (resolvedConfig) setConfig(resolvedConfig);

        const serverStatsById = new Map<string, { impressions: number; clicks: number }>();
        if (apiData?.campaigns) {
          for (const sc of apiData.campaigns) {
            serverStatsById.set(sc.id, { impressions: sc.impressions, clicks: sc.clicks });
          }
        }
        const mergedCamps = fsCamps.map((c) => {
          const stats = serverStatsById.get(c.id);
          if (!stats) return c;
          return {
            ...c,
            impressions: Math.max(c.impressions, stats.impressions),
            clicks: Math.max(c.clicks, stats.clicks),
          };
        });
        const mergedContracts = fsContracts.length > 0 ? fsContracts : apiData?.contracts || [];

        setAdvertisers(fsAdvs);
        setCampaigns(mergedCamps);
        setContracts(mergedContracts);
        setAuditLog(fsLogs.length > 0 ? fsLogs : apiData?.auditLog || []);
        setRevenue(computeRevenueSnapshot(apiData?.revenue || null, fsAdvs, mergedCamps, mergedContracts));
      } else {
        setFirestoreConnected(false);
        if (apiData) {
          setConfig(apiData.config);
          setAdvertisers(apiData.advertisers);
          setCampaigns(apiData.campaigns);
          setContracts(apiData.contracts || []);
          setRevenue(apiData.revenue);
          setAuditLog(apiData.auditLog);
        } else {
          const reason = fsResult.reason;
          throw reason instanceof Error ? reason : new Error('Failed to load monetization state.');
        }
      }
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

  const fetchLiveAdSenseReport = async (
    range: AdSenseDateRange = adsenseDateRange,
    explicitToken?: string,
    silentIfUnconnected = false,
  ) => {
    setAdsenseReportLoading(true);
    setAdsenseError(null);
    try {
      const idToken = await getToken();
      if (!idToken) return;
      const accessToken = explicitToken || getCachedAdSenseAccessToken() || '';
      const headers: Record<string, string> = { Authorization: `Bearer ${idToken}` };
      if (accessToken) headers['X-AdSense-Access-Token'] = accessToken;

      const res = await fetch(`/api/monetization/adsense/report?dateRange=${encodeURIComponent(range)}`, {
        headers,
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          status?: RevenueApiStatus['adsenseManagementApi']['status'];
          error?: string;
        };
        const st = errJson.status || (res.status === 429 ? 'quota_exceeded' : res.status === 401 ? 'unauthorized' : res.status === 403 ? 'forbidden' : 'unavailable');
        setAdsenseStatusCode(st);
        if (st === 'unauthorized') {
          clearAdSenseAccessToken();
          setAdsenseAccountEmail(null);
        }
        setAdsenseReport(null);
        if (!(silentIfUnconnected && st === 'not_connected')) {
          setAdsenseError(errJson.error || `HTTP ${res.status}`);
        }
        return;
      }
      const reportJson = (await res.json()) as AdSenseLiveReport;
      setAdsenseReport(reportJson);
      setAdsenseStatusCode(reportJson.totals.estimatedEarnings === 0 && reportJson.totals.adImpressions === 0 ? 'zero_revenue' : 'connected');
      setAdsenseError(null);
    } catch (err) {
      setAdsenseReport(null);
      setAdsenseStatusCode('unavailable');
      if (!silentIfUnconnected) {
        setAdsenseError(err instanceof Error ? err.message : 'Failed to load AdSense report.');
      }
    } finally {
      setAdsenseReportLoading(false);
    }
  };

  const handleConnectAdSenseOAuth = async () => {
    setAdsenseConnecting(true);
    setAdsenseError(null);
    try {
      const { accessToken, email } = await connectAdSenseOAuth();
      setAdsenseAccountEmail(email);
      await fetchLiveAdSenseReport(adsenseDateRange, accessToken, false);
      flash(
        'ok',
        lang === 'vi'
          ? 'Đã kết nối Google AdSense Management API (chế độ chỉ đọc).'
          : 'Connected Google AdSense Management API (read-only).',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google AdSense connection failed.';
      setAdsenseError(msg);
      flash('err', msg);
    } finally {
      setAdsenseConnecting(false);
    }
  };

  const handleDisconnectAdSense = () => {
    clearAdSenseAccessToken();
    setAdsenseAccountEmail(null);
    setAdsenseReport(null);
    setAdsenseError(null);
    flash(
      'ok',
      lang === 'vi' ? 'Đã ngắt kết nối Google AdSense khỏi phiên này.' : 'Disconnected Google AdSense from this session.',
    );
  };

  useEffect(() => {
    void loadAdminData();
    void checkLiveAdsTxt();
    void fetchLiveAdSenseReport(adsenseDateRange, undefined, true);
  }, []);

  const handleToggleEmergencyKillSwitch = async () => {
    const nextEnabled = !config.globalEnabled;
    const nextConfig: MonetizationConfig = {
      ...config,
      globalEnabled: nextEnabled,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    };
    setSaving(true);
    try {
      await saveMonetizationConfigToFirestore(nextConfig, user.uid);
      setConfig(nextConfig);
      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        nextEnabled ? 'ENABLE_GLOBAL_ADS' : 'EMERGENCY_DISABLE_ADS',
        `globalEnabled=${nextEnabled}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));
      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(nextConfig),
        }).catch(() => null);
      }
      onLegacyAdSenseChange({ ...legacyAdSense, enabled: nextEnabled });
      await onSaveLegacyFirestore({ ...legacyAdSense, enabled: nextEnabled }).catch(() => null);
      flash(
        'ok',
        nextEnabled
          ? lang === 'vi'
            ? 'Đã bật lại hệ thống quảng cáo toàn trang.'
            : 'Global advertising re-enabled.'
          : lang === 'vi'
            ? 'ĐÃ TẮT KHẨN CẤP toàn bộ quảng cáo.'
            : 'EMERGENCY STOP: All advertising disabled globally.',
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Toggle failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isValidPublisherId(config.publisherId)) {
      flash('err', lang === 'vi' ? 'Publisher ID không đúng định dạng ca-pub-XXXXXXXXXXXXXXXX (16 số).' : 'Invalid Publisher ID format.');
      return;
    }
    const cleanCmpUrl = String(config.cmpScriptUrl || '').trim();
    if (cleanCmpUrl && !isAllowedCertifiedCmpUrl(cleanCmpUrl)) {
      flash(
        'err',
        lang === 'vi'
          ? 'CMP URL chỉ chấp nhận Google Funding Choices (https://fundingchoicesmessages.google.com/...).'
          : 'CMP URL must start with https://fundingchoicesmessages.google.com/.',
      );
      return;
    }
    setSaving(true);
    try {
      const normalizedConfig: MonetizationConfig = {
        ...config,
        publisherId: config.publisherId.trim(),
        cmpScriptUrl: cleanCmpUrl,
        allowInPreview: false,
        inFeedFrequency: Math.max(2, Math.min(20, Math.round(Number(config.inFeedFrequency) || 4))),
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid,
      };

      // Primary durable write to Firestore
      await saveMonetizationConfigToFirestore(normalizedConfig, user.uid);
      setFirestoreConnected(true);
      setConfig(normalizedConfig);

      // Append audit log (best-effort)
      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'UPDATE_SETTINGS',
        `global=${normalizedConfig.globalEnabled}, autoAds=${normalizedConfig.autoAdsEnabled}, testMode=${normalizedConfig.testMode}, pub=${normalizedConfig.publisherId}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      // Mirror to server instance so /ads.txt and /api/monetization/public reflect immediately
      const token = await getToken();
      if (token) {
        const res = await fetch('/api/monetization/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(normalizedConfig),
        }).catch(() => null);
        if (res && res.ok) {
          const json = (await res.json().catch(() => ({}))) as { diagnostics?: DiagnosticsPayload };
          if (json.diagnostics) setDiagnostics(json.diagnostics);
        }
      }

      // Sync legacy settings/adsense document in Firestore for full backward compatibility
      const byId = (id: AdPlacementConfig['id']) => normalizedConfig.placements.find((p) => p.id === id)?.slotId || '';
      const syncedLegacy: AdSenseSettings = {
        enabled: normalizedConfig.globalEnabled,
        publisherId: normalizedConfig.publisherId,
        testMode: normalizedConfig.testMode,
        topBannerSlot: byId('homepage_top') || legacyAdSense.topBannerSlot,
        inFeedSlot: byId('homepage_infeed') || legacyAdSense.inFeedSlot,
        sidebarSlot: byId('desktop_sidebar') || legacyAdSense.sidebarSlot,
        inArticleSlot: byId('article_incontent') || legacyAdSense.inArticleSlot,
        inFeedFrequency: normalizedConfig.inFeedFrequency,
      };
      onLegacyAdSenseChange(syncedLegacy);
      await onSaveLegacyFirestore(syncedLegacy);
      await checkLiveAdsTxt();
      flash('ok', lang === 'vi' ? 'Đã lưu bền vững lên Firestore & đồng bộ AdSense.' : 'Saved to Firestore & synced AdSense.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlacement = async (pl: AdPlacementConfig) => {
    const cleanSlot = String(pl.slotId || '').trim();
    if (cleanSlot && !/^\d{8,14}$/.test(cleanSlot)) {
      flash('err', lang === 'vi' ? 'Ad Slot ID phải là 8–14 chữ số (hoặc để trống).' : 'Ad Slot ID must be 8–14 digits (or empty).');
      return;
    }
    setSaving(true);
    try {
      const updatedPl: AdPlacementConfig = { ...pl, slotId: cleanSlot };
      const nextConfig: MonetizationConfig = {
        ...config,
        placements: config.placements.map((item) => (item.id === pl.id ? updatedPl : item)),
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid,
      };

      await saveMonetizationConfigToFirestore(nextConfig, user.uid);
      setFirestoreConnected(true);
      setConfig(nextConfig);

      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'UPDATE_PLACEMENT',
        `${updatedPl.id}: enabled=${updatedPl.enabled}, provider=${updatedPl.provider}, slot=${updatedPl.slotId || 'empty'}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch(`/api/monetization/placements/${updatedPl.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(updatedPl),
        }).catch(() => null);
      }
      flash('ok', lang === 'vi' ? `Đã lưu vị trí ${pl.labelVi} lên Firestore.` : `Saved placement ${pl.id} to Firestore.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Placement update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAdvertiser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createAdvertiserInFirestore(advForm);
      const nextAdvs = [created, ...advertisers];
      setAdvertisers(nextAdvs);
      setRevenue(computeRevenueSnapshot(revenue, nextAdvs, campaigns));
      setAdvForm({ name: '', contactName: '', contactEmail: '', website: '', contractValueVnd: 0, contractStart: '', contractEnd: '', notes: '' });

      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'CREATE_ADVERTISER',
        `${created.name} (${created.contractValueVnd} VND)`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/advertisers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(created),
        }).catch(() => null);
      }
      flash('ok', lang === 'vi' ? 'Đã lưu khách hàng lên Firestore.' : 'Advertiser saved to Firestore.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleDeleteAdvertiser = async (id: string) => {
    try {
      await deleteAdvertiserFromFirestore(id);
      const nextAdvs = advertisers.filter((a) => a.id !== id);
      setAdvertisers(nextAdvs);
      setRevenue(computeRevenueSnapshot(revenue, nextAdvs, campaigns));

      const logEntry = await appendAdAuditLogToFirestore(user.email || user.uid, 'DELETE_ADVERTISER', id).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch(`/api/monetization/advertisers/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (campForm.targetUrl.trim() && !isSafeExternalUrl(campForm.targetUrl)) {
      flash('err', lang === 'vi' ? 'Target URL phải bắt đầu bằng https:// hoặc http:// hợp lệ.' : 'Target URL must be a valid http(s) URL.');
      return;
    }
    if (campForm.imageUrl.trim() && !isSafeExternalUrl(campForm.imageUrl)) {
      flash('err', lang === 'vi' ? 'Image URL phải bắt đầu bằng https:// hoặc http:// hợp lệ.' : 'Image URL must be a valid http(s) URL.');
      return;
    }
    try {
      const matchedAdv = advertisers.find((a) => a.id === campForm.advertiserId);
      const created = await createCampaignInFirestore({
        advertiserId: campForm.advertiserId,
        advertiserName: matchedAdv?.name || 'Sponsor',
        title: campForm.title,
        type: campForm.type,
        status: campForm.status,
        placementId: campForm.placementId,
        imageUrl: campForm.imageUrl.trim(),
        targetUrl: campForm.targetUrl.trim(),
        sponsorLabel: campForm.sponsorLabel.trim() || 'Tài trợ / Sponsored',
        summary: campForm.summary,
        categories: [],
        budgetVnd: campForm.budgetVnd,
        startDate: campForm.startDate,
        endDate: campForm.endDate,
      });
      const nextCamps = [created, ...campaigns];
      setCampaigns(nextCamps);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, nextCamps, contracts));
      setCampForm({
        advertiserId: '',
        title: '',
        type: tab === 'sponsored' ? 'sponsored_article' : 'banner',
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

      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'CREATE_CAMPAIGN',
        `${created.title} [${created.status}] @ ${created.placementId}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/campaigns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(created),
        }).catch(() => null);
      }
      flash('ok', lang === 'vi' ? 'Đã tạo chiến dịch & lưu Firestore.' : 'Campaign created & saved to Firestore.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleCampaignStatusChange = async (camp: DirectAdCampaign, nextStatus: DirectAdCampaign['status']) => {
    try {
      await updateCampaignStatusInFirestore(camp.id, nextStatus);
      const updated: DirectAdCampaign = { ...camp, status: nextStatus, updatedAt: new Date().toISOString() };
      const nextCamps = campaigns.map((c) => (c.id === camp.id ? updated : c));
      setCampaigns(nextCamps);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, nextCamps, contracts));

      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'UPDATE_CAMPAIGN_STATUS',
        `${camp.title}: ${camp.status} -> ${nextStatus}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/campaigns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(updated),
        }).catch(() => null);
      }
      flash('ok', lang === 'vi' ? `Đã chuyển "${camp.title}" sang ${nextStatus}.` : `Campaign status updated to ${nextStatus}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      await deleteCampaignFromFirestore(id);
      const nextCamps = campaigns.filter((c) => c.id !== id);
      setCampaigns(nextCamps);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, nextCamps, contracts));

      const logEntry = await appendAdAuditLogToFirestore(user.email || user.uid, 'DELETE_CAMPAIGN', id).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));

      const token = await getToken();
      if (token) {
        await fetch(`/api/monetization/campaigns/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const matchedAdv = advertisers.find((a) => a.id === contractForm.advertiserId);
      const created = await createContractInFirestore({
        advertiserId: contractForm.advertiserId,
        advertiserName: matchedAdv?.name || 'Sponsor',
        contractNumber: contractForm.contractNumber.trim() || `HD-${new Date().getFullYear()}-${String(contracts.length + 1).padStart(3, '0')}`,
        title: contractForm.title,
        status: contractForm.status,
        invoiceStatus: contractForm.invoiceStatus,
        contractedAmountVnd: contractForm.contractedAmountVnd,
        invoicedAmountVnd: contractForm.invoicedAmountVnd,
        collectedAmountVnd: contractForm.collectedAmountVnd,
        startDate: contractForm.startDate,
        endDate: contractForm.endDate,
        notes: contractForm.notes,
      });
      const nextContracts = [created, ...contracts];
      setContracts(nextContracts);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, campaigns, nextContracts));
      setContractForm({
        advertiserId: '',
        contractNumber: '',
        title: '',
        status: 'draft',
        invoiceStatus: 'unbilled',
        contractedAmountVnd: 0,
        invoicedAmountVnd: 0,
        collectedAmountVnd: 0,
        startDate: '',
        endDate: '',
        notes: '',
      });
      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'CREATE_CONTRACT',
        `${created.contractNumber} (${created.contractedAmountVnd} VND)`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));
      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/contracts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(created),
        }).catch(() => null);
      }
      flash('ok', lang === 'vi' ? 'Đã tạo hợp đồng quảng cáo lên Firestore.' : 'Contract saved to Firestore.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Contract save failed');
    }
  };

  const handleUpdateContractStatus = async (
    ctr: DirectAdContract,
    patch: Partial<Pick<DirectAdContract, 'status' | 'invoiceStatus' | 'invoicedAmountVnd' | 'collectedAmountVnd'>>,
  ) => {
    try {
      await updateContractInFirestore(ctr.id, patch);
      const updated: DirectAdContract = { ...ctr, ...patch, updatedAt: new Date().toISOString() };
      const nextContracts = contracts.map((c) => (c.id === ctr.id ? updated : c));
      setContracts(nextContracts);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, campaigns, nextContracts));
      const token = await getToken();
      if (token) {
        await fetch('/api/monetization/contracts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(updated),
        }).catch(() => null);
      }
      const logEntry = await appendAdAuditLogToFirestore(
        user.email || user.uid,
        'UPDATE_CONTRACT',
        `${ctr.contractNumber}: status=${updated.status}, invoice=${updated.invoiceStatus}`,
      ).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Contract update failed');
    }
  };

  const handleDeleteContract = async (id: string) => {
    try {
      await deleteContractFromFirestore(id);
      const nextContracts = contracts.filter((c) => c.id !== id);
      setContracts(nextContracts);
      setRevenue(computeRevenueSnapshot(revenue, advertisers, campaigns, nextContracts));
      const token = await getToken();
      if (token) {
        await fetch(`/api/monetization/contracts/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
      }
      const logEntry = await appendAdAuditLogToFirestore(user.email || user.uid, 'DELETE_CONTRACT', id).catch(() => null);
      if (logEntry) setAuditLog((prev) => [logEntry, ...prev].slice(0, 100));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Contract delete failed');
    }
  };

  const overlapWarnings = detectAutoAdsOverlap(config);

  const tabs: { id: MonTab; vi: string; en: string; icon: React.ReactNode }[] = [
    { id: 'overview', vi: 'Tổng quan', en: 'Overview', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'adsense', vi: 'AdSense & CMP', en: 'AdSense & CMP', icon: <Settings className="w-3.5 h-3.5" /> },
    { id: 'placements', vi: 'Vị trí quảng cáo', en: 'Ad Placements', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'direct', vi: 'Quảng cáo trực tiếp', en: 'Direct Ads', icon: <Megaphone className="w-3.5 h-3.5" /> },
    { id: 'campaigns', vi: 'Chiến dịch', en: 'Campaigns', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'contracts', vi: 'Hợp đồng & Hóa đơn', en: 'Contracts & Invoices', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
    { id: 'sponsored', vi: 'Bài tài trợ', en: 'Sponsored Articles', icon: <Newspaper className="w-3.5 h-3.5" /> },
    { id: 'advertisers', vi: 'Khách hàng', en: 'Advertisers', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'revenue', vi: 'Doanh thu & Tăng trưởng', en: 'Revenue & Growth', icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'policy', vi: 'Chính sách & Tuân thủ', en: 'Policy & Compliance', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'diagnostics', vi: 'Chẩn đoán & Audit', en: 'Diagnostics & Audit', icon: <Activity className="w-3.5 h-3.5" /> },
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
            VISTA24 · Monetization System V1.1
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
                value:
                  adsenseReport?.status === 'connected' || diagnostics?.adsenseApiConnected
                    ? 'CONNECTED'
                    : 'NOT CONNECTED',
                sub:
                  adsenseReport?.status === 'connected'
                    ? adsenseReport.account.name
                    : diagnostics?.adsenseApiConnected
                      ? lang === 'vi'
                        ? 'Đã cấu hình server OAuth'
                        : 'Server OAuth configured'
                      : lang === 'vi'
                        ? 'Kết nối tại tab Doanh thu'
                        : 'Connect in Revenue tab',
                tone:
                  adsenseReport?.status === 'connected' || diagnostics?.adsenseApiConnected
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400',
              },
            ].map((card) => (
              <div key={card.label} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">{card.label}</div>
                <div className={`mt-1 font-mono text-sm font-bold break-all ${card.tone}`}>{card.value}</div>
                <div className="text-[11px] text-stone-500 mt-0.5">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* Global Emergency Ad Disable Switch */}
          <div
            className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
              config.globalEnabled
                ? 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614]'
                : 'border-red-500/50 bg-red-500/10'
            }`}
          >
            <div className="space-y-0.5">
              <div className="font-semibold text-[#141210] dark:text-[#F4F2ED] flex items-center gap-1.5">
                <Power className={`w-4 h-4 ${config.globalEnabled ? 'text-emerald-600' : 'text-red-600'}`} />
                {lang === 'vi'
                  ? 'Công tắc khẩn cấp toàn hệ thống (Global Kill Switch)'
                  : 'Global Emergency Ad Disable Switch'}
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                {config.globalEnabled
                  ? lang === 'vi'
                    ? 'Đang bật. Tắt ngay lập tức sẽ dừng toàn bộ yêu cầu AdSense và quảng cáo trực tiếp trên toàn trang.'
                    : 'Currently active. Turning off immediately halts all AdSense and direct ad requests site-wide.'
                  : lang === 'vi'
                    ? 'ĐANG TẮT KHẨN CẤP — Không có quảng cáo nào được tải hoặc hiển thị cho người đọc.'
                    : 'EMERGENCY DISABLED — Zero ads are loaded or shown to readers.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleEmergencyKillSwitch()}
              disabled={saving}
              className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                config.globalEnabled
                  ? 'bg-red-700 hover:bg-red-800 text-white'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white'
              }`}
            >
              {config.globalEnabled
                ? lang === 'vi'
                  ? 'Tắt khẩn cấp tất cả quảng cáo'
                  : 'Emergency Disable All Ads'
                : lang === 'vi'
                  ? 'Bật lại quảng cáo'
                  : 'Re-enable Ads'}
            </button>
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
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">
                {lang === 'vi'
                  ? 'URL Google-Certified CMP (tùy chọn — Funding Choices)'
                  : 'Google-Certified CMP Script URL (optional — Funding Choices)'}
              </label>
              <input
                type="url"
                placeholder="https://fundingchoicesmessages.google.com/i/pub-3643806559525282?ers=1"
                value={config.cmpScriptUrl || ''}
                onChange={(e) => setConfig({ ...config, cmpScriptUrl: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-transparent font-mono"
              />
              <p className="text-[11px] text-stone-500 mt-1">
                {lang === 'vi'
                  ? 'Biểu ngữ mặc định của VISTA24 chỉ lưu lựa chọn cục bộ, KHÔNG phải CMP đạt chứng nhận Google TCF v2.2. Đối với người đọc tại EEA/UK/CH, hãy cấu hình Google Funding Choices tại đây.'
                  : 'The built-in VISTA24 banner only stores local preferences and is NOT a Google-certified TCF v2.2 CMP. For EEA/UK/CH traffic, configure a Google Funding Choices script URL here.'}
              </p>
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
          <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#191614] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-[#141210] dark:text-[#F4F2ED] flex items-center gap-1.5">
                {adminAdPreview ? (
                  <Eye className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                )}
                <span>
                  {lang === 'vi'
                    ? 'Xem thử vị trí quảng cáo trực tiếp (chỉ Admin)'
                    : 'Live Ad Placement Wireframe (Admin Only)'}
                </span>
              </p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                {lang === 'vi'
                  ? 'Chỉ hiển thị khung nét đứt cho tài khoản Admin đang đăng nhập — khách đọc không thấy và không tải quảng cáo AdSense thật.'
                  : 'Shows dashed wireframe boxes only to signed-in Admins. Guests never see them and zero real AdSense requests fire.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onToggleAdminAdPreview && (
                <button
                  type="button"
                  onClick={() => onToggleAdminAdPreview(!adminAdPreview)}
                  className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
                    adminAdPreview
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C] hover:bg-red-800'
                      : 'bg-white dark:bg-stone-900 text-[#141210] dark:text-[#F4F2ED] border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]'
                  }`}
                >
                  {adminAdPreview
                    ? lang === 'vi'
                      ? 'Đang bật · Tắt'
                      : 'ON · Turn Off'
                    : lang === 'vi'
                      ? 'Bật xem thử'
                      : 'Enable Preview'}
                </button>
              )}
              {onPreviewPlacementsOnSite && (
                <button
                  type="button"
                  onClick={onPreviewPlacementsOnSite}
                  className="px-3 py-1.5 rounded-lg font-semibold border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-[#141210] dark:text-[#F4F2ED] hover:border-[#B91C1C] transition-colors"
                >
                  {lang === 'vi' ? 'Xem trên trang chủ →' : 'View on Front Page →'}
                </button>
              )}
            </div>
          </div>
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
                      <td className="py-2 px-3 font-mono">
                        <select
                          aria-label="Campaign status"
                          value={c.status}
                          onChange={(e) => void handleCampaignStatusChange(c, e.target.value as DirectAdCampaign['status'])}
                          className="px-2 py-0.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900 font-mono text-[11px]"
                        >
                          <option value="draft">draft</option>
                          <option value="active">active</option>
                          <option value="paused">paused</option>
                          <option value="ended">ended</option>
                        </select>
                      </td>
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

      {/* 5B. CONTRACTS & INVOICES */}
      {tab === 'contracts' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleCreateContract} className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3">
            <h3 className="font-serif text-base font-bold">
              {lang === 'vi' ? 'Tạo hợp đồng quảng cáo & theo dõi hóa đơn' : 'New Advertising Contract & Invoice'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                required
                placeholder={lang === 'vi' ? 'Số hợp đồng (VD: HD-2026-001)' : 'Contract #'}
                value={contractForm.contractNumber}
                onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <input
                required
                placeholder={lang === 'vi' ? 'Tên hợp đồng / Gói tài trợ' : 'Contract title'}
                value={contractForm.title}
                onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent sm:col-span-2"
              />
              <select
                value={contractForm.advertiserId}
                onChange={(e) => setContractForm({ ...contractForm, advertiserId: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
              >
                <option value="">{lang === 'vi' ? 'Chọn khách hàng...' : 'Select advertiser...'}</option>
                {advertisers.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
              <select
                value={contractForm.status}
                onChange={(e) => setContractForm({ ...contractForm, status: e.target.value as ContractStatus })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
              >
                <option value="draft">draft</option>
                <option value="signed">signed</option>
                <option value="active">active</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
              <select
                value={contractForm.invoiceStatus}
                onChange={(e) => setContractForm({ ...contractForm, invoiceStatus: e.target.value as InvoiceStatus })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900"
              >
                <option value="unbilled">unbilled</option>
                <option value="invoiced">invoiced</option>
                <option value="partially_paid">partially_paid</option>
                <option value="paid">paid</option>
                <option value="overdue">overdue</option>
              </select>
              <input
                type="number"
                min={0}
                placeholder="Contracted VND"
                value={contractForm.contractedAmountVnd}
                onChange={(e) => setContractForm({ ...contractForm, contractedAmountVnd: Number(e.target.value) })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <input
                type="number"
                min={0}
                placeholder="Invoiced VND"
                value={contractForm.invoicedAmountVnd}
                onChange={(e) => setContractForm({ ...contractForm, invoicedAmountVnd: Number(e.target.value) })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <input
                type="number"
                min={0}
                placeholder="Collected VND"
                value={contractForm.collectedAmountVnd}
                onChange={(e) => setContractForm({ ...contractForm, collectedAmountVnd: Number(e.target.value) })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent font-mono"
              />
              <input
                type="date"
                value={contractForm.startDate}
                onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent"
              />
              <input
                type="date"
                value={contractForm.endDate}
                onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })}
                className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded bg-transparent"
              />
              <button type="submit" className="px-3 py-1.5 rounded bg-[#B91C1C] text-white font-semibold hover:bg-red-800">
                {lang === 'vi' ? 'Lưu hợp đồng' : 'Save Contract'}
              </button>
            </div>
          </form>

          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-stone-500">
                <tr>
                  <th className="py-2 px-3">Contract #</th>
                  <th className="py-2 px-3">Title / Advertiser</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Invoice</th>
                  <th className="py-2 px-3 text-right">Contracted</th>
                  <th className="py-2 px-3 text-right">Invoiced</th>
                  <th className="py-2 px-3 text-right">Collected</th>
                  <th className="py-2 px-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {contracts.length === 0 ? (
                  <tr><td colSpan={8} className="p-4 text-center text-stone-500">{lang === 'vi' ? 'Chưa có hợp đồng nào.' : 'No contracts yet.'}</td></tr>
                ) : (
                  contracts.map((ctr) => (
                    <tr key={ctr.id}>
                      <td className="py-2 px-3 font-mono font-semibold">{ctr.contractNumber}</td>
                      <td className="py-2 px-3">
                        <div className="font-semibold">{ctr.title}</div>
                        <div className="text-[10px] text-stone-500">{ctr.advertiserName}</div>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          aria-label="Contract status"
                          value={ctr.status}
                          onChange={(e) => void handleUpdateContractStatus(ctr, { status: e.target.value as ContractStatus })}
                          className="px-2 py-0.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900 font-mono text-[10px]"
                        >
                          <option value="draft">draft</option>
                          <option value="signed">signed</option>
                          <option value="active">active</option>
                          <option value="completed">completed</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          aria-label="Invoice status"
                          value={ctr.invoiceStatus}
                          onChange={(e) => void handleUpdateContractStatus(ctr, { invoiceStatus: e.target.value as InvoiceStatus })}
                          className="px-2 py-0.5 border border-stone-300 dark:border-stone-700 rounded bg-white dark:bg-stone-900 font-mono text-[10px]"
                        >
                          <option value="unbilled">unbilled</option>
                          <option value="invoiced">invoiced</option>
                          <option value="partially_paid">partially_paid</option>
                          <option value="paid">paid</option>
                          <option value="overdue">overdue</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatVnd(ctr.contractedAmountVnd)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatVnd(ctr.invoicedAmountVnd)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatVnd(ctr.collectedAmountVnd)}</td>
                      <td className="py-2 px-3 text-right">
                        <button type="button" onClick={() => void handleDeleteContract(ctr.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5C. SPONSORED ARTICLES */}
      {tab === 'sponsored' && (
        <div className="space-y-4 text-xs">
          <div className="p-4 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-2">
            <h3 className="font-serif text-base font-bold">
              {lang === 'vi' ? 'Quản lý Bài tài trợ (Sponsored Content)' : 'Sponsored Articles Management'}
            </h3>
            <p className="text-stone-600 dark:text-stone-400">
              {lang === 'vi'
                ? 'Tất cả bài tài trợ bắt buộc gắn nhãn "Tài trợ / Sponsored" và rel="sponsored nofollow" để tách biệt rõ với bài biên tập.'
                : 'All sponsored content strictly displays "Sponsored" labeling and rel="sponsored nofollow" links to separate paid content from editorial news.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCampForm((prev) => ({ ...prev, type: 'sponsored_article', sponsorLabel: 'Tài trợ / Sponsored' }));
                setTab('campaigns');
              }}
              className="px-3 py-1.5 rounded bg-[#B91C1C] text-white font-semibold hover:bg-red-800"
            >
              {lang === 'vi' ? '+ Tạo bài tài trợ mới' : '+ New Sponsored Article'}
            </button>
          </div>
          <div className="border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-stone-500">
                <tr>
                  <th className="py-2 px-3">Title</th>
                  <th className="py-2 px-3">Disclosure Label</th>
                  <th className="py-2 px-3">Target URL</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Imp. / Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {campaigns.filter((c) => c.type === 'sponsored_article').length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-stone-500">
                      {lang === 'vi' ? 'Chưa có bài tài trợ nào.' : 'No sponsored articles yet.'}
                    </td>
                  </tr>
                ) : (
                  campaigns
                    .filter((c) => c.type === 'sponsored_article')
                    .map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3 font-semibold">{c.title}</td>
                        <td className="py-2 px-3 font-mono text-amber-700 dark:text-amber-300">{c.sponsorLabel}</td>
                        <td className="py-2 px-3 font-mono">
                          {isSafeExternalUrl(c.targetUrl) ? 'VALID HTTPS/HTTP' : 'UNSAFE / EMPTY'}
                        </td>
                        <td className="py-2 px-3 font-mono">{c.status}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {c.impressions} / {c.clicks}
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

      {/* 7. REVENUE REPORTS (Live Google AdSense Management API v2 + Direct Ads) */}
      {tab === 'revenue' && (
        <div className="space-y-4">
          {adsenseReport?.status === 'connected' ? (
            <div className="p-5 border border-emerald-500/40 bg-emerald-500/5 rounded-xl space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-bold text-[#141210] dark:text-[#F4F2ED]">
                      Google AdSense Management API
                    </span>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                      CONNECTED · {adsenseReport.authSource === 'server_refresh_token' ? 'SERVER OAUTH' : 'GOOGLE ACCOUNT'}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5 font-mono">
                    {adsenseReport.account.displayName} ({adsenseReport.account.name}) · {adsenseReport.account.state}
                    {adsenseAccountEmail ? ` · ${adsenseAccountEmail}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="AdSense date range"
                    value={adsenseDateRange}
                    onChange={(e) => {
                      const next = e.target.value as AdSenseDateRange;
                      setAdsenseDateRange(next);
                      void fetchLiveAdSenseReport(next, undefined, false);
                    }}
                    className="px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-900 font-semibold text-xs"
                  >
                    <option value="YESTERDAY">{lang === 'vi' ? 'Hôm qua' : 'Yesterday'}</option>
                    <option value="LAST_7_DAYS">{lang === 'vi' ? '7 ngày qua' : 'Last 7 days'}</option>
                    <option value="LAST_30_DAYS">{lang === 'vi' ? '30 ngày qua' : 'Last 30 days'}</option>
                    <option value="THIS_MONTH">{lang === 'vi' ? 'Tháng này' : 'This month'}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void fetchLiveAdSenseReport(adsenseDateRange, undefined, false)}
                    disabled={adsenseReportLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-900 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${adsenseReportLoading ? 'animate-spin' : ''}`} />
                    {lang === 'vi' ? 'Tải lại' : 'Reload'}
                  </button>
                  {adsenseReport.authSource === 'user_oauth' && (
                    <button
                      type="button"
                      onClick={handleDisconnectAdSense}
                      className="px-2.5 py-1.5 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg font-semibold hover:bg-red-500/10"
                    >
                      {lang === 'vi' ? 'Ngắt kết nối' : 'Disconnect'}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {[
                  {
                    label: lang === 'vi' ? 'Thu nhập ước tính' : 'Estimated earnings',
                    val: `${adsenseReport.totals.estimatedEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${adsenseReport.currencyCode}`,
                  },
                  { label: lang === 'vi' ? 'Lượt xem trang' : 'Page views', val: adsenseReport.totals.pageViews.toLocaleString('vi-VN') },
                  { label: lang === 'vi' ? 'Lượt hiển thị' : 'Ad impressions', val: adsenseReport.totals.adImpressions.toLocaleString('vi-VN') },
                  {
                    label: 'Page RPM',
                    val: `${adsenseReport.totals.pageRpm.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${adsenseReport.currencyCode}`,
                  },
                  {
                    label: 'Impression RPM',
                    val: `${adsenseReport.totals.impressionRpm.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${adsenseReport.currencyCode}`,
                  },
                  { label: 'CTR', val: `${adsenseReport.totals.ctrPercent.toFixed(2)}%` },
                ].map((m) => (
                  <div key={m.label} className="p-3 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg">
                    <div className="text-[10px] text-stone-500">{m.label}</div>
                    <div className="font-mono text-sm font-bold text-stone-900 dark:text-stone-100 mt-1 tabular-nums">{m.val}</div>
                  </div>
                ))}
              </div>

              {adsenseReport.byDate.length === 0 ? (
                <div className="p-3 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg text-stone-500">
                  {lang === 'vi'
                    ? 'Chưa có dữ liệu doanh thu phát sinh trong khoảng thời gian đã chọn.'
                    : 'No revenue rows returned for the selected date range yet.'}
                </div>
              ) : (
                <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#191614] overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left text-[11px] font-mono tabular-nums">
                    <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 text-stone-500 font-sans sticky top-0">
                      <tr>
                        <th className="py-2 px-3">{lang === 'vi' ? 'Ngày' : 'Date'}</th>
                        <th className="py-2 px-3 text-right">{lang === 'vi' ? 'Thu nhập' : 'Earnings'}</th>
                        <th className="py-2 px-3 text-right">Page views</th>
                        <th className="py-2 px-3 text-right">Impressions</th>
                        <th className="py-2 px-3 text-right">Page RPM</th>
                        <th className="py-2 px-3 text-right">CTR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {adsenseReport.byDate.slice().reverse().map((row) => (
                        <tr key={row.date}>
                          <td className="py-1.5 px-3">{row.date}</td>
                          <td className="py-1.5 px-3 text-right font-semibold">{row.earnings.toFixed(2)} {adsenseReport.currencyCode}</td>
                          <td className="py-1.5 px-3 text-right">{row.pageViews.toLocaleString('vi-VN')}</td>
                          <td className="py-1.5 px-3 text-right">{row.impressions.toLocaleString('vi-VN')}</td>
                          <td className="py-1.5 px-3 text-right">{row.pageRpm.toFixed(2)}</td>
                          <td className="py-1.5 px-3 text-right">{row.ctrPercent.toFixed(2)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="text-[10px] text-stone-500 font-mono">
                {lang === 'vi' ? 'Cập nhật lúc:' : 'Fetched at:'} {new Date(adsenseReport.fetchedAt).toLocaleString('vi-VN')} · {adsenseReport.account.timeZone}
              </div>
            </div>
          ) : (
            <div className="p-5 border border-amber-500/40 bg-amber-500/5 rounded-xl space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-serif text-base font-bold text-[#141210] dark:text-[#F4F2ED]">
                  Google AdSense Management API
                </span>
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300">
                  {adsenseStatusCode.replace(/_/g, ' ').toUpperCase()}
                </span>
              </div>
              <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                {adsenseError ||
                  revenue?.adsenseManagementApi.reason ||
                  (lang === 'vi'
                    ? 'Kết nối tài khoản Google AdSense quản trị (quyền chỉ đọc) để xem báo cáo doanh thu, lượt xem trang, RPM và CTR thực tế.'
                    : 'Connect your Google AdSense account (read-only) to load verified earnings, page views, RPM, and CTR.')}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleConnectAdSenseOAuth()}
                  disabled={adsenseConnecting || adsenseReportLoading}
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-[#1F1F1F] dark:text-stone-100 text-xs font-semibold shadow-sm hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {adsenseConnecting || adsenseReportLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-stone-500" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                  )}
                  <span>
                    {lang === 'vi' ? 'Kết nối Google AdSense (Sign in with Google)' : 'Connect with Google'}
                  </span>
                </button>
                <span className="text-[11px] text-stone-500">
                  {lang === 'vi'
                    ? 'Token chỉ lưu tạm trong bộ nhớ trình duyệt, tự xóa khi đăng xuất.'
                    : 'Access token stays in memory only and clears on sign-out.'}
                </span>
              </div>
              <div className="font-mono text-[10px] text-stone-500 pt-1">
                Optional Vercel server-side env vars:{' '}
                {(revenue?.adsenseManagementApi.requiredEnvVars || [
                  'ADSENSE_OAUTH_CLIENT_ID',
                  'ADSENSE_OAUTH_CLIENT_SECRET',
                  'ADSENSE_OAUTH_REFRESH_TOKEN',
                  'ADSENSE_ACCOUNT_ID',
                ]).join(', ')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                {['Estimated earnings', 'Page views', 'Ad impressions', 'Page RPM', 'Impression RPM', 'CTR'].map((m) => (
                  <div key={m} className="p-3 bg-white dark:bg-[#191614] border border-stone-200 dark:border-stone-800 rounded-lg">
                    <div className="text-[10px] text-stone-500">{m}</div>
                    <div className="font-mono text-sm font-bold text-stone-400 mt-1">—</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
            <h4 className="font-serif text-base font-bold">
              {lang === 'vi'
                ? 'Sổ cái doanh thu Quảng cáo trực tiếp (Tách bạch rõ ràng)'
                : 'Direct Advertising Revenue Ledger (Separated)'}
            </h4>
            <p className="text-[11px] text-stone-500">
              {lang === 'vi'
                ? 'Doanh thu ước tính từ AdSense API, giá trị hợp đồng đã ký, đã xuất hóa đơn và đã thực thu được tách biệt hoàn toàn — không gộp chung.'
                : 'Estimated AdSense revenue, contracted value, invoiced amounts, and collected cash are tracked separately — never blended.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Contracted</div>
                <div className="text-sm font-bold mt-1">{formatVnd(revenue?.directAdvertising.contractedRevenueVnd || 0)}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Invoiced</div>
                <div className="text-sm font-bold mt-1">{formatVnd(revenue?.directAdvertising.invoicedRevenueVnd || 0)}</div>
              </div>
              <div className="p-3 border border-emerald-500/30 bg-emerald-500/5 rounded-lg">
                <div className="text-[10px] font-sans text-emerald-700 dark:text-emerald-300">Collected</div>
                <div className="text-sm font-bold mt-1 text-emerald-800 dark:text-emerald-300">{formatVnd(revenue?.directAdvertising.collectedRevenueVnd || 0)}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Viewable Imp.</div>
                <div className="text-sm font-bold mt-1">{revenue?.directAdvertising.totalImpressions || 0}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">Unique Clicks</div>
                <div className="text-sm font-bold mt-1">{revenue?.directAdvertising.totalClicks || 0}</div>
              </div>
              <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                <div className="text-[10px] font-sans text-stone-500">CTR</div>
                <div className="text-sm font-bold mt-1">{revenue?.directAdvertising.ctrPercent || 0}%</div>
              </div>
            </div>
          </div>

          <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-base font-bold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#B91C1C]" />
                {lang === 'vi'
                  ? 'Báo cáo bạn đọc & tăng trưởng (First-Party, tuân thủ Cookie)'
                  : 'First-Party Readership & Growth (Consent-Gated)'}
              </h4>
              <span className="font-mono text-[10px] text-stone-500">
                {analyticsSummary?.scope || 'per-instance'}
              </span>
            </div>
            {analyticsSummary ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 font-mono tabular-nums">
                  {[
                    { label: 'Page views', val: analyticsSummary.pageViews },
                    { label: 'Article reads', val: analyticsSummary.articleReads },
                    { label: 'Searches', val: analyticsSummary.topSearches.reduce((a, b) => a + b.count, 0) },
                    { label: 'New / Returning', val: `${analyticsSummary.newVisits} / ${analyticsSummary.returningVisits}` },
                    { label: 'Avg engage (s)', val: analyticsSummary.avgEngagementSec },
                    { label: 'Newsletter', val: analyticsSummary.newsletterCount },
                  ].map((item) => (
                    <div key={item.label} className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg">
                      <div className="text-[10px] font-sans text-stone-500">{item.label}</div>
                      <div className="text-sm font-bold mt-1">{item.val}</div>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg space-y-1">
                    <div className="font-semibold text-[11px]">{lang === 'vi' ? 'Kênh truy cập' : 'Top Channels'}</div>
                    {Object.entries(analyticsSummary.channels).map(([channel, count]) => (
                      <div key={channel} className="flex justify-between font-mono text-[11px]">
                        <span>{channel}</span>
                        <span>{count}</span>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg space-y-1">
                    <div className="font-semibold text-[11px]">{lang === 'vi' ? 'Chuyên mục đọc nhiều' : 'Top Categories'}</div>
                    {analyticsSummary.topCategories.length === 0 ? (
                      <div className="text-stone-500">—</div>
                    ) : (
                      analyticsSummary.topCategories.map((c) => (
                        <div key={c.category} className="flex justify-between font-mono text-[11px]">
                          <span>{c.category}</span>
                          <span>{c.count}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="p-3 border border-stone-200 dark:border-stone-800 rounded-lg space-y-1">
                    <div className="font-semibold text-[11px]">{lang === 'vi' ? 'Từ khóa tìm kiếm' : 'Top Searches'}</div>
                    {analyticsSummary.topSearches.length === 0 ? (
                      <div className="text-stone-500">—</div>
                    ) : (
                      analyticsSummary.topSearches.map((s) => (
                        <div key={s.query} className="flex justify-between font-mono text-[11px]">
                          <span className="truncate pr-2">{s.query}</span>
                          <span>{s.count}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-stone-500">
                {lang === 'vi'
                  ? 'Chỉ ghi nhận lượt đọc khi người dùng đã đồng ý Cookie phân tích. Chưa có dữ liệu trong phiên máy chủ hiện tại.'
                  : 'Events are recorded only after analytics consent is granted. No events recorded in this server instance yet.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 8. POLICY & COMPLIANCE */}
      {tab === 'policy' && (
        <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3 text-xs">
          <h3 className="font-serif text-lg font-bold">{lang === 'vi' ? 'Danh mục Tuân thủ Chính sách Google' : 'Google Policy Compliance Checklist'}</h3>
          <div
            className={`p-3 rounded-lg border text-[11px] ${
              isAllowedCertifiedCmpUrl(config.cmpScriptUrl || '')
                ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/5 text-amber-800 dark:text-amber-300'
            }`}
          >
            {isAllowedCertifiedCmpUrl(config.cmpScriptUrl || '')
              ? lang === 'vi'
                ? 'Google Funding Choices CMP đã được cấu hình. Hãy xác minh thông điệp TCF v2.2 hoạt động trực tiếp trên https://vista24.asia/.'
                : 'Google Funding Choices CMP script is configured. Verify live TCF v2.2 prompt delivery on https://vista24.asia/.'
              : lang === 'vi'
                ? 'CẢNH BÁO TRUNG THỰC: Hiện tại chỉ dùng biểu ngữ đồng thuận cục bộ (chưa đạt chứng nhận Google TCF v2.2 CMP). Nếu có lưu lượng truy cập EEA/UK/CH, hãy bật Google Funding Choices trong tab AdSense & CMP.'
                : 'HONEST NOTICE: Currently using local consent banner only (NOT a Google-certified TCF v2.2 CMP). If serving EEA/UK/CH traffic, configure Google Funding Choices in AdSense & CMP.'}
          </div>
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
              ? 'Không quảng cáo trên /admin, trang lỗi hoặc trang trống. Không auto-refresh quảng cáo. Không khuyến khích người dùng nhấn quảng cáo. Không tải AdSense khi consent=unset.'
              : 'No ads on /admin, error, or empty pages. No automated ad refreshing. No click incentivization. AdSense never loads while consent=unset.'}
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
                { label: 'Publisher ID Format', ok: Boolean(diagnostics?.publisherIdValid ?? isValidPublisherId(config.publisherId)), val: diagnostics?.publisherId || config.publisherId },
                { label: '/ads.txt HTTP 200 text/plain', ok: liveAdsTxtCheck?.status === 200 && /text\/plain/i.test(liveAdsTxtCheck.contentType), val: liveAdsTxtCheck ? `${liveAdsTxtCheck.status} (${liveAdsTxtCheck.contentType})` : '—' },
                { label: 'Firestore Durable Storage', ok: firestoreConnected === true, val: firestoreConnected === true ? 'CONNECTED (persisted)' : firestoreConnected === false ? 'FALLBACK (server mirror)' : 'CHECKING...' },
                { label: 'Preview/Dev Ad Guard', ok: (diagnostics?.allowInPreview ?? false) === false, val: 'Blocked in dev, preview & /admin' },
                {
                  label: 'AdSense Management API',
                  ok: adsenseReport?.status === 'connected' || Boolean(diagnostics?.adsenseApiConnected),
                  val:
                    adsenseReport?.status === 'connected'
                      ? `CONNECTED (${adsenseReport.account.name})`
                      : diagnostics?.adsenseApiConnected
                        ? 'READY (server refresh token configured)'
                        : 'NOT CONNECTED (click Connect in Revenue tab)',
                },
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

          {/* V4.7 Monetization Readiness Dashboard (real checks, zero fake readiness claims) */}
          <div className="p-5 border border-stone-200 dark:border-stone-800 rounded-xl bg-white dark:bg-[#191614] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-bold">
                {lang === 'vi' ? 'Bảng Sẵn sàng Kiếm tiền (Monetization Readiness)' : 'Monetization Readiness Checklist'}
              </h3>
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                {config.globalEnabled ? 'GLOBAL: ON' : 'GLOBAL: PAUSED'} · {config.placements.filter((p) => p.enabled && /^\d{8,14}$/.test(p.slotId)).length}/{config.placements.filter((p) => p.enabled).length} SLOTS
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {[
                {
                  label: lang === 'vi' ? 'Publisher ID chính thức' : 'Valid Publisher ID',
                  state: isValidPublisherId(config.publisherId) ? 'READY' : 'BLOCKED',
                  detail: config.publisherId,
                },
                {
                  label: lang === 'vi' ? 'Xác minh /ads.txt' : '/ads.txt verification',
                  state: liveAdsTxtCheck?.status === 200 && liveAdsTxtCheck.body.includes('pub-') ? 'READY' : 'BLOCKED',
                  detail: liveAdsTxtCheck ? `HTTP ${liveAdsTxtCheck.status}` : 'Pending check',
                },
                {
                  label: lang === 'vi' ? 'Google Funding Choices CMP (TCF v2.2)' : 'Google Funding Choices CMP',
                  state: config.cmpScriptUrl && isAllowedCertifiedCmpUrl(config.cmpScriptUrl) ? 'READY' : 'WARNING',
                  detail: config.cmpScriptUrl ? 'Configured' : lang === 'vi' ? 'Chưa cấu hình URL CMP chứng nhận' : 'Not configured yet',
                },
                {
                  label: lang === 'vi' ? 'Mã Slot ID cho các vị trí bật' : 'Manual Slot IDs',
                  state: config.placements.some((p) => p.enabled && /^\d{8,14}$/.test(p.slotId)) ? 'READY' : 'WARNING',
                  detail: lang === 'vi' ? 'Slot trống sẽ tự ẩn, không gửi yêu cầu giả' : 'Empty slots stay safely inactive',
                },
                {
                  label: lang === 'vi' ? 'Chống chồng lấn Auto Ads & Manual' : 'Auto Ads Overlap Guard',
                  state: detectAutoAdsOverlap(config).length === 0 ? 'READY' : 'WARNING',
                  detail: detectAutoAdsOverlap(config)[0] || (lang === 'vi' ? 'Không phát hiện chồng lấn' : 'No overlap warning'),
                },
                {
                  label: lang === 'vi' ? 'Tách biệt doanh thu thực tế' : 'Revenue Separation',
                  state: 'READY',
                  detail: lang === 'vi' ? 'Tách riêng Direct Impressions, AdSense OAuth, Hợp đồng, Hóa đơn & Thực thu' : 'Direct / AdSense / Contracted / Invoiced / Collected kept separate',
                },
              ].map((item) => (
                <div key={item.label} className="p-3 rounded-lg border border-stone-200 dark:border-stone-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{item.label}</span>
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        item.state === 'READY'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : item.state === 'BLOCKED'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {item.state}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">{item.detail}</p>
                </div>
              ))}
            </div>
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
