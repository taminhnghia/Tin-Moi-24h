import { CATEGORIES, CategoryId, Lang, NewsArticle } from '../types';

const SITE_NAME = 'TinMới24';
const DEFAULT_ORIGIN = 'https://tin-moi-24h.vercel.app';
const DYNAMIC_JSONLD_ID = 'tm24-dynamic-jsonld';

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
}): void {
  if (typeof document === 'undefined') return;

  const { article, category, lang, searchQuery, visibleArticles } = params;
  const origin = getCanonicalOrigin();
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
    const canonicalUrl = `${origin}/?article=${encodeURIComponent(article.id)}`;
    const imageUrl =
      article.imageUrl && /^https?:\/\//i.test(article.imageUrl)
        ? article.imageUrl
        : `${origin}/og-thumbnail.jpg`;

    document.title = pageTitle;
    upsertCanonical(canonicalUrl);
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
          keywords: article.tags.join(', '),
          author: {
            '@type': 'Organization',
            name: article.sourceName || SITE_NAME,
          },
          publisher: {
            '@type': 'NewsMediaOrganization',
            name: SITE_NAME,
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
              item: `${origin}/?category=${encodeURIComponent(article.category)}`,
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

  const canonicalUrl =
    category !== 'all' ? `${origin}/?category=${encodeURIComponent(category)}` : `${origin}/`;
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
    url: `${origin}/?article=${encodeURIComponent(item.id)}`,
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
