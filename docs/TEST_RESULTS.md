# VISTA24 V4.8 / V4.9 — Executed Test Results

**Date**: 2026-12-24  
**Version**: `4.8.0`  
**Total Automated Tests Executed & Passed**: **53 / 53** (`0` failed, `0` skipped)

| Suite / Command | Result | Exact Evidence |
| :--- | :--- | :--- |
| `npm run lint` (`tsc --noEmit`) | **PASS** | Exit `0`, zero TypeScript errors across client & server. |
| `compile_applet` (`vite build`) | **PASS** | Production client bundle generated cleanly (`dist/`). |
| `npx eslint firestore.rules` | **PASS** | Exit `0`, zero rule errors/warnings. |
| `fax.DeployRules` | **DEPLOYED** | Deployed to `gen-lang-client-0963983235` / `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. |
| `npm test` (`tests/vista.test.ts`) | **PASS (16/16)** | Duration `1.81s`. Covers version `4.8.0`, safety gates, URL/SSRF guards, prompt defense, rate limiter, SEO/editorial scoring, consent gating, CMP validator, Redis `SET NX` outcomes (`new`/`duplicate`/`error`/`unconfigured`), campaign lifecycle, VAT math, date overlap, and financial fallback guard. |
| `npm run test:integration` (`tests/vista.integration.test.ts`) | **PASS (32/32, 8/8 suites)** | Duration `13.84s`. Covers RBAC, CORS, SSRF/redaction/circuit breakers, Pulse/Impact `NO_PROVIDER`, `ads.txt` & AdSense RBAC, direct campaign tracking, contracts ledger, analytics dedup, newsletter double-opt-in/unsubscribe/bounce/erasure, Content Studio, tenant isolation (`403`), booking conflict (`409`), `X-Request-Id`, `/api/ready`, `/api/vista/integrations`, honest email test (`503`, `sent: false`), `/sitemap-news.xml`, and zero fake debate counts. |
| Playwright Chromium E2E (`e2e/vista.spec.ts`) | **PASS (5/5)** | Duration `16.7s` against `http://127.0.0.1:3000`. Covers GSC meta in initial HTML, `health` `4.8.0`, `ads.txt`, sitemap index, categories sitemap, `rss.xml`, `sitemap-news.xml`, `/api/ready` + `X-Request-Id`, `/media-kit`, `/intelligence`, `/original`, Command Palette keyboard shortcut, and mobile `390×844` zero horizontal overflow. |
| `bun audit` | **INFO (3 moderate)** | Transitive advisories inside dev/build packages (`vite-plugin-pwa`/`eslint` → `glob`/`minimatch`). |
| Live RSS Health (`GET /api/health`) | **VERIFIED** | `60` healthy, `3` degraded, `0` open circuits, `216` live articles cached after gzip fix. |

## Tests Not Claimed / Require External Production Environment
- Live transactional email delivery through Resend/SMTP (credentials not configured in this sandbox).
- Live Google AdSense OAuth earnings & real EEA/UK TCF v2.2 CMP banners (must be checked on `https://vista24.asia/`).
- Real-user Core Web Vitals (`LCP`, `CLS`, `INP` from CrUX / PageSpeed Insights on Vercel production).
- Live online payment gateway checkout (intentionally disabled).
