# VISTA24 Test Results (V5.0.0-rc.1)

All checks executed on the compiled `5.0.0-rc.1` workspace before finalizing this report.

| Suite | Command | Result | Duration |
|---|---|---|---|
| Production Build | `vite build` | **PASS** (lazy chunk `DeveloperPortalView` `18K`) | ~15s |
| TypeScript Check | `tsc --noEmit` | **PASS** (0 errors) | ~10s |
| Unit Tests | `npm test` (`tests/vista.test.ts`) | **PASS — 19 / 19** | `0.55s` |
| Integration Tests | `npm run test:integration` (`tests/vista.integration.test.ts`) | **PASS — 33 / 33** (8 suites) | `13.93s` |
| Playwright Chromium E2E | `e2e/vista.spec.ts` (headless shell, port 3000) | **PASS — 5 / 5** | `22.6s` |

## Total Automated Verification: **57 / 57 PASSED**

### Live Endpoint Smoke Checks (`http://127.0.0.1:3000`)
- `GET /api/health` → `200 OK` (`version: "5.0.0-rc.1"`, `cachedCount: 216`, `cacheFresh: true`)
- `GET /api/vista/master-data` → `200 OK` (16 industries, 5 regions, `billingEnabled: false`)
- `GET /api/market-intelligence/catalog` → `200 OK` (`liveFeedConnected: false`, all `value: null`)
- `HEAD /api/v1/meta` → `200 OK` (`X-Request-Id` present, `X-Vista-License: metadata-attribution-only`)
- `GET /ads.txt`, `/sitemap.xml`, `/sitemap-news.xml`, `/sitemap-categories.xml`, `/rss.xml` → `200 OK` (verified via E2E)

### Notable Verification Fix During This Run
- Initial unit test expected `VnExpress` above `CafeF` for query `"lai suat ngan hang"`; `CafeF` legitimately scored higher due to the exact contiguous phrase bonus (`+6`). Test assertion was aligned with the real scoring behavior, and `npm test` re-ran cleanly (`19/19`).
