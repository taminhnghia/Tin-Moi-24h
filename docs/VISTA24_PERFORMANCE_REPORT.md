# VISTA24 Performance Report (`6.0.0-rc.2`)

Strictly **measured** bundle sizes and live HTTP latencies from this container build (`vite build` + local port `3000`). No fabricated Lighthouse or Core Web Vitals scores are reported.

---

## 1. Measured Production Bundle Sizes (`dist/assets/`)

### Critical Initial Shell & Largest Chunks

| Asset | Raw Size | Gzip Size | Notes |
|---|---:|---:|---|
| `index-D-xvy5oz.js` | `415,352 B` (~406 KB) | `89,142 B` (~87 KB) | Main app shell |
| `index-me5u1_z3.css` | `169,308 B` (~165 KB) | `21,656 B` (~21 KB) | Tailwind v4 CSS bundle |
| `react-vendor-DMUUdqXY.js` | `547,852 B` (~535 KB) | `103,436 B` (~101 KB) | React 19 + ReactDOM |
| `icons-vendor-PMP3KoRz.js` | `87,867 B` (~86 KB) | `17,177 B` (~17 KB) | Lucide icons |
| `firebase-vendor-B9Yircb5.js` | `1,739,797 B` (~1.7 MB) | `383,350 B` (~374 KB) | Excluded from SW precache |
| `AdminCMS-CxxFIqsF.js` | `477 KB` | *(lazy loaded)* | Excluded from SW precache |
| `ArticleReader-DiE_FKst.js` | `166 KB` | *(lazy loaded)* | Loaded on article open |
| `DailyLifeHubModal-1GS5aE4U.js` | `38 KB` | *(lazy loaded)* | On demand |
| `VistaMyDayView-B8ee1zZ-.js` | `35 KB` | *(lazy loaded)* | On demand |
| `BusinessRadarView-B1CJGMnO.js` | `34 KB` | *(lazy loaded)* | On demand |
| `LibraryView-RRnG5VGK.js` | `31 KB` | *(lazy loaded)* | On demand |
| `AdvertiserPortalView-BCEYnwoF.js` | `28 KB` | *(lazy loaded)* | On demand |

- Workbox precaches only the tiny critical shell (`index.html`, `index-*`, `react-vendor-*`, `icons-vendor-*`, `rolldown-runtime-*`) and excludes `firebase-vendor`, `AdminCMS`, and large images.

---

## 2. Measured Local HTTP Endpoint Latencies (`http://127.0.0.1:3000`)

| Endpoint | Status | Measured Time |
|---|---:|---:|
| `GET /api/health` | `200` | `27.1 ms` |
| `GET /api/ready` | `200` | `6.1 ms` |
| `GET /api/vista/master-data` | `200` | `6.6 ms` |
| `GET /api/does-not-exist-v56` | `404` | `7.5 ms` |
| `GET /ads.txt` | `200` | `3.1 ms` |
| `GET /robots.txt` | `200` | `11.7 ms` |
| `GET /sitemap.xml` | `200` | `3.1 ms` |
| `GET /sitemap-categories.xml` | `200` | `4.1 ms` |
| `GET /api/ops/*` (unauth probes) | `401` | `1.9 – 4.8 ms` |
| `GET /rss.xml` *(cold upstream RSS fetch)* | `200` | `2.48 s` (first probe) / `13.08 s` (re-fetch) |
| `GET /sitemap-news.xml` *(cold upstream RSS fetch)* | `200` | `6.39 s` (first probe) / `23.73 s` (re-fetch) |

---

## 3. Core Web Vitals & Next Optimizations

- **LCP / INP / CLS (field data):** `NOT AVAILABLE` until deployed on Vercel Production (`vista24.asia`) and connected to GA4 / CrUX real-user telemetry.
- **Concrete optimization recommendations:**
  1. Connect **Upstash Redis REST** so `/rss.xml` and `/sitemap-news.xml` serve cached snapshots in `<100ms` instead of blocking on live upstream press RSS timeouts.
  2. Keep code-splitting lazy imports for `firebase-vendor` and `AdminCMS` to protect initial mobile LCP.
  3. Serve production images through Vercel CDN/image optimization with explicit aspect ratios to minimize CLS.
