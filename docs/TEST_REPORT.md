# VISTA24 V4.6.0 — Test & Verification Report

**Version**: `4.6.0`  
**Date**: 2026-12-23

## Automated Verification Summary

| Check / Suite | Result | Details |
| :--- | :--- | :--- |
| `npx eslint firestore.rules` | **PASS (exit 0)** | Zero errors/warnings after adding optional `cmpScriptUrl`, admin-only `adContracts`, and PII-isolated `newsletterSubscribers`. |
| `deploy_firebase` (`firestore.rules`) | **DEPLOYED** | Rules deployed to project `gen-lang-client-0963983235` / database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. |
| `npm run lint` (`tsc --noEmit`) | **PASS (0 errors)** | Clean TypeScript compile across client and server. |
| `compile_applet` (`vite build`) | **PASS** | Production client bundle compiled cleanly. |
| `npm test` (`tests/vista.test.ts`) | **PASS (14/14)** | Includes V4.6 tests for `hasAdConsent` (`unset`/`rejected` blocked), `isSafeExternalUrl`, and `isAllowedCertifiedCmpUrl`. |
| `tests/vista.integration.test.ts` | **PASS (26/26)** | Executed via `timeout 60 npx tsx --test --test-force-exit tests/vista.integration.test.ts`. Covers RBAC, bot filtering (`filtered_bot`), impression deduplication (`deduplicated`), contracts CRUD & separated revenue ledger, newsletter consent + RBAC, first-party analytics summary + RBAC, sitemap (`phap-luat`), and `GET /api/seo/meta` (`200` / `404`). |
| `e2e/vista.spec.ts` (Playwright) | **NOT EXECUTED** | Playwright/Chromium binaries are not installed in this container (`PLAYWRIGHT_NOT_INSTALLED`). Spec is updated for `4.6.0`, `/ads.txt`, `/sitemap.xml`, `/rss.xml`, and mobile overflow check. Run `npx playwright test` in CI or locally. |

**Total executed automated tests**: **40/40 passed** (`0` failed).

## Honest Unverified / External Items
- **Google AdSense approval & live fill**: Cannot be verified from inside the sandbox; must be checked inside Google AdSense console on `https://vista24.asia/`.
- **Google Funding Choices TCF v2.2 CMP**: Optional `cmpScriptUrl` field is ready; the default built-in banner is local browser storage only and **is NOT TCF v2.2 certified**.
- **Google AdSense Management API live earnings**: Requires user OAuth sign-in or Vercel server-side `ADSENSE_OAUTH_*` environment variables.
- **Persistent multi-instance analytics & newsletter**: Currently backed by per-instance bounded server memory (and `newsletterSubscribers` Firestore rules are ready for durable client/Admin SDK persistence); requires Redis/Firestore server adapter credentials for cross-instance aggregation.
- **Playwright E2E & Vercel production SSR check**: Run `npx playwright test` in CI and verify `curl -I https://vista24.asia/ads.txt` and `curl -I https://vista24.asia/tin/does-not-exist` after deployment.
