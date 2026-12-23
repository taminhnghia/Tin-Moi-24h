# VISTA24 V4.0 — Test & Verification Report

**Version**: `4.0.0`  
**Date**: 2026-12-21

## Automated Tests Executed

| Suite / Command | Result | Details |
| :--- | :--- | :--- |
| `npm test` (`tests/vista.test.ts`) | **PASS (12/12)** | Identity/version (`4.0.0`), default-OFF flags, entitlements matrix, canonical URL normalization, SSRF guards, internal route sanitization, prompt-injection defense, rate limiter, SWR/quota helpers, source health, SEO slug/image dedup, editorial scoring. |
| `npm run test:integration` (`tests/vista.integration.test.ts`) | **PASS (14/14)** | Public routes without auth, `401` on missing token, `403` for regular user on admin/editor routes, authorized admin audit log & editorial pins, CORS allowlist, corrections validation/intake, SSRF IP blocking, secret redaction (including short JWT signatures), `MemoryLruCacheStore` TTL/eviction, circuit breaker `closed -> open -> half-open -> closed`, exponential backoff retry, AI Gateway quota & honest `NO_PROVIDER`, Event Graph clustering/citations, CSV formula neutralization. |
| `npm run lint` (`tsc --noEmit`) | **PASS (0 errors)** | Verified after CORS tightening and cache snapshot cleanup. |
| `npm run build` (`vite build`) | **PASS** | Production bundle compiles cleanly. |
| Live smoke check (`127.0.0.1:3000`) | **PASS** | `200` on `/`, `/api/health` (`v4.0.0`), `/api/vista/status`, `/api/vista/sources` (`65`), `/api/vista/events` (`18` events / `55` articles), `/api/vista/ai-usage`, `/api/vista/corrections`, `/sitemap.xml` (`15.4 KB`), `/rss.xml` (`27.0 KB`). `401` without auth on `/api/vista/audit-logs`, `/api/account/delete-request`, `/api/cms/auto-editorial`, `/api/news/sync-sources`, `/api/cms/seo-titles`. CORS rejects `https://evil.vercel.app` (`403`) and allows `https://vista24.asia` (`200`). |
| `bun audit` | **3 moderate (build-time only)** | Transitive advisories in `glob`/`minimatch` pulled by `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`; no runtime app-code vulnerabilities reported. |

**Total executed automated tests**: **26/26 passed** (`0` failed, `0` skipped).

## Issues Found & Fixed During Verification
1. `tests/vista.test.ts:30`: Expected version `'3.0.0'` after V4.0 bump → updated assertion to `'4.0.0'` (**resolved, 12/12 pass**).
2. `tsconfig.json`: Included `e2e/vista.spec.ts` and `playwright.config.ts` without `@playwright/test` installed → added to `exclude` (**resolved**).
3. `src/App.tsx`: `getIdToken` referenced non-existent auth property → updated to `rt.lib.auth.currentUser` (**resolved**).
4. `tests/vista.integration.test.ts` (`redacts sensitive tokens and API keys from error strings`): Short JWT signature was not matched by `{10,}` regex in `server/vistaAuth.ts` → tightened regex to `{6,}\.{6,}\.{4,}` (**resolved, 14/14 pass**).
5. `server/vistaAuth.ts`: Scoped CORS preview matching from any `*.vercel.app` / `*.run.app` host to exact configured env hosts (`VERCEL_URL`, `VERCEL_BRANCH_URL`, `APP_URL`, `VISTA_ALLOWED_ORIGINS`) and VISTA24 preview prefixes (**resolved & live-verified: `evil.vercel.app -> 403`**).
6. `server/vistaCache.ts`: Avoided redundant `getSnapshots()` calls inside `getStorageStatusSnapshot()` (**resolved**).

## Not Executed / Honest Gaps
- **Playwright E2E (`e2e/vista.spec.ts`)**: Authored and ready (`playwright.config.ts`), **NOT executed** in this container because `@playwright/test` and Chromium browser binaries are not installed.
- **`npm ci`**: **NOT executed** because this repository uses `bun.lock` and does not contain a `package-lock.json`. GitHub Actions CI (`.github/workflows/ci.yml`) is configured with `bun install --frozen-lockfile`.
- **Live Firebase IAM revocation & Auth deletion tests**: Require an upgraded Firebase project with IAM service account credentials; not exercised on Starter Tier.
- **External AI provider live latency tests**: Not run without production keys; `NO_PROVIDER` fallback behavior is covered by integration tests.
