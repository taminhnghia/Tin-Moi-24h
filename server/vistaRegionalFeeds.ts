import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Parser from 'rss-parser';
import { isSafeExternalUrl } from '../src/lib/monetization.js';
import { isRedisRestConfigured, loadDurableJson, persistDurableJson } from './vistaPersistence.js';
import type {
  EditorialCountryCode,
  EditorialLanguageCode,
  SourceRightsStatus,
} from './vistaContentStudio.js';

/* -------------------------------------------------------------------------- */
/* VISTA24 — Verified Multi-Country Regional RSS Ingestion & Event Clustering */
/* Strict country isolation (VN / TH / ID). Zero VN->TH/ID mixing.            */
/* Only verified public RSS feeds are fetched; short excerpts within rights;  */
/* third-party press images are never hotlinked or copied automatically.      */
/* -------------------------------------------------------------------------- */

export interface VerifiedRegionalFeedSource {
  id: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  outlet: string;
  domain: string;
  rssUrl: string;
  rightsStatus: SourceRightsStatus;
  tier: 'official' | 'established' | 'specialist';
  feedEnabled: boolean;
}

export interface RegionalFeedArticle {
  id: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  outlet: string;
  domain: string;
  rightsStatus: SourceRightsStatus;
  title: string;
  excerptWithinRights: string;
  url: string;
  publishedAt: string;
  author: string;
  category: string;
  clusterId: string;
  duplicateCount: number;
}

export interface RegionalEventCluster {
  clusterId: string;
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  scope: 'national' | 'local';
  locality: string;
  headline: string;
  latestPublishedAt: string;
  sourceCount: number;
  outlets: string[];
  articles: RegionalFeedArticle[];
}

export interface RegionalFeedResult {
  countryCode: EditorialCountryCode;
  language: EditorialLanguageCode;
  fetchedAt: string | null;
  lastGoodSnapshotAt: string | null;
  cacheAgeSec: number | null;
  cached: boolean;
  stale: boolean;
  freshness: 'fresh' | 'stale' | 'empty';
  persistenceMode: 'redis_rest' | 'local_file_store' | 'memory_only';
  sourceHealth: {
    id: string;
    outlet: string;
    scope: 'national' | 'local';
    locality: string;
    ok: boolean;
    itemCount: number;
    error?: string;
  }[];
  articles: RegionalFeedArticle[];
  clusters: RegionalEventCluster[];
}

export const VERIFIED_REGIONAL_FEEDS: VerifiedRegionalFeedSource[] = [
  // ---- VIETNAM (VN · vi) ----
  {
    id: 'vn-vnexpress-thoisu',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/thoi-su.rss',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-tuoitre-thoisu',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/thoi-su.rss',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-vietnamplus-home',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'VietnamPlus',
    domain: 'vietnamplus.vn',
    rssUrl: 'https://www.vietnamplus.vn/rss/home.rss',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'vn-vnexpress-latest',
    countryCode: 'VN',
    language: 'vi',
    scope: 'local',
    locality: 'Địa phương',
    outlet: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'vn-tuoitre-kinhdoanh',
    countryCode: 'VN',
    language: 'vi',
    scope: 'national',
    locality: 'Toàn quốc',
    outlet: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/kinh-doanh.rss',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },

  // ---- THAILAND (TH · th) ----
  {
    id: 'th-matichon-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Matichon',
    domain: 'matichon.co.th',
    rssUrl: 'https://www.matichon.co.th/feed',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-khaosod-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Khaosod',
    domain: 'khaosod.co.th',
    rssUrl: 'https://www.khaosod.co.th/feed',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-prachachat-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'Prachachat',
    domain: 'prachachat.net',
    rssUrl: 'https://www.prachachat.net/feed',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-thestandard-home',
    countryCode: 'TH',
    language: 'th',
    scope: 'national',
    locality: 'ทั่วประเทศ',
    outlet: 'The Standard',
    domain: 'thestandard.co',
    rssUrl: 'https://thestandard.co/feed/',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'th-chiangmainews-local',
    countryCode: 'TH',
    language: 'th',
    scope: 'local',
    locality: 'เชียงใหม่',
    outlet: 'Chiang Mai News',
    domain: 'chiangmainews.co.th',
    rssUrl: 'https://www.chiangmainews.co.th/feed',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },

  // ---- INDONESIA (ID · id) ----
  {
    id: 'id-antara-top',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'ANTARA News',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/top-news.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-tempo-nasional',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'Tempo',
    domain: 'tempo.co',
    rssUrl: 'https://rss.tempo.co/nasional',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-cnnid-nasional',
    countryCode: 'ID',
    language: 'id',
    scope: 'national',
    locality: 'Nasional',
    outlet: 'CNN Indonesia',
    domain: 'cnnindonesia.com',
    rssUrl: 'https://www.cnnindonesia.com/nasional/rss',
    rightsStatus: 'verified_rss',
    tier: 'established',
    feedEnabled: true,
  },
  {
    id: 'id-antara-jakarta',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Jakarta',
    outlet: 'ANTARA Metro',
    domain: 'antaranews.com',
    rssUrl: 'https://www.antaranews.com/rss/metro.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-jatim',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Surabaya',
    outlet: 'ANTARA Jatim',
    domain: 'jatim.antaranews.com',
    rssUrl: 'https://jatim.antaranews.com/rss/terkini.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-bali',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Bali',
    outlet: 'ANTARA Bali',
    domain: 'bali.antaranews.com',
    rssUrl: 'https://bali.antaranews.com/rss/terkini.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-jabar',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Bandung',
    outlet: 'ANTARA Jabar',
    domain: 'jabar.antaranews.com',
    rssUrl: 'https://jabar.antaranews.com/rss/terkini.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
  {
    id: 'id-antara-sumut',
    countryCode: 'ID',
    language: 'id',
    scope: 'local',
    locality: 'Medan',
    outlet: 'ANTARA Sumut',
    domain: 'sumut.antaranews.com',
    rssUrl: 'https://sumut.antaranews.com/rss/terkini.xml',
    rightsStatus: 'verified_rss',
    tier: 'official',
    feedEnabled: true,
  },
];

const LOCALITY_PATTERNS: Record<EditorialCountryCode, { label: string; re: RegExp }[]> = {
  VN: [
    { label: 'TP.HCM', re: /(tp\.?\s*hcm|tp hồ chí minh|sài gòn|tphcm)/i },
    { label: 'Hà Nội', re: /\bhà nội\b/i },
    { label: 'Đà Nẵng', re: /\bđà nẵng\b/i },
    { label: 'Hải Phòng', re: /\bhải phòng\b/i },
    { label: 'Cần Thơ', re: /\bcần thơ\b/i },
    { label: 'Bình Dương', re: /\bbình dương\b/i },
    { label: 'Đồng Nai', re: /\bđồng nai\b/i },
    { label: 'Khánh Hòa', re: /(khánh hòa|nha trang)/i },
    { label: 'Huế', re: /(thừa thiên huế|\bhuế\b)/i },
    { label: 'Nghệ An', re: /\bnghệ an\b/i },
  ],
  TH: [
    { label: 'กรุงเทพมหานคร', re: /(กรุงเทพ|กทม\.?)/i },
    { label: 'เชียงใหม่', re: /เชียงใหม่/i },
    { label: 'ภูเก็ต', re: /ภูเก็ต/i },
    { label: 'ชลบุรี', re: /(ชลบุรี|พัทยา)/i },
    { label: 'ขอนแก่น', re: /ขอนแก่น/i },
    { label: 'สงขลา', re: /(สงขลา|หาดใหญ่)/i },
    { label: 'นครราชสีมา', re: /(นครราชสีมา|โคราช)/i },
  ],
  ID: [
    { label: 'Jakarta', re: /\b(jakarta|dki)\b/i },
    { label: 'Surabaya', re: /\b(surabaya|jawa timur|jatim)\b/i },
    { label: 'Bandung', re: /\b(bandung|jawa barat|jabar)\b/i },
    { label: 'Medan', re: /\b(medan|sumatera utara|sumut)\b/i },
    { label: 'Bali', re: /\b(bali|denpasar)\b/i },
    { label: 'Yogyakarta', re: /\b(yogyakarta|jogja|diy)\b/i },
    { label: 'Makassar', re: /\b(makassar|sulsel)\b/i },
  ],
};

const COUNTRY_DEFAULT_LANG: Record<EditorialCountryCode, EditorialLanguageCode> = {
  VN: 'vi',
  TH: 'th',
  ID: 'id',
};

const THAI_CHAR_RE = /[\u0E00-\u0E7F]/;

function stripHtmlAndDecode(raw: unknown, maxLen: number): string {
  const s = String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return s.slice(0, maxLen);
}

function detectLocality(
  countryCode: EditorialCountryCode,
  text: string,
  fallbackScope: 'national' | 'local',
  fallbackLocality: string,
): { scope: 'national' | 'local'; locality: string } {
  if (fallbackScope === 'local' && fallbackLocality && fallbackLocality !== 'Địa phương') {
    return { scope: 'local', locality: fallbackLocality };
  }
  const patterns = LOCALITY_PATTERNS[countryCode] || [];
  for (const p of patterns) {
    if (p.re.test(text)) {
      return { scope: 'local', locality: p.label };
    }
  }
  return {
    scope: 'national',
    locality:
      countryCode === 'TH' ? 'ทั่วประเทศ' : countryCode === 'ID' ? 'Nasional' : 'Toàn quốc',
  };
}

function inferRegionalCategory(countryCode: EditorialCountryCode, text: string): string {
  const lower = text.toLowerCase();
  if (countryCode === 'VN') {
    if (/(kinh tế|ngân hàng|lãi suất|giá vàng|chứng khoán|xuất khẩu|doanh nghiệp|tỷ giá)/.test(lower)) return 'kinh-doanh';
    if (/(công nghệ|ai\b|bán dẫn|viễn thông|mạng|phần mềm)/.test(lower)) return 'cong-nghe';
    if (/(giao thông|cao tốc|sân bay|metro|tuyến xe|ô tô)/.test(lower)) return 'giao-thong';
    if (/(giáo dục|học sinh|đại học|tuyển sinh)/.test(lower)) return 'giao-duc';
    if (/(y tế|bệnh viện|sức khỏe|dịch bệnh|vắc xin)/.test(lower)) return 'suc-khoe';
    if (/(tòa án|khởi tố|bắt giữ|công an|pháp luật)/.test(lower)) return 'phap-luat';
    return 'thoi-su';
  }
  if (countryCode === 'TH') {
    if (/(เศรษฐกิจ|ธนาคาร|หุ้น|ส่งออก|ทองคำ|ธุรกิจ|การเงิน|ลงทุน)/.test(text)) return 'kinh-doanh';
    if (/(เทคโนโลยี|เอไอ|ai\b|ดิจิทัล|ออนไลน์)/.test(lower)) return 'cong-nghe';
    if (/(จราจร|รถไฟฟ้า|สนามบิน|ถนน|เดินทาง)/.test(text)) return 'giao-thong';
    if (/(การศึกษา|โรงเรียน|มหาวิทยาลัย)/.test(text)) return 'giao-duc';
    if (/(สุขภาพ|โรงพยาบาล|สาธารณสุข|แพทย์)/.test(text)) return 'suc-khoe';
    if (/(ตำรวจ|ศาล|คดี|กฎหมาย)/.test(text)) return 'phap-luat';
    return 'thoi-su';
  }
  if (/(ekonomi|bank|saham|ekspor|bisnis|rupiah|inflasi|investasi|ojk|bi\b)/.test(lower)) return 'kinh-doanh';
  if (/(teknologi|ai\b|digital|siber|aplikasi|startup)/.test(lower)) return 'cong-nghe';
  if (/(lalu lintas|bandara|kereta|tol|transportasi|mudik)/.test(lower)) return 'giao-thong';
  if (/(pendidikan|sekolah|universitas|mahasiswa|guru)/.test(lower)) return 'giao-duc';
  if (/(kesehatan|rumah sakit|dokter|penyakit|kemenkes)/.test(lower)) return 'suc-khoe';
  if (/(polisi|pengadilan|hukum|kpk|korupsi|pidana)/.test(lower)) return 'phap-luat';
  return 'thoi-su';
}

function normalizeForCluster(text: string): string[] {
  return String(text || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0E00-\u0E7F]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function buildTokenSet(text: string): Set<string> {
  const tokens = normalizeForCluster(text);
  const set = new Set<string>();
  for (const t of tokens) set.add(t);
  for (let i = 0; i < tokens.length - 1; i += 1) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  // Thai has no spaces between words — add character 4-grams so duplicate detection works in Thai
  const thaiChunks = String(text || '').match(/[\u0E00-\u0E7F]{4,}/g) || [];
  for (const chunk of thaiChunks) {
    for (let i = 0; i <= chunk.length - 4; i += 1) {
      set.add(chunk.slice(i, i + 4));
    }
  }
  return set;
}

export function computeStorySimilarity(a: string, b: string): number {
  const sa = buildTokenSet(a);
  const sb = buildTokenSet(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const tok of sa) {
    if (sb.has(tok)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  return union > 0 ? inter / union : 0;
}

export function clusterRegionalArticles(
  articles: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[],
): { articles: RegionalFeedArticle[]; clusters: RegionalEventCluster[] } {
  const sorted = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const groups: {
    clusterId: string;
    anchor: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>;
    members: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[];
  }[] = [];

  for (const art of sorted) {
    // Only cluster within the same countryCode — zero cross-country mixing
    let matched = groups.find(
      (g) =>
        g.anchor.countryCode === art.countryCode &&
        (g.anchor.url.toLowerCase() === art.url.toLowerCase() ||
          computeStorySimilarity(g.anchor.title, art.title) >= 0.42),
    );
    if (!matched) {
      const hash = crypto
        .createHash('sha1')
        .update(`${art.countryCode}|${art.url}|${art.title}`)
        .digest('hex')
        .slice(0, 10);
      matched = {
        clusterId: `cl-${art.countryCode.toLowerCase()}-${hash}`,
        anchor: art,
        members: [],
      };
      groups.push(matched);
    }
    // Avoid exact duplicate URL inside the same cluster
    if (!matched.members.some((m) => m.url.toLowerCase() === art.url.toLowerCase())) {
      matched.members.push(art);
    }
  }

  const outArticles: RegionalFeedArticle[] = [];
  const clusters: RegionalEventCluster[] = [];

  for (const g of groups) {
    const membersWithCluster: RegionalFeedArticle[] = g.members.map((m) => ({
      ...m,
      clusterId: g.clusterId,
      duplicateCount: g.members.length,
    }));
    outArticles.push(...membersWithCluster);
    const outlets = Array.from(new Set(membersWithCluster.map((m) => m.outlet)));
    const localMember = membersWithCluster.find((m) => m.scope === 'local');
    clusters.push({
      clusterId: g.clusterId,
      countryCode: g.anchor.countryCode,
      language: g.anchor.language,
      scope: localMember ? 'local' : g.anchor.scope,
      locality: localMember ? localMember.locality : g.anchor.locality,
      headline: g.anchor.title,
      latestPublishedAt: membersWithCluster[0].publishedAt,
      sourceCount: outlets.length,
      outlets,
      articles: membersWithCluster,
    });
  }

  // Sort clusters: multi-source verified clusters first, then freshest timestamp
  clusters.sort((a, b) => {
    if (b.sourceCount !== a.sourceCount) return b.sourceCount - a.sourceCount;
    return b.latestPublishedAt.localeCompare(a.latestPublishedAt);
  });

  return { articles: outArticles, clusters };
}

const FEED_CACHE_TTL_MS = 10 * 60 * 1000;
const feedCache = new Map<EditorialCountryCode, { expiresAt: number; data: RegionalFeedResult }>();
let regionalStoreDirOverride: string | undefined;
let regionalWriteQueue: Promise<void> = Promise.resolve();

function getRegionalSnapshotPath(countryCode: EditorialCountryCode): string {
  const baseDir = regionalStoreDirOverride || path.resolve(process.cwd(), '.vista-data');
  return path.join(baseDir, `regional-feeds-${countryCode.toLowerCase()}.json`);
}

function getRegionalRedisNamespace(countryCode: EditorialCountryCode): string {
  return `regional-feed:${countryCode.toLowerCase()}`;
}

export function setRegionalFeedStoreDirForTests(dir: string | undefined): void {
  regionalStoreDirOverride = dir;
}

export function resetRegionalFeedCacheForTests(): void {
  feedCache.clear();
}

export function seedRegionalFeedSnapshotForTests(
  countryCode: EditorialCountryCode,
  snapshot: RegionalFeedResult,
  expiresAtMs: number,
): void {
  feedCache.set(countryCode, { expiresAt: expiresAtMs, data: snapshot });
}

async function loadRegionalSnapshotFromDurable(
  countryCode: EditorialCountryCode,
): Promise<RegionalFeedResult | null> {
  if (isRedisRestConfigured()) {
    try {
      const fromRedis = await loadDurableJson<RegionalFeedResult>(
        getRegionalRedisNamespace(countryCode),
      );
      if (fromRedis && Array.isArray(fromRedis.articles) && fromRedis.articles.length > 0 && fromRedis.lastGoodSnapshotAt) {
        return { ...fromRedis, persistenceMode: 'redis_rest' };
      }
    } catch {
      // fall through to local store
    }
  }
  try {
    const filePath = getRegionalSnapshotPath(countryCode);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as RegionalFeedResult;
    if (
      parsed &&
      parsed.countryCode === countryCode &&
      Array.isArray(parsed.articles) &&
      parsed.articles.length > 0 &&
      parsed.lastGoodSnapshotAt
    ) {
      return { ...parsed, persistenceMode: 'local_file_store' };
    }
  } catch {
    // ignore corrupt/missing local snapshot
  }
  return null;
}

export async function persistRegionalSnapshotDurable(
  snapshot: RegionalFeedResult,
): Promise<'redis_rest' | 'local_file_store' | 'memory_only'> {
  if (!snapshot.articles.length || !snapshot.lastGoodSnapshotAt) return 'memory_only';
  if (isRedisRestConfigured()) {
    const ok = await persistDurableJson(
      getRegionalRedisNamespace(snapshot.countryCode),
      snapshot,
      24 * 60 * 60,
    ).catch(() => false);
    if (ok) return 'redis_rest';
  }
  let mode: 'local_file_store' | 'memory_only' = 'memory_only';
  regionalWriteQueue = regionalWriteQueue.then(async () => {
    try {
      const filePath = getRegionalSnapshotPath(snapshot.countryCode);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify({ ...snapshot, persistenceMode: 'local_file_store' }), 'utf8');
      fs.renameSync(tmpPath, filePath);
      mode = 'local_file_store';
    } catch {
      mode = 'memory_only';
    }
  });
  await regionalWriteQueue;
  return mode;
}

function withFreshnessMeta(data: RegionalFeedResult, nowMs: number, stale: boolean, cached: boolean): RegionalFeedResult {
  const refIso = data.lastGoodSnapshotAt || data.fetchedAt;
  const refMs = refIso ? Date.parse(refIso) : NaN;
  const cacheAgeSec = Number.isFinite(refMs) ? Math.max(0, Math.round((nowMs - refMs) / 1000)) : null;
  const hasReal = data.articles.length > 0 && Boolean(data.lastGoodSnapshotAt);
  const freshness: RegionalFeedResult['freshness'] = !hasReal ? 'empty' : stale ? 'stale' : 'fresh';
  return {
    ...data,
    cached,
    stale,
    freshness,
    cacheAgeSec,
  };
}

const parser = new Parser({
  timeout: 8000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; VISTA24/6.0; +https://vista24.asia)',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
});

export async function fetchVerifiedRegionalFeeds(
  countryCode: EditorialCountryCode,
  options?: { force?: boolean; limitPerSource?: number; scope?: 'all' | 'national' | 'local'; locality?: string },
): Promise<RegionalFeedResult> {
  const now = Date.now();
  let cachedEntry = feedCache.get(countryCode);
  if (!cachedEntry) {
    const hydrated = await loadRegionalSnapshotFromDurable(countryCode);
    if (hydrated) {
      const refMs = hydrated.lastGoodSnapshotAt ? Date.parse(hydrated.lastGoodSnapshotAt) : 0;
      cachedEntry = { expiresAt: refMs > 0 ? refMs + FEED_CACHE_TTL_MS : 0, data: hydrated };
      feedCache.set(countryCode, cachedEntry);
    }
  }
  let base: RegionalFeedResult;

  if (!options?.force && cachedEntry && cachedEntry.expiresAt > now) {
    base = withFreshnessMeta(cachedEntry.data, now, false, true);
  } else {
    const sources = VERIFIED_REGIONAL_FEEDS.filter(
      (s) =>
        s.countryCode === countryCode &&
        s.feedEnabled &&
        s.rightsStatus === 'verified_rss',
    );
    const limitPerSource = Math.min(25, Math.max(5, options?.limitPerSource ?? 14));
    const sourceHealth: RegionalFeedResult['sourceHealth'] = [];
    const collected: Omit<RegionalFeedArticle, 'clusterId' | 'duplicateCount'>[] = [];
    const seenUrls = new Set<string>();

    await Promise.all(
      sources.map(async (src) => {
        try {
          const resp = await fetch(src.rssUrl, {
            signal: AbortSignal.timeout(7500),
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; VISTA24/6.0; +https://vista24.asia)',
              Accept: 'application/rss+xml, application/xml, text/xml, */*',
            },
          });
          if (!resp.ok) {
            sourceHealth.push({
              id: src.id,
              outlet: src.outlet,
              scope: src.scope,
              locality: src.locality,
              ok: false,
              itemCount: 0,
              error: `HTTP ${resp.status}`,
            });
            return;
          }
          const xml = await resp.text();
          const parsed = await parser.parseString(xml);
          let count = 0;
          for (const rawItem of (parsed.items || []).slice(0, limitPerSource)) {
            const url = String(rawItem.link || rawItem.guid || '').trim();
            if (!url || !isSafeExternalUrl(url)) continue;
            const urlKey = url.toLowerCase();
            if (seenUrls.has(urlKey)) continue;

            const title = stripHtmlAndDecode(rawItem.title, 220);
            if (title.length < 8) continue;

            // Enforce pure script integrity for Thai feeds (never pull unrelated non-Thai clutter)
            if (countryCode === 'TH' && !THAI_CHAR_RE.test(title)) continue;

            const excerpt = stripHtmlAndDecode(
              rawItem.contentSnippet || rawItem.content || rawItem.summary || '',
              450,
            );
            const rawDate = String(rawItem.isoDate || rawItem.pubDate || '').trim();
            const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
            if (!Number.isFinite(parsedMs) || parsedMs > now + 24 * 60 * 60 * 1000) continue;
            const publishedAt = new Date(parsedMs).toISOString();

            const author = stripHtmlAndDecode(
              (rawItem as { creator?: string; author?: string }).creator ||
                (rawItem as { author?: string }).author ||
                '',
              80,
            );
            const detected = detectLocality(
              countryCode,
              `${title} ${excerpt}`,
              src.scope,
              src.locality,
            );

            seenUrls.add(urlKey);
            collected.push({
              id: `rf-${countryCode.toLowerCase()}-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 12)}`,
              countryCode,
              language: src.language,
              scope: detected.scope,
              locality: detected.locality,
              outlet: src.outlet,
              domain: src.domain,
              rightsStatus: src.rightsStatus,
              title,
              excerptWithinRights: excerpt,
              url: url.slice(0, 500),
              publishedAt,
              author,
              category: inferRegionalCategory(countryCode, `${title} ${excerpt}`),
            });
            count += 1;
          }
          sourceHealth.push({
            id: src.id,
            outlet: src.outlet,
            scope: src.scope,
            locality: src.locality,
            ok: count > 0,
            itemCount: count,
          });
        } catch (err) {
          sourceHealth.push({
            id: src.id,
            outlet: src.outlet,
            scope: src.scope,
            locality: src.locality,
            ok: false,
            itemCount: 0,
            error: err instanceof Error ? err.message.slice(0, 80) : 'fetch_error',
          });
        }
      }),
    );

    const { articles, clusters } = clusterRegionalArticles(collected);
    if (articles.length > 0) {
      const capturedIso = new Date().toISOString();
      const draft: RegionalFeedResult = {
        countryCode,
        language: COUNTRY_DEFAULT_LANG[countryCode],
        fetchedAt: capturedIso,
        lastGoodSnapshotAt: capturedIso,
        cacheAgeSec: 0,
        cached: false,
        stale: false,
        freshness: 'fresh',
        persistenceMode: 'memory_only',
        sourceHealth,
        articles,
        clusters,
      };
      const persistedMode = await persistRegionalSnapshotDurable(draft);
      base = { ...draft, persistenceMode: persistedMode };
      feedCache.set(countryCode, { expiresAt: now + FEED_CACHE_TTL_MS, data: base });
    } else if (cachedEntry && cachedEntry.data.articles.length > 0) {
      base = {
        ...withFreshnessMeta(cachedEntry.data, now, true, true),
        sourceHealth,
      };
    } else {
      base = {
        countryCode,
        language: COUNTRY_DEFAULT_LANG[countryCode],
        fetchedAt: null,
        lastGoodSnapshotAt: null,
        cacheAgeSec: null,
        cached: false,
        stale: false,
        freshness: 'empty',
        persistenceMode: 'memory_only',
        sourceHealth,
        articles: [],
        clusters: [],
      };
    }
  }

  let articles = base.articles;
  let clusters = base.clusters;

  if (options?.scope === 'national' || options?.scope === 'local') {
    articles = articles.filter((a) => a.scope === options.scope);
    clusters = clusters.filter((c) => c.scope === options.scope);
  }
  if (options?.locality && options.locality.trim() && options.locality !== 'all') {
    const needle = options.locality.trim().toLowerCase();
    articles = articles.filter((a) => a.locality.toLowerCase().includes(needle));
    clusters = clusters.filter((c) => c.locality.toLowerCase().includes(needle));
  }

  return {
    ...base,
    articles,
    clusters,
  };
}
