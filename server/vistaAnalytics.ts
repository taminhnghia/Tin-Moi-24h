/* -------------------------------------------------------------------------- */
/* VISTA24 First-Party Privacy-Safe Analytics & Newsletter Store (Real Only) */
/* Zero fake metrics, zero raw IP/PII stored in analytics counters.           */
/* -------------------------------------------------------------------------- */

export type TrafficChannel = 'direct' | 'search' | 'social' | 'referral';

export interface AnalyticsEventInput {
  type: 'page_view' | 'article_read' | 'search';
  path?: string;
  articleId?: string;
  title?: string;
  category?: string;
  query?: string;
  channel?: TrafficChannel;
  returning?: boolean;
  engagementSec?: number;
}

export interface AnalyticsSummary {
  scope: 'per-instance';
  startedAt: string;
  pageViews: number;
  articleReads: number;
  returningVisits: number;
  newVisits: number;
  avgEngagementSec: number;
  channels: Record<TrafficChannel, number>;
  topCategories: { category: string; count: number }[];
  topArticles: { articleId: string; title: string; category: string; reads: number }[];
  topSearches: { query: string; count: number }[];
  dailyPageViews: { date: string; pageViews: number; articleReads: number }[];
  newsletterCount: number;
}

export interface NewsletterRecord {
  id: string;
  email: string;
  lang: 'vi' | 'en';
  consentGiven: boolean;
  subscribedAt: string;
}

const startedAt = new Date().toISOString();
let pageViews = 0;
let articleReads = 0;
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

const categoryCounts = new Map<string, number>();
const articleCounts = new Map<string, { title: string; category: string; reads: number }>();
const searchCounts = new Map<string, number>();
const dailyMap = new Map<string, { pageViews: number; articleReads: number }>();
const newsletterList = new Map<string, NewsletterRecord>();

const MAX_KEYS = 200;
const MAX_DAYS = 30;
const MAX_NEWSLETTER = 2000;

function trimMap<K, V>(map: Map<K, V>, max: number) {
  while (map.size > max) {
    const first = map.keys().next().value;
    if (first === undefined) break;
    map.delete(first);
  }
}

export function recordAnalyticsEvent(input: AnalyticsEventInput): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const daily = dailyMap.get(day) || { pageViews: 0, articleReads: 0 };
  dailyMap.set(day, daily);
  trimMap(dailyMap, MAX_DAYS);

  const ch: TrafficChannel =
    input.channel === 'search' || input.channel === 'social' || input.channel === 'referral'
      ? input.channel
      : 'direct';

  if (input.type === 'page_view') {
    pageViews += 1;
    daily.pageViews += 1;
    channels[ch] += 1;
    if (input.returning) returningVisits += 1;
    else newVisits += 1;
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
    }
    return true;
  }

  if (input.type === 'search') {
    const q = String(input.query || '').trim().toLowerCase().slice(0, 80);
    if (q.length < 2) return false;
    searchCounts.set(q, (searchCounts.get(q) || 0) + 1);
    trimMap(searchCounts, MAX_KEYS);
    return true;
  }

  return false;
}

export function getAnalyticsSummary(): AnalyticsSummary {
  return {
    scope: 'per-instance',
    startedAt,
    pageViews,
    articleReads,
    returningVisits,
    newVisits,
    avgEngagementSec: engagementSamples > 0 ? Math.round(totalEngagementSec / engagementSamples) : 0,
    channels: { ...channels },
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
    dailyPageViews: Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    newsletterCount: newsletterList.size,
  };
}

export function subscribeNewsletter(input: {
  email: string;
  lang?: 'vi' | 'en';
  consentGiven: boolean;
}): { ok: boolean; error?: string; record?: NewsletterRecord; alreadySubscribed?: boolean } {
  const email = String(input.email || '').trim().toLowerCase().slice(0, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
  }
  if (!input.consentGiven) {
    return { ok: false, error: 'Cần xác nhận đồng ý nhận bản tin trước khi đăng ký.' };
  }
  const existing = newsletterList.get(email);
  if (existing) {
    return { ok: true, record: existing, alreadySubscribed: true };
  }
  if (newsletterList.size >= MAX_NEWSLETTER) {
    return { ok: false, error: 'Danh sách tạm đầy trên instance hiện tại. Vui lòng thử lại sau.' };
  }
  const record: NewsletterRecord = {
    id: `nl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    lang: input.lang === 'en' ? 'en' : 'vi',
    consentGiven: true,
    subscribedAt: new Date().toISOString(),
  };
  newsletterList.set(email, record);
  return { ok: true, record };
}

export function listNewsletterSubscribers(): NewsletterRecord[] {
  return Array.from(newsletterList.values()).sort((a, b) =>
    b.subscribedAt.localeCompare(a.subscribedAt),
  );
}

export function resetAnalyticsForTests(): void {
  pageViews = 0;
  articleReads = 0;
  returningVisits = 0;
  newVisits = 0;
  totalEngagementSec = 0;
  engagementSamples = 0;
  channels.direct = 0;
  channels.search = 0;
  channels.social = 0;
  channels.referral = 0;
  categoryCounts.clear();
  articleCounts.clear();
  searchCounts.clear();
  dailyMap.clear();
  newsletterList.clear();
}
