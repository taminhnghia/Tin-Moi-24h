# VISTA24 SEO, Google Discovery & AdSense Checklist (V4.8 / V4.9)

## Verified in Code & Local Runtime
- [x] **Google Search Console HTML Meta Verification**: `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` present in initial server-delivered HTML (`index.html` + SSR replacement in `server.ts`).
- [x] **Dynamic Metadata & Structured Data**: Unique `<title>`, `<meta name="description">`, canonical URLs, OpenGraph/Twitter tags, `hreflang`, and JSON-LD (`NewsArticle`, `CollectionPage`, `BreadcrumbList`, `WebSite`, `NewsMediaOrganization`).
- [x] **Sitemap Architecture**:
  - `GET /sitemap.xml` (`<sitemapindex>`) linking:
    - `/sitemap-categories.xml` (12 categories incl. `phap-luat`)
    - `/sitemap-articles.xml`
    - `/sitemap-original.xml` (empty valid `<urlset>` until human-reviewed pieces are published)
    - `/sitemap-news.xml` (Google News `<news:news>` entries from real feeds published in the last 48h)
  - `GET /rss.xml` (RSS 2.0)
- [x] **Robots & Indexing Protection**:
  - `public/robots.txt` disallows `/api/`, `/admin`, `/cms`, `/advertiser`, allows `Googlebot-News` and `Mediapartners-Google`, and lists `sitemap.xml` + `sitemap-news.xml`.
  - `vercel.json` emits `X-Robots-Tag: noindex, nofollow` on `/admin*`, `/cms*`, `/advertiser*`, and `/api*`.
  - Unknown `/tin/*` and `/chuyen-muc/*` routes return `HTTP 404` in `GET /api/seo/meta`.
- [x] **AdSense Ownership & Safety**:
  - Publisher ID preserved: `ca-pub-3643806559525282`.
  - `GET /ads.txt` returns `HTTP 200`, `text/plain; charset=utf-8` with `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`.
  - Script loads strictly once on production hosts outside admin/auth/policy/error pages and only when consent permits (`unset`/`rejected` blocked).
  - Global emergency kill switch (`globalEnabled`) wired across placements; unconfigured Slot IDs stay empty.
  - Sponsored/native content requires explicit disclosure labels separated from editorial content.

## Owner Actions Required on `https://vista24.asia/`
- [ ] Confirm domain/HTML tag ownership verification inside Google Search Console.
- [ ] Submit `https://vista24.asia/sitemap.xml` and `https://vista24.asia/sitemap-news.xml` in Search Console.
- [ ] Configure Google Funding Choices / TCF v2.2 certified CMP for EEA/UK traffic and confirm live consent withdrawal behavior.
- [ ] Confirm AdSense approval status, real Slot IDs (never fake), and read-only OAuth credentials on Vercel.
- [ ] Monitor real-user Core Web Vitals (`LCP <= 2.5s`, `CLS <= 0.1`, `INP <= 200ms`) in Search Console / CrUX after deployment.

> Note: Technical SEO readiness does **not** guarantee acceptance into Google News, Google Discover, or Google AdSense approval.
