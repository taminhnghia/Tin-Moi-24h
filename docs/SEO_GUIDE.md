# VISTA24 V4.7 — SEO & Google Discovery Guide

## Sitemap Architecture
- **Sitemap Index**: `/sitemap.xml` (`<sitemapindex>`) referencing:
  - `/sitemap-categories.xml` — Homepage + 12 canonical categories (includes `/chuyen-muc/phap-luat`).
  - `/sitemap-articles.xml` — Live aggregated feed articles with Google News & image extensions.
  - `/sitemap-original.xml` — Published Original Content Studio pieces (`/bai-viet/<slug>`).
- **RSS 2.0**: `/rss.xml`
- **Robots**: `/robots.txt`

## Metadata & Structured Data
- Server-side `resolveSsrMeta()` injects title, meta description, canonical URL, OpenGraph, JSON-LD (`NewsArticle` / `Article`, `BreadcrumbList`, `Organization`), `<noscript>` excerpt, and returns real HTTP `404` for missing articles or categories.
- Client `src/lib/seo.ts` updates dynamic canonical tags, `hreflang` (`vi` and `en` only when distinct English title exists), and optional Google Search Console verification tag (`VITE_GSC_VERIFICATION`).

## Admin SEO Diagnostics
Open **Admin → SEO** to inspect duplicate titles, missing metadata/OpenGraph images, thin content, sitemap index URLs, and Search Console configuration status.
