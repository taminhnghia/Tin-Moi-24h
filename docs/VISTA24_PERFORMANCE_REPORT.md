# VISTA24 Performance Report — `6.0.0-rc.3`

All figures are exact local measurements (no fabricated Lighthouse scores).

## RSS & Sitemap Latency Remediation (RC3)
Decoupled public SEO XML endpoints (`/rss.xml`, `/sitemap-articles.xml`, `/sitemap-news.xml`) and SSR article lookup (`/tin/:slug--:id`) from blocking live upstream RSS refreshes via `getCachedFeedsNonBlocking()` and `precomputedXmlCache`.

| Endpoint | `6.0.0-rc.2` (Blocking) | `6.0.0-rc.3` Cold Start | `6.0.0-rc.3` Warm Hit | Cache Header |
| :--- | :--- | :--- | :--- | :--- |
| `/rss.xml` | `2.48s`–`13.08s` | **`40.8ms`** | **`1.83ms`** | `X-Vista-Feed-Cache: hit` / `cold-fallback` |
| `/sitemap-articles.xml` | blocked on upstream | **`5.4ms`** | **`2.26ms`** | `X-Vista-Feed-Cache: hit` / `cold-fallback` |
| `/sitemap-news.xml` | `6.39s`–`23.73s` | **`3.6ms`** | **`2.75ms`** | `X-Vista-Feed-Cache: hit` / `cold-fallback` |
| `/sitemap.xml` | — | — | **`2.95ms`** | `Cache-Control: public, max-age=300` |
| `/sitemap-categories.xml` | — | — | **`1.53ms`** | `Cache-Control: public, max-age=300` |
| `/sitemap-original.xml` | — | — | **`1.77ms`** | `Cache-Control: public, max-age=300` |
| `/ads.txt` | — | — | **`1.50ms`** | `text/plain` |
| `/api/health` | — | — | **`4.05ms`** | `application/json` |
| `/api/ready` | — | — | **`2.13ms`** | `application/json` |

## Playwright E2E Suite Runtime
- `6.0.0-rc.2`: `35.0s` (5/5 pass, warm cache)
- `6.0.0-rc.3`: **`11.5s`** (5/5 pass; sitemap/RSS/ads.txt test dropped to **`109ms`**)

## Measured Production Bundle Sizes (`dist/assets/`)
- Initial critical shell preloaded in `dist/index.html`:
  - `index-CPpGRbqi.js`: `415,352 B` (**`89,518 B` gzip**)
  - `react-vendor-DMUUdqXY.js`: `547,852 B` (**`103,321 B` gzip**)
  - `icons-vendor-PMP3KoRz.js`: `87,867 B` (**`17,323 B` gzip**)
  - `index-me5u1_z3.css`: `169,308 B` (**`21,819 B` gzip**)
- Lazy-loaded on demand (NOT preloaded in `dist/index.html`):
  - `firebase-vendor-B9Yircb5.js`: `1,739,797 B` (**`383,206 B` gzip**) — kept outside critical render path via `src/lib/firebaseLoader.ts`
  - `AdminCMS-os6CmyDP.js`: `488,275 B` (**`84,157 B` gzip**)
  - `ArticleReader-OX6cfwoF.js`: `266,237 B` (**`52,597 B` gzip**)
  - `DailyLifeHubModal-CdZNkj1_.js`: `63,438 B` (**`11,902 B` gzip**)
