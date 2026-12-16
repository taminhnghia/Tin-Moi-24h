import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import Parser from 'rss-parser';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared Gemini client (server-side only, per gemini-api guidelines)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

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

const VALID_CATEGORIES = [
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

type CategoryId = (typeof VALID_CATEGORIES)[number];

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
    // Block loopback, link-local, and raw IP literals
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
    // Check strict Vietnamese press domain allowlist (exact or subdomain)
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

// In-memory caches for full extracted Vietnamese articles and full EN translations
const fullArticleCache = new Map<string, { contentVi: string; imageUrl?: string; fetchedAt: number }>();
const fullTranslationCache = new Map<string, { titleEn: string; summaryEn: string; contentEn: string }>();
const FULL_ARTICLE_TTL_MS = 30 * 60 * 1000;

async function extractFullVietnameseArticle(sourceUrl: string): Promise<{ contentVi: string; imageUrl?: string } | null> {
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

  // Ensure redirect target still belongs to allowed Vietnamese press domains
  if (response.url && !isAllowedRssUrl(response.url)) {
    return null;
  }

  const html = await response.text();

  // Extract high-resolution OpenGraph cover image if available
  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const ogImage = ogImgMatch?.[1] && isSafeHttpUrl(ogImgMatch[1]) ? ogImgMatch[1] : undefined;

  // Isolate main article container used across VnExpress, Tuoi Tre, Thanh Nien, Dan Tri, VietnamNet
  let cleaned = html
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

  // Evaluate dedicated Vietnamese newsroom containers + all <article> tags and pick the richest body
  const candidateFragments: string[] = [];

  // 1. Named main-content wrappers used by VnExpress, Tuoi Tre, Thanh Nien, Dan Tri, VietnamNet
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

  // Fallback to scanning the full cleaned page if specialized containers didn't yield enough body text
  if (bestParagraphs.length < 3 || bestScore < 400) {
    const fullPageParas = extractParagraphsFromHtml(cleaned);
    const fullScore = fullPageParas.reduce((sum, p) => sum + p.length, 0);
    if (fullScore > bestScore) {
      bestParagraphs = fullPageParas;
    }
  }

  const paragraphs = bestParagraphs;

  if (paragraphs.length === 0) {
    return null;
  }

  const fullContent = paragraphs.join('\n\n').slice(0, 22000);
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
    {
      id: 'editorial-asean-green-grid',
      titleVi: 'Các nền kinh tế ASEAN thúc đẩy lưới điện xanh xuyên biên giới và tín chỉ carbon',
      titleEn: 'ASEAN Economies Advance Cross-Border Green Power Grid and Carbon Credit Market',
      summaryVi: 'Thỏa thuận kết nối năng lượng tái tạo mới mở ra cơ hội xuất khẩu điện gió ngoài khơi từ Việt Nam sang các trung tâm công nghiệp khu vực.',
      summaryEn: 'A new regional renewable pact opens pathways for Vietnam to export offshore wind energy to neighboring industrial hubs.',
      contentVi: 'Tại hội nghị năng lượng khu vực, các nước ASEAN thống nhất lộ trình chuẩn hóa kỹ thuật cho lưới điện xanh liên kết và cơ chế giao dịch tín chỉ carbon minh bạch.\n\nViệt Nam với tiềm năng điện gió ngoài khơi dồi dào được đánh giá là một trong những nguồn cung năng lượng sạch chủ lực trong thập kỷ tới.',
      contentEn: 'At the regional energy summit, ASEAN member states agreed on technical harmonization for an interconnected green grid and transparent carbon credit trading.\n\nWith abundant offshore wind resources, Vietnam is positioned as a cornerstone clean-energy supplier over the coming decade.',
      category: 'the-gioi',
      sourceName: 'VnExpress',
      sourceUrl: 'https://vnexpress.net/the-gioi',
      imageUrl: '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
      tags: ['ASEAN', 'Năng lượng xanh', 'Thế giới'],
      isBreaking: false,
      isFeatured: false,
      aiClassified: true,
      publishedAt: new Date(now - 210 * 60 * 1000).toISOString(),
      viewsCount: 670,
    },
    {
      id: 'editorial-digital-education-2026',
      titleVi: 'Các trường đại học trọng điểm tích hợp trợ lý AI vào giảng dạy STEM và y khoa số',
      titleEn: 'Leading Universities Integrate AI Tutors into STEM and Digital Medicine Curricula',
      summaryVi: 'Mô hình học tập cá nhân hóa và phòng thực hành mô phỏng lâm sàng giúp sinh viên rút ngắn thời gian tiếp cận nghiên cứu chuẩn quốc tế.',
      summaryEn: 'Personalized learning platforms and digital clinical simulation labs help university students accelerate international-standard research skills.',
      contentVi: 'Năm học mới chứng kiến bước chuyển mạnh mẽ trong giáo dục đại học khi nhiều cơ sở đào tạo triển khai nền tảng học liệu mở tích hợp trí tuệ nhân tạo.\n\nBộ Giáo dục và Đào tạo đồng thời ban hành bộ nguyên tắc đạo đức sử dụng AI trong học thuật nhằm bảo đảm tính trung thực khoa học và tư duy phản biện của sinh viên.',
      contentEn: 'The new academic term marks a major shift across higher education as flagship universities adopt AI-assisted open courseware and simulation labs.\n\nEducation authorities also published academic AI ethics guidelines to safeguard research integrity and foster critical thinking.',
      category: 'giao-duc',
      sourceName: 'Dân Trí',
      sourceUrl: 'https://dantri.com.vn/giao-duc.htm',
      imageUrl: '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
      tags: ['Giáo dục', 'Đại học', 'STEM', 'AI'],
      isBreaking: false,
      isFeatured: false,
      aiClassified: true,
      publishedAt: new Date(now - 260 * 60 * 1000).toISOString(),
      viewsCount: 590,
    },
  ];
}

// In-memory cache for aggregated RSS articles
let cachedArticles: AggregatedArticle[] = [];
let lastFetchedAt = 0;
let lastSourceStats: { name: string; count: number; ok: boolean }[] = [];
const CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchLiveVietnameseFeeds(customFeeds?: DefaultFeedConfig[]): Promise<{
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
          contentVi: `${rawSummary || rawTitle}\n\nBài viết được tổng hợp tự động từ nguồn chính thức ${feedCfg.name}. Bạn có thể bấm "Tóm tắt AI" để xem phân tích nhanh 3 ý chính, chuyển sang tiếng Anh song ngữ, hoặc mở bài gốc tại ${feedCfg.domain}.`,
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

  // Sort newest first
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
      message: 'Không thể xác thực Gemini API key. Vui lòng kiểm tra cấu hình trong Settings > Secrets.',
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, cachedCount: cachedArticles.length, lastFetchedAt });
  });

  // 1. Live Vietnamese RSS Aggregator Endpoint
  app.get('/api/news/live', async (req, res) => {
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
  app.post('/api/news/sync-sources', async (req, res) => {
    try {
      const bodySources = Array.isArray(req.body?.sources) ? req.body.sources : [];
      const sanitized: DefaultFeedConfig[] = [];
      for (const s of bodySources.slice(0, 12)) {
        if (
          s &&
          typeof s.name === 'string' &&
          typeof s.rssUrl === 'string' &&
          isAllowedRssUrl(s.rssUrl)
        ) {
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

  // 2. Gemini AI Automatic Categorization & Bilingual VI/EN Translation Batch
  app.post('/api/ai/classify', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ. Vui lòng kiểm tra Settings > Secrets.',
      });
    }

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

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'Bạn là biên tập viên AI cao cấp của báo tổng hợp TinMới24 tại Việt Nam. ' +
          'Hãy phân loại chính xác từng bài báo vào đúng 1 trong 12 chuyên mục: ' +
          'thoi-su, the-gioi, kinh-doanh, bat-dong-san, cong-nghe, xe, the-thao, giai-tri, phap-luat, giao-duc, suc-khoe, du-lich. ' +
          'Đồng thời trích xuất 2-4 từ khóa tiếng Việt ngắn gọn, dịch tiêu đề và tóm tắt sang tiếng Anh chuẩn báo chí quốc tế (titleEn, summaryEn), và xác định bài có thuộc tin nóng nổi bật (isBreaking) hay không.',
        input: JSON.stringify(compactInput),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                category: {
                  type: 'string',
                  enum: [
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
                  ],
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                },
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
      return res.json({ classified: parsed });
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 3. Gemini AI Smart Recommendation Engine (Personalized based on Reading History)
  app.post('/api/ai/recommend', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ.',
      });
    }

    const history = Array.isArray(req.body?.history) ? req.body.history.slice(0, 12) : [];
    const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates.slice(0, 24) : [];

    if (candidates.length === 0) {
      return res.status(400).json({ error: 'Không có bài viết ứng viên để gợi ý.' });
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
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
        generation_config: { thinking_level: 'low' },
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
      return res.json(parsed);
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 4. Gemini AI Article Executive Digest & Bilingual Translation
  app.post('/api/ai/summarize', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ.',
      });
    }

    const titleVi = String(req.body?.titleVi || '').slice(0, 260);
    const contentVi = String(req.body?.contentVi || req.body?.summaryVi || '').slice(0, 6000);
    if (!titleVi) {
      return res.status(400).json({ error: 'Thiếu tiêu đề bài viết.' });
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'Bạn là biên tập viên báo chí song ngữ Việt - Anh chuyên nghiệp. ' +
          'Hãy tóm tắt bài viết thành đúng 3 gạch đầu dòng ngắn gọn súc tích bằng tiếng Việt (bulletsVi) và 3 gạch đầu dòng tiếng Anh (bulletsEn), đồng thời cung cấp bản dịch tiếng Anh tự nhiên cho tiêu đề (titleEn) và đoạn nội dung (contentEn).',
        input: `Tiêu đề: ${titleVi}\n\nNội dung:\n${contentVi}`,
        generation_config: { thinking_level: 'low' },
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

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      return res.json(parsed);
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Full Vietnamese Article Extractor (SSRF-allowlisted Vietnamese newspapers)
  app.post('/api/news/extract', async (req, res) => {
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

  // 6. Full-Article Vietnamese -> English Faithful Editorial Translation
  app.post('/api/ai/translate-article', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ.',
      });
    }

    const articleId = String(req.body?.id || '').slice(0, 120);
    const titleVi = String(req.body?.titleVi || '').trim().slice(0, 300);
    const summaryVi = String(req.body?.summaryVi || '').trim().slice(0, 1400);
    const contentVi = String(req.body?.contentVi || '').trim().slice(0, 18000);

    if (!titleVi || !contentVi) {
      return res.status(400).json({ error: 'Thiếu tiêu đề hoặc nội dung tiếng Việt để dịch toàn bài.' });
    }

    const cacheKey = `${articleId}:${contentVi.length}:${titleVi.slice(0, 40)}`;
    const cached = fullTranslationCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are a senior Vietnamese-to-English newsroom translator for an international edition of a Vietnamese newspaper. ' +
          'Translate the ENTIRE Vietnamese news article faithfully, completely, and accurately into natural journalistic English. ' +
          'CRITICAL RULES: Translate EVERY SINGLE PARAGRAPH of contentVi in full—do NOT summarize, omit details, or shorten the article. ' +
          'Preserve paragraph structure separated by double newlines (\\n\\n). Keep Vietnamese proper nouns, places, institutions, numbers, and quotes accurate.',
        input: JSON.stringify({ titleVi, summaryVi, contentVi }),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              titleEn: { type: 'string', description: 'Complete English translation of titleVi.' },
              summaryEn: { type: 'string', description: 'Complete English translation of summaryVi.' },
              contentEn: {
                type: 'string',
                description: 'Complete paragraph-by-paragraph English translation of the entire contentVi separated by \\n\\n.',
              },
            },
            required: ['titleEn', 'summaryEn', 'contentEn'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
        titleEn?: string;
        summaryEn?: string;
        contentEn?: string;
      };

      const result = {
        titleEn: String(parsed.titleEn || titleVi),
        summaryEn: String(parsed.summaryEn || summaryVi),
        contentEn: String(parsed.contentEn || contentVi),
      };

      fullTranslationCache.set(cacheKey, result);
      return res.json({ ...result, cached: false });
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Periodic background RSS refresh (every 10 minutes, unref'd)
  const refreshTimer = setInterval(() => {
    fetchLiveVietnameseFeeds().catch(() => {
      // Keep previous cache on transient background fetch error
    });
  }, 10 * 60 * 1000);
  refreshTimer.unref();

  const httpServer = http.createServer(app);

  // Mount Vite middleware in dev or static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TinMới24 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TinMới24 server:', err);
  process.exit(1);
});
