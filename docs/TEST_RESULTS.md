# VISTA24 Test Results — `6.0.0-rc.3`

All numbers below are exact measured outputs from this workspace run.

| Suite | Command | Result | Duration |
| :--- | :--- | :--- | :--- |
| Dependency lockfile | `bun install --frozen-lockfile --dry-run` | PASS | `19ms` |
| TypeScript typecheck | `tsc --noEmit` (`lint_applet`) | PASS (0 errors) | — |
| Production build | `vite build` (`compile_applet`) | PASS | — |
| Unit tests | `npm test` (`tests/vista.test.ts`) | **26/26 PASS** | `1.43s` |
| Integration tests | `npm run test:integration` (`tests/vista.integration.test.ts`) | **34/34 PASS** | `3.95s` |
| Firestore rules (static invariants) | `npm run test:rules` (`scripts/verify-firestore-rules.ts`) | **25/25 PASS** (18 vectors) | — |
| Firestore rules ESLint | `npx eslint firestore.rules` | PASS (0 errors, 0 warnings) | — |
| Firestore rules (runtime emulator) | `npm run test:rules:emulator` (`tests/firestore.emulator.test.ts`) | **NOT RUN IN CONTAINER** (no Java JDK installed; configured for CI JDK 21) | — |
| Playwright Chromium E2E | `npx playwright test` (temp config w/ rev `1247` headless shell) | **5/5 PASS** | `11.5s` |
| Dependency audit | `bun audit` | **0 critical / 0 high / 3 moderate** (dev/build tooling) | — |
| Live HTTP probes (`127.0.0.1:3000`) | `curl` | **16/16 PASS** | `1.5ms`–`4.3ms` |

## Notable RC3 Verified Assertions
- `verifyColdStartRoundTrip('finance_records', ...)` uses `diag:probe:finance_records:<id>`, cleans up via `DEL`, and preserves pre-existing `domain:finance_records` intact.
- PayOS live webhook rejects float amounts (`400`), non-`VND` currency (`400`), non-`00` code (`400`), missing order (`404`), conflicting second reference (`409`), unconfigured Redis in production (`503`), and concurrent duplicates (1 reconciled, 1 ignored).
- Demo mode returns `enabled: false` and `blockedInProduction: true` when `NODE_ENV=production` even if `VISTA_DEMO_MODE=true`.
- SSR meta routing returns HTTP `404` for `/chuyen-muc/nope-404` and `/bai-viet/missing-slug`.
- Non-blocking `/rss.xml`, `/sitemap-articles.xml`, and `/sitemap-news.xml` return `X-Vista-Feed-Cache` header in `<5ms` warm and `<41ms` cold.

## Environment Constraints
- **No `.git` directory** in container → GitHub Actions CI run and Vercel deployment could not be executed from here.
- **No Java JDK** in container → `@firebase/rules-unit-testing` suite runs in GitHub Actions `firestore-rules-emulator` job.
- **Playwright Chromium revision:** container ships rev `1247`; `@playwright/test@1.66.1` defaults to `1260`. Executed with explicit `executablePath` pointing to rev `1247`.
