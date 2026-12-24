# VISTA24 V4.8 / V4.9 — Production System Audit

**Date**: 2026-12-24  
**Version**: `4.8.0`  
**Production Domain**: `https://vista24.asia/`  
**Repository**: `https://github.com/taminhnghia/Tin-Moi-24h.git`

## Executive Summary
A live codebase, security rules, dependency, build, and runtime audit was executed across VISTA24 V4.7.0 → V4.8.0. Root-cause defects were fixed directly in the source without rebuilding or breaking existing Firebase data, accounts, `tm24_*` local storage keys, AdSense publisher ID (`ca-pub-3643806559525282`), or Vercel compatibility.

## Prioritized Issue Register (P0 / P1 / P2)

| ID | Priority | Module | Finding | Status | Resolution |
| :--- | :--- | :--- | :--- | :--- | :--- |
| AUD-01 | **P0** | `server/vistaPersistence.ts` | Redis `SET NX EX` conflated duplicate events (`{ result: null }`) with network/HTTP errors | **FIXED** | Added `redisRestExecute()` with transient retry and `checkRedisEventDedupOutcome()` returning strictly `'new' \| 'duplicate' \| 'error' \| 'unconfigured'`. |
| AUD-02 | **P0** | `server/apiApp.ts` | `getOrCreateDebate()` seeded synthetic debate vote counts (`16 + hash % 42`, `12 + ...`) | **FIXED** | Reset initial debate counters strictly to `proCount: 0`, `conCount: 0`. |
| AUD-03 | **P0** | `server/vistaCommercial.ts` | Financial invoice writes risked silent in-memory fallback in production | **FIXED** | Enforced `assertFinancialWriteAllowed()` blocking prod RAM fallback (`HTTP 503`) unless explicitly saved as `draft_pending_sync`. |
| AUD-04 | **P0** | `server/vistaMonetization.ts` / `vistaCommercial.ts` | `vistaCommercial.ts` imported non-existent `getRevenueApiStatus` | **FIXED** | Switched to real exported `getRevenueSummary()`. |
| AUD-05 | **P1** | `server/apiApp.ts` RSS Engine | Raw gzipped feeds (`giaoducthoidai.vn`, `anninhthudo.vn`, `tienphong.vn`) failed with `Char: \u001f` | **FIXED** | Added `fetchAndParseRssFeed()` detecting gzip (`0x1f 0x8b`) / zlib headers, stripping UTF-8 BOM, and parsing cleanly. Live health: **60 healthy / 3 degraded / 0 open circuits**. |
| AUD-06 | **P1** | Observability & Operations | Missing `X-Request-Id`, structured error logs, `/api/ready`, and live integration status matrix | **FIXED** | Added request ID middleware, structured JSON logging for `5xx`/slow (`>= 4s`) requests, `GET /api/ready`, and RBAC `GET /api/vista/integrations`. |
| AUD-07 | **P1** | SEO / Vercel Routing | Missing `/sitemap-news.xml`, missing `X-Robots-Tag: noindex` on `/admin`, `/cms`, `/advertiser`, `/api/*`, missing GSC tag in initial HTML | **FIXED** | Added `/sitemap-news.xml`, updated `sitemap.xml` index, `vercel.json` headers & rewrites, `public/robots.txt`, and `google-site-verification` meta tag in `index.html` + SSR injection. |
| AUD-08 | **P1** | Email & Control Center | Admin had no live email config check or honest test endpoint | **FIXED** | Added `GET /api/vista/newsletter/config`, `POST /api/vista/newsletter/test` (returns `503` / `sent: false` when unconfigured), and wired both + live integration matrix into `VistaControlCenterPanel.tsx`. |
| AUD-09 | **P1** | `server/vistaAnalytics.ts` | Type union omitted `'pending_sender_verification'` | **FIXED** | Updated `deliveryProviderStatus` return union; `tsc --noEmit` exits `0`. |
| AUD-10 | **P2** | Dependencies (`bun audit`) | 3 moderate transitive advisories in `glob@11.1.0` / `minimatch` inside `vite-plugin-pwa` and `eslint` dev/build toolchain | **OPEN (LOW RISK)** | Dev/build-time only; not reachable from untrusted runtime HTTP input. Review during next `vite-plugin-pwa` / `eslint` upgrade. |
| AUD-11 | **P2** | Client bundle size | `firebase-vendor` chunk is `1.7M` (uncompressed), `react-vendor` `536K`, `AdminCMS` `426K`, `index` `405K`, `ArticleReader` `260K` | **OPEN (MONITOR)** | Lazy-loaded routes keep initial home payload smaller, but dynamic Firebase Auth/Firestore sub-splitting is recommended if field LCP exceeds `2.5s`. |
| AUD-12 | **P2** | External credentials | Server-side Redis/IAM Firestore, Email SMTP/Resend, AdSense OAuth, AI keys, and Payment gateways are unset in this runtime | **BLOCKED (EXTERNAL)** | Owner must supply credentials in Vercel Production env vars; all features degrade honestly and billing/auto-publish stay OFF. |

## Measured Build Artifact Sizes (`dist/assets/`)
- `firebase-vendor`: `1.7M` (raw, lazy-imported)
- `react-vendor`: `536K`
- `AdminCMS`: `426K` (lazy chunk — admin only)
- `index.js`: `405K`
- `ArticleReader`: `260K` (lazy chunk)
- `index.css`: `163K`

> Core Web Vitals (`LCP`, `CLS`, `INP`) cannot be honestly claimed from local headless runs alone; measure real field CWV via Google Search Console / CrUX after Vercel deployment.
