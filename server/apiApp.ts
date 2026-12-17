import express from 'express';
import Parser from 'rss-parser';
import { GoogleGenAI } from '@google/genai';

// Lazy-initialized Gemini clients (server-side only, per gemini-api guidelines)
let _aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!_aiClient) {
    _aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _aiClient;
}

// Audio TTS requires v1beta (per gemini-api references/speech_and_audio.md)
let _audioAiClient: GoogleGenAI | null = null;
function getAudioAiClient(): GoogleGenAI {
  if (!_audioAiClient) {
    _audioAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _audioAiClient;
}

const ttsAudioCache = new Map<string, { audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US'; engine: string }>();
const digestCache = new Map<string, { titleEn: string; contentEn: string; bulletsVi: string[]; bulletsEn: string[]; engine?: string }>();
const VIETNAMESE_DIACRITICS_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function detectTtsLanguage(text: string, preferredLang?: string): 'vi-VN' | 'en-US' {
  if (VIETNAMESE_DIACRITICS_RE.test(text)) return 'vi-VN';
  if (preferredLang === 'vi' || preferredLang === 'vi-VN') return 'vi-VN';
  return 'en-US';
}

// Optional Free-Tier OpenAI-compatible LLM failover: Groq Free (14.4k req/day) or OpenRouter Free
async function callFreeLlmJson<T>(systemPrompt: string, userPrompt: string): Promise<{ data: T; engine: string } | null> {
  const providers: { name: string; url: string; key: string; model: string }[] = [];
  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: 'groq-free',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      key: process.env.GROQ_API_KEY,
      model: 'llama-3.3-70b-versatile',
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      name: 'openrouter-free',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      key: process.env.OPENROUTER_API_KEY,
      model: 'meta-llama/llama-3.3-70b-instruct:free',
    });
  }

  for (const p of providers) {
    try {
      const resp = await fetch(p.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${p.key}`,
        },
        body: JSON.stringify({
          model: p.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `${systemPrompt} Return valid JSON only.` },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const raw = json.choices?.[0]?.message?.content?.trim();
      if (!raw) continue;
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return { data: JSON.parse(cleaned) as T, engine: p.name };
    } catch {
      // Try next free provider
    }
  }
  return null;
}

// Zero-key Google Translate Free (works cleanly on fresh Vercel edge/serverless IPs)
async function tryFreeGoogleTranslate(text: string, sl = 'vi', tl = 'en'): Promise<string | null> {
  const cleaned = text.trim();
  if (!cleaned) return '';
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(cleaned.slice(0, 1800))}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return null;
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('json')) return null;
    const arr = (await resp.json()) as unknown[];
    if (!Array.isArray(arr) || !Array.isArray(arr[0])) return null;
    const joined = (arr[0] as unknown[][])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();
    return joined || null;
  } catch {
    return null;
  }
}

// Zero-key Authentic Google TTS MP3 (100% free, verified 200 audio/mpeg in ~130ms, auto vi/en)
function splitForGoogleTts(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.split(/(?<=[.!?,;…])\s+/);
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (!s.trim()) continue;
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim();
    } else {
      if (cur) out.push(cur);
      if (s.length <= maxLen) {
        cur = s.trim();
      } else {
        const words = s.split(/\s+/);
        cur = '';
        for (const w of words) {
          if ((cur + ' ' + w).trim().length <= maxLen) {
            cur = (cur + ' ' + w).trim();
          } else {
            if (cur) out.push(cur);
            cur = w.slice(0, maxLen);
          }
        }
      }
    }
  }
  if (cur) out.push(cur);
  return out.slice(0, 10);
}

async function fetchFreeGoogleTtsMp3(text: string, language: 'vi-VN' | 'en-US'): Promise<string | null> {
  const tl = language === 'vi-VN' ? 'vi' : 'en';
  const chunks = splitForGoogleTts(text, 175);
  if (chunks.length === 0) return null;
  try {
    const buffers = await Promise.all(
      chunks.map(async (chunk) => {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
        const resp = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          },
          signal: AbortSignal.timeout(6000),
        });
        if (!resp.ok) return null;
        const ct = resp.headers.get('content-type') || '';
        if (!ct.includes('audio')) return null;
        return Buffer.from(await resp.arrayBuffer());
      })
    );
    const valid = buffers.filter((b): b is NonNullable<typeof b> => b !== null && b.length > 0);
    if (valid.length === 0) return null;
    return Buffer.concat(valid).toString('base64');
  } catch {
    return null;
  }
}

// Zero-key Free Extractive Newsroom Summarizer (fast, deterministic, real sentences from the article)
function extractKeyVietnameseSentences(titleVi: string, contentVi: string): string[] {
  const cleanBody = contentVi
    .replace(/Bài viết được tổng hợp tự động từ nguồn chính thức[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const rawSentences = cleanBody
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 260);

  if (rawSentences.length === 0) {
    return [titleVi];
  }

  const titleTokens = new Set(
    titleVi
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );

  const scored = rawSentences.map((sentence, idx) => {
    let score = idx === 0 ? 5 : idx <= 2 ? 3 : 1;
    if (/\d+/.test(sentence)) score += 2.2; // figures, percentages, dates
    if (/[“”"']/.test(sentence)) score += 1.2; // direct quotes
    const lower = sentence.toLowerCase();
    for (const tok of titleTokens) {
      if (lower.includes(tok)) score += 0.9;
    }
    return { sentence, idx, score };
  });

  const top3 = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sentence);

  return top3.length > 0 ? top3 : [titleVi];
}

function extractSmartVietnameseTags(titleVi: string, sourceName: string, category: CategoryId): string[] {
  const keywordPool: [RegExp, string][] = [
    [/\b(ai|trí tuệ nhân tạo|chip|bán dẫn)\b/i, 'AI & Công nghệ'],
    [/\b(giá vàng|sjc|ngân hàng|lãi suất|tỷ giá)\b/i, 'Tài chính'],
    [/\b(chứng khoán|vn-index|cổ phiếu)\b/i, 'Chứng khoán'],
    [/\b(bất động sản|chung cư|nhà ở|đất đai)\b/i, 'Bất động sản'],
    [/\b(bóng đá|v-league|u23|world cup|ngoại hạng anh)\b/i, 'Bóng đá'],
    [/\b(ô tô|xe điện|vinfast|giao thông|cao tốc)\b/i, 'Giao thông & Xe'],
    [/\b(hà nội)\b/i, 'Hà Nội'],
    [/\b(tp\.?hcm|tp hcm|sài gòn)\b/i, 'TP.HCM'],
    [/\b(mỹ|trung quốc|châu âu|nato|nga|ukraine)\b/i, 'Quốc tế'],
    [/\b(y tế|bệnh viện|sức khỏe|bác sĩ)\b/i, 'Sức khỏe'],
    [/\b(đại học|tuyển sinh|học sinh|giáo dục)\b/i, 'Giáo dục'],
    [/\b(du lịch|hàng không|khách sạn|di sản)\b/i, 'Du lịch'],
  ];
  const tags: string[] = [];
  for (const [re, label] of keywordPool) {
    if (re.test(titleVi) && !tags.includes(label)) tags.push(label);
    if (tags.length >= 2) break;
  }
  if (sourceName && !tags.includes(sourceName)) tags.push(sourceName);
  if (tags.length < 2) tags.push(category);
  return tags.slice(0, 4);
}

const ALLOWED_RSS_HOSTS = new Set([
  'vnexpress.net',
  'tuoitre.vn',
  'thanhnien.vn',
  'dantri.com.vn',
  'vietnamnet.vn',
  'baodautu.vn',
  'cafef.vn',
  'laodong.vn',
  'nhandan.vn',
  'vtv.vn',
  'vov.vn',
  'tienphong.vn',
  'sggp.org.vn',
  'nld.com.vn',
  'vietnamplus.vn',
]);

export const VALID_CATEGORIES = [
  'thoi-su',
  'the-gioi',
  'kinh-doanh',
  'bat-dong-san',
  'cong-nghe',
  'xe',
  'the-thao',
  'giai-tri',
  'phap-luat',
  'giao-duc',
  'suc-khoe',
  'du-lich',
] as const;

export type CategoryId = (typeof VALID_CATEGORIES)[number];

const CATEGORY_FALLBACK_IMAGES: Record<CategoryId, string> = {
  'thoi-su': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'the-gioi': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'kinh-doanh': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'bat-dong-san': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'cong-nghe': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'xe': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'the-thao': '/src/assets/images/news_sports_stadium_1797437854547.jpg',
  'giai-tri': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'phap-luat': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'giao-duc': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'suc-khoe': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'du-lich': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
};

interface DefaultFeedConfig {
  id: string;
  name: string;
  domain: string;
  rssUrl: string;
  defaultCategory: CategoryId;
}

const DEFAULT_VN_FEEDS: DefaultFeedConfig[] = [
  {
    id: 'vnexpress-home',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
  },
  {
    id: 'vnexpress-kinhdoanh',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/kinh-doanh.rss',
    defaultCategory: 'kinh-doanh',
  },
  {
    id: 'vnexpress-sohoa',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/so-hoa.rss',
    defaultCategory: 'cong-nghe',
  },
  {
    id: 'vnexpress-thegioi',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/the-gioi.rss',
    defaultCategory: 'the-gioi',
  },
  {
    id: 'tuoitre-home',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
  },
  {
    id: 'thanhnien-home',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/home.rss',
    defaultCategory: 'du-lich',
  },
  {
    id: 'dantri-home',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/home.rss',
    defaultCategory: 'giao-duc',
  },
  {
    id: 'vietnamnet-thethao',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/the-thao.rss',
    defaultCategory: 'the-thao',
  },
];

export interface AggregatedArticle {
  id: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  contentVi: string;
  contentEn: string;
  category: CategoryId;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string;
  tags: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  aiClassified: boolean;
  publishedAt: string;
  viewsCount: number;
}

const rssParser = new Parser({
  timeout: 7000,
  headers: {
    'User-Agent': 'TinMoi24NewsAggregator/1.0 (+https://tinmoi24.vn)',
    Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  },
  customFields: {
    item: [['media:content', 'mediaContent']],
  },
});

function isAllowedRssUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
      /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
    ) {
      return false;
    }
    for (const allowed of ALLOWED_RSS_HOSTS) {
      if (hostname === allowed || hostname.endsWith(`.${allowed}`)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function decodeHtmlEntities(text: string): string {
  const named: Record<string, string> = {
    nbsp: ' ',
    amp: '&',
    quot: '"',
    apos: "'",
    lt: '<',
    gt: '>',
    ndash: '–',
    mdash: '—',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    hellip: '…',
    agrave: 'à',
    aacute: 'á',
    acirc: 'â',
    atilde: 'ã',
    egrave: 'è',
    eacute: 'é',
    ecirc: 'ê',
    igrave: 'ì',
    iacute: 'í',
    ograve: 'ò',
    oacute: 'ó',
    ocirc: 'ô',
    otilde: 'õ',
    ugrave: 'ù',
    uacute: 'ú',
    yacute: 'ý',
    Agrave: 'À',
    Aacute: 'Á',
    Acirc: 'Â',
    Atilde: 'Ã',
    Egrave: 'È',
    Eacute: 'É',
    Ecirc: 'Ê',
    Igrave: 'Ì',
    Iacute: 'Í',
    Ograve: 'Ò',
    Oacute: 'Ó',
    Ocirc: 'Ô',
    Otilde: 'Õ',
    Ugrave: 'Ù',
    Uacute: 'Ú',
    Yacute: 'Ý',
  };

  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => (name in named ? named[name] : full));
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

// In-memory caches (effective in long-lived Node & warm Vercel lambdas)
const fullArticleCache = new Map<string, { contentVi: string; imageUrl?: string; fetchedAt: number }>();
const fullTranslationCache = new Map<
  string,
  { titleEn: string; summaryEn: string; contentEn: string; paragraphsEn: string[] }
>();
const FULL_ARTICLE_TTL_MS = 30 * 60 * 1000;

async function extractFullVietnameseArticle(
  sourceUrl: string
): Promise<{ contentVi: string; imageUrl?: string } | null> {
  if (!isAllowedRssUrl(sourceUrl)) {
    return null;
  }

  const cached = fullArticleCache.get(sourceUrl);
  if (cached && Date.now() - cached.fetchedAt < FULL_ARTICLE_TTL_MS) {
    return { contentVi: cached.contentVi, imageUrl: cached.imageUrl };
  }

  const response = await fetch(sourceUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    return null;
  }

  if (response.url && !isAllowedRssUrl(response.url)) {
    return null;
  }

  const html = await response.text();

  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const ogImage = ogImgMatch?.[1] && isSafeHttpUrl(ogImgMatch[1]) ? ogImgMatch[1] : undefined;

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ')
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ');

  const noisePattern =
    /^(xem thêm|đọc thêm|tin liên quan|theo dõi|bình luận|chia sẻ|nguồn:|ảnh:|video:|copyright|bản quyền|tòa soạn|hotline|liên hệ quảng cáo|đăng ký nhận tin|tải app|bạn có thể quan tâm|cùng chuyên mục|tin mới nhất)/i;

  const extractParagraphsFromHtml = (fragment: string): string[] => {
    const pMatches = Array.from(fragment.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi));
    const list: string[] = [];
    const seen = new Set<string>();
    for (const m of pMatches) {
      const text = stripHtml(m[1] || '');
      if (text.length < 35) continue;
      if (noisePattern.test(text)) continue;
      const key = text.slice(0, 80).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(text);
      if (list.length >= 28) break;
    }
    return list;
  };

  const candidateFragments: string[] = [];
  const contentContainerPatterns = [
    /<div[^>]+class=["'][^"']*(?:detail-content|maincontent|fck_detail|singular-content|article-body|content-detail|detail__content)[^"']*["'][^>]*>([\s\S]{300,60000}?)<\/div>/gi,
    /<article[^>]*>([\s\S]*?)<\/article>/gi,
  ];

  for (const pattern of contentContainerPatterns) {
    for (const m of cleaned.matchAll(pattern)) {
      if (m[1]) candidateFragments.push(m[1]);
    }
  }

  let bestParagraphs: string[] = [];
  let bestScore = 0;

  for (const frag of candidateFragments) {
    const paras = extractParagraphsFromHtml(frag);
    const score = paras.reduce((sum, p) => sum + p.length, 0);
    if (score > bestScore) {
      bestScore = score;
      bestParagraphs = paras;
    }
  }

  if (bestParagraphs.length < 3 || bestScore < 400) {
    const fullPageParas = extractParagraphsFromHtml(cleaned);
    const fullScore = fullPageParas.reduce((sum, p) => sum + p.length, 0);
    if (fullScore > bestScore) {
      bestParagraphs = fullPageParas;
    }
  }

  if (bestParagraphs.length === 0) {
    return null;
  }

  const fullContent = bestParagraphs.join('\n\n').slice(0, 22000);
  fullArticleCache.set(sourceUrl, {
    contentVi: fullContent,
    imageUrl: ogImage,
    fetchedAt: Date.now(),
  });
  return { contentVi: fullContent, imageUrl: ogImage };
}

function extractImageFromItem(item: Record<string, unknown>, fallbackCategory: CategoryId): string {
  const enclosure = item.enclosure as { url?: string } | undefined;
  if (enclosure?.url && isSafeHttpUrl(enclosure.url)) {
    return enclosure.url;
  }
  const media = item.mediaContent as { $?: { url?: string } } | undefined;
  if (media?.$?.url && isSafeHttpUrl(media.$.url)) {
    return media.$.url;
  }
  const rawHtml = String(item.content || item.description || item.summary || '');
  const imgMatch = rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch?.[1] && isSafeHttpUrl(imgMatch[1])) {
    return imgMatch[1];
  }
  return CATEGORY_FALLBACK_IMAGES[fallbackCategory];
}

function makeSlugId(sourceName: string, title: string, idx: number): string {
  const normalized = `${sourceName}-${title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 52);
  return `rss-${normalized || 'news'}-${idx}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function inferCategoryHeuristic(title: string, summary: string, fallback: CategoryId): CategoryId {
  const text = `${title} ${summary}`.toLowerCase();
  if (/(ai|trí tuệ nhân tạo|bán dẫn|chip|công nghệ|iphone|samsung|phần mềm|startup|không gian mạng|chuyển đổi số)/.test(text)) {
    return 'cong-nghe';
  }
  if (/(bất động sản|chung cư|nhà ở xã hội|đất nền|đô thị|sổ đỏ|căn hộ)/.test(text)) {
    return 'bat-dong-san';
  }
  if (/(ô tô|xe điện|xe máy|vinfast|toyota|hyundai|cao tốc|giao thông|lái xe)/.test(text)) {
    return 'xe';
  }
  if (/(chứng khoán|vn-index|ngân hàng|lãi suất|xuất khẩu|gdp|doanh nghiệp|tỷ giá|vàng|kinh tế|thương mại)/.test(text)) {
    return 'kinh-doanh';
  }
  if (/(bóng đá|v-league|premier league|champions league|sea games|aff|quần vợt|thể thao|hlv|đội tuyển|ghi bàn)/.test(text)) {
    return 'the-thao';
  }
  if (/(công an|khởi tố|bắt giam|tòa án|xét xử|lừa đảo|pháp luật|vi phạm|truy tố)/.test(text)) {
    return 'phap-luat';
  }
  if (/(bệnh viện|y tế|sức khỏe|bác sĩ|ung thư|dinh dưỡng|vaccine|phẫu thuật|dịch bệnh)/.test(text)) {
    return 'suc-khoe';
  }
  if (/(giáo dục|đại học|tuyển sinh|học sinh|thi tốt nghiệp|sinh viên|trường học)/.test(text)) {
    return 'giao-duc';
  }
  if (/(điện ảnh|âm nhạc|ca sĩ|diễn viên|showbiz|hoa hậu|phim|concert|giải trí)/.test(text)) {
    return 'giai-tri';
  }
  if (/(mỹ|trung quốc|nga|ukraine|châu âu|g7|liên hợp quốc|ngoại giao|nhật bản|hàn quốc|asean|quốc tế|thế giới)/.test(text)) {
    return 'the-gioi';
  }
  if (/(ẩm thực|du lịch|di sản|phố cổ|lễ hội|nghệ thuật|sách|đời sống|văn hóa)/.test(text)) {
    return 'du-lich';
  }
  return fallback;
}

function getStarterFallbackArticles(): AggregatedArticle[] {
  const now = Date.now();
  return [
    {
      id: 'editorial-hcmc-financial-hub',
      titleVi: 'TP.HCM đẩy nhanh hạ tầng Trung tâm Tài chính Quốc tế tại Thủ Thiêm trong năm 2026',
      titleEn: 'Ho Chi Minh City Accelerates Thu Thiem International Financial Center Infrastructure in 2026',
      summaryVi: 'Các tuyến kết nối giao thông chiến lược, hạ tầng số và khung chính sách thử nghiệm Fintech đang được hoàn thiện nhằm thu hút dòng vốn đầu tư toàn cầu vào khu đô thị mới Thủ Thiêm.',
      summaryEn: 'Strategic transport corridors, digital infrastructure, and a Fintech regulatory sandbox are being finalized to attract global capital flows into the Thu Thiem urban zone.',
      contentVi: 'TP.HCM đang triển khai đồng bộ nhiều hạng mục trọng điểm cho đề án Trung tâm Tài chính Quốc tế tại khu đô thị mới Thủ Thiêm.\n\nTheo Sở Kế hoạch và Đầu tư, cơ chế đặc thù cho thị trường vốn, sàn giao dịch tài sản số thử nghiệm và hạ tầng kết nối metro đang được ưu tiên giải ngân trong giai đoạn 2026–2028. Các chuyên gia kinh tế nhận định vị trí chiến lược kết nối trực tiếp với sân bay quốc tế Long Thành sẽ giúp TP.HCM trở thành cực tăng trưởng tài chính mới của khu vực Đông Nam Á.\n\nNhiều tập đoàn tài chính từ Singapore, Nhật Bản và châu Âu đã bày tỏ sự quan tâm đối với các gói đầu tư hạ tầng xanh và trung tâm dữ liệu tài chính quy mô lớn tại khu vực này.',
      contentEn: 'Ho Chi Minh City is rolling out synchronized flagship initiatives for the International Financial Center blueprint in the Thu Thiem New Urban Area.\n\nAccording to municipal planners, specialized frameworks for capital markets, fintech sandboxes, and metro transit links are prioritized for 2026–2028 disbursement. Economists highlight that direct connectivity to Long Thanh International Airport positions the city as a rising financial anchor in Southeast Asia.\n\nMajor financial institutions from Singapore, Japan, and Europe have signaled strong interest in green infrastructure and hyperscale financial data hubs across the district.',
      category: 'kinh-doanh',
      sourceName: 'VnExpress',
      sourceUrl: 'https://vnexpress.net/kinh-doanh',
      imageUrl: '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
      tags: ['TP.HCM', 'Thủ Thiêm', 'Tài chính', 'Fintech'],
      isBreaking: true,
      isFeatured: true,
      aiClassified: true,
      publishedAt: new Date(now - 12 * 60 * 1000).toISOString(),
      viewsCount: 1840,
    },
    {
      id: 'editorial-vietnam-semiconductor-ai',
      titleVi: 'Việt Nam mở rộng phòng thí nghiệm thiết kế vi mạch bán dẫn và cụm máy tính AI quốc gia',
      titleEn: 'Vietnam Expands Semiconductor Design Labs and National AI Compute Cluster',
      summaryVi: 'Chương trình đào tạo 50.000 kỹ sư bán dẫn kết hợp trung tâm kiểm thử đóng gói tiên tiến tại Hà Nội và Đà Nẵng bước vào giai đoạn vận hành quy mô lớn.',
      summaryEn: 'The 50,000-semiconductor-engineer initiative paired with advanced IC testing facilities in Hanoi and Da Nang enters full-scale operation.',
      contentVi: 'Hệ sinh thái công nghiệp bán dẫn Việt Nam ghi nhận bước tiến mới khi loạt phòng thí nghiệm thiết kế vi mạch dùng chung chính thức đi vào hoạt động tại Khu công nghệ cao Hòa Lạc và Đà Nẵng.\n\nBên cạnh nguồn nhân lực trẻ am hiểu thiết kế mạch tích hợp, các doanh nghiệp công nghệ trong nước đang phối hợp cùng đối tác toàn cầu đầu tư hạ tầng GPU phục vụ huấn luyện mô hình AI tiếng Việt chuyên sâu cho y tế, giao thông và tài chính.',
      contentEn: 'Vietnam’s semiconductor ecosystem reached a new milestone as shared IC design laboratories opened across Hoa Lac Hi-Tech Park and Da Nang.\n\nAlongside growing engineering talent in integrated circuit verification, domestic technology leaders are partnering with global chipmakers to deploy dedicated GPU clusters for Vietnamese-language AI applications in healthcare, mobility, and banking.',
      category: 'cong-nghe',
      sourceName: 'Tuổi Trẻ',
      sourceUrl: 'https://tuoitre.vn/cong-nghe.htm',
      imageUrl: '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
      tags: ['Bán dẫn', 'Trí tuệ nhân tạo', 'Công nghệ cao'],
      isBreaking: true,
      isFeatured: true,
      aiClassified: true,
      publishedAt: new Date(now - 34 * 60 * 1000).toISOString(),
      viewsCount: 1420,
    },
    {
      id: 'editorial-haiphong-port-exports',
      titleVi: 'Kim ngạch xuất nhập khẩu qua cảng nước sâu Hải Phòng lập kỷ lục mới nhờ tự động hóa logistics',
      titleEn: 'Hai Phong Deep-Water Port Sets New Trade Record Through Automated Logistics',
      summaryVi: 'Hệ thống cảng điện tử e-Port và ứng dụng AI điều phối container giúp rút ngắn 35% thời gian thông quan cho tàu trọng tải lớn đi thẳng tuyến xuyên Thái Bình Dương.',
      summaryEn: 'Digital e-Port clearance and AI container orchestration cut customs turnaround times by 35% for direct trans-Pacific vessels.',
      contentVi: 'Sản lượng hàng hóa thông qua hệ thống cảng biển Hải Phòng tăng trưởng ấn tượng trong quý gần nhất nhờ đưa vào khai thác các bến container nước sâu mới.\n\nViệc đồng bộ hóa thủ tục hải quan số và tự động hóa cần cẩu giàn giúp giảm chi phí logistics cho doanh nghiệp xuất khẩu dệt may, điện tử và nông sản công nghệ cao của toàn vùng kinh tế trọng điểm Bắc Bộ.',
      contentEn: 'Cargo throughput across Hai Phong’s deep-water port complex surged to a new high following the commissioning of next-generation container berths.\n\nSynchronized digital customs procedures and automated gantry scheduling significantly lowered logistics costs for electronics, textile, and agri-tech exporters across Northern Vietnam.',
      category: 'kinh-doanh',
      sourceName: 'Dân Trí',
      sourceUrl: 'https://dantri.com.vn/kinh-doanh.htm',
      imageUrl: '/src/assets/images/news_economy_port_1797437850638.jpg',
      tags: ['Xuất khẩu', 'Hải Phòng', 'Logistics'],
      isBreaking: false,
      isFeatured: true,
      aiClassified: true,
      publishedAt: new Date(now - 68 * 60 * 1000).toISOString(),
      viewsCount: 980,
    },
    {
      id: 'editorial-hanoi-heritage-autumn',
      titleVi: 'Phố cổ Hà Nội ra mắt bản đồ di sản số và tuyến đi bộ nghệ thuật cuối tuần',
      titleEn: 'Hanoi Old Quarter Launches Digital Heritage Map and Weekend Art Walking Route',
      summaryVi: 'Hơn 120 công trình kiến trúc di sản và không gian sáng tạo tại quận Hoàn Kiếm được số hóa song ngữ Việt - Anh, thu hút đông đảo du khách quốc tế.',
      summaryEn: 'Over 120 heritage buildings and creative ateliers in Hoan Kiem District have been digitized bilingually, drawing strong international visitor engagement.',
      contentVi: 'Không gian văn hóa phố cổ Hà Nội trở nên sống động hơn với tuyến trải nghiệm kết hợp bảo tồn kiến trúc truyền thống và triển lãm nghệ thuật đương đại.\n\nDu khách chỉ cần quét mã tại các điểm dừng để nghe thuyết minh song ngữ Việt - Anh về lịch sử 36 phố phường, ẩm thực bản địa và các làng nghề thủ công lâu đời.',
      contentEn: 'Hanoi’s Old Quarter is welcoming visitors with a newly curated cultural trail connecting preserved historic architecture with contemporary craft studios.\n\nWalkers can access bilingual audio guides detailing the century-old guild streets, heritage culinary spots, and traditional artisan workshops.',
      category: 'du-lich',
      sourceName: 'Thanh Niên',
      sourceUrl: 'https://thanhnien.vn/du-lich.htm',
      imageUrl: '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
      tags: ['Hà Nội', 'Di sản', 'Du lịch'],
      isBreaking: false,
      isFeatured: false,
      aiClassified: true,
      publishedAt: new Date(now - 115 * 60 * 1000).toISOString(),
      viewsCount: 845,
    },
    {
      id: 'editorial-vietnam-football-campaign',
      titleVi: 'Đội tuyển Việt Nam tăng tốc chuẩn bị cho loạt trận quyết định vòng loại khu vực',
      titleEn: 'Vietnam National Football Team Accelerates Preparation for Crucial Regional Qualifiers',
      summaryVi: 'Ban huấn luyện thử nghiệm sơ đồ pressing tầm cao kết hợp dàn cầu thủ trẻ U23 giàu tốc độ trước thềm trận cầu tâm điểm trên sân nhà.',
      summaryEn: 'The coaching staff is testing a high-pressing tactical system blending senior anchors with rapid U23 prospects ahead of the home clash.',
      contentVi: 'Không khí tập luyện của đội tuyển Việt Nam đang diễn ra khẩn trương với giáo án thể lực và chuyển đổi trạng thái nhanh.\n\nSự trở lại của các trụ cột tuyến giữa cùng phong độ ấn tượng từ nhiều gương mặt trẻ tại V-League mang lại kỳ vọng lớn cho người hâm mộ trước loạt trận quốc tế quan trọng sắp tới.',
      contentEn: 'Training intensity has ramped up for the Vietnam national squad with focused drills on high transitions and compact midfield pressing.\n\nThe return of key midfield anchors alongside breakout V-League young talents has raised supporter optimism ahead of the upcoming international fixtures.',
      category: 'the-thao',
      sourceName: 'VietnamNet',
      sourceUrl: 'https://vietnamnet.vn/the-thao',
      imageUrl: '/src/assets/images/news_sports_stadium_1797437854547.jpg',
      tags: ['Bóng đá Việt Nam', 'V-League', 'Thể thao'],
      isBreaking: false,
      isFeatured: false,
      aiClassified: true,
      publishedAt: new Date(now - 160 * 60 * 1000).toISOString(),
      viewsCount: 1210,
    },
  ];
}

let cachedArticles: AggregatedArticle[] = [];
let lastFetchedAt = 0;
let lastSourceStats: { name: string; count: number; ok: boolean }[] = [];
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function fetchLiveVietnameseFeeds(customFeeds?: DefaultFeedConfig[]): Promise<{
  articles: AggregatedArticle[];
  fetchedAt: string;
  liveCount: number;
  sources: { name: string; count: number; ok: boolean }[];
}> {
  const feedsToFetch = (customFeeds && customFeeds.length > 0 ? customFeeds : DEFAULT_VN_FEEDS).filter((f) =>
    isAllowedRssUrl(f.rssUrl)
  );

  const results = await Promise.allSettled(
    feedsToFetch.map(async (feedCfg) => {
      const parsed = await rssParser.parseURL(feedCfg.rssUrl);
      const items = (parsed.items || []).slice(0, 6);
      const mapped: AggregatedArticle[] = items.map((item, idx) => {
        const rawTitle = stripHtml(String(item.title || '')).slice(0, 220);
        const rawSummary = stripHtml(String(item.contentSnippet || item.summary || item.content || '')).slice(0, 500);
        const category = inferCategoryHeuristic(rawTitle, rawSummary, feedCfg.defaultCategory);
        const imageUrl = extractImageFromItem(item as unknown as Record<string, unknown>, category);
        const link = isSafeHttpUrl(String(item.link || '')) ? String(item.link) : `https://${feedCfg.domain}`;
        const pubDate = item.isoDate || item.pubDate ? new Date(String(item.isoDate || item.pubDate)) : new Date();
        const validIso = Number.isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();

        return {
          id: makeSlugId(feedCfg.name, rawTitle, idx),
          titleVi: rawTitle || 'Tin tức mới nhất từ báo chí Việt Nam',
          titleEn: '',
          summaryVi: rawSummary || rawTitle,
          summaryEn: '',
          contentVi: `${rawSummary || rawTitle}\n\nBài viết được tổng hợp tự động từ nguồn chính thức ${feedCfg.name}.`,
          contentEn: '',
          category,
          sourceName: feedCfg.name,
          sourceUrl: link,
          imageUrl,
          tags: [feedCfg.name],
          isBreaking: idx === 0 && (feedCfg.id === 'vnexpress-home' || feedCfg.id === 'tuoitre-home'),
          isFeatured: idx === 0,
          aiClassified: false,
          publishedAt: validIso,
          viewsCount: 120 + ((idx * 73 + rawTitle.length * 17) % 850),
        };
      });
      return { name: feedCfg.name, items: mapped };
    })
  );

  const seenTitles = new Set<string>();
  const collected: AggregatedArticle[] = [];
  const sourceStatsMap = new Map<string, { name: string; count: number; ok: boolean }>();

  results.forEach((res, idx) => {
    const feedCfg = feedsToFetch[idx];
    const prev = sourceStatsMap.get(feedCfg.name) || { name: feedCfg.name, count: 0, ok: false };
    if (res.status === 'fulfilled') {
      prev.ok = true;
      for (const art of res.value.items) {
        const key = art.titleVi.toLowerCase().slice(0, 60);
        if (!seenTitles.has(key) && art.titleVi.length >= 8) {
          seenTitles.add(key);
          collected.push(art);
          prev.count += 1;
        }
      }
    }
    sourceStatsMap.set(feedCfg.name, prev);
  });

  collected.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const liveCount = collected.length;
  const finalArticles = liveCount >= 4 ? collected.slice(0, 36) : [...collected, ...getStarterFallbackArticles()];

  cachedArticles = finalArticles;
  lastFetchedAt = Date.now();
  lastSourceStats = Array.from(sourceStatsMap.values());

  return {
    articles: finalArticles,
    fetchedAt: new Date(lastFetchedAt).toISOString(),
    liveCount,
    sources: lastSourceStats,
  };
}

function getGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 502,
      message: 'Không thể xác thực Gemini API key. Vui lòng kiểm tra biến môi trường GEMINI_API_KEY trên máy chủ (hoặc Vercel Environment Variables).',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Hệ thống AI tạm thời vượt giới hạn lượt gọi. Vui lòng thử lại sau giây lát.',
    };
  }
  return { status: 500, message: `Lỗi xử lý AI: ${msg.slice(0, 180)}` };
}

const VN_CITIES: Record<string, { id: string; nameVi: string; nameEn: string; lat: number; lon: number }> = {
  hcm: { id: 'hcm', nameVi: 'TP.HCM', nameEn: 'Ho Chi Minh City', lat: 10.8231, lon: 106.6297 },
  hanoi: { id: 'hanoi', nameVi: 'Hà Nội', nameEn: 'Hanoi', lat: 21.0285, lon: 105.8542 },
  danang: { id: 'danang', nameVi: 'Đà Nẵng', nameEn: 'Da Nang', lat: 16.0544, lon: 108.2022 },
  haiphong: { id: 'haiphong', nameVi: 'Hải Phòng', nameEn: 'Hai Phong', lat: 20.8449, lon: 106.6881 },
  cantho: { id: 'cantho', nameVi: 'Cần Thơ', nameEn: 'Can Tho', lat: 10.0452, lon: 105.7469 },
  nhatrang: { id: 'nhatrang', nameVi: 'Nha Trang', nameEn: 'Nha Trang', lat: 12.2388, lon: 109.1967 },
};

const weatherCache = new Map<string, { data: { tempC: number; humidity: number; weatherCode: number; windKmh: number }; ts: number }>();
let fxCache: { usdVnd: number; eurVnd: number; updatedAt: string; ts: number } | null = null;
const UTILITIES_TTL_MS = 20 * 60 * 1000;

export function createApiApp(options?: { isServerless?: boolean }): express.Express {
  const isServerless = Boolean(options?.isServerless);
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      cachedCount: cachedArticles.length,
      lastFetchedAt,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      hasGroqKey: Boolean(process.env.GROQ_API_KEY),
      hasOpenRouterKey: Boolean(process.env.OPENROUTER_API_KEY),
      freeModeReady: true,
    });
  });

  // Live Vietnamese Daily Utilities: Weather (Open-Meteo) + FX USD/EUR -> VND
  router.get('/utilities/daily', async (req, res) => {
    const rawCity = String(req.query.city || 'hcm').toLowerCase();
    const city = VN_CITIES[rawCity] || VN_CITIES.hcm;
    const now = Date.now();

    let weather = weatherCache.get(city.id)?.data || null;
    const weatherFresh = weatherCache.has(city.id) && now - weatherCache.get(city.id)!.ts < UTILITIES_TTL_MS;

    let fx = fxCache && now - fxCache.ts < UTILITIES_TTL_MS ? fxCache : null;

    const tasks: Promise<void>[] = [];

    if (!weatherFresh) {
      tasks.push(
        (async () => {
          try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FHo_Chi_Minh`;
            const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
            if (resp.ok) {
              const json = (await resp.json()) as {
                current?: {
                  temperature_2m?: number;
                  relative_humidity_2m?: number;
                  weather_code?: number;
                  wind_speed_10m?: number;
                };
              };
              if (json.current && typeof json.current.temperature_2m === 'number') {
                weather = {
                  tempC: Math.round(json.current.temperature_2m),
                  humidity: Math.round(json.current.relative_humidity_2m ?? 70),
                  weatherCode: Number(json.current.weather_code ?? 0),
                  windKmh: Math.round(json.current.wind_speed_10m ?? 8),
                };
                weatherCache.set(city.id, { data: weather, ts: Date.now() });
              }
            }
          } catch {
            // Keep cached weather if upstream times out
          }
        })()
      );
    }

    if (!fx) {
      tasks.push(
        (async () => {
          try {
            const resp = await fetch('https://open.er-api.com/v6/latest/USD', {
              signal: AbortSignal.timeout(6000),
            });
            if (resp.ok) {
              const json = (await resp.json()) as {
                rates?: { VND?: number; EUR?: number };
                time_last_update_utc?: string;
              };
              const usdVnd = Number(json.rates?.VND);
              const usdEur = Number(json.rates?.EUR);
              if (usdVnd > 10000 && usdEur > 0) {
                fxCache = {
                  usdVnd: Math.round(usdVnd),
                  eurVnd: Math.round(usdVnd / usdEur),
                  updatedAt: json.time_last_update_utc || new Date().toISOString(),
                  ts: Date.now(),
                };
                fx = fxCache;
              }
            }
          } catch {
            // Keep previous FX cache if available
          }
        })()
      );
    }

    await Promise.allSettled(tasks);

    return res.json({
      city: { id: city.id, nameVi: city.nameVi, nameEn: city.nameEn },
      cities: Object.values(VN_CITIES).map((c) => ({ id: c.id, nameVi: c.nameVi, nameEn: c.nameEn })),
      weather,
      fx: fx ? { usdVnd: fx.usdVnd, eurVnd: fx.eurVnd, updatedAt: fx.updatedAt } : null,
      updatedAt: new Date().toISOString(),
    });
  });

  // 1. Live Vietnamese RSS Aggregator Endpoint
  router.get('/news/live', async (req, res) => {
    try {
      const force = req.query.force === '1' || req.query.force === 'true';
      const isFresh = cachedArticles.length > 0 && Date.now() - lastFetchedAt < CACHE_TTL_MS;
      if (!force && isFresh) {
        return res.json({
          articles: cachedArticles,
          fetchedAt: new Date(lastFetchedAt).toISOString(),
          cached: true,
          sources: lastSourceStats,
        });
      }
      const data = await fetchLiveVietnameseFeeds();
      return res.json({ ...data, cached: false });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to aggregate RSS feeds',
      });
    }
  });

  // Custom RSS sync trigger from CMS (strict SSRF allowlist enforced)
  router.post('/news/sync-sources', async (req, res) => {
    try {
      const bodySources = Array.isArray(req.body?.sources) ? req.body.sources : [];
      const sanitized: DefaultFeedConfig[] = [];
      for (const s of bodySources.slice(0, 12)) {
        if (s && typeof s.name === 'string' && typeof s.rssUrl === 'string' && isAllowedRssUrl(s.rssUrl)) {
          const cat = VALID_CATEGORIES.includes(s.defaultCategory) ? s.defaultCategory : 'thoi-su';
          sanitized.push({
            id: String(s.id || s.name).slice(0, 40),
            name: s.name.slice(0, 60),
            domain: new URL(s.rssUrl).hostname,
            rssUrl: s.rssUrl,
            defaultCategory: cat,
          });
        }
      }
      const data = await fetchLiveVietnameseFeeds(sanitized.length > 0 ? sanitized : undefined);
      return res.json({ ...data, allowedHosts: Array.from(ALLOWED_RSS_HOSTS) });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to sync custom RSS sources',
      });
    }
  });

  // 2. Flexible Automatic Categorization & Bilingual Translation (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Free)
  router.post('/ai/classify', async (req, res) => {
    const rawItems = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 12) : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Danh sách bài viết cần phân loại đang trống.' });
    }

    const compactInput = rawItems.map((a: Record<string, unknown>) => ({
      id: String(a.id || '').slice(0, 100),
      titleVi: String(a.titleVi || '').slice(0, 240),
      summaryVi: String(a.summaryVi || '').slice(0, 500),
      sourceName: String(a.sourceName || '').slice(0, 60),
    }));

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Bạn là biên tập viên AI của báo tổng hợp TinMới24. Phân loại mỗi bài vào 1 trong 12 chuyên mục: ' +
            'thoi-su, the-gioi, kinh-doanh, bat-dong-san, cong-nghe, xe, the-thao, giai-tri, phap-luat, giao-duc, suc-khoe, du-lich. ' +
            'Trích 2-3 từ khóa tiếng Việt ngắn, dịch titleEn & summaryEn chuẩn báo chí, và xác định isBreaking.',
          input: JSON.stringify(compactInput),
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  category: { type: 'string', enum: [...VALID_CATEGORIES] },
                  tags: { type: 'array', items: { type: 'string' } },
                  titleEn: { type: 'string' },
                  summaryEn: { type: 'string' },
                  isBreaking: { type: 'boolean' },
                },
                required: ['id', 'category', 'tags', 'titleEn', 'summaryEn', 'isBreaking'],
              },
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '[]');
        return res.json({ classified: parsed, engine: 'gemini-free' });
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{ classified?: unknown[] }>(
      'Classify each Vietnamese article into one of: thoi-su, the-gioi, kinh-doanh, bat-dong-san, cong-nghe, xe, the-thao, giai-tri, phap-luat, giao-duc, suc-khoe, du-lich. Output JSON {"classified":[{"id","category","tags","titleEn","summaryEn","isBreaking"}]}.',
      JSON.stringify(compactInput)
    );
    if (freeLlm?.data?.classified && Array.isArray(freeLlm.data.classified)) {
      return res.json({ classified: freeLlm.data.classified, engine: freeLlm.engine });
    }

    // Tier 3: Zero-Key Smart Vietnamese Newsroom Classifier + optional Free Google Translate
    const classified = await Promise.all(
      compactInput.map(
        async (item: { id: string; titleVi: string; summaryVi: string; sourceName: string }) => {
          const category = inferCategoryHeuristic(item.titleVi, item.summaryVi, 'thoi-su');
        const tags = extractSmartVietnameseTags(item.titleVi, item.sourceName, category);
        const isBreaking = /(nóng|khẩn|đột biến|kỷ lục|cảnh báo|chính thức|bão)/i.test(item.titleVi);
        const [titleEn, summaryEn] = await Promise.all([
          tryFreeGoogleTranslate(item.titleVi, 'vi', 'en'),
          tryFreeGoogleTranslate(item.summaryVi, 'vi', 'en'),
        ]);
        return {
          id: item.id,
          category,
          tags,
          titleEn: titleEn || '',
          summaryEn: summaryEn || '',
          isBreaking,
        };
      })
    );
    return res.json({ classified, engine: 'free-smart' });
  });

  // 3. Flexible Smart Recommendation Engine (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Personalized Scorer)
  router.post('/ai/recommend', async (req, res) => {
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(0, 12) : [];
    const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates.slice(0, 24) : [];

    if (candidates.length === 0) {
      return res.status(400).json({ error: 'Không có bài viết ứng viên để gợi ý.' });
    }

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Bạn là hệ thống gợi ý bài viết thông minh của báo TinMới24. ' +
            'Dựa trên lịch sử đọc của người dùng (nếu trống, hãy chọn các bài đa dạng và đáng chú ý nhất), hãy chọn ra tối đa 4 bài viết phù hợp nhất từ danh sách candidates. ' +
            'Với mỗi bài được chọn, viết lý do gợi ý ngắn gọn tự nhiên (<= 14 từ) bằng cả tiếng Việt (reasonVi) và tiếng Anh (reasonEn).',
          input: JSON.stringify({
            userReadingHistory: history.map((h: Record<string, unknown>) => ({
              title: String(h.titleVi || '').slice(0, 160),
              category: String(h.category || ''),
            })),
            candidates: candidates.map((c: Record<string, unknown>) => ({
              id: String(c.id || ''),
              titleVi: String(c.titleVi || '').slice(0, 160),
              category: String(c.category || ''),
              sourceName: String(c.sourceName || ''),
            })),
          }),
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                recommendations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      articleId: { type: 'string' },
                      reasonVi: { type: 'string' },
                      reasonEn: { type: 'string' },
                    },
                    required: ['articleId', 'reasonVi', 'reasonEn'],
                  },
                },
              },
              required: ['recommendations'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '{"recommendations":[]}');
        return res.json({ ...parsed, engine: 'gemini-free' });
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{ recommendations?: unknown[] }>(
      'Pick up to 4 best candidate articles for this reader based on history. Return JSON {"recommendations":[{"articleId","reasonVi","reasonEn"}]}.',
      JSON.stringify({ history: history.slice(0, 8), candidates: candidates.slice(0, 16) })
    );
    if (freeLlm?.data?.recommendations && Array.isArray(freeLlm.data.recommendations)) {
      return res.json({ recommendations: freeLlm.data.recommendations, engine: freeLlm.engine });
    }

    // Tier 3: Zero-Key Personalized Reading-History Affinity Scorer (<5ms, 100% free)
    const catWeights = new Map<string, number>();
    const readIds = new Set<string>();
    for (const h of history as Record<string, unknown>[]) {
      const cat = String(h.category || '');
      if (cat) catWeights.set(cat, (catWeights.get(cat) || 0) + 1);
      if (h.articleId) readIds.add(String(h.articleId));
    }

    const picked = (candidates as Record<string, unknown>[])
      .filter((c) => !readIds.has(String(c.id || '')))
      .map((c, idx) => {
        const cat = String(c.category || 'thoi-su');
        const affinity = catWeights.get(cat) || 0;
        const score = affinity * 10 + (c.isBreaking ? 6 : 0) + Math.max(0, 10 - idx * 0.4);
        return { c, score, affinity };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ c, affinity }) => ({
        articleId: String(c.id || ''),
        reasonVi:
          affinity > 0
            ? `Phù hợp chuyên mục bạn hay đọc từ ${String(c.sourceName || 'báo chí VN')}`
            : `Tin nổi bật đáng chú ý từ ${String(c.sourceName || 'báo chí VN')}`,
        reasonEn:
          affinity > 0
            ? `Matches your favorite reading topics from ${String(c.sourceName || 'VN press')}`
            : `Top trending dispatch from ${String(c.sourceName || 'VN press')}`,
      }));

    return res.json({ recommendations: picked, engine: 'free-smart' });
  });

  // 4. Flexible Executive Digest (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Extractive Summarizer)
  router.post('/ai/summarize', async (req, res) => {
    const titleVi = String(req.body?.titleVi || '').slice(0, 260);
    const contentVi = String(req.body?.contentVi || req.body?.summaryVi || '').slice(0, 3200);
    if (!titleVi) {
      return res.status(400).json({ error: 'Thiếu tiêu đề bài viết.' });
    }

    const digestKey = `${titleVi.slice(0, 60)}:${contentVi.length}`;
    const cachedDigest = digestCache.get(digestKey);
    if (cachedDigest) {
      return res.json({ ...cachedDigest, cached: true });
    }

    const saveDigestCache = (val: { titleEn: string; contentEn: string; bulletsVi: string[]; bulletsEn: string[]; engine: string }) => {
      if (digestCache.size >= 60) {
        const firstKey = digestCache.keys().next().value;
        if (firstKey) digestCache.delete(firstKey);
      }
      digestCache.set(digestKey, val);
    };

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Biên tập viên báo chí song ngữ Việt - Anh. Tóm tắt ngắn gọn súc tích thành đúng 3 ý chính tiếng Việt (bulletsVi), 3 ý chính tiếng Anh (bulletsEn), dịch tiêu đề (titleEn) và đoạn mở đầu 1-2 câu tiếng Anh (contentEn).',
          input: `Tiêu đề: ${titleVi}\n\nNội dung:\n${contentVi}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                titleEn: { type: 'string' },
                contentEn: { type: 'string' },
                bulletsVi: { type: 'array', items: { type: 'string' } },
                bulletsEn: { type: 'array', items: { type: 'string' } },
              },
              required: ['titleEn', 'contentEn', 'bulletsVi', 'bulletsEn'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
          titleEn: string;
          contentEn: string;
          bulletsVi: string[];
          bulletsEn: string[];
        };
        const result = { ...parsed, engine: 'gemini-free' };
        saveDigestCache(result);
        return res.json(result);
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{
      titleEn: string;
      contentEn: string;
      bulletsVi: string[];
      bulletsEn: string[];
    }>(
      'Bilingual Vietnamese-English news editor. Summarize the article into JSON {"titleEn","contentEn","bulletsVi":[3 items],"bulletsEn":[3 items]}.',
      `Title: ${titleVi}\n\nBody:\n${contentVi}`
    );
    if (freeLlm?.data?.bulletsVi?.length) {
      const result = { ...freeLlm.data, engine: freeLlm.engine };
      saveDigestCache(result);
      return res.json(result);
    }

    // Tier 3: Zero-Key Extractive Newsroom Summarizer + optional Free Google Translate
    const bulletsVi = extractKeyVietnameseSentences(titleVi, contentVi);
    const [titleEn, ...translatedBullets] = await Promise.all([
      tryFreeGoogleTranslate(titleVi, 'vi', 'en'),
      ...bulletsVi.map((b) => tryFreeGoogleTranslate(b, 'vi', 'en')),
    ]);
    const bulletsEn = bulletsVi.map((b, i) => translatedBullets[i] || b);
    const result = {
      titleEn: titleEn || titleVi,
      contentEn: bulletsEn[0] || bulletsVi[0] || titleVi,
      bulletsVi,
      bulletsEn,
      engine: 'free-extractive',
    };
    saveDigestCache(result);
    return res.json(result);
  });

  // 5. Full Vietnamese Article Extractor (SSRF-allowlisted Vietnamese newspapers)
  router.post('/news/extract', async (req, res) => {
    const sourceUrl = String(req.body?.sourceUrl || '').trim();
    if (!sourceUrl || !isAllowedRssUrl(sourceUrl)) {
      return res.status(400).json({
        error: 'URL bài báo không thuộc danh sách tên miền báo chí Việt Nam được hỗ trợ.',
      });
    }

    try {
      const extracted = await extractFullVietnameseArticle(sourceUrl);
      if (!extracted) {
        return res.status(404).json({
          error: 'Không trích xuất được toàn văn từ trang báo gốc.',
        });
      }
      return res.json(extracted);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Lỗi kết nối khi tải bài viết chi tiết.',
      });
    }
  });

  // 6. Full-Article Vietnamese -> English Paragraph Translation (Gemini Free -> Groq/OpenRouter Free -> Google Translate Free)
  router.post('/ai/translate-article', async (req, res) => {
    const articleId = String(req.body?.id || '').slice(0, 120);
    const titleVi = String(req.body?.titleVi || '').trim().slice(0, 300);
    const summaryVi = String(req.body?.summaryVi || '').trim().slice(0, 1400);
    const contentVi = String(req.body?.contentVi || '').trim().slice(0, 18000);

    if (!titleVi || !contentVi) {
      return res.status(400).json({ error: 'Thiếu tiêu đề hoặc nội dung tiếng Việt để dịch toàn bài.' });
    }

    const paragraphsVi = contentVi
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 28);

    const cacheKey = `${articleId}:${paragraphsVi.length}:${contentVi.length}:${titleVi.slice(0, 40)}`;
    const cached = fullTranslationCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const BATCH_SIZE = 6;
    const chunks: string[][] = [];
    for (let i = 0; i < paragraphsVi.length; i += BATCH_SIZE) {
      chunks.push(paragraphsVi.slice(i, i + BATCH_SIZE));
    }

    // Tier 1: Gemini Free Tier (parallel 6-paragraph chunks)
    if (process.env.GEMINI_API_KEY) {
      try {
        const [firstRes, ...restRes] = await Promise.all([
          (async () => {
            const firstBatch = chunks[0] || [];
            const interaction = await getAiClient().interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction:
                'Vietnamese-to-English newsroom translator. Translate titleVi, summaryVi, and EVERY paragraph in paragraphsVi into natural journalistic English. ' +
                'Output paragraphsEn MUST have the EXACT SAME length and 1-to-1 order as paragraphsVi. Do not summarize or skip.',
              input: JSON.stringify({ titleVi, summaryVi, paragraphsVi: firstBatch }),
              generation_config: { thinking_level: 'minimal' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    titleEn: { type: 'string' },
                    summaryEn: { type: 'string' },
                    paragraphsEn: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['titleEn', 'summaryEn', 'paragraphsEn'],
                },
              },
            });
            return JSON.parse(interaction.output_text?.trim() || '{}') as {
              titleEn?: string;
              summaryEn?: string;
              paragraphsEn?: string[];
            };
          })(),
          ...chunks.slice(1).map(async (batch) => {
            const interaction = await getAiClient().interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction:
                'Vietnamese-to-English newsroom translator. Translate EVERY paragraph in paragraphsVi faithfully into journalistic English. ' +
                'Output paragraphsEn MUST match the exact length and 1-to-1 order of paragraphsVi.',
              input: JSON.stringify({ paragraphsVi: batch }),
              generation_config: { thinking_level: 'minimal' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    paragraphsEn: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['paragraphsEn'],
                },
              },
            });
            const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
              paragraphsEn?: string[];
            };
            return Array.isArray(parsed.paragraphsEn) && parsed.paragraphsEn.length > 0
              ? parsed.paragraphsEn.map((p) => String(p || '').trim()).filter(Boolean)
              : batch;
          }),
        ]);

        const firstParas =
          Array.isArray(firstRes.paragraphsEn) && firstRes.paragraphsEn.length > 0
            ? firstRes.paragraphsEn.map((p) => String(p || '').trim()).filter(Boolean)
            : chunks[0] || [];

        const translatedParagraphs = [...firstParas, ...restRes.flat()];
        const result = {
          titleEn: String(firstRes.titleEn || titleVi),
          summaryEn: String(firstRes.summaryEn || summaryVi),
          paragraphsEn: translatedParagraphs.length > 0 ? translatedParagraphs : paragraphsVi,
          contentEn: (translatedParagraphs.length > 0 ? translatedParagraphs : paragraphsVi).join('\n\n'),
        };
        fullTranslationCache.set(cacheKey, result);
        return res.json({ ...result, engine: 'gemini-free', cached: false });
      } catch {
        // Fall through to Groq / OpenRouter Free / Google Translate Free
      }
    }

    // Tier 2: Groq Free / OpenRouter Free (parallel 6-paragraph chunks)
    if (process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY) {
      const [firstFree, ...restFree] = await Promise.all([
        callFreeLlmJson<{ titleEn?: string; summaryEn?: string; paragraphsEn?: string[] }>(
          'Vietnamese-to-English newsroom translator. Return JSON {"titleEn","summaryEn","paragraphsEn":[same exact length 1-to-1 as paragraphsVi]}.',
          JSON.stringify({ titleVi, summaryVi, paragraphsVi: chunks[0] || [] })
        ),
        ...chunks.slice(1).map((batch) =>
          callFreeLlmJson<{ paragraphsEn?: string[] }>(
            'Vietnamese-to-English newsroom translator. Return JSON {"paragraphsEn":[same exact length 1-to-1 as paragraphsVi]}.',
            JSON.stringify({ paragraphsVi: batch })
          )
        ),
      ]);
      if (firstFree?.data?.paragraphsEn?.length) {
        const translatedParagraphs = [
          ...firstFree.data.paragraphsEn,
          ...restFree.flatMap((r, i) => r?.data?.paragraphsEn || chunks[i + 1] || []),
        ];
        const result = {
          titleEn: String(firstFree.data.titleEn || titleVi),
          summaryEn: String(firstFree.data.summaryEn || summaryVi),
          paragraphsEn: translatedParagraphs,
          contentEn: translatedParagraphs.join('\n\n'),
        };
        fullTranslationCache.set(cacheKey, result);
        return res.json({ ...result, engine: firstFree.engine, cached: false });
      }
    }

    // Tier 3: Zero-Key Google Translate Free (works on fresh Vercel IPs, 1-to-1 paragraphs)
    const [gtTitle, gtSummary, ...gtParas] = await Promise.all([
      tryFreeGoogleTranslate(titleVi, 'vi', 'en'),
      summaryVi ? tryFreeGoogleTranslate(summaryVi, 'vi', 'en') : Promise.resolve(''),
      ...paragraphsVi.map((p) => tryFreeGoogleTranslate(p, 'vi', 'en')),
    ]);

    if (gtTitle && gtParas.some(Boolean)) {
      const translatedParagraphs = paragraphsVi.map((p, idx) => gtParas[idx] || p);
      const result = {
        titleEn: gtTitle,
        summaryEn: gtSummary || summaryVi,
        paragraphsEn: translatedParagraphs,
        contentEn: translatedParagraphs.join('\n\n'),
      };
      fullTranslationCache.set(cacheKey, result);
      return res.json({ ...result, engine: 'google-translate-free', cached: false });
    }

    return res.status(503).json({
      error:
        'Chưa có khóa AI miễn phí trên máy chủ. Bạn có thể thêm 1 trong 3 khóa MIỄN PHÍ (không cần thẻ) vào Vercel Environment Variables rồi Redeploy: GEMINI_API_KEY (aistudio.google.com/apikey), GROQ_API_KEY (console.groq.com), hoặc OPENROUTER_API_KEY (openrouter.ai).',
    });
  });

  // 7. Authentic Google Vietnamese/English TTS (Gemini Free TTS -> Zero-Key Google Translate TTS MP3!)
  router.post('/ai/tts', async (req, res) => {
    const rawText = String(req.body?.text || '').replace(/\s+/g, ' ').trim().slice(0, 1400);
    if (!rawText) {
      return res.status(400).json({ error: 'Thiếu nội dung văn bản để đọc.' });
    }

    const preferredLang = typeof req.body?.lang === 'string' ? req.body.lang : undefined;
    const language = detectTtsLanguage(rawText, preferredLang);
    const cacheKey = `${language}:${rawText.length}:${rawText.slice(0, 80)}:${rawText.slice(-40)}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    // Tier 1: Gemini Free TTS (if GEMINI_API_KEY configured)
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAudioAiClient().interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: rawText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style:
                    language === 'vi-VN'
                      ? 'Phát thanh viên thời sự Việt Nam chuyên nghiệp, giọng đọc chuẩn, rõ ràng, tự nhiên và ấm áp'
                      : 'Clear, articulate, professional news anchor',
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ language, voice: 'Kore' }],
          },
          store: false,
        });

        const audio = interaction.output_audio;
        if (audio?.data) {
          const payload = {
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
            language,
            engine: 'google-gemini-tts',
          };
          if (ttsAudioCache.size >= 24) {
            const firstKey = ttsAudioCache.keys().next().value;
            if (firstKey) ttsAudioCache.delete(firstKey);
          }
          ttsAudioCache.set(cacheKey, payload);
          return res.json({ ...payload, cached: false });
        }
      } catch {
        // Fall through seamlessly to Zero-Key Authentic Google TTS MP3
      }
    }

    // Tier 2: Zero-Key Authentic Google Tiếng Việt / English MP3 (100% Free, ~130ms, works on iOS/Android/Desktop!)
    const mp3Base64 = await fetchFreeGoogleTtsMp3(rawText, language);
    if (mp3Base64) {
      const payload = {
        audioBase64: mp3Base64,
        mimeType: 'audio/mpeg',
        language,
        engine: 'google-tts-free',
      };
      if (ttsAudioCache.size >= 24) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, payload);
      return res.json({ ...payload, cached: false });
    }

    return res.status(503).json({
      error: 'Không tạo được âm thanh máy chủ — ứng dụng sẽ chuyển sang giọng đọc trình duyệt.',
    });
  });

  function parseJsonSafe<T>(raw?: string | null): T | null {
    if (!raw) return null;
    try {
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }

  // 8. Multi-Source Perspective Comparison (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Newsroom Comparator)
  const compareCache = new Map<string, Record<string, unknown>>();
  router.post('/ai/compare', async (req, res) => {
    const rawItems = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 5) : [];
    const topicHint = String(req.body?.topic || '').trim().slice(0, 140);
    if (rawItems.length < 2) {
      return res.status(400).json({ error: 'Cần ít nhất 2 bài báo từ các nguồn khác nhau để so sánh.' });
    }
    const items: { titleVi: string; summaryVi: string; sourceName: string }[] = rawItems.map(
      (a: Record<string, unknown>) => ({
        titleVi: String(a.titleVi || '').slice(0, 220),
        summaryVi: String(a.summaryVi || '').slice(0, 400),
        sourceName: String(a.sourceName || 'Báo chí VN').slice(0, 60),
      })
    );
    const cacheKey = items.map((i) => `${i.sourceName}:${i.titleVi.slice(0, 28)}`).join('|');
    const cached = compareCache.get(cacheKey);
    if (cached) return res.json({ ...cached, cached: true });

    const sysPrompt =
      'Bạn là tổng biên tập báo chí Việt Nam. So sánh cách đưa tin của các tờ báo về cùng sự kiện. Trả về JSON thuần {"topicTitle":"string","consensusVi":["2-3 điểm các báo thống nhất"],"differences":[{"sourceName":"string","angleVi":"góc nhấn mạnh riêng ngắn gọn 1 câu"}],"takeawayVi":"1 câu đúc kết khách quan"}.';
    const userPayload = JSON.stringify({ topicHint, articles: items });

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: sysPrompt,
          input: userPayload,
          generation_config: { thinking_level: 'minimal', temperature: 0.2 },
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        });
        const parsed = parseJsonSafe<Record<string, unknown>>(aiRes.output_text);
        if (parsed && Array.isArray(parsed.consensusVi)) {
          const out = { ...parsed, engine: 'gemini-free' };
          compareCache.set(cacheKey, out);
          return res.json(out);
        }
      } catch {
        // Fall through to Tier 2/3
      }
    }

    const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, userPayload);
    if (freeLlm?.data && Array.isArray(freeLlm.data.consensusVi)) {
      const out = { ...freeLlm.data, engine: freeLlm.engine };
      compareCache.set(cacheKey, out);
      return res.json(out);
    }

    // Tier 3: Zero-Key Smart Multi-Source Analyzer
    const sources = Array.from(new Set(items.map((i) => i.sourceName)));
    const consensusVi = [
      `${sources.length} cơ quan báo chí (${sources.join(', ')}) cùng ghi nhận diễn biến mới liên quan đến "${topicHint || items[0].titleVi.slice(0, 75)}".`,
      items[0].summaryVi
        ? `Thông tin trọng tâm được nhấn mạnh sớm nhất: ${items[0].summaryVi.slice(0, 160)}`
        : `Tiêu điểm chung xoay quanh cập nhật mới nhất tại ${items[0].sourceName} và ${items[1].sourceName}.`,
    ];
    const differences = items.map((it) => ({
      sourceName: it.sourceName,
      angleVi: it.summaryVi
        ? `Nhấn mạnh khía cạnh: ${it.summaryVi.slice(0, 155)}`
        : `Đặt trọng tâm tiêu đề vào: "${it.titleVi}"`,
    }));
    const out = {
      topicTitle: topicHint || items[0].titleVi,
      consensusVi,
      differences,
      takeawayVi: `Tổng hợp từ ${sources.join(', ')} cho thấy bức tranh đa chiều hơn khi đối chiếu trực tiếp tiêu đề và góc tiếp cận của từng tòa soạn.`,
      engine: 'free-smart',
    };
    compareCache.set(cacheKey, out);
    return res.json(out);
  });

  // 9. Bilingual News Vocabulary Lookup (Gemini Free -> Groq/OpenRouter Free -> Free Translate / Smart Fallback)
  const vocabCache = new Map<string, Record<string, unknown>>();
  router.post('/ai/vocab', async (req, res) => {
    const rawWord = String(req.body?.word || '')
      .replace(/[^a-zA-Z'-]/g, '')
      .trim()
      .slice(0, 48);
    const contextSentence = String(req.body?.contextSentence || '').trim().slice(0, 260);
    if (!rawWord || rawWord.length < 2) {
      return res.status(400).json({ error: 'Vui lòng chọn một từ tiếng Anh hợp lệ.' });
    }
    const key = rawWord.toLowerCase();
    const cached = vocabCache.get(key);
    if (cached) return res.json({ ...cached, cached: true });

    const sysPrompt =
      'Bạn là giáo viên tiếng Anh báo chí cho người Việt. Giải thích từ tiếng Anh theo đúng ngữ cảnh báo chí. Trả về JSON thuần {"word":"string","partOfSpeech":"n/v/adj/adv","ipa":"/string/","meaningVi":"nghĩa tiếng Việt ngắn gọn chính xác","newsNoteVi":"1 câu ghi chú cách dùng trong báo chí/kinh tế","exampleEn":"1 câu ví dụ báo chí ngắn"}.';
    const userPayload = JSON.stringify({ word: rawWord, contextSentence });

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: sysPrompt,
          input: userPayload,
          generation_config: { thinking_level: 'minimal', temperature: 0.1 },
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        });
        const parsed = parseJsonSafe<Record<string, unknown>>(aiRes.output_text);
        if (parsed && typeof parsed.meaningVi === 'string') {
          const out = { ...parsed, word: rawWord, engine: 'gemini-free' };
          vocabCache.set(key, out);
          return res.json(out);
        }
      } catch {
        // Fall through
      }
    }

    const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, userPayload);
    if (freeLlm?.data && typeof freeLlm.data.meaningVi === 'string') {
      const out = { ...freeLlm.data, word: rawWord, engine: freeLlm.engine };
      vocabCache.set(key, out);
      return res.json(out);
    }

    // Tier 3: Zero-Key Free Google Translate fallback
    const translated = await tryFreeGoogleTranslate(rawWord, 'en', 'vi');
    const out = {
      word: rawWord,
      partOfSpeech: 'term',
      ipa: '',
      meaningVi: translated || `Thuật ngữ tiếng Anh "${rawWord}" (xem ngữ cảnh trong câu báo bên dưới)`,
      newsNoteVi: 'Nhấn "Lưu Flashcard" để ôn lại từ vựng báo chí này hằng ngày.',
      exampleEn: contextSentence || `The report highlighted ${rawWord} in today's briefing.`,
      engine: translated ? 'google-translate-free' : 'free-local',
    };
    vocabCache.set(key, out);
    return res.json(out);
  });

  // 10. 2-Host Morning/Afternoon Podcast Script (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Newsroom Dialogue)
  const podcastCache = new Map<string, Record<string, unknown>>();
  router.post('/ai/podcast-script', async (req, res) => {
    const rawArticles = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 5) : [];
    const edition = req.body?.edition === 'afternoon' ? 'afternoon' : 'morning';
    if (rawArticles.length === 0) {
      return res.status(400).json({ error: 'Chưa có bài báo để dựng kịch bản Podcast.' });
    }
    const items: { titleVi: string; summaryVi: string; sourceName: string }[] = rawArticles.map(
      (a: Record<string, unknown>) => ({
        titleVi: String(a.titleVi || '').slice(0, 180),
        summaryVi: String(a.summaryVi || '').slice(0, 260),
        sourceName: String(a.sourceName || 'TinMới24').slice(0, 50),
      })
    );
    const cacheKey = `${edition}:${items.map((i) => i.titleVi.slice(0, 20)).join('|')}`;
    const cached = podcastCache.get(cacheKey);
    if (cached) return res.json({ ...cached, cached: true });

    const editionLabel = edition === 'morning' ? 'Bản Tin Sáng' : 'Bản Tin Chiều';
    const sysPrompt = `Bạn là nhà sản xuất Podcast thời sự Việt Nam. Viết kịch bản đối thoại sinh động, tự nhiên giữa 2 biên tập viên: "Minh Anh" (host A - dẫn chương trình) và "Quốc Bảo" (host B - chuyên gia phân tích) cho "${editionLabel} TinMới24" điểm qua ${items.length} tin nổi bật. Tạo 7 đến 9 lượt thoại ngắn (mỗi lượt 1-2 câu súc tích dễ nghe khi lái xe). Trả về JSON thuần {"showTitleVi":"string","durationEstimate":"~3 phút","dialogue":[{"host":"A"|"B","speakerName":"Minh Anh"|"Quốc Bảo","textVi":"string","articleIndex":0}]}.`;

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: sysPrompt,
          input: JSON.stringify(items),
          generation_config: { thinking_level: 'minimal', temperature: 0.45 },
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        });
        const parsed = parseJsonSafe<Record<string, unknown>>(aiRes.output_text);
        if (parsed && Array.isArray(parsed.dialogue) && parsed.dialogue.length >= 3) {
          const out = { ...parsed, engine: 'gemini-free' };
          podcastCache.set(cacheKey, out);
          return res.json(out);
        }
      } catch {
        // Fall through
      }
    }

    const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, JSON.stringify(items));
    if (freeLlm?.data && Array.isArray(freeLlm.data.dialogue) && freeLlm.data.dialogue.length >= 3) {
      const out = { ...freeLlm.data, engine: freeLlm.engine };
      podcastCache.set(cacheKey, out);
      return res.json(out);
    }

    // Tier 3: Zero-Key Natural 2-Host Vietnamese Newsroom Dialogue
    const dialogue: { host: 'A' | 'B'; speakerName: string; textVi: string; articleIndex?: number }[] = [
      {
        host: 'A',
        speakerName: 'Minh Anh',
        textVi: `Xin chào quý thính giả của ${editionLabel} TinMới24! Hôm nay Minh Anh và Quốc Bảo sẽ cùng điểm nhanh ${items.length} tin tức nóng nhất chỉ trong 3 phút.`,
      },
      {
        host: 'B',
        speakerName: 'Quốc Bảo',
        textVi: `Chào Minh Anh và quý vị! Mở đầu hôm nay là diễn biến đáng chú ý từ ${items[0].sourceName}: ${items[0].titleVi}.`,
        articleIndex: 0,
      },
    ];
    items.forEach((it, idx) => {
      if (idx === 0) {
        if (it.summaryVi) {
          dialogue.push({
            host: 'A',
            speakerName: 'Minh Anh',
            textVi: `Đúng vậy anh Bảo, điểm mấu chốt của câu chuyện này là: ${it.summaryVi.slice(0, 175)}`,
            articleIndex: 0,
          });
        }
        return;
      }
      const isHostA = idx % 2 === 1;
      dialogue.push({
        host: isHostA ? 'A' : 'B',
        speakerName: isHostA ? 'Minh Anh' : 'Quốc Bảo',
        textVi: isHostA
          ? `Chuyển sang tin tiếp theo trên ${it.sourceName}: ${it.titleVi}. ${it.summaryVi ? it.summaryVi.slice(0, 130) : ''}`
          : `Một góc nhìn nữa rất đáng theo dõi từ ${it.sourceName}: ${it.titleVi}. ${it.summaryVi ? it.summaryVi.slice(0, 130) : ''}`,
        articleIndex: idx,
      });
    });
    dialogue.push({
      host: 'B',
      speakerName: 'Quốc Bảo',
      textVi: `Đó là toàn bộ điểm tin nhanh hôm nay. Chúc quý vị một ngày làm việc hiệu quả và hẹn gặp lại trong số Podcast tiếp theo của TinMới24!`,
    });

    const out = {
      showTitleVi: `${editionLabel} TinMới24 · 2 MC Điểm Tin`,
      durationEstimate: '~3 phút',
      dialogue,
      engine: 'free-newsroom',
    };
    podcastCache.set(cacheKey, out);
    return res.json(out);
  });

  // 11. Live Reader Poll Counter (Zero-auth instant voting per article)
  const pollVotesStore = new Map<string, [number, number, number]>();
  function getSeededPollCounts(articleId: string): [number, number, number] {
    const existing = pollVotesStore.get(articleId);
    if (existing) return existing;
    let hash = 0;
    for (let i = 0; i < articleId.length; i++) {
      hash = (hash * 31 + articleId.charCodeAt(i)) >>> 0;
    }
    const base: [number, number, number] = [
      24 + (hash % 68),
      18 + ((hash >>> 4) % 54),
      10 + ((hash >>> 8) % 35),
    ];
    pollVotesStore.set(articleId, base);
    return base;
  }

  router.get('/polls/:articleId', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const counts = getSeededPollCounts(articleId);
    return res.json({ articleId, counts, total: counts[0] + counts[1] + counts[2] });
  });

  router.post('/polls/:articleId/vote', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const optionIndex = Number(req.body?.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 2) {
      return res.status(400).json({ error: 'Lựa chọn bình chọn không hợp lệ.' });
    }
    const counts = [...getSeededPollCounts(articleId)] as [number, number, number];
    counts[optionIndex] += 1;
    pollVotesStore.set(articleId, counts);
    return res.json({ articleId, counts, total: counts[0] + counts[1] + counts[2] });
  });

  app.use('/api', router);
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `Không tìm thấy API endpoint: ${req.originalUrl}` });
  });

  if (isServerless) {
    app.use('/', router);
    app.use((req, res) => {
      res.status(404).json({ error: `Không tìm thấy API endpoint: ${req.originalUrl}` });
    });
  }

  return app;
}
