import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_AD_PLACEMENTS,
  DEFAULT_PUBLISHER_ID,
  isAllowedCertifiedCmpUrl,
  isValidPublisherId,
  isWithinSchedule,
  type AdPlacementConfig,
  type AdPlacementId,
  type AdsTxtPartner,
  type ContractStatus,
  type DirectAdCampaign,
  type DirectAdContract,
  type DirectAdvertiser,
  type InvoiceStatus,
  type MonetizationAuditEntry,
  type MonetizationConfig,
} from './monetization';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DEVICES = new Set(['desktop', 'mobile', 'tablet']);
const VALID_PLACEMENTS = new Set<string>(DEFAULT_AD_PLACEMENTS.map((p) => p.id));

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

function makeSafeId(prefix: string): string {
  const raw = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, 64);
}

function sanitizePlacements(input: AdPlacementConfig[]): AdPlacementConfig[] {
  const map = new Map<AdPlacementId, AdPlacementConfig>();
  for (const def of DEFAULT_AD_PLACEMENTS) {
    map.set(def.id, { ...def, pageExclusions: [...def.pageExclusions] });
  }
  if (Array.isArray(input)) {
    for (const p of input.slice(0, 12)) {
      if (!p || !VALID_PLACEMENTS.has(p.id)) continue;
      const base = map.get(p.id)!;
      map.set(p.id, {
        ...base,
        slotId: String(p.slotId || '').trim().slice(0, 20),
        provider: p.provider === 'adsense' || p.provider === 'direct' || p.provider === 'hybrid' ? p.provider : base.provider,
        responsiveSize: String(p.responsiveSize || base.responsiveSize).slice(0, 60),
        minHeightPx: Math.max(50, Math.min(600, Math.round(Number(p.minHeightPx) || base.minHeightPx))),
        deviceTarget:
          p.deviceTarget === 'all' || p.deviceTarget === 'desktop' || p.deviceTarget === 'mobile' || p.deviceTarget === 'tablet'
            ? p.deviceTarget
            : base.deviceTarget,
        enabled: Boolean(p.enabled),
        pageExclusions: Array.isArray(p.pageExclusions)
          ? p.pageExclusions.map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 20)
          : base.pageExclusions,
        priority: Math.max(1, Math.min(999, Math.round(Number(p.priority) || base.priority))),
        startDate: String(p.startDate || '').slice(0, 20),
        endDate: String(p.endDate || '').slice(0, 20),
      });
    }
  }
  return Array.from(map.values());
}

function sanitizePartners(input: AdsTxtPartner[]): AdsTxtPartner[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 40)
    .map((pt): AdsTxtPartner => ({
      id: String(pt.id || makeSafeId('pt')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || makeSafeId('pt'),
      domain: String(pt.domain || '').trim().toLowerCase().slice(0, 120),
      publisherId: String(pt.publisherId || '').trim().slice(0, 80),
      relationship: pt.relationship === 'RESELLER' ? 'RESELLER' : 'DIRECT',
      certAuthorityId: String(pt.certAuthorityId || '').trim().slice(0, 64),
      enabled: Boolean(pt.enabled),
    }))
    .filter((pt) => pt.domain && pt.publisherId && !/[\r\n,]/.test(pt.domain) && !/[\r\n,]/.test(pt.publisherId));
}

export function normalizeMonetizationDoc(data: Record<string, unknown>): MonetizationConfig {
  const pubRaw = String(data.publisherId || '').trim();
  const disabledCategories = Array.isArray(data.disabledCategories)
    ? Array.from(new Set(data.disabledCategories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean))).slice(0, 20)
    : [];
  const disabledDevices = Array.isArray(data.disabledDevices)
    ? Array.from(
        new Set(
          data.disabledDevices.filter(
            (d): d is 'desktop' | 'mobile' | 'tablet' => typeof d === 'string' && VALID_DEVICES.has(d),
          ),
        ),
      ).slice(0, 3)
    : [];

  return {
    globalEnabled: data.globalEnabled !== false,
    publisherId: isValidPublisherId(pubRaw) ? pubRaw : DEFAULT_PUBLISHER_ID,
    autoAdsEnabled: data.autoAdsEnabled !== false,
    testMode: Boolean(data.testMode),
    allowInPreview: false,
    inFeedFrequency: Math.max(2, Math.min(20, Math.round(Number(data.inFeedFrequency) || 4))),
    cmpEnabled: data.cmpEnabled !== false,
    cmpScriptUrl: isAllowedCertifiedCmpUrl(String(data.cmpScriptUrl || '').trim())
      ? String(data.cmpScriptUrl || '').trim().slice(0, 300)
      : '',
    disabledCategories,
    disabledDevices,
    placements: sanitizePlacements((data.placements as AdPlacementConfig[]) || DEFAULT_AD_PLACEMENTS),
    adsTxtPartners: sanitizePartners((data.adsTxtPartners as AdsTxtPartner[]) || []),
    updatedAt: toIsoString(data.updatedAt),
    updatedBy: String(data.updatedBy || ''),
  };
}

export async function fetchMonetizationConfigFromFirestore(): Promise<MonetizationConfig | null> {
  const path = 'settings/monetization';
  try {
    const snap = await getDoc(doc(db, 'settings', 'monetization'));
    if (!snap.exists()) return null;
    return normalizeMonetizationDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMonetizationConfigToFirestore(
  config: MonetizationConfig,
  uid: string,
): Promise<void> {
  const path = 'settings/monetization';
  const payload = {
    globalEnabled: Boolean(config.globalEnabled),
    publisherId: String(config.publisherId || '').trim().slice(0, 40),
    autoAdsEnabled: Boolean(config.autoAdsEnabled),
    testMode: Boolean(config.testMode),
    allowInPreview: false as const,
    inFeedFrequency: Math.max(2, Math.min(20, Math.round(Number(config.inFeedFrequency) || 4))),
    cmpEnabled: Boolean(config.cmpEnabled),
    cmpScriptUrl: isAllowedCertifiedCmpUrl(String(config.cmpScriptUrl || '').trim())
      ? String(config.cmpScriptUrl || '').trim().slice(0, 300)
      : '',
    disabledCategories: Array.from(
      new Set((config.disabledCategories || []).map((c) => String(c).trim().slice(0, 40)).filter(Boolean)),
    ).slice(0, 20),
    disabledDevices: Array.from(
      new Set((config.disabledDevices || []).filter((d) => VALID_DEVICES.has(d))),
    ).slice(0, 3),
    placements: sanitizePlacements(config.placements),
    adsTxtPartners: sanitizePartners(config.adsTxtPartners),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'monetization'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdvertisersFromFirestore(): Promise<DirectAdvertiser[]> {
  const path = 'adAdvertisers';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        contactName: String(data.contactName || ''),
        contactEmail: String(data.contactEmail || ''),
        website: String(data.website || ''),
        contractValueVnd: Math.max(0, Math.round(Number(data.contractValueVnd) || 0)),
        contractStart: String(data.contractStart || ''),
        contractEnd: String(data.contractEnd || ''),
        notes: String(data.notes || ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAdvertiserInFirestore(
  input: Omit<DirectAdvertiser, 'id' | 'createdAt' | 'updatedAt'>,
  explicitId?: string,
): Promise<DirectAdvertiser> {
  const id = explicitId && SAFE_ID_RE.test(explicitId) ? explicitId : makeSafeId('adv');
  const path = `adAdvertisers/${id}`;
  const safeWebsite = String(input.website || '').trim().slice(0, 240);
  const payload = {
    id,
    name: String(input.name || '').trim().slice(0, 120),
    contactName: String(input.contactName || '').trim().slice(0, 100),
    contactEmail: String(input.contactEmail || '').trim().slice(0, 160),
    website: safeWebsite && /^https?:\/\//i.test(safeWebsite) ? safeWebsite : '',
    contractValueVnd: Math.max(0, Math.min(100000000000, Math.round(Number(input.contractValueVnd) || 0))),
    contractStart: String(input.contractStart || '').slice(0, 20),
    contractEnd: String(input.contractEnd || '').slice(0, 20),
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'adAdvertisers', id), payload);
    const nowIso = new Date().toISOString();
    return {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdvertiserFromFirestore(id: string): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `adAdvertisers/${id}`;
  try {
    await deleteDoc(doc(db, 'adAdvertisers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCampaignsFromFirestore(onlyActive = false): Promise<DirectAdCampaign[]> {
  const path = 'adCampaigns';
  try {
    const q = onlyActive
      ? query(collection(db, path), where('status', '==', 'active'), limit(50))
      : query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.status || 'draft');
      const status: DirectAdCampaign['status'] =
        rawStatus === 'active' || rawStatus === 'paused' || rawStatus === 'ended' ? rawStatus : 'draft';
      const rawPlacement = String(data.placementId || 'homepage_top');
      const placementId = (VALID_PLACEMENTS.has(rawPlacement) ? rawPlacement : 'homepage_top') as AdPlacementId;
      return {
        id: String(data.id || d.id),
        advertiserId: String(data.advertiserId || ''),
        advertiserName: String(data.advertiserName || 'Sponsor'),
        title: String(data.title || ''),
        type: data.type === 'sponsored_article' ? 'sponsored_article' : 'banner',
        status,
        placementId,
        imageUrl: String(data.imageUrl || ''),
        targetUrl: String(data.targetUrl || ''),
        sponsorLabel: String(data.sponsorLabel || 'Tài trợ / Sponsored'),
        summary: String(data.summary || ''),
        categories: Array.isArray(data.categories)
          ? data.categories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
          : [],
        budgetVnd: Math.max(0, Math.round(Number(data.budgetVnd) || 0)),
        startDate: String(data.startDate || ''),
        endDate: String(data.endDate || ''),
        impressions: Math.max(0, Math.round(Number(data.impressions) || 0)),
        clicks: Math.max(0, Math.round(Number(data.clicks) || 0)),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCampaignInFirestore(
  input: Omit<DirectAdCampaign, 'id' | 'impressions' | 'clicks' | 'createdAt' | 'updatedAt'>,
  explicitId?: string,
): Promise<DirectAdCampaign> {
  const id = explicitId && SAFE_ID_RE.test(explicitId) ? explicitId : makeSafeId('cmp');
  const path = `adCampaigns/${id}`;
  const placementId = (VALID_PLACEMENTS.has(input.placementId) ? input.placementId : 'homepage_top') as AdPlacementId;
  const targetUrl = String(input.targetUrl || '').trim().slice(0, 400);
  const imageUrl = String(input.imageUrl || '').trim().slice(0, 400);
  const payload = {
    id,
    advertiserId: String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(input.advertiserName || 'Sponsor').trim().slice(0, 120),
    title: String(input.title || '').trim().slice(0, 140),
    type: input.type === 'sponsored_article' ? ('sponsored_article' as const) : ('banner' as const),
    status:
      input.status === 'active' || input.status === 'paused' || input.status === 'ended'
        ? input.status
        : ('draft' as const),
    placementId,
    imageUrl: imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : '',
    targetUrl: targetUrl && /^https?:\/\//i.test(targetUrl) ? targetUrl : '',
    sponsorLabel: String(input.sponsorLabel || 'Tài trợ / Sponsored').trim().slice(0, 40),
    summary: String(input.summary || '').trim().slice(0, 300),
    categories: Array.isArray(input.categories)
      ? input.categories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : [],
    budgetVnd: Math.max(0, Math.min(100000000000, Math.round(Number(input.budgetVnd) || 0))),
    startDate: String(input.startDate || '').slice(0, 20),
    endDate: String(input.endDate || '').slice(0, 20),
    impressions: 0,
    clicks: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'adCampaigns', id), payload);
    const nowIso = new Date().toISOString();
    return {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampaignStatusInFirestore(
  id: string,
  status: DirectAdCampaign['status'],
): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `adCampaigns/${id}`;
  try {
    await updateDoc(doc(db, 'adCampaigns', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampaignFromFirestore(id: string): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `adCampaigns/${id}`;
  try {
    await deleteDoc(doc(db, 'adCampaigns', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdAuditLogsFromFirestore(): Promise<MonetizationAuditEntry[]> {
  const path = 'adAuditLogs';
  try {
    const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        actor: String(data.actor || ''),
        action: String(data.action || ''),
        detail: String(data.detail || ''),
        timestamp: toIsoString(data.timestamp),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendAdAuditLogToFirestore(
  actor: string,
  action: string,
  detail: string,
): Promise<MonetizationAuditEntry> {
  const id = makeSafeId('monaud');
  const path = `adAuditLogs/${id}`;
  const cleanActor = String(actor || 'admin').trim().slice(0, 160);
  const cleanAction = String(action || 'UPDATE').trim().slice(0, 60);
  const cleanDetail = String(detail || '').trim().slice(0, 300);

  try {
    await setDoc(doc(db, 'adAuditLogs', id), {
      id,
      actor: cleanActor,
      action: cleanAction,
      detail: cleanDetail,
      timestamp: serverTimestamp(),
    });
    return {
      id,
      actor: cleanActor,
      action: cleanAction,
      detail: cleanDetail,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function filterActiveScheduledCampaigns(campaigns: DirectAdCampaign[]): DirectAdCampaign[] {
  return campaigns.filter((c) => c.status === 'active' && isWithinSchedule(c.startDate, c.endDate));
}

const VALID_CONTRACT_STATUSES = new Set<ContractStatus>(['draft', 'signed', 'active', 'completed', 'cancelled']);
const VALID_INVOICE_STATUSES = new Set<InvoiceStatus>(['unbilled', 'invoiced', 'partially_paid', 'paid', 'overdue']);

export async function fetchContractsFromFirestore(): Promise<DirectAdContract[]> {
  const path = 'adContracts';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.status || 'draft') as ContractStatus;
      const rawInvoice = String(data.invoiceStatus || 'unbilled') as InvoiceStatus;
      return {
        id: String(data.id || d.id),
        advertiserId: String(data.advertiserId || ''),
        advertiserName: String(data.advertiserName || ''),
        contractNumber: String(data.contractNumber || ''),
        title: String(data.title || ''),
        status: VALID_CONTRACT_STATUSES.has(rawStatus) ? rawStatus : 'draft',
        invoiceStatus: VALID_INVOICE_STATUSES.has(rawInvoice) ? rawInvoice : 'unbilled',
        contractedAmountVnd: Math.max(0, Math.round(Number(data.contractedAmountVnd) || 0)),
        invoicedAmountVnd: Math.max(0, Math.round(Number(data.invoicedAmountVnd) || 0)),
        collectedAmountVnd: Math.max(0, Math.round(Number(data.collectedAmountVnd) || 0)),
        startDate: String(data.startDate || ''),
        endDate: String(data.endDate || ''),
        notes: String(data.notes || ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createContractInFirestore(
  input: Omit<DirectAdContract, 'id' | 'createdAt' | 'updatedAt'>,
  explicitId?: string,
): Promise<DirectAdContract> {
  const id = explicitId && SAFE_ID_RE.test(explicitId) ? explicitId : makeSafeId('ctr');
  const path = `adContracts/${id}`;
  const clampVnd = (n: number) => Math.max(0, Math.min(100000000000, Math.round(Number(n) || 0)));
  const payload = {
    id,
    advertiserId: String(input.advertiserId || '').slice(0, 64),
    advertiserName: String(input.advertiserName || '').trim().slice(0, 120),
    contractNumber: String(input.contractNumber || '').trim().slice(0, 60),
    title: String(input.title || '').trim().slice(0, 140),
    status: VALID_CONTRACT_STATUSES.has(input.status) ? input.status : ('draft' as ContractStatus),
    invoiceStatus: VALID_INVOICE_STATUSES.has(input.invoiceStatus) ? input.invoiceStatus : ('unbilled' as InvoiceStatus),
    contractedAmountVnd: clampVnd(input.contractedAmountVnd),
    invoicedAmountVnd: clampVnd(input.invoicedAmountVnd),
    collectedAmountVnd: clampVnd(input.collectedAmountVnd),
    startDate: String(input.startDate || '').slice(0, 20),
    endDate: String(input.endDate || '').slice(0, 20),
    notes: String(input.notes || '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'adContracts', id), payload);
    const nowIso = new Date().toISOString();
    return {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContractInFirestore(
  id: string,
  patch: Partial<Pick<DirectAdContract, 'status' | 'invoiceStatus' | 'invoicedAmountVnd' | 'collectedAmountVnd' | 'notes'>>,
): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `adContracts/${id}`;
  const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.status && VALID_CONTRACT_STATUSES.has(patch.status)) updateData.status = patch.status;
  if (patch.invoiceStatus && VALID_INVOICE_STATUSES.has(patch.invoiceStatus)) updateData.invoiceStatus = patch.invoiceStatus;
  if (typeof patch.invoicedAmountVnd === 'number') {
    updateData.invoicedAmountVnd = Math.max(0, Math.min(100000000000, Math.round(patch.invoicedAmountVnd)));
  }
  if (typeof patch.collectedAmountVnd === 'number') {
    updateData.collectedAmountVnd = Math.max(0, Math.min(100000000000, Math.round(patch.collectedAmountVnd)));
  }
  if (typeof patch.notes === 'string') updateData.notes = patch.notes.trim().slice(0, 500);
  try {
    await updateDoc(doc(db, 'adContracts', id), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContractFromFirestore(id: string): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `adContracts/${id}`;
  try {
    await deleteDoc(doc(db, 'adContracts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
