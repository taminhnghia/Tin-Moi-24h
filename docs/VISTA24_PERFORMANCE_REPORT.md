# VISTA24 RC.5 — Performance & Smart News Map V3.3 Report

Date: 2026-12-30  
Version: `6.0.0-rc.5` (unchanged)  
Production target: `https://vista24.asia`

## 1. Smart News Map V3.3 Architecture & Lazy Isolation
- Primary engine: **MapLibre GL JS v6.23.1 + OpenFreeMap** (`Liberty`, `Positron`, `Bright`) with self-hosted Web Worker (`maplibre-gl-worker-*.mjs`).
- Fallback engine: **Leaflet 1.9.4 + OpenStreetMap** with deterministic zoom-grid clustering and `ResizeObserver` + `invalidateSize()`.
- Degraded mode: **`list_only`** keeps 100% of filtered news readable when both providers fail.
- Sovereignty overlay: **QĐ. Hoàng Sa (TP. Đà Nẵng, Việt Nam)** and **QĐ. Trường Sa (Tỉnh Khánh Hòa, Việt Nam)** rendered cleanly at accurate WGS84 coordinates over real map tiles.
- Data honesty: Event-location matching only (`titleVi`, dateline, `summaryVi`, `tags`) with Vietnamese false-positive guards — **never** maps stories to newsroom headquarters and **never** drops unlocated stories (`Chưa định vị` tab).
- Spatial & topic controls: 12 filters (`Mới nhất`, `Tin nóng`, `Chính trị`, `Kinh tế`, `Xã hội`, `Giao thông`, `Thời tiết`, `Du lịch`, `Thể thao`, `Công nghệ`, `Địa phương`, `Quốc tế`), time range (`all`, `6h`, `24h`, `72h`, `7d`), viewport bounds (`Vùng đang xem`), and Haversine radius (`25–500 km`).
- Security header updated: `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` in both `vercel.json` and `server/apiApp.ts`.

## 2. Production Bundle Analysis (`dist/assets/`)
| Asset | Raw | Gzip | Precache on `/`? |
|---|---:|---:|---|
| `firebase-vendor-*.js` | 1,699.0 KB | 374.2 KB | No (lazy via `firebaseLoader.ts`) |
| `maplibre-vendor-*.js` | 1,238.2 KB | 289.9 KB | No (lazy inside `NewsMapModal`) |
| `maplibre-gl-worker-*.mjs` | 495.0 KB | 141.9 KB | No (lazy Web Worker) |
| `maplibre-vendor-*.css` | 69.7 KB | 9.9 KB | No (lazy CSS) |
| `leaflet-vendor-*.js` | 236.6 KB | 53.2 KB | No (lazy fallback only) |
| `NewsMapModal-*.js` | 100.9 KB | 23.8 KB | No (`React.lazy`) |
| `react-vendor-*.js` | 535.0 KB | 100.9 KB | Yes (shell) |
| `index-*.js` | 413.0 KB | 89.1 KB | Yes (shell) |
| `index-*.css` | 167.9 KB | 21.6 KB | Yes (shell) |
| `icons-vendor-*.js` | 87.0 KB | 17.1 KB | Yes (shell) |

- Verified `HOME_MAP_LEAKS=0` / `mapLeaks: 0` across both desktop and mobile production loads.
- Added `Cache-Control: public, max-age=31536000, immutable` for `/assets/(.*)` in `vercel.json`.

## 3. Measured Homepage Production Metrics (Local Gzipped `dist/` + live `/api/*`)
Measured with Playwright Chromium against `dist/` served with gzip and immutable asset headers (2 runs each):

| Profile | TTFB | FCP | LCP | CLS | DOM Nodes | Map Asset Leaks |
|---|---:|---:|---:|---:|---:|---:|
| Desktop (`1280×800`) Run 1 | 20 ms | 1,496 ms | 1,496 ms | 0.2558 | 940 | **0** |
| Desktop (`1280×800`) Run 2 | 10 ms | 2,124 ms | 2,124 ms | 0.2603 | 968 | **0** |
| Mobile (`390×844`) Run 1 | 9 ms | 1,520 ms | 1,520 ms | 0.1461 | 968 | **0** |
| Mobile (`390×844`) Run 2 | 5 ms | 1,100 ms | 2,324 ms | 0.1460 | 968 | **0** |

> Note: No `lighthouse` binary is installed in this sandbox, so these are honest Chromium PerformanceObserver measurements (not fabricated Lighthouse scores).

## 4. Remaining Optimization Opportunities & Environment Blockers
- **Homepage CLS (`0.146` mobile / `0.256–0.260` desktop)** remains above the `0.10` Core Web Vitals threshold; reserving explicit heights for dynamic hero/utilities/breaking strips is the top remaining Turbo Performance win.
- **Container limits**: no `.git` directory (cannot push/PR/run GitHub Actions from here), no Java JDK (cannot run Firestore emulator locally), no `lighthouse` CLI, and no Vercel Preview deploy token.
- Safety locks preserved: `VISTA_ENABLE_BILLING`, `NEWSLETTER_SENDER_VERIFIED`, `VISTA_ENABLE_AUTO_PUBLISH`, and `VISTA_PUSH_BACKEND_VERIFIED` remain **OFF**.
