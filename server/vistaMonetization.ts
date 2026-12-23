import {
  DEFAULT_AD_PLACEMENTS,
  DEFAULT_PUBLISHER_ID,
  GOOGLE_ADSENSE_CERT_ID,
  detectAutoAdsOverlap,
  isAllowedCertifiedCmpUrl,
  isSafeExternalUrl,
  isValidPublisherId,
  isWithinSchedule,
  toAdsTxtPublisherNumber,
  type AdPlacementConfig,
  type AdPlacementId,
  type AdsTxtPartner,
  type DirectAdCampaign,
  type DirectAdContract,
  type DirectAdvertiser,
  type MonetizationAuditEntry,
  type MonetizationConfig,
  type RevenueApiStatus,
} from '../src/lib/monetization.js';
import { hasServerAdSenseOAuthEnv } from './vistaAdSenseApi.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 Monetization & AdSense Server Store (Zero Fake Metrics / No Secrets)*/
/* -------------------------------------------------------------------------- */

function getConfiguredPublisherId(): string {
  const envVal = (process.env.ADSENSE_CLIENT_ID || process.env.VITE_ADSENSE_CLIENT_ID || '').trim();
  if (isValidPublisherId(envVal)) return envVal;
  return DEFAULT_PUBLISHER_ID;
}

function createInitialConfig(): MonetizationConfig {
  return {
    globalEnabled: true,
    publisherId: getConfiguredPublisherId(),
    autoAdsEnabled: true,
    testMode: process.env.NODE_ENV !== 'production',
    allowInPreview: false,
    inFeedFrequency: 4,
    cmpEnabled: true,
    disabledCategories: [],
    disabledDevices: [],
    placements: DEFAULT_AD_PLACEMENTS.map((p) => ({ ...p, pageExclusions: [...p.pageExclusions] })),
    adsTxtPartners: [],
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  };
}

let configState: MonetizationConfig = createInitialConfig();
let advertisers: DirectAdvertiser[] = [];
let campaigns: DirectAdCampaign[] = [];
let contracts: DirectAdContract[] = [];
let auditLog: MonetizationAuditEntry[] = [];
const recentTrackEvents = new Map<string, number>();

const MAX_AUDIT = 200;
const MAX_TRACK_KEYS = 5000;
const IMPRESSION_DEDUP_MS = 30 * 60 * 1000;
const CLICK_DEDUP_MS = 5 * 60 * 1000;
const BOT_UA_RE =
  /\b(bot|crawl|spider|slurp|mediapartners|facebookexternalhit|bingpreview|lighthouse|headlesschrome|puppeteer|playwright|curl|wget|python-requests|go-http-client|axios|node-fetch|postman|uptime|monitor)\b/i;

export function isBotUserAgent(userAgent?: string | null): boolean {
  const ua = String(userAgent || '').trim();
  if (!ua || ua.length < 12) return true;
  return BOT_UA_RE.test(ua);
}

function recordAudit(actor: string, action: string, detail: string) {
  auditLog.unshift({
    id: `mon-aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actor,
    action,
    detail: detail.slice(0, 300),
    timestamp: new Date().toISOString(),
  });
  if (auditLog.length > MAX_AUDIT) auditLog.length = MAX_AUDIT;
}

export function getMonetizationConfig(): MonetizationConfig {
  return configState;
}

export function generateAdsTxtContent(): string {
  const lines: string[] = [];
  const pubNum = toAdsTxtPublisherNumber(configState.publisherId || getConfiguredPublisherId());
  if (pubNum && pubNum !== 'pub-0000000000000000') {
    lines.push(`google.com, ${pubNum}, DIRECT, ${GOOGLE_ADSENSE_CERT_ID}`);
  }
  for (const partner of configState.adsTxtPartners) {
    if (!partner.enabled) continue;
    const domain = String(partner.domain || '').trim().toLowerCase();
    const pid = String(partner.publisherId || '').trim();
    if (!domain || !pid || /[\r\n,]/.test(domain) || /[\r\n,]/.test(pid)) continue;
    const rel = partner.relationship === 'RESELLER' ? 'RESELLER' : 'DIRECT';
    const cert = String(partner.certAuthorityId || '').trim().replace(/[\r\n,]/g, '');
    lines.push(cert ? `${domain}, ${pid}, ${rel}, ${cert}` : `${domain}, ${pid}, ${rel}`);
  }
  if (lines.length === 0) {
    return '# VISTA24 ads.txt — No verified publisher ID configured yet.\n';
  }
  return `${lines.join('\n')}\n`;
}

export function updateMonetizationSettings(
  patch: Partial<MonetizationConfig>,
  actor: string,
): { ok: boolean; error?: string; config?: MonetizationConfig } {
  const nextPublisher =
    patch.publisherId !== undefined ? String(patch.publisherId).trim() : configState.publisherId;
  if (nextPublisher && !isValidPublisherId(nextPublisher)) {
    return {
      ok: false,
      error: 'Invalid Publisher ID format. Expected ca-pub-XXXXXXXXXXXXXXXX (16 digits).',
    };
  }

  const nextFreq =
    patch.inFeedFrequency !== undefined
      ? Math.max(2, Math.min(20, Math.round(Number(patch.inFeedFrequency) || 4)))
      : configState.inFeedFrequency;

  const nextPartners: AdsTxtPartner[] = Array.isArray(patch.adsTxtPartners)
    ? patch.adsTxtPartners
        .slice(0, 40)
        .map((pt): AdsTxtPartner => ({
          id: String(pt.id || `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 64),
          domain: String(pt.domain || '').trim().toLowerCase().slice(0, 120),
          publisherId: String(pt.publisherId || '').trim().slice(0, 80),
          relationship: pt.relationship === 'RESELLER' ? 'RESELLER' : 'DIRECT',
          certAuthorityId: String(pt.certAuthorityId || '').trim().slice(0, 64),
          enabled: Boolean(pt.enabled),
        }))
        .filter((pt) => pt.domain && pt.publisherId && !/[\r\n,]/.test(pt.domain) && !/[\r\n,]/.test(pt.publisherId))
    : configState.adsTxtPartners;

  const nextCmpScriptUrl =
    patch.cmpScriptUrl !== undefined
      ? String(patch.cmpScriptUrl || '').trim()
      : configState.cmpScriptUrl || '';
  if (nextCmpScriptUrl && !isAllowedCertifiedCmpUrl(nextCmpScriptUrl)) {
    return {
      ok: false,
      error: 'Certified CMP script URL must use https://fundingchoicesmessages.google.com/.',
    };
  }

  configState = {
    ...configState,
    globalEnabled: patch.globalEnabled !== undefined ? Boolean(patch.globalEnabled) : configState.globalEnabled,
    publisherId: nextPublisher,
    autoAdsEnabled: patch.autoAdsEnabled !== undefined ? Boolean(patch.autoAdsEnabled) : configState.autoAdsEnabled,
    testMode: patch.testMode !== undefined ? Boolean(patch.testMode) : configState.testMode,
    allowInPreview: false,
    inFeedFrequency: nextFreq,
    cmpEnabled: patch.cmpEnabled !== undefined ? Boolean(patch.cmpEnabled) : configState.cmpEnabled,
    cmpScriptUrl: nextCmpScriptUrl,
    disabledCategories: Array.isArray(patch.disabledCategories)
      ? Array.from(new Set(patch.disabledCategories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean)))
      : configState.disabledCategories,
    disabledDevices: Array.isArray(patch.disabledDevices)
      ? Array.from(
          new Set(
            patch.disabledDevices.filter(
              (d): d is 'desktop' | 'mobile' | 'tablet' => d === 'desktop' || d === 'mobile' || d === 'tablet',
            ),
          ),
        )
      : configState.disabledDevices,
    adsTxtPartners: nextPartners,
    updatedAt: new Date().toISOString(),
    updatedBy: actor,
  };

  recordAudit(
    actor,
    'UPDATE_SETTINGS',
    `global=${configState.globalEnabled}, autoAds=${configState.autoAdsEnabled}, testMode=${configState.testMode}, pub=${configState.publisherId}`,
  );
  return { ok: true, config: configState };
}

export function upsertPlacement(
  input: Partial<AdPlacementConfig> & { id: AdPlacementId },
  actor: string,
): { ok: boolean; error?: string; placement?: AdPlacementConfig } {
  const idx = configState.placements.findIndex((p) => p.id === input.id);
  if (idx === -1) return { ok: false, error: `Unknown placement ID: ${input.id}` };

  const cur = configState.placements[idx];
  const slotId = input.slotId !== undefined ? String(input.slotId).trim() : cur.slotId;
  if (slotId && !/^\d{8,14}$/.test(slotId)) {
    return { ok: false, error: 'Ad Slot ID must be 8–14 numeric digits (or empty).' };
  }

  const updated: AdPlacementConfig = {
    ...cur,
    slotId,
    provider:
      input.provider === 'adsense' || input.provider === 'direct' || input.provider === 'hybrid'
        ? input.provider
        : cur.provider,
    responsiveSize: String(input.responsiveSize ?? cur.responsiveSize).slice(0, 60),
    minHeightPx: Math.max(50, Math.min(600, Math.round(Number(input.minHeightPx ?? cur.minHeightPx) || 92))),
    deviceTarget:
      input.deviceTarget === 'all' ||
      input.deviceTarget === 'desktop' ||
      input.deviceTarget === 'mobile' ||
      input.deviceTarget === 'tablet'
        ? input.deviceTarget
        : cur.deviceTarget,
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : cur.enabled,
    pageExclusions: Array.isArray(input.pageExclusions)
      ? input.pageExclusions.map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 20)
      : cur.pageExclusions,
    priority: Math.max(1, Math.min(999, Math.round(Number(input.priority ?? cur.priority) || 50))),
    startDate: String(input.startDate ?? cur.startDate).slice(0, 20),
    endDate: String(input.endDate ?? cur.endDate).slice(0, 20),
  };

  configState.placements[idx] = updated;
  configState.updatedAt = new Date().toISOString();
  configState.updatedBy = actor;
  recordAudit(actor, 'UPDATE_PLACEMENT', `${updated.id}: enabled=${updated.enabled}, provider=${updated.provider}, slot=${updated.slotId || 'empty'}`);
  return { ok: true, placement: updated };
}

export function listAdvertisers(): DirectAdvertiser[] {
  return advertisers;
}

export function upsertAdvertiser(
  input: Partial<DirectAdvertiser>,
  actor: string,
): { ok: boolean; error?: string; advertiser?: DirectAdvertiser } {
  const name = String(input.name || '').trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: 'Advertiser name is required.' };
  const now = new Date().toISOString();
  const id = input.id ? String(input.id).slice(0, 64) : `adv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = advertisers.findIndex((a) => a.id === id);

  const safeWebsite = String(input.website || '').trim().slice(0, 240);
  const record: DirectAdvertiser = {
    id,
    name,
    contactName: String(input.contactName || '').trim().slice(0, 100),
    contactEmail: String(input.contactEmail || '').trim().slice(0, 160),
    website: safeWebsite && /^https?:\/\//i.test(safeWebsite) ? safeWebsite : '',
    contractValueVnd: Math.max(0, Math.round(Number(input.contractValueVnd) || 0)),
    contractStart: String(input.contractStart || '').slice(0, 20),
    contractEnd: String(input.contractEnd || '').slice(0, 20),
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: idx >= 0 ? advertisers[idx].createdAt : now,
    updatedAt: now,
  };

  if (idx >= 0) advertisers[idx] = record;
  else advertisers.unshift(record);
  recordAudit(actor, idx >= 0 ? 'UPDATE_ADVERTISER' : 'CREATE_ADVERTISER', `${record.name} (${record.contractValueVnd} VND)`);
  return { ok: true, advertiser: record };
}

export function deleteAdvertiser(id: string, actor: string): boolean {
  const before = advertisers.length;
  advertisers = advertisers.filter((a) => a.id !== id);
  if (advertisers.length < before) {
    recordAudit(actor, 'DELETE_ADVERTISER', id);
    return true;
  }
  return false;
}

export function listCampaigns(): DirectAdCampaign[] {
  return campaigns;
}

export function upsertCampaign(
  input: Partial<DirectAdCampaign>,
  actor: string,
): { ok: boolean; error?: string; campaign?: DirectAdCampaign } {
  const title = String(input.title || '').trim().slice(0, 140);
  if (title.length < 3) return { ok: false, error: 'Campaign title is required.' };
  const targetUrl = String(input.targetUrl || '').trim().slice(0, 400);
  if (targetUrl && !isSafeExternalUrl(targetUrl)) {
    return { ok: false, error: 'Target URL must be a valid public http(s) URL (no javascript:/private IPs).' };
  }
  const imageUrl = String(input.imageUrl || '').trim().slice(0, 400);
  if (imageUrl && !isSafeExternalUrl(imageUrl)) {
    return { ok: false, error: 'Image URL must be a valid public http(s) URL.' };
  }

  const validPlacement = configState.placements.some((p) => p.id === input.placementId);
  const placementId: AdPlacementId = validPlacement ? (input.placementId as AdPlacementId) : 'homepage_top';
  const adv = advertisers.find((a) => a.id === input.advertiserId);
  const now = new Date().toISOString();
  const id = input.id ? String(input.id).slice(0, 64) : `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = campaigns.findIndex((c) => c.id === id);

  const record: DirectAdCampaign = {
    id,
    advertiserId: String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(adv?.name || input.advertiserName || 'Sponsor').slice(0, 120),
    title,
    type: input.type === 'sponsored_article' ? 'sponsored_article' : 'banner',
    status:
      input.status === 'active' || input.status === 'paused' || input.status === 'ended' || input.status === 'draft'
        ? input.status
        : 'draft',
    placementId,
    imageUrl,
    targetUrl,
    sponsorLabel: String(input.sponsorLabel || 'Tài trợ / Sponsored').trim().slice(0, 40),
    summary: String(input.summary || '').trim().slice(0, 300),
    categories: Array.isArray(input.categories)
      ? input.categories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : [],
    budgetVnd: Math.max(0, Math.round(Number(input.budgetVnd) || 0)),
    startDate: String(input.startDate || '').slice(0, 20),
    endDate: String(input.endDate || '').slice(0, 20),
    impressions: idx >= 0 ? campaigns[idx].impressions : 0,
    clicks: idx >= 0 ? campaigns[idx].clicks : 0,
    createdAt: idx >= 0 ? campaigns[idx].createdAt : now,
    updatedAt: now,
  };

  if (idx >= 0) campaigns[idx] = record;
  else campaigns.unshift(record);
  recordAudit(actor, idx >= 0 ? 'UPDATE_CAMPAIGN' : 'CREATE_CAMPAIGN', `${record.title} [${record.status}] @ ${record.placementId}`);
  return { ok: true, campaign: record };
}

export function deleteCampaign(id: string, actor: string): boolean {
  const before = campaigns.length;
  campaigns = campaigns.filter((c) => c.id !== id);
  if (campaigns.length < before) {
    recordAudit(actor, 'DELETE_CAMPAIGN', id);
    return true;
  }
  return false;
}

export function listContracts(): DirectAdContract[] {
  return contracts;
}

export function upsertContract(
  input: Partial<DirectAdContract>,
  actor: string,
): { ok: boolean; error?: string; contract?: DirectAdContract } {
  const title = String(input.title || '').trim().slice(0, 140);
  if (title.length < 3) return { ok: false, error: 'Contract title is required.' };
  const adv = advertisers.find((a) => a.id === input.advertiserId);
  const now = new Date().toISOString();
  const id = input.id ? String(input.id).slice(0, 64) : `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idx = contracts.findIndex((c) => c.id === id);

  const contractedAmountVnd = Math.max(0, Math.min(100_000_000_000, Math.round(Number(input.contractedAmountVnd) || 0)));
  const invoicedAmountVnd = Math.max(0, Math.min(contractedAmountVnd || 100_000_000_000, Math.round(Number(input.invoicedAmountVnd) || 0)));
  const collectedAmountVnd = Math.max(0, Math.min(invoicedAmountVnd || contractedAmountVnd || 100_000_000_000, Math.round(Number(input.collectedAmountVnd) || 0)));

  const status: DirectAdContract['status'] =
    input.status === 'signed' ||
    input.status === 'active' ||
    input.status === 'completed' ||
    input.status === 'cancelled'
      ? input.status
      : 'draft';

  const invoiceStatus: DirectAdContract['invoiceStatus'] =
    input.invoiceStatus === 'invoiced' ||
    input.invoiceStatus === 'partially_paid' ||
    input.invoiceStatus === 'paid' ||
    input.invoiceStatus === 'overdue'
      ? input.invoiceStatus
      : 'unbilled';

  const record: DirectAdContract = {
    id,
    advertiserId: String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(adv?.name || input.advertiserName || 'Sponsor').slice(0, 120),
    contractNumber: String(input.contractNumber || `HD-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`).slice(0, 48),
    title,
    status,
    invoiceStatus,
    contractedAmountVnd,
    invoicedAmountVnd,
    collectedAmountVnd,
    startDate: String(input.startDate || '').slice(0, 20),
    endDate: String(input.endDate || '').slice(0, 20),
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: idx >= 0 ? contracts[idx].createdAt : now,
    updatedAt: now,
  };

  if (idx >= 0) contracts[idx] = record;
  else contracts.unshift(record);
  recordAudit(actor, idx >= 0 ? 'UPDATE_CONTRACT' : 'CREATE_CONTRACT', `${record.contractNumber} [${record.status}/${record.invoiceStatus}] ${record.contractedAmountVnd} VND`);
  return { ok: true, contract: record };
}

export function deleteContract(id: string, actor: string): boolean {
  const before = contracts.length;
  contracts = contracts.filter((c) => c.id !== id);
  if (contracts.length < before) {
    recordAudit(actor, 'DELETE_CONTRACT', id);
    return true;
  }
  return false;
}

export function recordDirectAdEvent(
  campaignId: string,
  event: 'impression' | 'click',
  meta?: { ip?: string; userAgent?: string; viewable?: boolean },
): { ok: boolean; status: 'recorded' | 'deduplicated' | 'filtered_bot' | 'not_viewable' | 'not_found' } {
  const camp = campaigns.find((c) => c.id === campaignId);
  if (!camp || camp.status !== 'active') return { ok: false, status: 'not_found' };
  if (!isWithinSchedule(camp.startDate, camp.endDate)) return { ok: false, status: 'not_found' };

  if (meta?.userAgent !== undefined && isBotUserAgent(meta.userAgent)) {
    return { ok: false, status: 'filtered_bot' };
  }
  if (event === 'impression' && meta?.viewable === false) {
    return { ok: false, status: 'not_viewable' };
  }

  const now = Date.now();
  const dedupWindow = event === 'impression' ? IMPRESSION_DEDUP_MS : CLICK_DEDUP_MS;
  if (meta?.ip) {
    const key = `${event}:${campaignId}:${meta.ip}`;
    const lastTs = recentTrackEvents.get(key);
    if (lastTs && now - lastTs < dedupWindow) {
      return { ok: true, status: 'deduplicated' };
    }
    if (recentTrackEvents.size >= MAX_TRACK_KEYS) {
      const oldest = recentTrackEvents.keys().next().value;
      if (oldest) recentTrackEvents.delete(oldest);
    }
    recentTrackEvents.set(key, now);
  }

  if (event === 'impression') camp.impressions += 1;
  else camp.clicks += 1;
  return { ok: true, status: 'recorded' };
}

export function getPublicMonetizationPayload() {
  const activeCampaigns = campaigns
    .filter((c) => c.status === 'active' && isWithinSchedule(c.startDate, c.endDate) && isSafeExternalUrl(c.targetUrl))
    .map((c) => ({
      id: c.id,
      advertiserName: c.advertiserName,
      title: c.title,
      type: c.type,
      placementId: c.placementId,
      imageUrl: isSafeExternalUrl(c.imageUrl) ? c.imageUrl : '',
      targetUrl: c.targetUrl,
      sponsorLabel: c.sponsorLabel,
      summary: c.summary,
      categories: c.categories,
      startDate: c.startDate,
      endDate: c.endDate,
    }));

  return {
    globalEnabled: configState.globalEnabled,
    publisherId: isValidPublisherId(configState.publisherId) ? configState.publisherId : '',
    autoAdsEnabled: configState.autoAdsEnabled,
    testMode: configState.testMode,
    inFeedFrequency: configState.inFeedFrequency,
    cmpEnabled: configState.cmpEnabled,
    cmpScriptUrl: isAllowedCertifiedCmpUrl(configState.cmpScriptUrl) ? configState.cmpScriptUrl : '',
    disabledCategories: configState.disabledCategories,
    disabledDevices: configState.disabledDevices,
    placements: configState.placements,
    activeCampaigns,
    updatedAt: configState.updatedAt,
  };
}

export function getRevenueSummary(): RevenueApiStatus {
  const hasOAuth = hasServerAdSenseOAuthEnv();
  const totalImpressions = campaigns.reduce((acc, c) => acc + c.impressions, 0);
  const totalClicks = campaigns.reduce((acc, c) => acc + c.clicks, 0);
  const totalBudgetVnd = campaigns.reduce((acc, c) => acc + c.budgetVnd, 0);
  const totalContractValueVnd = advertisers.reduce((acc, a) => acc + a.contractValueVnd, 0);
  const contractedRevenueVnd =
    contracts.length > 0
      ? contracts.filter((c) => c.status !== 'cancelled').reduce((acc, c) => acc + c.contractedAmountVnd, 0)
      : totalContractValueVnd;
  const invoicedRevenueVnd = contracts
    .filter((c) => c.status !== 'cancelled')
    .reduce((acc, c) => acc + c.invoicedAmountVnd, 0);
  const collectedRevenueVnd = contracts
    .filter((c) => c.status !== 'cancelled')
    .reduce((acc, c) => acc + c.collectedAmountVnd, 0);

  return {
    adsenseManagementApi: {
      status: 'not_connected',
      reason: hasOAuth
        ? 'Server-side AdSense OAuth credentials are configured. Query GET /api/monetization/adsense/report to verify account ownership and load live earnings, RPM, and CTR.'
        : 'Chưa kết nối tài khoản Google AdSense. Bấm "Kết nối Google AdSense" trong tab Doanh thu (quyền chỉ đọc) hoặc cấu hình OAuth server-side trên Vercel để xem số liệu thực tế.',
      requiredEnvVars: [
        'ADSENSE_OAUTH_CLIENT_ID',
        'ADSENSE_OAUTH_CLIENT_SECRET',
        'ADSENSE_OAUTH_REFRESH_TOKEN',
        'ADSENSE_ACCOUNT_ID',
      ],
      metrics: null,
    },
    directAdvertising: {
      advertiserCount: advertisers.length,
      campaignCount: campaigns.length,
      contractCount: contracts.length,
      activeCampaigns: campaigns.filter((c) => c.status === 'active' && isWithinSchedule(c.startDate, c.endDate)).length,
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
}

export function getMonetizationDiagnostics() {
  const adsTxt = generateAdsTxtContent();
  const pubValid = isValidPublisherId(configState.publisherId);
  const overlapWarnings = detectAutoAdsOverlap(configState);
  const activeCount = configState.placements.filter((p) => p.enabled).length;
  const activeWithSlot = configState.placements.filter((p) => p.enabled && /^\d{8,14}$/.test(p.slotId)).length;

  return {
    publisherId: configState.publisherId,
    publisherIdValid: pubValid,
    envPublisherConfigured: isValidPublisherId(process.env.ADSENSE_CLIENT_ID || process.env.VITE_ADSENSE_CLIENT_ID || ''),
    adsTxtPreview: adsTxt,
    adsTxtHasGoogleEntry: adsTxt.includes('google.com, pub-'),
    globalEnabled: configState.globalEnabled,
    autoAdsEnabled: configState.autoAdsEnabled,
    testMode: configState.testMode,
    allowInPreview: false,
    activePlacements: activeCount,
    activePlacementsWithSlotId: activeWithSlot,
    overlapWarnings,
    storageScope: 'firestore-primary (settings/monetization, adAdvertisers, adCampaigns, adAuditLogs) + per-instance server mirror',
    adsenseApiConnected: hasServerAdSenseOAuthEnv(),
    checkedAt: new Date().toISOString(),
  };
}

export function getMonetizationAuditLog(): MonetizationAuditEntry[] {
  return auditLog;
}

export interface ReadinessCheckItem {
  id: string;
  labelVi: string;
  labelEn: string;
  status: 'ready' | 'warning' | 'blocked';
  detail: string;
}

export function getMonetizationReadiness() {
  const diag = getMonetizationDiagnostics();
  const rev = getRevenueSummary();
  const checks: ReadinessCheckItem[] = [
    {
      id: 'publisher_id',
      labelVi: 'Mã Google AdSense Publisher ID',
      labelEn: 'Google AdSense Publisher ID',
      status: diag.publisherIdValid ? 'ready' : 'blocked',
      detail: diag.publisherIdValid ? `Configured: ${diag.publisherId}` : 'Invalid or missing ca-pub-XXXXXXXXXXXXXXXX',
    },
    {
      id: 'ads_txt',
      labelVi: 'Tệp /ads.txt hợp lệ',
      labelEn: 'Valid /ads.txt entry',
      status: diag.adsTxtHasGoogleEntry ? 'ready' : 'blocked',
      detail: diag.adsTxtHasGoogleEntry ? 'Contains authorized google.com DIRECT entry' : 'Missing google.com entry',
    },
    {
      id: 'global_switch',
      labelVi: 'Công tắc quảng cáo toàn hệ thống',
      labelEn: 'Global emergency ad switch',
      status: diag.globalEnabled ? 'ready' : 'blocked',
      detail: diag.globalEnabled ? 'Enabled (production host & consent gated)' : 'Emergency kill switch is PAUSED',
    },
    {
      id: 'slot_ids',
      labelVi: 'Mã Slot ID thực tế cho các vị trí bật',
      labelEn: 'Real Slot IDs for enabled units',
      status: diag.activePlacementsWithSlotId > 0 ? 'ready' : 'warning',
      detail: `${diag.activePlacementsWithSlotId}/${diag.activePlacements} active placement(s) have numeric Slot IDs configured (empty slots stay safely unfilled).`,
    },
    {
      id: 'cmp_script',
      labelVi: 'CMP được Google chứng nhận (Funding Choices)',
      labelEn: 'Google-certified CMP (Funding Choices)',
      status:
        configState.cmpScriptUrl && isAllowedCertifiedCmpUrl(configState.cmpScriptUrl) ? 'ready' : 'warning',
      detail:
        configState.cmpScriptUrl && isAllowedCertifiedCmpUrl(configState.cmpScriptUrl)
          ? 'Certified Google Funding Choices URL configured; TCF v2.2 listener active.'
          : 'No certified CMP script URL configured yet. Local banner is NOT an IAB TCF-certified CMP for EEA/UK.',
    },
    {
      id: 'auto_ads_overlap',
      labelVi: 'Kiểm tra chồng lấn Auto Ads & Manual Units',
      labelEn: 'Auto Ads vs Manual overlap guard',
      status: diag.overlapWarnings.length === 0 ? 'ready' : 'warning',
      detail: diag.overlapWarnings.length === 0 ? 'No overlap detected' : diag.overlapWarnings[0],
    },
    {
      id: 'adsense_oauth',
      labelVi: 'Kết nối báo cáo AdSense Management API',
      labelEn: 'AdSense Management API reporting',
      status: diag.adsenseApiConnected ? 'ready' : 'warning',
      detail: diag.adsenseApiConnected
        ? 'Server OAuth env configured'
        : 'Connect via Admin OAuth popup or configure server OAuth env vars to pull real AdSense revenue.',
    },
    {
      id: 'route_exclusions',
      labelVi: 'Loại trừ quảng cáo trên Admin/Auth/Policy/Error',
      labelEn: 'Ad exclusions on Admin/Auth/Policy/Error',
      status: 'ready',
      detail: 'Strict guard blocks AdSense scripts & live ad requests on /admin, /cms, /policies, /404, /error and preview hosts.',
    },
  ];

  const blockers = checks.filter((c) => c.status === 'blocked');
  const warnings = checks.filter((c) => c.status === 'warning');

  return {
    overallStatus: blockers.length > 0 ? 'blocked' : warnings.length > 0 ? 'partial' : 'ready',
    blockerCount: blockers.length,
    warningCount: warnings.length,
    checks,
    revenueBuckets: {
      directImpressions: rev.directAdvertising.totalImpressions,
      directClicks: rev.directAdvertising.totalClicks,
      estimatedAdSenseRevenueUsd: null as number | null,
      contractedRevenueVnd: rev.directAdvertising.contractedRevenueVnd,
      invoicedRevenueVnd: rev.directAdvertising.invoicedRevenueVnd,
      collectedCashVnd: rev.directAdvertising.collectedRevenueVnd,
    },
    checkedAt: new Date().toISOString(),
  };
}

export function resetMonetizationForTests() {
  configState = createInitialConfig();
  advertisers = [];
  campaigns = [];
  contracts = [];
  auditLog = [];
  recentTrackEvents.clear();
}
