# VISTA24 — Test Results (`6.0.0-rc.1`)

**Executed:** 2026-12-25  
**Lockfile:** `bun.lock` (`bun install --frozen-lockfile`)  
**Summary:** **62/62 automated tests PASSED** · `vite build` **PASS** · `tsc --noEmit` **PASS (0 errors)** · **13/13 live HTTP probes PASS**

| Suite | Command | Passed / Total | Duration |
| --- | --- | --- | --- |
| Typecheck | `npm run lint` (`tsc --noEmit`) | PASS (0 errors) | — |
| Build | `vite build` | PASS | — |
| Security Audit | `bun audit` | 0 critical / 0 high / 3 moderate (dev/build only) | — |
| Unit Tests | `npm test` (`tests/vista.test.ts`) | **23 / 23** | 6.51s |
| Integration Tests | `npm run test:integration` (`tests/vista.integration.test.ts`, 8 suites) | **34 / 34** | 17.31s |
| Playwright Chromium E2E | `npx playwright test --config /tmp/pw.config.mjs` (`e2e/vista.spec.ts`) | **5 / 5** | 18.60s |

## Live Local HTTP Probes (`http://127.0.0.1:3000`)
- `/api/health` → `200 application/json` (`version: "6.0.0-rc.1"`)
- `/api/ready` → `200 application/json`
- `/api/vista/master-data` → `200 application/json` (includes `aseanExpansion` & `contentTemplatesCount: 11`)
- `/api/does-not-exist-v56` → `404 application/json`
- `/ads.txt` → `200 text/plain`
- `/robots.txt` → `200 text/plain`
- `/sitemap.xml` → `200 application/xml`
- `/sitemap-news.xml` → `200 application/xml`
- `/rss.xml` → `200 application/rss+xml`
- `/api/ops/newsroom/templates` (no auth) → `401 application/json`
- `/api/ops/persistence/report` (no auth) → `401 application/json`
- `/api/ops/payments/payos/status` (no auth) → `401 application/json`
- `/api/ops/integrations` (no auth) → `401 application/json`

## New V5.7–V6.0 Test Coverage Added
- PayOS adapter `DISABLED` safety lock, canonical sorted-key HMAC-SHA256 signature verification, invalid format & tampered payload rejection.
- Durable state coordinator reporting all 10 domains & fail-closed `503` guard in production for critical domains.
- All 11 bilingual Newsroom content templates (`minVerifiedCitations >= 1`, `requiresHumanApproval: true`).
- Integration Hub 21-provider P0/P1/P2 contract (official URL, setup guide, troubleshooting, zero secret leakage).
- ASEAN expansion readiness keeping only `VN` active primary (`SG/TH/ID/MY/PH` strictly `planned_disabled`).
- HTTP integration checks on `/api/ops/newsroom/templates`, `/api/ops/persistence/report`, `/api/ops/payments/payos/status`, and `/api/ops/integrations/payos/test`.

## Untested External Dependencies (Honest Disclosure)
- Live Upstash Redis REST endpoint ping (verified via mock fetch).
- Live Resend/SMTP email send, Gemini/Groq/OpenRouter real API inference, PayOS sandbox webhook, SOCIVI/social posts, and Vercel Preview/Production custom domain smoke tests.
- Dedicated Firestore emulator rules test suite (`@firebase/rules-unit-testing`) is not installed in this container; rules are statically verified and deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`.
