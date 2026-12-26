# VISTA24 QA & Test Results — `6.0.0-rc.4`

All numbers below are exact measured outputs from this workspace run.

| Suite | Command | Result | Duration |
| :--- | :--- | :--- | :--- |
| Dependency lockfile | `bun install --frozen-lockfile --dry-run` | PASS | `22ms` |
| TypeScript typecheck | `tsc --noEmit` (`lint_applet`) | PASS (0 errors) | — |
| Production build | `vite build` (`compile_applet`) | PASS | — |
| Unit tests | `npm test` (`tests/vista.test.ts`) | **27/27 PASS** | `1.50s` |
| Integration tests | `npm run test:integration` (`tests/vista.integration.test.ts`) | **34/34 PASS** | `2.14s` |
| Firestore rules (static invariants) | `npm run test:rules` (`scripts/verify-firestore-rules.ts`) | **25/25 PASS** (18 vectors) | — |
| Firestore rules ESLint | `npx eslint firestore.rules` | PASS (0 errors, 0 warnings) | — |
| Firestore rules (runtime emulator) | `npm run test:rules:emulator` (`tests/firestore.emulator.test.ts`) | **NOT RUN IN CONTAINER** (no Java JDK installed; configured for CI JDK 21) | — |
| Playwright Chromium E2E (mobile `390×844`, tablet `768×1024`, desktop) | `npx playwright test` (temp config w/ rev `1247` headless shell) | **5/5 PASS** | `13.8s` |
| Dependency audit | `bun audit --audit-level=moderate` | **0 critical / 0 high / 3 moderate** (dev/build tooling) | — |
| Live HTTP probes (`127.0.0.1:3000`) | `curl` | **14/14 PASS** | `2.0ms`–`65.6ms` |

## Live Probe Measurements (`127.0.0.1:3000`)
- `/api/health` → `6.0.0-rc.4`, `VISTA24`, `serverAuthStrictMode: true`
- `/api/vista/master-data` → `6.0.0-rc.4`, `cats=12`, `roles=13`, `wf=10`, `social=10`
- `/api/ops/demo-mode`, `/api/ops/demo-mode/fixtures`, `/api/commercial/coupons`, `/api/commercial/refunds`, `/api/ops/payments/payos/audit` → HTTP `401` (unauthenticated denied)
- `/rss.xml` → HTTP `200` (`65.6ms`), `/sitemap-articles.xml` → HTTP `200` (`3.6ms`), `/sitemap-news.xml` → HTTP `200` (`5.8ms`), `/ads.txt` → HTTP `200` (`3.1ms`), `/robots.txt` → HTTP `200` (`6.0ms`), `/sitemap.xml` → HTTP `200` (`2.0ms`)
- `/api/nonexistent-rc4` → HTTP `404` (`application/json; charset=utf-8`)

## Bugs Discovered & Fixed During RC4 Verification
1. **Awaited workflow retry backoff bug (`server/vistaAutomation.ts`):** `bt.unref()` caused Node.js to exit the event loop early during retry backoff. Fixed by removing `unref()` on the awaited backoff timer; confirmed by 27/27 unit tests passing cleanly in `1.50s`.
2. **Tablet viewport horizontal overflow (`src/App.tsx`):** The new `768×1024` Playwright assertion caught a `111px` overflow in the footer rows (`scrollWidth: 879px`). Fixed with `flex-wrap`; re-verified by 5/5 Playwright E2E passing.
3. **Owner Setup Wizard priority type & test count parity (`server/vistaOperations.ts`, `tests/`):** Aligned new providers (`youtube`, `tiktok`, `tim_tech_hub`) to `P2` and updated provider count assertions from `21` to `24`.

## Environment Constraints
- **No `.git` directory** in container → GitHub Actions CI run and Vercel deployment cannot be executed here.
- **No Java JDK** in container → `@firebase/rules-unit-testing` runtime suite runs in GitHub Actions `firestore-rules-emulator` job.
- **Playwright Chromium revision:** container ships rev `1247`; `@playwright/test@1.66.1` defaults to `1260`. Executed via explicit `executablePath` pointing to rev `1247`.
