# VISTA24 V4.7.0 — Test & Verification Report

**Version**: `4.7.0`  
**Date**: 2026-12-23

## Automated Verification Summary

| Check / Suite | Result | Details |
| :--- | :--- | :--- |
| `npx eslint firestore.rules` | **PASS (exit 0)** | Zero errors/warnings after adding `/originalContent/{contentId}`, `/readerPreferences/{userId}`, and optional V2 fields on `/newsletterSubscribers`. |
| `fax.DeployRules` (`firestore.rules`) | **DEPLOYED** | Rules deployed to project `gen-lang-client-0963983235` / database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. |
| `npm run lint` (`tsc --noEmit`) | **PASS (0 errors)** | Clean TypeScript compile across client and server (fixed `appendServerAuditLog` payload shape and `'author'` role reference in `server/apiApp.ts`). |
| `compile_applet` (`vite build`) | **PASS** | Production client bundle compiled cleanly. |
| `npm test` (`tests/vista.test.ts`) | **PASS (14/14)** | All V4–V4.7 unit tests pass (`3.58s`). |
| `npm run test:integration` (`tests/vista.integration.test.ts`) | **PASS (29/29, 7/7 suites)** | Exits cleanly with code `0` (`--test-force-exit` handles pooled outbound RSS keep-alive sockets in sandbox proxies). Covers V4.7 persistence degraded-mode status, Monetization Readiness checklist, analytics `eventId` deduplication, newsletter unsubscribe & deletion requests, and Original Content Studio RBAC/citation guard/disabled auto-publish. |
| `e2e/vista.spec.ts` (Playwright Chromium) | **PASS (4/4)** | Executed against live `http://127.0.0.1:3000` (`11.5s`) using the sandbox preinstalled Chromium headless shell (`/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`). Fixed strict-mode selector collision between Command Palette dialog and Cookie Consent dialog. |

**Total executed automated tests**: **47/47 passed** (`14` unit + `29` integration + `4` E2E, `0` failed).

## Live Smoke Checks (`http://127.0.0.1:3000`)
- `GET /api/health` → `version: "4.7.0"`, `autoPublishEnabled: false`, `billingEnabled: false`, `backgroundPushVerified: false`, `serverAuthStrictMode: true`
- `GET /ads.txt` → `HTTP 200 OK`, `text/plain; charset=utf-8`, `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`
- `GET /sitemap.xml` → `<sitemapindex>` linking `/sitemap-categories.xml`, `/sitemap-articles.xml`, `/sitemap-original.xml`
- `GET /sitemap-categories.xml` → includes all 12 categories including `/chuyen-muc/phap-luat`
- `GET /sitemap-original.xml` → valid empty `<urlset>` (no fabricated original articles)
- `GET /rss.xml` → `HTTP 200`, `application/rss+xml; charset=utf-8`
- `GET /api/vista/persistence/status` → honest `mode: "degraded_in_memory"`, `durableAcrossInstances: false`, `clientFirestoreDurable: true`, `deliveryProviderStatus: "disabled_missing_credentials"`
- `GET /api/seo/meta?path=/tin/does-not-exist` → `HTTP 404`

## Honest Unverified / External Items
- **Server-side durable persistence & Redis**: This runtime does not have IAM service account credentials or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`; server counters/events honestly report `degraded_in_memory`. Cross-device records use client-authenticated Firestore directly.
- **Newsletter email delivery**: `RESEND_API_KEY` / SMTP credentials are not configured; `deliveryProviderStatus` reports `disabled_missing_credentials`.
- **Google AdSense approval, live fill & certified CMP**: AdSense OAuth earnings, live fill, and Funding Choices TCF v2.2 certification must be verified on `https://vista24.asia/` inside Google AdSense / Search Console.
- **Playwright version note**: `@playwright/test@1.66.1` expects `chromium_headless_shell-1260`; the E2E run above explicitly passed the sandbox's preinstalled `chromium_headless_shell-1247` executable. CI runs `npx playwright install --with-deps chromium`.
- **Lockfile / `npm ci`**: The repository uses `bun.lock` rather than `package-lock.json`; CI uses `bun install --frozen-lockfile`.
