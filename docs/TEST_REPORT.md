# VISTA24 V4.8.0 — Test & Verification Report

**Version**: `4.8.0`  
**Date**: 2026-12-24

## Automated Verification Summary

| Check / Suite | Result | Details |
| :--- | :--- | :--- |
| `npx eslint firestore.rules` | **PASS (exit 0)** | Zero errors/warnings after adding `/advertiserProfiles/{profileId}`, `/commercialCampaigns/{campaignId}`, `/commercialInvoices/{invoiceId}`, and `/commercialInquiries/{inquiryId}` with strict tenant isolation. |
| `fax.DeployRules` (`firestore.rules`) | **DEPLOYED** | Rules deployed to project `gen-lang-client-0963983235` / database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. |
| `npm run lint` (`tsc --noEmit`) | **PASS (0 errors)** | Clean TypeScript compile across client and server. |
| `compile_applet` (`vite build`) | **PASS** | Production client bundle compiled cleanly. |
| `npm test` (`tests/vista.test.ts`) | **PASS (16/16)** | Includes V4.8 Redis `SET NX` outcome semantics (`new`/`duplicate`/`error`/`unconfigured`), campaign lifecycle transitions, VAT math, date overlap checks, and financial RAM fallback guard. |
| `npm run test:integration` (`tests/vista.integration.test.ts`) | **PASS (31/31, 8/8 suites)** | Exits cleanly with code `0` (`--test-force-exit` handles pooled outbound RSS proxy keep-alive sockets). Covers V4.8 advertiser tenant isolation (`403`), overlapping campaign rejection (`409`), Media Kit honest defaults, commercial RBAC, persistence health, GSC meta tag, 10 intelligence sectors, and newsletter bounce suppression. |
| `e2e/vista.spec.ts` (Playwright Chromium) | **PASS (5/5)** | Executed against live `http://127.0.0.1:3000` (`16.8s`) using preinstalled `chromium_headless_shell-1247`. Covers GSC verification meta tag in initial HTML, `ads.txt`/sitemaps/`rss.xml`, `/media-kit`, `/intelligence`, `/original`, Command Palette, and mobile layout stability. |

**Total executed automated tests**: **52/52 passed** (`16` unit + `31` integration + `5` E2E, `0` failed).

## Live Smoke Checks (`http://127.0.0.1:3000`)
- `GET /` → includes `<meta name="google-site-verification" content="zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws" />` in initial server-delivered HTML
- `GET /api/health` → `version: "4.8.0"`, `autoPublishEnabled: false`, `billingEnabled: false`, `backgroundPushVerified: false`, `serverAuthStrictMode: true`
- `GET /ads.txt` → `HTTP 200`, `text/plain; charset=utf-8`
- `GET /sitemap.xml` → `HTTP 200`, `application/xml; charset=utf-8` (`<sitemapindex>`)
- `GET /sitemap-categories.xml` → `HTTP 200`, `application/xml; charset=utf-8`
- `GET /api/media-kit` → `HTTP 200` (11 inventory slots, `audienceStats.verified: false`, unapproved packages `priceVnd: null`)
- `GET /api/intelligence/sectors` → `HTTP 200` (10 sectors)
- `GET /api/seo/meta?path=/media-kit` → `HTTP 200`
- `GET /api/seo/meta?path=/tin/does-not-exist` → `HTTP 404`

## Honest Unverified / External Items
- **Server-side durable persistence & Redis**: IAM service account credentials and `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are not configured in this runtime; server counters/events stay in bounded memory and financial writes without durable storage are blocked in production unless explicitly flagged as `draft_pending_sync`.
- **Newsletter email delivery**: `RESEND_API_KEY` / SMTP credentials and verified sender domain (`NEWSLETTER_SENDER_VERIFIED=true`) are not configured; email dispatch stays disabled.
- **Automated online billing & payments**: `VISTA_ENABLE_BILLING` and payment gateway keys (`STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY`) remain disabled.
- **Google Search Console & AdSense**: Verify ownership in GSC, confirm live AdSense fill, OAuth account earnings, and certified TCF v2.2 CMP behavior on `https://vista24.asia/`.
- **Lockfile / CI**: Repository uses `bun.lock` (no `package-lock.json`); run `bun install --frozen-lockfile`. Container workspace has no `.git` directory.
