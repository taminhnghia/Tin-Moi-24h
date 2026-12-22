# VISTA24 V3.0 — System Audit

**Audit Date:** 2026-12-21  
**Target Release:** `3.0.0` (upgraded from `2.10.0`)  
**Canonical Domain:** `https://vista24.asia/`  
**Repository:** `https://github.com/taminhnghia/Tin-Moi-24h.git`

## 1. Architecture Summary

- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, Lucide icons.
- **Backend / Serverless:** Express 4 mounted in both `server.ts` (persistent Node dev/prod) and `api/index.ts` (Vercel serverless function, `maxDuration: 60`).
- **Database / Auth:** Firebase 13 (Firestore with strict role-based `firestore.rules` + Google Authentication).
- **AI Layer:** Server-side `@google/genai` (`gemini-3.5-flash-lite` via `interactions.create`) with optional free-tier fallback providers (`GROQ_API_KEY`, `OPENROUTER_API_KEY`).
- **Packaging:** Electron desktop wrapper (`/desktop`), Capacitor mobile wrapper (`/mobile`), GitHub Actions workflow (`/.github/workflows/build-installers.yml`).

## 2. Critical Issues Found & Remediated in V3.0

1. **Missing API Rate Limiting & AI Cost Controls** — Fixed via sliding-window per-IP rate limiter (`default`, `ai`, `cms`, `proxy`, `write`) and daily AI request/token tracker in `server/vistaCore.ts`.
2. **Unvalidated Serverless Route Rewrite** — `api/index.ts` accepted raw `?__route=` query strings; hardened with `sanitizeInternalRoutePath()` to block external URLs, protocol-relative redirects, and path traversal.
3. **Unprotected Untrusted Content in AI Prompts** — External RSS excerpts were passed directly into prompts; added `sanitizePromptText()` and `wrapUntrustedContent()` boundary tagging in `/api/ai/intelligence` and `/api/cms/auto-editorial`.
4. **Automated Publishing Defaulted On (Client-Side)** — `tm24_auto_approve_3h` previously defaulted to enabled; changed default to `false` in `AdminCMS.tsx` and enforced server-side feature flags (`VISTA_ENABLE_AUTO_PUBLISH=false`).
5. **PWA Caching Broadness** — Added explicit `NetworkOnly` runtime caching rules for `/api/cms/*`, `/api/editorial-pins/*`, `/api/ai/*`, `/api/polls/*`, `/api/debate/*`, `/api/vista/*`, `/api/health`, and `firestore.googleapis.com` plus `cleanupOutdatedCaches: true`.
6. **Legacy Branding & Canonical URLs** — Standardized public-facing brand to `VISTA24` and canonical domain to `https://vista24.asia/` across `index.html`, `vite.config.ts`, `public/robots.txt`, `server/apiApp.ts`, `src/lib/seo.ts`, `src/lib/i18n.ts`, `BrandLogo.tsx`, `AdminCMS.tsx`, and `scripts/sync-installer-meta.mjs`, while preserving `tm24_*` storage keys and `metadata.json`.
7. **Missing Automated Test Suite** — Added `tests/vista.test.ts` executed via `npm test` (`tsx --test`).

## 3. Remaining Architectural Bottlenecks & Deferred Items

- **Ephemeral In-Memory State on Serverless:** Rate-limit buckets, AI usage counters, source health snapshots, editorial pins, polls, and debate state live in memory and reset on Vercel cold starts. For multi-region durability, migrate to Redis/Upstash or Firestore.
- **Server-Side Token Verification (Firebase Admin SDK):** CMS/editorial mutation API routes currently rely on client-side Firestore RBAC and feature flags; add Firebase Admin ID token verification when `FIREBASE_SERVICE_ACCOUNT_JSON` is provisioned.
- **Background Web Push Worker:** Scheduled digest notifications currently trigger while the app/tab is open; real background delivery requires a VAPID/FCM server worker.
- **Legacy String Cleanup:** A few secondary share/modal labels (`PodcastShowModal.tsx`, `QuoteShareModal.tsx`, `ArticlePollCard.tsx`) and desktop/mobile installer manifests still carry legacy `TinMới24` text; migrate cleanly in a follow-up installer release once signing secrets and app IDs are finalized.
