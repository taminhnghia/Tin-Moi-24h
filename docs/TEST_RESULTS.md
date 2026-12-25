# VISTA24 — Test Results (`5.6.0-rc.1`)

**Executed:** 2026-12-25  
**Lockfile:** `bun.lock` (`bun install --frozen-lockfile`)  
**Result Summary:** **61 / 61 automated tests PASSED** · `vite build` **PASS** · `tsc --noEmit` **PASS** · `curl` live probes **11 / 11 PASS**

---

## 1. Build, Typecheck & Dependency Audit

| Check | Command | Result | Details |
| --- | --- | --- | --- |
| Typecheck | `npm run lint` (`tsc --noEmit`) | **PASS** | 0 errors |
| Production Build | `vite build` | **PASS** | Bundle + PWA service worker compiled cleanly |
| Security Audit | `bun audit` | **PASS (0 high/crit)** | 3 moderate transitive build/dev-tooling advisories (`glob`, `minimatch` inside `vite-plugin-pwa` / `eslint`) |

## 2. Automated Test Breakdown

| Suite | Command | Passed | Total | Duration |
| --- | --- | --- | --- | --- |
| Unit Tests | `npm test` (`tests/vista.test.ts`) | **22** | 22 | 5.79s |
| Integration Tests | `npm run test:integration` (`tests/vista.integration.test.ts`, 8 suites) | **34** | 34 | 17.87s |
| Playwright Chromium E2E | `npx playwright test --config /tmp/pw.config.mjs` (`e2e/vista.spec.ts`) | **5** | 5 | 18.60s |
| **Total Automated** | | **61** | **61** | |

### New V5.6 Test Coverage Added
- **Unit Test #22:** Redis REST distributed lock (`acquireRedisLock` / `releaseRedisLock` ownership check), durable JSON helpers (`persistDurableJson` / `loadDurableJson`), Automation Dead-Letter Queue capture + manual retry (`retryDeadLetterJob`) + `pauseAllWorkflows()`, Integration Hub `DISABLED` status + secret-free `testIntegrationConnection()`.
- **Integration (Suite 8):** RBAC checks for `/api/ops/automation/dead-letter` (`401`/`403`/`200`), `/api/ops/automation/pause-all` (`200`), `/api/ops/integrations/payments/test` (`200 DISABLED`), export schema version `vista24-ops-v5.6`, and unknown `/api/does-not-exist-v56` returning JSON `404`.
- **E2E (`e2e/vista.spec.ts`):** Verifies `5.6.0-rc.1` health payload and JSON `404` on `/api/does-not-exist-v56` alongside homepage GSC meta, `/ads.txt`, sitemaps, `/rss.xml`, public V5 routes (`/media-kit`, `/intelligence`, `/original`, `/developers`), Command Palette shortcut, and mobile overflow check (`390x844`).

## 3. Live Server HTTP Probes (`http://127.0.0.1:3000`)

| Endpoint | HTTP Status | Content-Type |
| --- | --- | --- |
| `/api/health` | `200` | `application/json; charset=utf-8` |
| `/api/ready` | `200` | `application/json; charset=utf-8` |
| `/api/does-not-exist-v56` | `404` | `application/json; charset=utf-8` |
| `/ads.txt` | `200` | `text/plain; charset=utf-8` |
| `/robots.txt` | `200` | `text/plain` |
| `/sitemap.xml` | `200` | `application/xml; charset=utf-8` |
| `/sitemap-news.xml` | `200` | `application/xml; charset=utf-8` |
| `/rss.xml` | `200` | `application/rss+xml; charset=utf-8` |
| `/api/ops/executive` (no auth) | `401` | `application/json; charset=utf-8` |
| `/api/ops/automation/dead-letter` (no auth) | `401` | `application/json; charset=utf-8` |
| `/api/ops/integrations` (no auth) | `401` | `application/json; charset=utf-8` |

## 4. Environment Note for Playwright
The container ships Chromium headless shell revision `1247` at `/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`, while `@playwright/test` `1.66.1` defaults to `1260`. Passing `launchOptions.executablePath` ran all 5 Chromium tests cleanly. CI uses `bunx --yes playwright install --with-deps chromium` so the matching revision installs automatically.

## 5. Known Untested External Items (Honest Disclosure)
- Live **Upstash Redis REST** `PING` against a real Upstash endpoint (tested via mock fetch adapter).
- Live **Resend / SMTP** outbound email delivery (returns honest `503` without credentials).
- Live **Vercel Preview / Production** deployment smoke test on `vista24.asia`.
- Live **AdSense fill & CMP** verification on production domain.
- Real **SOCIVI / Facebook / LinkedIn / Threads / Telegram** outbound webhook posting.
