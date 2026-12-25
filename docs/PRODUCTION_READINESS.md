# VISTA24 — Production Readiness Report (`5.6.0-rc.1`)

**Assessment Date:** 2026-12-25  
**Release Candidate Version:** `5.6.0-rc.1` (intentionally NOT promoted to stable `5.6.0` until external owner/environment gates pass)  
**Target Production Domain:** `https://vista24.asia`  
**Firebase Project:** `gen-lang-client-0963983235` (Database ID: `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`)  
**AdSense Publisher ID:** `ca-pub-3643806559525282` (`ads.txt` active)

---

## Overall Verdict: **READY FOR VERCEL PREVIEW — NOT YET APPROVED FOR FULL COMMERCIAL PRODUCTION**

All core software, security boundaries, routing, build checks, unit tests, integration tests, and Chromium smoke E2E checks pass (**61/61 automated tests**). Remaining blockers are **external infrastructure configuration and owner verification gates** that cannot be fabricated inside the application codebase.

---

## Readiness Matrix

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| Build & TypeScript | **PASS** | `vite build` passes; `tsc --noEmit` exits 0 with zero errors |
| Automated Test Suite | **PASS** | **22/22** unit + **34/34** integration (8 suites) + **5/5** Playwright Chromium E2E (**61/61**) |
| Auth & RBAC | **PASS** | Google X509 JWT verifier active (`serverAuthStrictMode: true`); 401/403 enforced on `/api/ops/*`, `/api/commercial/*`, `/api/developer/*`, `/api/admin/*` |
| Firestore Rules | **DEPLOYED** | Tenant-isolated rules deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`; owner must review before broad launch |
| Service Worker Cache Safety | **PASS** | Workbox `NetworkOnly` excludes all private, ops, commercial, developer, AI, analytics, newsletter, and mutable `/api/*` prefixes |
| API 404 Handling | **PASS** | Unknown `/api/*` routes return JSON `404` (verified on `/api/does-not-exist-v56`), never HTML `200` |
| SEO / Ads.txt / Sitemaps | **PASS** | `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-categories.xml`, `/sitemap-news.xml`, `/rss.xml`, and GSC meta tag verified live |
| Safety Gates | **LOCKED SAFE** | `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false` |
| Dependency Security (`bun audit`) | **PASS (WARN)** | 0 critical, 0 high; 3 moderate transitive build/dev-tooling advisories (`glob`, `minimatch`) |
| Multi-Instance Server Persistence | **DEGRADED (ACTION REQ)** | `UPSTASH_REDIS_REST_URL`/`TOKEN` not yet configured on Vercel; in-memory fallback is bounded and honest |
| Email / Newsletter Dispatch | **NOT CONFIGURED** | `RESEND_API_KEY` / SMTP + verified sender domain unset; endpoint honestly returns `503` |
| Server-Side Firebase Admin IAM | **PENDING OWNER** | Not added pending explicit project ownership confirmation; client Firestore SDK + X509 JWT used cleanly |
| Social / SOCIVI Dispatch | **NOT CONFIGURED** | Returns honest `503 NOT_CONFIGURED` until tokens/webhook are added |
| Paid Billing & Real Slot IDs | **DISABLED / OWNER** | Requires owner approval, real AdSense Slot IDs, and certified CMP verification on `vista24.asia` |

---

## Mandatory External Gates Before Tagging Stable `5.6.0`

1. Deploy `5.6.0-rc.1` to **Vercel Preview** with isolated Preview environment variables and execute full smoke test.
2. Connect **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) and confirm `POST /api/ops/integrations/redis/test` returns `VERIFIED`.
3. Configure **Email Provider** (`RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, `NEWSLETTER_SENDER_VERIFIED=true`) and verify a real test email arrives cleanly.
4. Confirm live `https://vista24.asia/ads.txt`, add real AdSense Slot IDs (no fake IDs), and confirm CMP consent gating.
5. Confirm project ownership & review `firestore.rules` before enabling broad public commercial access.
6. Keep automated publishing and automated billing **OFF** until legal, editorial, and accounting sign-off.
