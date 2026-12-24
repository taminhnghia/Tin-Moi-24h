import crypto from 'node:crypto';
import {
  checkRedisEventDedupOutcome,
  getPersistenceStatus,
  incrRedisMetric,
  registerRetentionCleanupHandler,
  type PersistenceStatus,
} from './vistaPersistence.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 V4.7 First-Party Privacy-Safe Analytics & Newsletter V2 Store      */
/* Zero fake metrics, zero raw IP/PII stored in analytics counters.           */
/* Explicit degraded-mode status when durable server backend isn't configured.*/
/* -------------------------------------------------------------------------- */

export type TrafficChannel = 'direct' | 'search' | 'social' | 'referral';
export type DeviceCategory = 'desktop' | 'mobile' | 'tablet';
export type NewsletterEdition =
  | 'daily_morning'
  | 'evening_digest'
  | 'weekly_business_radar'
  | 'weekly_tech_review'
  | 'topic_specific';
export type NewsletterStatus = 'pending_confirmation' | 'confirmed' | 'unsubscribed' | 'suppressed';

export const NEWSLETTER_EDITIONS: {
  id: NewsletterEdition;
  labelVi: string;
  labelEn: string;
  cadenceVi: string;
  cadenceEn: string;
}[] = [
  {
    id: 'daily_morning',
    labelVi: 'Bản tin sáng (Daily Morning Brief)',
    labelEn: 'Daily Morning Brief',
    cadenceVi: 'Mỗi sáng 07:00',
    cadenceEn: 'Daily 07:00 AM',
  },
  {
    id: 'evening_digest',
    labelVi: 'Điểm tin tối (Evening Digest)',
    labelEn: 'Evening Digest',
    cadenceVi: 'Mỗi tối 19:00',
    cadenceEn: 'Daily 07:00 PM',
  },
  {
    id: 'weekly_business_radar',
    labelVi: 'Radar Kinh doanh tuần',
    labelEn: 'Weekly Business Radar',
    cadenceVi: 'Sáng Thứ Hai',
    cadenceEn: 'Monday Morning',
  },
  {
    id: 'weekly_tech_review',
    labelVi: 'Tổng quan Công nghệ & AI tuần',
    labelEn: 'Weekly Technology Review',
    cadenceVi: 'Sáng Thứ Sáu',
    cadenceEn: 'Friday Morning',
  },
  {
    id: 'topic_specific',
    labelVi: 'Chuyên đề theo lĩnh vực quan tâm',
    labelEn: 'Topic-Specific Alerts',
    cadenceVi: 'Theo chủ đề đã chọn',
    cadenceEn: 'Based on followed topics',
  },
];

export interface AnalyticsEventInput {
  type: 'page_view' | 'article_read' | 'reading_complete' | 'search' | 'newsletter_signup';
  eventId?: string;
  visitorHash?: string;
  sessionId?: string;
  path?: string;
  articleId?: string;
  title?: string;
  category?: string;
  query?: string;
  channel?: TrafficChannel;
  device?: DeviceCategory;
  returning?: boolean;
  engagementSec?: number;
  completionPct?: number;
}

export interface AnalyticsSummary {
  scope: 'per-instance' | 'redis-backed' | 'firestore-backed';
  persistence: PersistenceStatus;
  dateRange: '7d' | '14d' | '30d' | 'all';
  startedAt: string;
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
  articleReads: number;
  engagedSessions: number;
  readingCompletions: number;
  avgCompletionPct: number;
  returningVisits: number;
  newVisits: number;
  avgEngagementSec: number;
  channels: Record<TrafficChannel, number>;
  devices: Record<DeviceCategory, number>;
  topCategories: { category: string; count: number }[];
  topArticles: { articleId: string; title: string; category: string; reads: number }[];
  topSearches: { query: string; count: number }[];
  dailyPageViews: {
    date: string;
    pageViews: number;
    articleReads: number;
    uniqueVisitors: number;
  }[];
  comparisonPeriod: {
    previousPageViews: number;
    pageViewsDeltaPct: number | null;
    previousArticleReads: number;
    articleReadsDeltaPct: number | null;
  };
  newsletterCount: number;
  newsletterConfirmedCount: number;
  newsletterPendingCount: number;
  newsletterUnsubscribedCount: number;
  newsletterConversionRatePct: number | null;
  unsubscribeRatePct: number | null;
  dataQuality: {
    traffic: 'MEASURED' | 'ZERO';
    searchConsole: 'UNAVAILABLE';
    searchConsoleReason: string;
    adsenseRevenue: 'REQUIRES_OAUTH';
  };
}

export interface NewsletterRecord {
  id: string;
  email: string;
  lang: 'vi' | 'en';
  editions: NewsletterEdition[];
  topics: string[];
  status: NewsletterStatus;
  consentGiven: boolean;
  consentTimestamp: string;
  consentSource: string;
  subscribedAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
  deliveryStatus: 'pending_provider' | 'disabled_missing_credentials';
  confirmTokenHash?: string;
  unsubscribeTokenHash?: string;
}

export interface NewsletterDeletionRequest {
  id: string;
  emailHash: string;
  requestedAt: string;
  status: 'recorded' | 'completed';
  note: string;
}

const startedAt = new Date().toISOString();
let pageViews = 0;
let articleReads = 0;
let engagedSessions = 0;
let readingCompletions = 0;
let completionSum = 0;
let completionSamples = 0;
let returningVisits = 0;
let newVisits = 0;
let totalEngagementSec = 0;
let engagementSamples = 0;

const channels: Record<TrafficChannel, number> = {
  direct: 0,
  search: 0,
  social: 0,
  referral: 0,
};

const devices: Record<DeviceCategory, number> = {
  desktop: 0,
  mobile: 0,
  tablet: 0,
};

interface DailyBucket {
  pageViews: number;
  articleReads: number;
  visitors: Set<string>;
}

const categoryCounts = new Map<string, number>();
const articleCounts = new Map<string, { title: string; category: string; reads: number }>();
const searchCounts = new Map<string, number>();
const dailyMap = new Map<string, DailyBucket>();
const uniqueVisitorsSet = new Set<string>();
const sessionsSet = new Set<string>();
const dedupEvents = new Map<string, number>();
const newsletterList = new Map<string, NewsletterRecord>();
const suppressionList = new Set<string>();
const deletionRequests: NewsletterDeletionRequest[] = [];
export interface NewsletterDeliveryLog {
  id: string;
  emailHash: string;
  edition: NewsletterEdition;
  status: 'queued' | 'sent' | 'bounced' | 'complaint' | 'disabled_missing_credentials' | 'failed';
  attempts: number;
  error: string | null;
  createdAt: string;
}
const deliveryLogs: NewsletterDeliveryLog[] = [];
let redisDedupErrors = 0;

registerRetentionCleanupHandler(() => {
  const now = Date.now();
  let removed = 0;
  for (const [k, ts] of dedupEvents.entries()) {
    if (now - ts > DEDUP_TTL_MS) {
      dedupEvents.delete(k);
      removed += 1;
    }
  }
  const logCutoff = now - 90 * 86_400_000;
  for (let i = deliveryLogs.length - 1; i >= 0; i--) {
    if (Date.parse(deliveryLogs[i].createdAt) < logCutoff) {
      deliveryLogs.splice(i, 1);
      removed += 1;
    }
  }
  return removed;
});

const MAX_KEYS = 200;
const MAX_DAYS = 90;
const MAX_DEDUP = 4000;
const MAX_VISITORS = 5000;
const MAX_NEWSLETTER = 5000;
const DEDUP_TTL_MS = 30 * 60 * 1000;

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex').slice(0, 32);
}

function trimMap<K, V>(map: Map<K, V>, max: number) {
  while (map.size > max) {
    const first = map.keys().next().value;
    if (first === undefined) break;
    map.delete(first);
  }
}

function trimSet<T>(set: Set<T>, max: number) {
  while (set.size > max) {
    const first = set.values().next().value;
    if (first === undefined) break;
    set.delete(first);
  }
}

function isValidDevice(d: unknown): DeviceCategory {
  return d === 'mobile' || d === 'tablet' ? d : 'desktop';
}

function isValidChannel(c: unknown): TrafficChannel {
  return c === 'search' || c === 'social' || c === 'referral' ? c : 'direct';
}

export function normalizeEditions(raw: unknown): NewsletterEdition[] {
  const valid = new Set<string>(NEWSLETTER_EDITIONS.map((e) => e.id));
  if (!Array.isArray(raw)) return ['daily_morning'];
  const picked = raw.map((v) => String(v || '').trim()).filter((v): v is NewsletterEdition => valid.has(v));
  return picked.length > 0 ? Array.from(new Set(picked)).slice(0, 5) : ['daily_morning'];
}

export function recordAnalyticsEvent(input: AnalyticsEventInput): boolean {
  // Idempotent eventId dedup check (in-memory sync + async Redis best-effort)
  const eventId = String(input.eventId || '').trim().slice(0, 96);
  if (eventId) {
    const now = Date.now();
    const prev = dedupEvents.get(eventId);
    if (prev && now - prev < DEDUP_TTL_MS) {
      return false;
    }
    dedupEvents.set(eventId, now);
    trimMap(dedupEvents, MAX_DEDUP);
    void checkRedisEventDedupOutcome(`analytics:${eventId}`, 1800)
      .then((res) => {
        if (res.outcome === 'error') redisDedupErrors += 1;
      })
      .catch(() => {
        redisDedupErrors += 1;
      });
  }

  const day = new Date().toISOString().slice(0, 10);
  let daily = dailyMap.get(day);
  if (!daily) {
    daily = { pageViews: 0, articleReads: 0, visitors: new Set<string>() };
    dailyMap.set(day, daily);
    trimMap(dailyMap, MAX_DAYS);
  }

  const visitorKey = String(input.visitorHash || '').trim().slice(0, 64);
  if (visitorKey) {
    const hashed = sha256(`v:${visitorKey}`);
    uniqueVisitorsSet.add(hashed);
    trimSet(uniqueVisitorsSet, MAX_VISITORS);
    daily.visitors.add(hashed);
    trimSet(daily.visitors, MAX_VISITORS);
  }

  const sessionKey = String(input.sessionId || '').trim().slice(0, 64);
  if (sessionKey) {
    sessionsSet.add(sha256(`s:${sessionKey}`));
    trimSet(sessionsSet, MAX_VISITORS);
  }

  const ch = isValidChannel(input.channel);
  const dev = isValidDevice(input.device);

  if (input.type === 'page_view') {
    pageViews += 1;
    daily.pageViews += 1;
    channels[ch] += 1;
    devices[dev] += 1;
    if (input.returning) returningVisits += 1;
    else newVisits += 1;
    void incrRedisMetric(`pv:${day}`).catch(() => null);
    return true;
  }

  if (input.type === 'article_read') {
    const id = String(input.articleId || '').trim().slice(0, 100);
    if (!id) return false;
    const category = String(input.category || 'thoi-su').trim().slice(0, 40);
    const title = String(input.title || id).trim().slice(0, 160);
    articleReads += 1;
    daily.articleReads += 1;
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    trimMap(categoryCounts, MAX_KEYS);
    const existing = articleCounts.get(id);
    if (existing) {
      existing.reads += 1;
    } else {
      articleCounts.set(id, { title, category, reads: 1 });
      trimMap(articleCounts, MAX_KEYS);
    }
    const sec = Math.max(0, Math.min(3600, Math.round(Number(input.engagementSec) || 0)));
    if (sec > 0) {
      totalEngagementSec += sec;
      engagementSamples += 1;
      if (sec >= 30) engagedSessions += 1;
    }
    void incrRedisMetric(`read:${day}`).catch(() => null);
    return true;
  }

  if (input.type === 'reading_complete') {
    const pct = Math.max(0, Math.min(100, Math.round(Number(input.completionPct) || 100)));
    completionSum += pct;
    completionSamples += 1;
    if (pct >= 75) readingCompletions += 1;
    return true;
  }

  if (input.type === 'search') {
    const q = String(input.query || '').trim().toLowerCase().slice(0, 80);
    if (q.length < 2) return false;
    searchCounts.set(q, (searchCounts.get(q) || 0) + 1);
    trimMap(searchCounts, MAX_KEYS);
    return true;
  }

  if (input.type === 'newsletter_signup') {
    void incrRedisMetric(`nl_signup:${day}`).catch(() => null);
    return true;
  }

  return false;
}

export function getAnalyticsSummary(rangeParam: unknown = '30d'): AnalyticsSummary {
  const dateRange: AnalyticsSummary['dateRange'] =
    rangeParam === '7d' || rangeParam === '14d' || rangeParam === 'all' ? rangeParam : '30d';

  const persistence = getPersistenceStatus();
  const sortedDailyAll = Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date,
      pageViews: data.pageViews,
      articleReads: data.articleReads,
      uniqueVisitors: data.visitors.size,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const daysWindow = dateRange === '7d' ? 7 : dateRange === '14d' ? 14 : dateRange === '30d' ? 30 : 3650;
  const cutoffMs = Date.now() - daysWindow * 24 * 60 * 60 * 1000;
  const prevCutoffMs = cutoffMs - daysWindow * 24 * 60 * 60 * 1000;

  const currentDaily =
    dateRange === 'all'
      ? sortedDailyAll
      : sortedDailyAll.filter((d) => Date.parse(`${d.date}T00:00:00Z`) >= cutoffMs);
  const previousDaily =
    dateRange === 'all'
      ? []
      : sortedDailyAll.filter((d) => {
          const ts = Date.parse(`${d.date}T00:00:00Z`);
          return ts >= prevCutoffMs && ts < cutoffMs;
        });

  const previousPageViews = previousDaily.reduce((sum, d) => sum + d.pageViews, 0);
  const previousArticleReads = previousDaily.reduce((sum, d) => sum + d.articleReads, 0);
  const currentRangePv = currentDaily.reduce((sum, d) => sum + d.pageViews, 0);
  const currentRangeReads = currentDaily.reduce((sum, d) => sum + d.articleReads, 0);

  const nlAll = Array.from(newsletterList.values());
  const nlConfirmed = nlAll.filter((r) => r.status === 'confirmed').length;
  const nlPending = nlAll.filter((r) => r.status === 'pending_confirmation').length;
  const nlUnsub = nlAll.filter((r) => r.status === 'unsubscribed').length;
  const nlActiveTotal = nlConfirmed + nlPending;

  return {
    scope:
      persistence.mode === 'firestore_rest'
        ? 'firestore-backed'
        : persistence.mode === 'redis_rest'
          ? 'redis-backed'
          : 'per-instance',
    persistence,
    dateRange,
    startedAt,
    pageViews,
    uniqueVisitors: uniqueVisitorsSet.size,
    sessions: sessionsSet.size,
    articleReads,
    engagedSessions,
    readingCompletions,
    avgCompletionPct: completionSamples > 0 ? Math.round(completionSum / completionSamples) : 0,
    returningVisits,
    newVisits,
    avgEngagementSec: engagementSamples > 0 ? Math.round(totalEngagementSec / engagementSamples) : 0,
    channels: { ...channels },
    devices: { ...devices },
    topCategories: Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12),
    topArticles: Array.from(articleCounts.entries())
      .map(([articleId, info]) => ({ articleId, ...info }))
      .sort((a, b) => b.reads - a.reads)
      .slice(0, 15),
    topSearches: Array.from(searchCounts.entries())
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15),
    dailyPageViews: currentDaily,
    comparisonPeriod: {
      previousPageViews,
      pageViewsDeltaPct:
        previousPageViews > 0 ? Math.round(((currentRangePv - previousPageViews) / previousPageViews) * 100) : null,
      previousArticleReads,
      articleReadsDeltaPct:
        previousArticleReads > 0
          ? Math.round(((currentRangeReads - previousArticleReads) / previousArticleReads) * 100)
          : null,
    },
    newsletterCount: nlActiveTotal,
    newsletterConfirmedCount: nlConfirmed,
    newsletterPendingCount: nlPending,
    newsletterUnsubscribedCount: nlUnsub,
    newsletterConversionRatePct:
      uniqueVisitorsSet.size > 0
        ? Math.round((nlAll.length / uniqueVisitorsSet.size) * 1000) / 10
        : null,
    unsubscribeRatePct:
      nlAll.length > 0 ? Math.round((nlUnsub / nlAll.length) * 1000) / 10 : null,
    dataQuality: {
      traffic: pageViews > 0 || articleReads > 0 ? 'MEASURED' : 'ZERO',
      searchConsole: 'UNAVAILABLE',
      searchConsoleReason:
        'Google Search Console API credentials (GSC_SITE_URL / service account OAuth) are not connected.',
      adsenseRevenue: 'REQUIRES_OAUTH',
    },
  };
}

export function subscribeNewsletter(input: {
  email: string;
  lang?: 'vi' | 'en';
  consentGiven: boolean;
  editions?: unknown;
  topics?: unknown;
  source?: string;
}): {
  ok: boolean;
  error?: string;
  record?: Omit<NewsletterRecord, 'confirmTokenHash' | 'unsubscribeTokenHash'>;
  alreadySubscribed?: boolean;
  deliveryProviderStatus?: 'ready' | 'pending_sender_verification' | 'disabled_missing_credentials';
} {
  const email = String(input.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
  }
  if (!input.consentGiven) {
    return { ok: false, error: 'Cần xác nhận đồng ý nhận bản tin trước khi đăng ký.' };
  }
  if (suppressionList.has(sha256(email))) {
    return { ok: false, error: 'Email này nằm trong danh sách từ chối nhận thư (suppression list).' };
  }
  const existing = newsletterList.get(email);
  const delivery = getPersistenceStatus().deliveryProvider;
  const editions = normalizeEditions(input.editions);
  const topics = Array.isArray(input.topics)
    ? input.topics.map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean).slice(0, 10)
    : [];

  if (existing && existing.status !== 'unsubscribed') {
    existing.editions = editions;
    existing.topics = topics;
    existing.lang = input.lang === 'en' ? 'en' : existing.lang;
    return {
      ok: true,
      record: sanitizeNewsletterRecord(existing),
      alreadySubscribed: true,
      deliveryProviderStatus: delivery.status,
    };
  }
  if (newsletterList.size >= MAX_NEWSLETTER) {
    return { ok: false, error: 'Danh sách tạm đầy trên instance hiện tại. Vui lòng thử lại sau.' };
  }
  const confirmRaw = crypto.randomBytes(16).toString('hex');
  const unsubRaw = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const record: NewsletterRecord = {
    id: `nl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    lang: input.lang === 'en' ? 'en' : 'vi',
    editions,
    topics,
    status: 'pending_confirmation',
    consentGiven: true,
    consentTimestamp: now,
    consentSource: String(input.source || 'web_footer').trim().slice(0, 40),
    subscribedAt: now,
    confirmedAt: null,
    unsubscribedAt: null,
    deliveryStatus: delivery.configured ? 'pending_provider' : 'disabled_missing_credentials',
    confirmTokenHash: sha256(confirmRaw),
    unsubscribeTokenHash: sha256(unsubRaw),
  };
  newsletterList.set(email, record);
  return {
    ok: true,
    record: sanitizeNewsletterRecord(record),
    deliveryProviderStatus: delivery.status,
  };
}

export function unsubscribeNewsletter(input: {
  email: string;
  suppress?: boolean;
}): { ok: boolean; error?: string; unsubscribed: boolean; suppressed: boolean } {
  const email = String(input.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.', unsubscribed: false, suppressed: false };
  }
  const existing = newsletterList.get(email);
  if (existing) {
    existing.status = input.suppress ? 'suppressed' : 'unsubscribed';
    existing.unsubscribedAt = new Date().toISOString();
  }
  if (input.suppress) {
    suppressionList.add(sha256(email));
    trimSet(suppressionList, MAX_NEWSLETTER);
  }
  return { ok: true, unsubscribed: true, suppressed: Boolean(input.suppress) };
}

export function requestNewsletterDeletion(emailRaw: string, note = ''): {
  ok: boolean;
  error?: string;
  requestId?: string;
} {
  const email = String(emailRaw || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
  }
  const emailHash = sha256(email);
  newsletterList.delete(email);
  suppressionList.add(emailHash);
  const reqId = `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  deletionRequests.unshift({
    id: reqId,
    emailHash,
    requestedAt: new Date().toISOString(),
    status: 'completed',
    note: String(note || 'User data erasure request').slice(0, 200),
  });
  if (deletionRequests.length > 500) deletionRequests.length = 500;
  return { ok: true, requestId: reqId };
}

export function sanitizeNewsletterRecord(
  rec: NewsletterRecord,
): Omit<NewsletterRecord, 'confirmTokenHash' | 'unsubscribeTokenHash'> {
  const { confirmTokenHash: _c, unsubscribeTokenHash: _u, ...safe } = rec;
  void _c;
  void _u;
  return safe;
}

export function listNewsletterSubscribers(): Omit<
  NewsletterRecord,
  'confirmTokenHash' | 'unsubscribeTokenHash'
>[] {
  return Array.from(newsletterList.values())
    .map(sanitizeNewsletterRecord)
    .sort((a, b) => b.subscribedAt.localeCompare(a.subscribedAt));
}

export function confirmNewsletterByToken(emailRaw: string, tokenRaw: string): {
  ok: boolean;
  error?: string;
} {
  const email = String(emailRaw || '').trim().toLowerCase();
  const token = String(tokenRaw || '').trim();
  if (!email || token.length < 8) {
    return { ok: false, error: 'Liên kết xác nhận không hợp lệ.' };
  }
  const rec = newsletterList.get(email);
  if (!rec) return { ok: false, error: 'Không tìm thấy đăng ký email.' };
  if (rec.status === 'suppressed') return { ok: false, error: 'Email nằm trong danh sách chặn nhận thư.' };
  if (rec.confirmTokenHash !== sha256(token)) {
    return { ok: false, error: 'Mã xác nhận không khớp hoặc đã hết hạn.' };
  }
  rec.status = 'confirmed';
  rec.confirmedAt = new Date().toISOString();
  return { ok: true };
}

export function recordNewsletterBounce(emailRaw: string, reason: 'bounce' | 'complaint'): {
  ok: boolean;
  suppressed: boolean;
} {
  const email = String(emailRaw || '').trim().toLowerCase();
  if (!email) return { ok: false, suppressed: false };
  const hash = sha256(email);
  suppressionList.add(hash);
  trimSet(suppressionList, MAX_NEWSLETTER);
  const existing = newsletterList.get(email);
  if (existing) existing.status = 'suppressed';
  deliveryLogs.unshift({
    id: `dlv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    emailHash: hash,
    edition: existing?.editions[0] || 'daily_morning',
    status: reason === 'complaint' ? 'complaint' : 'bounced',
    attempts: 1,
    error: reason,
    createdAt: new Date().toISOString(),
  });
  if (deliveryLogs.length > 500) deliveryLogs.length = 500;
  return { ok: true, suppressed: true };
}

export function listNewsletterDeliveryLogs(limit = 50): NewsletterDeliveryLog[] {
  return deliveryLogs.slice(0, Math.max(1, Math.min(200, limit)));
}

export function getNewsletterStats() {
  const all = Array.from(newsletterList.values());
  return {
    total: all.length,
    confirmed: all.filter((r) => r.status === 'confirmed').length,
    pending: all.filter((r) => r.status === 'pending_confirmation').length,
    unsubscribed: all.filter((r) => r.status === 'unsubscribed').length,
    suppressed: suppressionList.size,
    deletionRequestsCount: deletionRequests.length,
    deliveryLogsCount: deliveryLogs.length,
    redisDedupErrors,
    deliveryProvider: getPersistenceStatus().deliveryProvider,
    editions: NEWSLETTER_EDITIONS,
  };
}

export function resetAnalyticsForTests(): void {
  pageViews = 0;
  articleReads = 0;
  engagedSessions = 0;
  readingCompletions = 0;
  completionSum = 0;
  completionSamples = 0;
  returningVisits = 0;
  newVisits = 0;
  totalEngagementSec = 0;
  engagementSamples = 0;
  channels.direct = 0;
  channels.search = 0;
  channels.social = 0;
  channels.referral = 0;
  devices.desktop = 0;
  devices.mobile = 0;
  devices.tablet = 0;
  categoryCounts.clear();
  articleCounts.clear();
  searchCounts.clear();
  dailyMap.clear();
  uniqueVisitorsSet.clear();
  sessionsSet.clear();
  dedupEvents.clear();
  newsletterList.clear();
  suppressionList.clear();
  deletionRequests.length = 0;
}
