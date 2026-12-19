import type { DailyUtilitiesPayload } from '../components/DailyLifeHubModal';
import { NewsArticle } from '../types';
import { deduplicateAndVerifyArticles, DedupedArticleGroup } from './storyDedup';
import { VN_LOCAL_REGIONS } from './localNews';

/* -------------------------------------------------------------------------- */
/*  Shared helpers                                                            */
/* -------------------------------------------------------------------------- */

function foldText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'cua', 'va', 'cac', 'nhung', 'nguoi', 'trong', 'voi', 'cho', 'khi', 'tai', 'den',
  'tu', 'tren', 'duoi', 'mot', 'hai', 'ba', 'la', 'co', 'khong', 'da', 'dang', 'se',
  'duoc', 'bi', 'nay', 'do', 'sau', 'truoc', 'moi', 'nhat', 'nhieu', 'it', 'hon',
  've', 'theo', 'viet', 'nam', 'tin', 'nong', 'hom', 'ngay', 'thang', 'vua', 'can',
  'phai', 'cung', 'chi', 'lai', 'van', 'ra', 'vao', 'len', 'xuong', 'qua', 'giua',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were', 'has',
  'have', 'had', 'will', 'into', 'over', 'after', 'before', 'about', 'more', 'new',
]);

function extractTokens(text: string): Set<string> {
  const folded = foldText(text);
  const out = new Set<string>();
  for (const tok of folded.split(' ')) {
    if (tok.length >= 3 && !STOPWORDS.has(tok)) out.add(tok);
  }
  return out;
}

function tokenOverlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const t of small) if (big.has(t)) shared += 1;
  return shared;
}

/* -------------------------------------------------------------------------- */
/*  #1 Article Update Changelog (Real follow-up / corroborating articles)     */
/* -------------------------------------------------------------------------- */

export interface ArticleChangelogEntry {
  id: string;
  timestamp: string;
  sourceName: string;
  titleVi: string;
  titleEn: string;
  kind: 'original' | 'update' | 'corroboration';
  article: NewsArticle;
}

export function buildArticleChangelog(
  article: NewsArticle,
  allArticles: NewsArticle[]
): ArticleChangelogEntry[] {
  const baseTokens = extractTokens(article.titleVi || article.titleEn || '');
  const baseTags = new Set((article.tags || []).map((t) => foldText(t)).filter(Boolean));
  const baseTime = new Date(article.publishedAt).getTime() || Date.now();
  const MAX_WINDOW_MS = 72 * 60 * 60 * 1000;

  const matched: { art: NewsArticle; ts: number; shared: number }[] = [];
  for (const cand of allArticles) {
    if (cand.id === article.id) continue;
    const ts = new Date(cand.publishedAt).getTime() || 0;
    if (!ts || Math.abs(ts - baseTime) > MAX_WINDOW_MS) continue;
    const candTokens = extractTokens(cand.titleVi || cand.titleEn || '');
    const sharedTitle = tokenOverlap(baseTokens, candTokens);
    const sharedTags = (cand.tags || []).reduce(
      (acc, tag) => acc + (baseTags.has(foldText(tag)) ? 1 : 0),
      0
    );
    const score = sharedTitle + sharedTags * 0.7;
    if (sharedTitle >= 3 || (sharedTitle >= 2 && sharedTags >= 2)) {
      matched.push({ art: cand, ts, shared: score });
    }
  }

  matched.sort((a, b) => b.ts - a.ts);
  const picked = matched.slice(0, 6);

  const entries: ArticleChangelogEntry[] = picked.map(({ art, ts }) => ({
    id: art.id,
    timestamp: art.publishedAt,
    sourceName: art.sourceName,
    titleVi: art.titleVi,
    titleEn: art.titleEn || art.titleVi,
    kind: ts > baseTime + 5 * 60 * 1000 ? 'update' : 'corroboration',
    article: art,
  }));

  entries.push({
    id: article.id,
    timestamp: article.publishedAt,
    sourceName: article.sourceName,
    titleVi: article.titleVi,
    titleEn: article.titleEn || article.titleVi,
    kind: 'original',
    article,
  });

  return entries.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/* -------------------------------------------------------------------------- */
/*  #2 Live Metric Context & Sparkline History (real observed snapshots)      */
/* -------------------------------------------------------------------------- */

export type LiveMetricKey = 'vnIndex' | 'goldSjc' | 'fuelRon95' | 'usdVnd' | 'btcUsd' | 'aqi';

export interface ArticleMetricContext {
  key: LiveMetricKey;
  labelVi: string;
  labelEn: string;
  valueText: string;
  deltaText: string | null;
  deltaDirection: 'up' | 'down' | 'flat';
  points: number[];
  sourceNoteVi: string;
  sourceNoteEn: string;
}

const HISTORY_STORAGE_KEY = 'tm24_metric_history_v1';
type MetricHistoryMap = Partial<Record<LiveMetricKey, { ts: number; val: number }[]>>;

function loadMetricHistory(): MetricHistoryMap {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordMetricSnapshot(data: DailyUtilitiesPayload | null): MetricHistoryMap {
  const history = loadMetricHistory();
  if (!data) return history;
  const now = Date.now();
  const minGapMs = 15 * 60 * 1000;

  const pushPoint = (key: LiveMetricKey, val: number | null | undefined) => {
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return;
    const list = Array.isArray(history[key]) ? [...history[key]!] : [];
    const last = list[list.length - 1];
    if (!last || now - last.ts >= minGapMs || Math.abs(last.val - val) > 0.0001) {
      list.push({ ts: now, val });
    }
    history[key] = list.slice(-30);
  };

  pushPoint('vnIndex', data.vnIndex?.value);
  pushPoint('goldSjc', data.gold?.sjcSellMil ?? data.gold?.vndPerTaelMil);
  pushPoint('fuelRon95', data.fuel?.ron95Vnd);
  pushPoint('usdVnd', data.fx?.usdVnd);
  pushPoint('btcUsd', data.crypto?.btcUsd);
  pushPoint('aqi', data.aqi?.usAqi);

  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // ignore storage quota
  }
  return history;
}

const METRIC_PATTERNS: { key: LiveMetricKey; re: RegExp }[] = [
  { key: 'vnIndex', re: /vn[- ]?index|chứng khoán|ho\s*se|cổ phiếu|thị trường vốn|cổ tức/i },
  { key: 'goldSjc', re: /vàng\s*sjc|giá\s*vàng|vàng\s*nhẫn|lượng\s*vàng|vàng\s*miếng|kim\s*loại\s*quý/i },
  { key: 'fuelRon95', re: /giá\s*xăng|ron\s*95|e5\s*ron|dầu\s*diesel|điều\s*hành\s*xăng\s*dầu|bán\s*lẻ\s*xăng/i },
  { key: 'usdVnd', re: /tỷ\s*giá|usd\/?vnd|đô\s*la\s*mỹ|ngân\s*hàng\s*nhà\s*nước|ngoại\s*tệ|đồng\s*usd/i },
  { key: 'btcUsd', re: /bitcoin|\bbtc\b|tiền\s*mã\s*hóa|tiền\s*điện\s*tử|crypto|ethereum|\beth\b/i },
  { key: 'aqi', re: /\baqi\b|pm\s*2\.5|ô\s*nhiễm\s*không\s*khí|bụi\s*mịn|chất\s*lượng\s*không\s*khí/i },
];

export function detectArticleMetricContexts(
  article: NewsArticle,
  data: DailyUtilitiesPayload | null
): ArticleMetricContext[] {
  if (!data) return [];
  const hay = `${article.titleVi} ${article.summaryVi} ${(article.contentVi || '').slice(0, 1200)}`;
  const history = recordMetricSnapshot(data);
  const out: ArticleMetricContext[] = [];

  for (const { key, re } of METRIC_PATTERNS) {
    if (!re.test(hay)) continue;
    const obsPoints = (history[key] || []).map((p) => p.val);
    const computeObsDelta = (current: number): { text: string | null; dir: 'up' | 'down' | 'flat' } => {
      if (obsPoints.length < 2) return { text: null, dir: 'flat' };
      const prev = obsPoints[0];
      const diff = current - prev;
      if (Math.abs(diff) < 0.01) return { text: '0.0%', dir: 'flat' };
      const pct = (diff / prev) * 100;
      return {
        text: `${diff > 0 ? '+' : ''}${pct.toFixed(1)}%`,
        dir: diff > 0 ? 'up' : 'down',
      };
    };

    if (key === 'vnIndex' && data.vnIndex) {
      const v = data.vnIndex;
      const pts =
        Array.isArray(v.sparkline7d) && v.sparkline7d.length >= 2
          ? v.sparkline7d
          : obsPoints;
      out.push({
        key,
        labelVi: 'VN-Index',
        labelEn: 'VN-Index',
        valueText: v.value.toLocaleString('vi-VN', { maximumFractionDigits: 1 }),
        deltaText: `${v.changePercent >= 0 ? '+' : ''}${v.changePercent.toFixed(2)}%`,
        deltaDirection: v.changePercent > 0 ? 'up' : v.changePercent < 0 ? 'down' : 'flat',
        points: pts,
        sourceNoteVi: pts.length >= 2 ? 'Xu hướng 7 phiên thực tế' : 'Cập nhật trực tiếp',
        sourceNoteEn: pts.length >= 2 ? 'Live 7-session trend' : 'Live snapshot',
      });
    } else if (key === 'goldSjc' && data.gold) {
      const val = data.gold.sjcSellMil ?? data.gold.vndPerTaelMil;
      if (typeof val === 'number') {
        const d = computeObsDelta(val);
        out.push({
          key,
          labelVi: 'Vàng SJC',
          labelEn: 'SJC Gold',
          valueText: `${val.toFixed(1)} tr/lượng`,
          deltaText: d.text,
          deltaDirection: d.dir,
          points: obsPoints,
          sourceNoteVi: obsPoints.length >= 2 ? `Theo dõi ${obsPoints.length} mốc ghi nhận` : 'Giá bán ra hiện tại',
          sourceNoteEn: obsPoints.length >= 2 ? `${obsPoints.length} recorded checks` : 'Current sell price',
        });
      }
    } else if (key === 'fuelRon95' && data.fuel) {
      const val = data.fuel.ron95Vnd;
      const d = computeObsDelta(val);
      out.push({
        key,
        labelVi: 'Xăng RON95-III',
        labelEn: 'RON95 Fuel',
        valueText: `${Math.round(val).toLocaleString('vi-VN')} ₫/L`,
        deltaText: d.text,
        deltaDirection: d.dir,
        points: obsPoints,
        sourceNoteVi: data.fuel.source || 'Giá niêm yết hiện hành',
        sourceNoteEn: data.fuel.source || 'Current pump price',
      });
    } else if (key === 'usdVnd' && data.fx) {
      const val = data.fx.usdVnd;
      const d = computeObsDelta(val);
      out.push({
        key,
        labelVi: 'Tỷ giá USD/VND',
        labelEn: 'USD/VND',
        valueText: `${Math.round(val).toLocaleString('vi-VN')} ₫`,
        deltaText: d.text,
        deltaDirection: d.dir,
        points: obsPoints,
        sourceNoteVi: obsPoints.length >= 2 ? `Theo dõi ${obsPoints.length} mốc ghi nhận` : 'Tỷ giá tham khảo',
        sourceNoteEn: obsPoints.length >= 2 ? `${obsPoints.length} recorded checks` : 'Reference rate',
      });
    } else if (key === 'btcUsd' && data.crypto) {
      const val = data.crypto.btcUsd;
      const chg = data.crypto.btcChange24h;
      out.push({
        key,
        labelVi: 'Bitcoin (BTC)',
        labelEn: 'Bitcoin (BTC)',
        valueText: `$${Math.round(val).toLocaleString('en-US')}`,
        deltaText: `${chg >= 0 ? '+' : ''}${chg.toFixed(1)}% (24h)`,
        deltaDirection: chg > 0 ? 'up' : chg < 0 ? 'down' : 'flat',
        points: obsPoints,
        sourceNoteVi: 'Cập nhật thị trường 24h',
        sourceNoteEn: 'Live 24h market feed',
      });
    } else if (key === 'aqi' && data.aqi) {
      const val = data.aqi.usAqi;
      const levelVi =
        val <= 50 ? 'Tốt' : val <= 100 ? 'Trung bình' : val <= 150 ? 'Kém' : 'Xấu';
      const levelEn =
        val <= 50 ? 'Good' : val <= 100 ? 'Moderate' : val <= 150 ? 'Sensitive' : 'Unhealthy';
      out.push({
        key,
        labelVi: `AQI ${data.city?.nameVi || ''}`.trim(),
        labelEn: `AQI ${data.city?.nameEn || ''}`.trim(),
        valueText: `${Math.round(val)} (${levelVi})`,
        deltaText: `PM2.5 ${data.aqi.pm25.toFixed(0)}`,
        deltaDirection: val > 100 ? 'up' : 'flat',
        points: obsPoints,
        sourceNoteVi: levelVi,
        sourceNoteEn: levelEn,
      });
    }

    if (out.length >= 3) break;
  }

  return out;
}

/* -------------------------------------------------------------------------- */
/*  #3 Personal Wallet Impact Calculator Detector                             */
/* -------------------------------------------------------------------------- */

export type WalletCalcTopic = 'fuel' | 'electricity' | 'tax' | 'loan' | 'fx' | 'gold';

const WALLET_CALC_PATTERNS: { topic: WalletCalcTopic; re: RegExp }[] = [
  { topic: 'fuel', re: /giá\s*xăng|ron\s*95|e5\s*ron|dầu\s*diesel|xăng\s*dầu|điều\s*hành\s*xăng/i },
  { topic: 'electricity', re: /giá\s*điện|evn|biểu\s*giá\s*điện|bậc\s*thang\s*điện|hóa\s*đơn\s*điện|tiền\s*điện/i },
  { topic: 'tax', re: /thuế\s*tncn|thuế\s*thu\s*nhập\s*cá\s*nhân|giảm\s*trừ\s*gia\s*cảnh|lương\s*cơ\s*sở|lương\s*tối\s*thiểu/i },
  { topic: 'loan', re: /lãi\s*suất\s*vay|cho\s*vay\s*mua\s*nhà|lãi\s*suất\s*ngân\s*hàng|gói\s*tín\s*dụng|trả\s*góp|thả\s*nổi/i },
  { topic: 'gold', re: /vàng\s*sjc|giá\s*vàng|vàng\s*nhẫn|lượng\s*vàng/i },
  { topic: 'fx', re: /tỷ\s*giá|usd\/?vnd|đô\s*la\s*mỹ|ngoại\s*tệ/i },
];

export function detectWalletImpactTopic(article: NewsArticle): WalletCalcTopic | null {
  const hay = `${article.titleVi} ${article.summaryVi} ${(article.contentVi || '').slice(0, 900)}`;
  for (const item of WALLET_CALC_PATTERNS) {
    if (item.re.test(hay)) return item.topic;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  #5 Smart Entity Directory & Extractor                                     */
/* -------------------------------------------------------------------------- */

export interface EntityProfile {
  id: string;
  name: string;
  kindVi: string;
  kindEn: string;
  ticker?: string;
  descVi: string;
  descEn: string;
  patterns: RegExp[];
}

export const ENTITY_DIRECTORY: EntityProfile[] = [
  {
    id: 'sbv',
    name: 'Ngân hàng Nhà nước',
    kindVi: 'Cơ quan',
    kindEn: 'Central Bank',
    descVi: 'Cơ quan điều hành chính sách tiền tệ, tỷ giá trung tâm, lãi suất và ổn định hệ thống ngân hàng Việt Nam.',
    descEn: 'Vietnam’s central bank managing monetary policy, FX rates, interest rates, and banking stability.',
    patterns: [/ngân\s+hàng\s+nhà\s+nước|\bnhnn\b/i],
  },
  {
    id: 'mof',
    name: 'Bộ Tài chính',
    kindVi: 'Cơ quan',
    kindEn: 'Ministry',
    descVi: 'Cơ quan quản lý ngân sách nhà nước, thuế, phí, thị trường chứng khoán và bảo hiểm.',
    descEn: 'Oversees national budget, taxation, public finance, capital markets, and insurance.',
    patterns: [/bộ\s+tài\s+chính/i],
  },
  {
    id: 'moet',
    name: 'Bộ GD&ĐT',
    kindVi: 'Cơ quan',
    kindEn: 'Ministry',
    descVi: 'Cơ quan phụ trách chương trình giáo dục, tuyển sinh đại học và kỳ thi tốt nghiệp THPT.',
    descEn: 'Regulates national education curriculum, university admissions, and high school exams.',
    patterns: [/bộ\s+gd&?đt|bộ\s+giáo\s+dục/i],
  },
  {
    id: 'moit',
    name: 'Bộ Công Thương',
    kindVi: 'Cơ quan',
    kindEn: 'Ministry',
    descVi: 'Điều hành thương mại, xuất nhập khẩu, năng lượng, điện lực và bình ổn giá xăng dầu.',
    descEn: 'Manages trade, energy policy, power grids, and domestic fuel price regulation.',
    patterns: [/bộ\s+công\s+thương/i],
  },
  {
    id: 'hcm_gov',
    name: 'UBND TP.HCM',
    kindVi: 'Địa phương',
    kindEn: 'City Gov',
    descVi: 'Cơ quan hành chính điều hành đô thị, giao thông metro, đầu tư công và kinh tế TP.HCM.',
    descEn: 'Municipal government overseeing transit, metro projects, and economic planning in Ho Chi Minh City.',
    patterns: [/ubnd\s+tp\.?\s*hcm|chủ\s+tịch\s+ubnd\s+tp\.?\s*hcm/i],
  },
  {
    id: 'hn_gov',
    name: 'UBND TP Hà Nội',
    kindVi: 'Địa phương',
    kindEn: 'City Gov',
    descVi: 'Cơ quan điều hành quy hoạch thủ đô, vành đai, giao thông và chất lượng môi trường Hà Nội.',
    descEn: 'Municipal authority managing urban planning, ring roads, transit, and air quality in Hanoi.',
    patterns: [/ubnd\s+(?:tp\.?\s*)?hà\s+nội/i],
  },
  {
    id: 'vingroup',
    name: 'Vingroup',
    ticker: 'VIC',
    kindVi: 'Tập đoàn',
    kindEn: 'Conglomerate',
    descVi: 'Tập đoàn tư nhân đa ngành lớn tại Việt Nam hoạt động trong bất động sản (Vinhomes), xe điện (VinFast) và công nghệ.',
    descEn: 'Major Vietnamese conglomerate spanning real estate (Vinhomes), EVs (VinFast), and technology.',
    patterns: [/\bvingroup\b|\bvinhomes\b|\bvinfast\b/i],
  },
  {
    id: 'fpt',
    name: 'FPT',
    ticker: 'FPT',
    kindVi: 'Công nghệ',
    kindEn: 'Tech Corp',
    descVi: 'Tập đoàn công nghệ hàng đầu Việt Nam về xuất khẩu phần mềm, AI, bán dẫn và viễn thông.',
    descEn: 'Vietnam’s leading technology group in IT services, AI, semiconductors, and telecom.',
    patterns: [/\bfpt\b/i],
  },
  {
    id: 'vietcombank',
    name: 'Vietcombank',
    ticker: 'VCB',
    kindVi: 'Ngân hàng',
    kindEn: 'Bank',
    descVi: 'Ngân hàng thương mại nhà nước có vốn hóa và thanh khoản dẫn đầu thị trường Việt Nam.',
    descEn: 'Vietnam’s largest bank by market capitalization and a key FX rate benchmark.',
    patterns: [/\bvietcombank\b|\bvcb\b/i],
  },
  {
    id: 'hoaphat',
    name: 'Hòa Phát',
    ticker: 'HPG',
    kindVi: 'Công nghiệp',
    kindEn: 'Industrial',
    descVi: 'Nhà sản xuất thép lớn nhất Việt Nam và khu vực Đông Nam Á.',
    descEn: 'Largest steel manufacturer in Vietnam and Southeast Asia.',
    patterns: [/hòa\s+phát|\bhpg\b/i],
  },
  {
    id: 'evn',
    name: 'EVN',
    kindVi: 'Năng lượng',
    kindEn: 'Utility',
    descVi: 'Tập đoàn Điện lực Việt Nam, vận hành hệ thống truyền tải và phân phối điện toàn quốc.',
    descEn: 'Vietnam’s state electricity utility managing national generation, transmission, and distribution.',
    patterns: [/\bevn\b|tập\s+đoàn\s+điện\s+lực/i],
  },
  {
    id: 'viettel',
    name: 'Viettel',
    kindVi: 'Viễn thông',
    kindEn: 'Telecom',
    descVi: 'Tập đoàn viễn thông, công nghiệp quốc phòng và hạ tầng số 5G hàng đầu Việt Nam.',
    descEn: 'Vietnam’s largest telecom, cybersecurity, and 5G digital infrastructure group.',
    patterns: [/\bviettel\b/i],
  },
  {
    id: 'fed',
    name: 'Cục Dự trữ Liên bang Mỹ (Fed)',
    kindVi: 'Tài chính QT',
    kindEn: 'Central Bank',
    descVi: 'Ngân hàng trung ương Mỹ quyết định lãi suất USD, tác động trực tiếp đến vàng, chứng khoán và tỷ giá toàn cầu.',
    descEn: 'U.S. central bank steering global USD rates, gold, equities, and emerging-market FX.',
    patterns: [/\bfed\b|cục\s+dự\s+trữ\s+liên\s+bang/i],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    kindVi: 'AI toàn cầu',
    kindEn: 'AI Lab',
    descVi: 'Tổ chức nghiên cứu và phát triển trí tuệ nhân tạo đứng sau hệ sinh thái ChatGPT và các mô hình đa phương thức.',
    descEn: 'Leading artificial intelligence lab behind ChatGPT and multimodal foundation models.',
    patterns: [/\bopenai\b|\bchatgpt\b/i],
  },
  {
    id: 'nvidia',
    name: 'Nvidia',
    ticker: 'NVDA',
    kindVi: 'Bán dẫn',
    kindEn: 'Semiconductors',
    descVi: 'Hãng thiết kế chip GPU thống lĩnh hạ tầng huấn luyện và suy luận AI toàn cầu.',
    descEn: 'Global leader in GPU compute hardware powering AI training and data centers.',
    patterns: [/\bnvidia\b/i],
  },
  {
    id: 'apple',
    name: 'Apple',
    ticker: 'AAPL',
    kindVi: 'Công nghệ',
    kindEn: 'Big Tech',
    descVi: 'Tập đoàn công nghệ Mỹ phát triển iPhone, Mac và hệ sinh thái phần cứng – dịch vụ toàn cầu.',
    descEn: 'Global consumer technology giant behind iPhone, Mac, and Apple services.',
    patterns: [/\bapple\b|\biphone\b/i],
  },
  {
    id: 'google',
    name: 'Google',
    ticker: 'GOOGL',
    kindVi: 'Công nghệ',
    kindEn: 'Big Tech',
    descVi: 'Tập đoàn công nghệ toàn cầu dẫn đầu về tìm kiếm, Android, điện toán đám mây và AI.',
    descEn: 'Global technology leader in search, Android, cloud infrastructure, and AI.',
    patterns: [/\bgoogle\b|\bandroid\b/i],
  },
  {
    id: 'who',
    name: 'WHO',
    kindVi: 'Y tế QT',
    kindEn: 'Health Org',
    descVi: 'Tổ chức Y tế Thế giới thuộc Liên Hợp Quốc, điều phối ứng phó dịch bệnh và chuẩn y tế toàn cầu.',
    descEn: 'United Nations agency coordinating global public health responses and medical standards.',
    patterns: [/\bwho\b|tổ\s+chức\s+y\s+tế\s+thế\s+giới/i],
  },
];

export interface DetectedEntityMatch {
  entity: EntityProfile;
  relatedArticles: NewsArticle[];
}

export function extractArticleEntities(
  article: NewsArticle,
  allArticles: NewsArticle[]
): DetectedEntityMatch[] {
  const hay = `${article.titleVi} ${article.summaryVi} ${(article.contentVi || '').slice(0, 1800)} ${article.tags.join(' ')}`;
  const matches: DetectedEntityMatch[] = [];

  for (const entity of ENTITY_DIRECTORY) {
    if (!entity.patterns.some((re) => re.test(hay))) continue;
    const related = allArticles
      .filter((a) => {
        if (a.id === article.id) return false;
        const aHay = `${a.titleVi} ${a.summaryVi} ${a.tags.join(' ')}`;
        return entity.patterns.some((re) => re.test(aHay));
      })
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 6);

    matches.push({ entity, relatedArticles: related });
    if (matches.length >= 6) break;
  }

  return matches;
}

/* -------------------------------------------------------------------------- */
/*  #4 Interactive News Map (Vietnam + World vector nodes)                    */
/* -------------------------------------------------------------------------- */

export type NewsMapScope = 'vn' | 'world';

export interface NewsMapNode {
  id: string;
  scope: NewsMapScope;
  nameVi: string;
  nameEn: string;
  x: number; // SVG coordinate 0..400 (VN) or 0..640 (World)
  y: number;
  cityKey?: string;
  patterns: RegExp[];
}

export const NEWS_MAP_NODES: NewsMapNode[] = [
  // Vietnam (viewBox 0 0 360 440)
  {
    id: 'hanoi',
    scope: 'vn',
    nameVi: 'Hà Nội',
    nameEn: 'Hanoi',
    x: 162,
    y: 92,
    cityKey: 'hanoi',
    patterns: VN_LOCAL_REGIONS.hanoi.patterns,
  },
  {
    id: 'haiphong',
    scope: 'vn',
    nameVi: 'Hải Phòng / QN',
    nameEn: 'Hai Phong / QN',
    x: 205,
    y: 102,
    cityKey: 'haiphong',
    patterns: VN_LOCAL_REGIONS.haiphong.patterns,
  },
  {
    id: 'danang',
    scope: 'vn',
    nameVi: 'Đà Nẵng / Trung Bộ',
    nameEn: 'Da Nang / Central',
    x: 210,
    y: 222,
    cityKey: 'danang',
    patterns: [
      ...VN_LOCAL_REGIONS.danang.patterns,
      /huế|nghệ\s+an|thanh\s+hóa|quảng\s+bình|quảng\s+ngãi|hà\s+tĩnh/i,
    ],
  },
  {
    id: 'nhatrang',
    scope: 'vn',
    nameVi: 'Nha Trang / Tây Nguyên',
    nameEn: 'Nha Trang / Highlands',
    x: 226,
    y: 304,
    cityKey: 'nhatrang',
    patterns: [
      ...VN_LOCAL_REGIONS.nhatrang.patterns,
      /tây\s+nguyên|đắk\s+lắk|gia\s+lai|kon\s+tum|buôn\s+ma\s+thuột|bình\s+thuận/i,
    ],
  },
  {
    id: 'hcm',
    scope: 'vn',
    nameVi: 'TP.HCM / Đông Nam Bộ',
    nameEn: 'HCMC / Southeast',
    x: 174,
    y: 356,
    cityKey: 'hcm',
    patterns: [
      ...VN_LOCAL_REGIONS.hcm.patterns,
      /bình\s+dương|đồng\s+nai|bà\s+rịa|vũng\s+tàu|tây\s+ninh|long\s+an/i,
    ],
  },
  {
    id: 'cantho',
    scope: 'vn',
    nameVi: 'Cần Thơ / ĐBSCL',
    nameEn: 'Can Tho / Mekong',
    x: 132,
    y: 392,
    cityKey: 'cantho',
    patterns: VN_LOCAL_REGIONS.cantho.patterns,
  },

  // World (viewBox 0 0 640 300)
  {
    id: 'north_america',
    scope: 'world',
    nameVi: 'Bắc Mỹ',
    nameEn: 'North America',
    x: 135,
    y: 108,
    patterns: [/\bmỹ\b|hoa\s+kỳ|\busa?\b|new\s+york|washington|trump|canada|silicon\s+valley|california/i],
  },
  {
    id: 'europe',
    scope: 'world',
    nameVi: 'Châu Âu',
    nameEn: 'Europe',
    x: 332,
    y: 86,
    patterns: [/châu\s+âu|\beu\b|anh|pháp|đức|nga|ukraine|italia|tây\s+ban\s+nha|london|paris|nato/i],
  },
  {
    id: 'middle_east',
    scope: 'world',
    nameVi: 'Trung Đông',
    nameEn: 'Middle East',
    x: 394,
    y: 132,
    patterns: [/trung\s+đông|israel|gaza|iran|palestine|dubai|ả\s+rập|saudi|qatar|opec/i],
  },
  {
    id: 'east_asia',
    scope: 'world',
    nameVi: 'Đông Á',
    nameEn: 'East Asia',
    x: 508,
    y: 112,
    patterns: [/trung\s+quốc|nhật\s+bản|hàn\s+quốc|triều\s+tiên|đài\s+loan|bắc\s+kinh|tokyo|seoul/i],
  },
  {
    id: 'southeast_asia',
    scope: 'world',
    nameVi: 'Đông Nam Á',
    nameEn: 'Southeast Asia',
    x: 496,
    y: 170,
    patterns: [/thái\s+lan|singapore|indonesia|malaysia|philippines|campuchia|lào|asean|myanmar/i],
  },
  {
    id: 'australia',
    scope: 'world',
    nameVi: 'Châu Đại Dương',
    nameEn: 'Oceania',
    x: 544,
    y: 230,
    patterns: [/\búc\b|australia|sydney|melbourne|new\s+zealand/i],
  },
];

export interface NewsMapBucket {
  node: NewsMapNode;
  articles: NewsArticle[];
}

export function buildNewsMapBuckets(
  articles: NewsArticle[],
  scope: NewsMapScope
): NewsMapBucket[] {
  const nodes = NEWS_MAP_NODES.filter((n) => n.scope === scope);
  return nodes.map((node) => {
    const matched = articles.filter((art) => {
      const hay = `${art.titleVi} ${art.summaryVi} ${art.tags.join(' ')}`;
      return node.patterns.some((re) => re.test(hay));
    });
    return { node, articles: matched };
  });
}

/* -------------------------------------------------------------------------- */
/*  #6 Media Lens & Blindspot Analysis (Ground News style)                    */
/* -------------------------------------------------------------------------- */

export type OutletBeat = 'mainstream' | 'finance' | 'tech' | 'international' | 'general';

export const OUTLET_BEAT_META: Record<
  OutletBeat,
  { labelVi: string; labelEn: string; colorClass: string; barClass: string }
> = {
  mainstream: {
    labelVi: 'Chính thống',
    labelEn: 'Mainstream',
    colorClass: 'text-[#B91C1C] dark:text-[#F87171]',
    barClass: 'bg-[#B91C1C] dark:bg-[#EF4444]',
  },
  finance: {
    labelVi: 'Kinh tế',
    labelEn: 'Finance',
    colorClass: 'text-amber-700 dark:text-amber-400',
    barClass: 'bg-amber-600 dark:bg-amber-400',
  },
  tech: {
    labelVi: 'Công nghệ',
    labelEn: 'Tech',
    colorClass: 'text-blue-700 dark:text-blue-400',
    barClass: 'bg-blue-600 dark:bg-blue-400',
  },
  international: {
    labelVi: 'Quốc tế',
    labelEn: 'Global',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
    barClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  general: {
    labelVi: 'Tổng hợp',
    labelEn: 'General',
    colorClass: 'text-stone-600 dark:text-stone-400',
    barClass: 'bg-stone-500 dark:bg-stone-400',
  },
};

export function classifyOutletBeat(sourceName: string): OutletBeat {
  const s = foldText(sourceName);
  if (/vnexpress|tuoi tre|thanh nien|dan tri|vietnamnet|nguoi lao dong|tien phong|lao dong|nhandan|tin moi/.test(s)) {
    return 'mainstream';
  }
  if (/cafef|vietstock|baodautu|kinh te|tai chinh|vneconomy|bloomberg|ft|market|nhip cau|doanh nhan|ndh/.test(s)) {
    return 'finance';
  }
  if (/genk|sohoa|tinhte|tech|verge|wired|ars|ictnews|cong nghe|vnreview|engadget/.test(s)) {
    return 'tech';
  }
  if (/bbc|reuters|cnn|ap\b|guardian|nyt|wsj|cnbc|al jazeera|nikkei|scmp|france/.test(s)) {
    return 'international';
  }
  return 'general';
}

export interface MediaLensStory extends DedupedArticleGroup {
  beatCounts: Record<OutletBeat, number>;
  beatShares: { beat: OutletBeat; count: number; pct: number }[];
  isBlindspot: boolean;
  blindspotReasonVi: string;
  blindspotReasonEn: string;
}

export function analyzeMediaLens(articles: NewsArticle[]): {
  stories: MediaLensStory[];
  overallBeats: { beat: OutletBeat; count: number; pct: number }[];
  blindspotCount: number;
  corroboratedCount: number;
} {
  const groups = deduplicateAndVerifyArticles(articles);
  const overallMap: Record<OutletBeat, number> = {
    mainstream: 0,
    finance: 0,
    tech: 0,
    international: 0,
    general: 0,
  };

  for (const art of articles) {
    overallMap[classifyOutletBeat(art.sourceName)] += 1;
  }

  const totalArticles = Math.max(1, articles.length);
  const overallBeats = (Object.keys(overallMap) as OutletBeat[])
    .filter((b) => overallMap[b] > 0)
    .map((beat) => ({
      beat,
      count: overallMap[beat],
      pct: Math.round((overallMap[beat] / totalArticles) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const stories: MediaLensStory[] = groups.map((group) => {
    const beatCounts: Record<OutletBeat, number> = {
      mainstream: 0,
      finance: 0,
      tech: 0,
      international: 0,
      general: 0,
    };
    const allSources = group.sources;
    for (const src of allSources) {
      beatCounts[classifyOutletBeat(src)] += 1;
    }
    const denom = Math.max(1, allSources.length);
    const beatShares = (Object.keys(beatCounts) as OutletBeat[])
      .filter((b) => beatCounts[b] > 0)
      .map((beat) => ({
        beat,
        count: beatCounts[beat],
        pct: Math.round((beatCounts[beat] / denom) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    const hasMetric = /\d+[.,]?\d*\s*(%|tỉ|tỷ|triệu|usd|đồng)/i.test(group.primary.titleVi || '');
    const isImportantCat =
      group.primary.isBreaking ||
      group.primary.category === 'kinh-doanh' ||
      group.primary.category === 'cong-nghe' ||
      group.primary.category === 'the-gioi' ||
      group.primary.category === 'suc-khoe';
    const singleBeatOnly = beatShares.length === 1;
    const isBlindspot =
      (group.sourceCount === 1 && (hasMetric || isImportantCat)) ||
      (group.sourceCount >= 2 && singleBeatOnly && beatShares[0].beat !== 'mainstream');

    const blindspotReasonVi =
      group.sourceCount === 1
        ? `Mới có 1 nguồn (${group.sources[0]}) đưa tin`
        : `Chỉ tập trung ở nhóm ${OUTLET_BEAT_META[beatShares[0].beat].labelVi}`;
    const blindspotReasonEn =
      group.sourceCount === 1
        ? `Single-outlet report (${group.sources[0]})`
        : `Covered only by ${OUTLET_BEAT_META[beatShares[0].beat].labelEn} outlets`;

    return {
      ...group,
      beatCounts,
      beatShares,
      isBlindspot,
      blindspotReasonVi,
      blindspotReasonEn,
    };
  });

  // Prioritize high corroboration or blindspot stories
  stories.sort((a, b) => b.sourceCount - a.sourceCount);

  return {
    stories,
    overallBeats,
    blindspotCount: stories.filter((s) => s.isBlindspot).length,
    corroboratedCount: stories.filter((s) => s.sourceCount >= 2).length,
  };
}
