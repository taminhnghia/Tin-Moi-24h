import { CATEGORIES, CategoryId, Lang, NewsArticle } from '../types';

const SITE_NAME = 'VISTA24';
const DEFAULT_ORIGIN = 'https://vista24.asia';
const DYNAMIC_JSONLD_ID = 'tm24-dynamic-jsonld';

/**
 * Converts Vietnamese headline text into a clean ASCII SEO URL slug.
 * Example: "Giá vàng hôm nay lập đỉnh mới" -> "gia-vang-hom-nay-lap-dinh-moi"
 */
export function toVietnameseSeoSlug(text: string): string {
  return String(text || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/, '') || 'tin-tuc';
}

/**
 * Builds a clean, shareable SEO article path: /tin/<slug-tieng-viet>--<articleId>
 */
export function buildArticleSeoPath(article: Pick<NewsArticle, 'id' | 'titleVi'>): string {
  const slug = toVietnameseSeoSlug(article.titleVi);
  return `/tin/${slug}--${encodeURIComponent(article.id)}`;
}

export function buildArticleSeoUrl(
  article: Pick<NewsArticle, 'id' | 'titleVi'>,
  originOverride?: string
): string {
  const origin = originOverride || getCurrentShareOrigin();
  return `${origin}${buildArticleSeoPath(article)}`;
}

export function buildCategorySeoPath(category: CategoryId | 'all'): string {
  return category === 'all' ? '/' : `/chuyen-muc/${encodeURIComponent(category)}`;
}

export function parseSeoLocation(
  pathname: string,
  search: string
): {
  articleId: string | null;
  category: CategoryId | null;
  searchQuery: string | null;
  specialRoute: 'media_kit' | 'advertiser' | 'original' | 'intelligence' | 'developers' | null;
  marketCode: 'VN' | 'TH' | 'ID' | null;
} {
  const params = new URLSearchParams(search || '');
  let articleId: string | null = params.get('article');
  let category: CategoryId | null = null;
  const qCat = params.get('category');
  if (qCat && CATEGORIES.some((c) => c.id === qCat)) {
    category = qCat as CategoryId;
  }

  let cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  let marketCode: 'VN' | 'TH' | 'ID' | null = null;
  if (cleanPath === '/vi' || cleanPath.startsWith('/vi/')) {
    marketCode = 'VN';
    cleanPath = cleanPath.slice(3) || '/';
  } else if (cleanPath === '/th' || cleanPath.startsWith('/th/')) {
    marketCode = 'TH';
    cleanPath = cleanPath.slice(3) || '/';
  } else if (cleanPath === '/id' || cleanPath.startsWith('/id/')) {
    marketCode = 'ID';
    cleanPath = cleanPath.slice(3) || '/';
  }

  let specialRoute: 'media_kit' | 'advertiser' | 'original' | 'intelligence' | 'developers' | null = null;
  if (cleanPath === '/media-kit') specialRoute = 'media_kit';
  else if (cleanPath === '/advertiser') specialRoute = 'advertiser';
  else if (cleanPath === '/original') specialRoute = 'original';
  else if (cleanPath === '/intelligence') specialRoute = 'intelligence';
  else if (cleanPath === '/developers') specialRoute = 'developers';

  if (!articleId && cleanPath.startsWith('/tin/')) {
    const rest = cleanPath.slice(5);
    const sepIdx = rest.lastIndexOf('--');
    if (sepIdx !== -1) {
      try {
        articleId = decodeURIComponent(rest.slice(sepIdx + 2));
      } catch {
        articleId = rest.slice(sepIdx + 2);
      }
    } else if (rest) {
      try {
        articleId = decodeURIComponent(rest);
      } catch {
        articleId = rest;
      }
    }
  }

  if (!category && cleanPath.startsWith('/chuyen-muc/')) {
    const rawCat = cleanPath.slice('/chuyen-muc/'.length).split('/')[0];
    if (rawCat && CATEGORIES.some((c) => c.id === rawCat)) {
      category = rawCat as CategoryId;
    }
  }

  const searchQuery = params.get('q');
  return { articleId, category, searchQuery, specialRoute, marketCode };
}

/**
 * Extracts a canonical stem for Vietnamese newspaper CDN images so crop/resize/thumb
 * variants of the exact same photo (e.g., Tuoi Tre -crop-..., VnExpress ?w=1200 vs ?w=1020,
 * Dan Tri -cropped-..., CafeF thumb_w/1200 vs thumb_w/640) are reliably deduplicated.
 */
export function getImageDedupeStem(rawUrl: string): { exact: string; alphaSlug: string } {
  try {
    let candidate = String(rawUrl || '').trim();
    if (candidate.includes('/api/news/image-proxy?')) {
      try {
        const p = new URL(candidate, 'http://localhost');
        const unwrapped = p.searchParams.get('url');
        if (unwrapped) candidate = unwrapped;
      } catch {
        // keep candidate
      }
    }
    const u = new URL(candidate);
    let filename = decodeURIComponent(u.pathname.split('/').pop() || u.pathname).toLowerCase();
    filename = filename.replace(/(?:\.(?:jpe?g|png|webp|avif|gif))+$/i, '');
    filename = filename.replace(/^(?:crop|thumb|og|fb|share|social|cover|avt|avatar|wm\d*|resized?|scaled)[-_]+/i, '');
    // Strip Tuoi Tre / VCCorp crop coordinate suffixes: -99-0-1439-2560-crop-179758...
    filename = filename.replace(/-\d+-\d+-\d+-\d+-crop(?:-\d+)?$/i, '');
    filename = filename.replace(/-(?:crop|cropped|edited|thumb|resize|resized|copy|full|large|medium|small|hd|orig|original)(?:-\d+)*$/i, '');
    filename = filename.replace(/[-_](?:\d{2,4}x\d{2,4}|w\d{2,4}|h\d{2,4}|size\d+|thumb\d*)(?:[-_].*)?$/i, '');
    // Strip VnExpress timestamp/hash triples: -1797581251-2624-1797581306
    filename = filename.replace(/-\d{9,13}-\d{2,6}-\d{9,13}$/i, '');
    // Strip trailing long numeric timestamps (10+ digits)
    filename = filename.replace(/-\d{10,}$/i, '');
    // Strip repeated -edited / -cropped after timestamp removal
    filename = filename.replace(/-(?:cropped|edited|crop)$/i, '');

    const alphaSlug = filename
      .replace(/\d{6,}/g, '')
      .replace(/[-_]\d{1,3}$/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return { exact: filename, alphaSlug };
  } catch {
    const clean = String(rawUrl || '').toLowerCase().split('?')[0];
    return { exact: clean, alphaSlug: clean };
  }
}

export function areDuplicateEditorialImages(urlA: string, urlB: string): boolean {
  if (!urlA || !urlB) return false;
  if (urlA === urlB) return true;
  const a = getImageDedupeStem(urlA);
  const b = getImageDedupeStem(urlB);
  if (!a.exact || !b.exact) return false;
  if (a.exact === b.exact) return true;
  // Containment match catches cover crop prefixes/suffixes sharing the same photo hash/slug
  const shorterExact = a.exact.length <= b.exact.length ? a.exact : b.exact;
  const longerExact = a.exact.length > b.exact.length ? a.exact : b.exact;
  if (shorterExact.length >= 14 && longerExact.includes(shorterExact)) {
    return true;
  }
  // Same meaningful alphabetic filename stem (e.g. "chay-kcn-phuc-khanh")
  // Exclude generic VCCorp stems like "avatar" or "photo-1" or "screenshot-684"
  const genericStem = /^(?:avatar|photo|image|img|pic|picture|screenshot|anh|hinh|file|download)(?:-\d+)?$/i;
  if (
    a.alphaSlug.length >= 10 &&
    a.alphaSlug === b.alphaSlug &&
    !genericStem.test(a.alphaSlug)
  ) {
    return true;
  }
  return false;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertHreflang(hreflang: string, url: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector(
    `link[rel="alternate"][hreflang="${hreflang}"]`,
  ) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function applyConfiguredGscMeta() {
  try {
    const token = (
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GSC_VERIFICATION || ''
    ).trim();
    if (token) upsertMeta('name', 'google-site-verification', token);
  } catch {
    // ignore outside Vite
  }
}

function upsertJsonLd(payload: Record<string, unknown>) {
  if (typeof document === 'undefined') return;
  let script = document.getElementById(DYNAMIC_JSONLD_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = DYNAMIC_JSONLD_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

function getCurrentShareOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_ORIGIN;
}

function getCanonicalOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin && !window.location.origin.includes('localhost')) {
    return window.location.origin;
  }
  return DEFAULT_ORIGIN;
}

export function applyDynamicSeo(params: {
  article: NewsArticle | null;
  category: CategoryId | 'all';
  lang: Lang;
  searchQuery: string;
  visibleArticles: NewsArticle[];
  marketCode?: 'VN' | 'TH' | 'ID';
}): void {
  if (typeof document === 'undefined') return;

  const { article, category, lang, searchQuery, visibleArticles, marketCode = 'VN' } = params;
  const origin = getCanonicalOrigin();
  applyConfiguredGscMeta();

  // 0. Regional market landing pages (/th, /id) — pure language, never clobber html[lang] back to vi
  if (!article && (marketCode === 'TH' || marketCode === 'ID')) {
    const regionalMeta =
      marketCode === 'TH'
        ? {
            htmlLang: 'th',
            title: 'VISTA24 ประเทศไทย — ข่าวท้องถิ่นและระดับประเทศ',
            description: 'กำลังเตรียมแหล่งข่าวท้องถิ่นที่ตรวจสอบแล้วสำหรับประเทศไทย ไม่นำข่าวจากเวียดนามมาแสดงปน',
            path: '/th',
          }
        : {
            htmlLang: 'id',
            title: 'VISTA24 Indonesia — Berita Nasional & Daerah',
            description: 'Sedang menyiapkan sumber berita lokal terverifikasi untuk Indonesia tanpa mencampur berita Vietnam.',
            path: '/id',
          };
    const canonicalUrl = `${origin}${regionalMeta.path}`;
    document.documentElement.lang = regionalMeta.htmlLang;
    document.title = regionalMeta.title;
    upsertCanonical(canonicalUrl);
    upsertHreflang(regionalMeta.htmlLang, canonicalUrl);
    upsertMeta('name', 'description', regionalMeta.description);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', regionalMeta.title);
    upsertMeta('property', 'og:description', regionalMeta.description);
    upsertMeta('name', 'twitter:title', regionalMeta.title);
    upsertMeta('name', 'twitter:description', regionalMeta.description);
    return;
  }

  document.documentElement.lang = lang === 'en' ? 'en' : 'vi';

  // 1. Article Detail Page SEO + NewsArticle & BreadcrumbList Schema
  if (article) {
    const title = (lang === 'en' ? article.titleEn || article.titleVi : article.titleVi).trim();
    const summary = (lang === 'en' ? article.summaryEn || article.summaryVi : article.summaryVi)
      .trim()
      .slice(0, 160);
    const catMeta = CATEGORIES.find((c) => c.id === article.category);
    const catLabel = lang === 'en' ? catMeta?.labelEn || article.category : catMeta?.labelVi || article.category;
    const pageTitle = `${title.slice(0, 62)} — ${SITE_NAME}`;
    const canonicalUrl = buildArticleSeoUrl(article, origin);
    const categoryUrl = `${origin}${buildCategorySeoPath(article.category)}`;
    const imageUrl =
      article.imageUrl && /^https?:\/\//i.test(article.imageUrl)
        ? article.imageUrl
        : `${origin}/og-thumbnail.jpg`;

    document.title = pageTitle;
    upsertCanonical(canonicalUrl);
    upsertHreflang('vi', canonicalUrl);
    if (article.titleEn && article.titleEn.trim().length >= 8 && article.titleEn !== article.titleVi) {
      upsertHreflang('en', `${canonicalUrl}?lang=en`);
    }
    upsertMeta('name', 'description', summary || pageTitle);
    upsertMeta('property', 'og:type', 'article');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', pageTitle);
    upsertMeta('property', 'og:description', summary || pageTitle);
    upsertMeta('property', 'og:image', imageUrl);
    upsertMeta('property', 'article:published_time', article.publishedAt);
    upsertMeta('property', 'article:section', catLabel);
    upsertMeta('name', 'twitter:title', pageTitle);
    upsertMeta('name', 'twitter:description', summary || pageTitle);
    upsertMeta('name', 'twitter:image', imageUrl);

    upsertJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'NewsArticle',
          mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
          headline: title.slice(0, 110),
          description: summary,
          image: [imageUrl],
          datePublished: article.publishedAt,
          dateModified: article.publishedAt,
          inLanguage: lang === 'en' ? 'en-US' : 'vi-VN',
          articleSection: catLabel,
          wordCount: Math.max(80, (article.contentVi || summary).split(/\s+/).filter(Boolean).length),
          isAccessibleForFree: true,
          speakable: {
            '@type': 'SpeakableSpecification',
            cssSelector: ['h1', 'article p:first-of-type'],
          },
          keywords: article.tags.join(', '),
          author: {
            '@type': 'Organization',
            name: article.sourceName || SITE_NAME,
          },
          publisher: {
            '@type': 'NewsMediaOrganization',
            name: SITE_NAME,
            url: `${origin}/`,
            logo: {
              '@type': 'ImageObject',
              url: `${origin}/logo-512.png`,
              width: 512,
              height: 512,
            },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: lang === 'en' ? 'Home' : 'Trang chủ',
              item: `${origin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: catLabel,
              item: categoryUrl,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: title.slice(0, 90),
              item: canonicalUrl,
            },
          ],
        },
      ],
    });
    return;
  }

  // 2. Category / Search / Home Page SEO + CollectionPage & ItemList Schema
  const catMeta = category !== 'all' ? CATEGORIES.find((c) => c.id === category) : null;
  const catLabel = catMeta ? (lang === 'en' ? catMeta.labelEn : catMeta.labelVi) : '';
  const trimmedSearch = searchQuery.trim();

  const pageTitle = trimmedSearch
    ? lang === 'en'
      ? `Search "${trimmedSearch}" — ${SITE_NAME}`
      : `Tìm kiếm "${trimmedSearch}" — ${SITE_NAME}`
    : catLabel
      ? lang === 'en'
        ? `${catLabel} News — ${SITE_NAME} Vietnam AI Press`
        : `Tin ${catLabel} mới nhất 24h — ${SITE_NAME}`
      : lang === 'en'
        ? `${SITE_NAME} — Vietnam AI Bilingual News & Live Markets`
        : `${SITE_NAME} — Báo Tổng Hợp AI Việt Nam & Song Ngữ VI/EN`;

  const description = catLabel
    ? lang === 'en'
      ? `Latest ${catLabel} news from top Vietnamese newspapers, updated live with instant AI summaries, audio news, and VI/EN bilingual translation on ${SITE_NAME}.`
      : `Cập nhật nhanh tin ${catLabel} mới nhất 24h từ VnExpress, Tuổi Trẻ, Dân Trí, CafeF, VietnamNet với tóm tắt AI, nghe báo tức thì và bản dịch song ngữ VI/EN.`
    : lang === 'en'
      ? 'Real-time Vietnamese news from VnExpress, Tuoi Tre, Dan Tri, CafeF & VietnamNet with 60s AI briefing, instant audio, live VN-Index, and VI/EN flashcards.'
      : 'Đọc tin tức tổng hợp thời gian thực từ VnExpress, Tuổi Trẻ, Dân Trí, CafeF, VietnamNet với AI tóm tắt 60s, nghe báo nhanh, song ngữ VI/EN và đọc ngoại tuyến.';

  const canonicalUrl = `${origin}${buildCategorySeoPath(category)}`;
  const defaultOgImage = `${origin}/og-thumbnail.jpg`;

  document.title = pageTitle;
  upsertCanonical(canonicalUrl);
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:title', pageTitle);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', defaultOgImage);
  upsertMeta('name', 'twitter:title', pageTitle);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', defaultOgImage);

  const itemListElements = visibleArticles.slice(0, 12).map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: buildArticleSeoUrl(item, origin),
    name: lang === 'en' ? item.titleEn || item.titleVi : item.titleVi,
  }));

  const breadcrumbs: Record<string, unknown>[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: lang === 'en' ? 'Home' : 'Trang chủ',
      item: `${origin}/`,
    },
  ];
  if (catLabel) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 2,
      name: catLabel,
      item: canonicalUrl,
    });
  }

  upsertJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: `${origin}/`,
        inLanguage: lang === 'en' ? 'en-US' : 'vi-VN',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'NewsMediaOrganization',
        name: SITE_NAME,
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/logo-512.png`,
          width: 512,
          height: 512,
        },
      },
      {
        '@type': 'CollectionPage',
        name: pageTitle,
        description,
        url: canonicalUrl,
        inLanguage: lang === 'en' ? 'en-US' : 'vi-VN',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: itemListElements.length,
          itemListElement: itemListElements,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs,
      },
    ],
  });
}
