# VISTA24 Known Limitations & Environment Blockers (`6.0.0-rc.5`)

This document reconciles all remaining code-level, environment-level, and external-service limitations as of **`6.0.0-rc.5`** (replacing outdated `v4.5.0` notes).

## 1. Environment & Verification Blockers (Container)
- **No `.git` metadata in this workspace:** Code changes cannot be pushed directly to GitHub (`taminhnghia/Tin-Moi-24h`) or trigger remote GitHub Actions runs from this container. Push from your local workstation or workspace Git sync.
- **No Java JDK in this workspace:** The live Firestore Rules Emulator suite (`npm run test:rules:emulator` / `tests/firestore.emulator.test.ts`) could not be executed locally here. It is configured to run under JDK 21 in the GitHub Actions `firestore-rules-emulator` job. Static rule verification (`25/25`) and `eslint firestore.rules` pass locally.
- **No access to live Vercel Preview / Production URLs:** `VISTA_E2E_BASE_URL` verification against live Vercel Preview deployments and `https://vista24.asia` must be executed after pushing to GitHub/Vercel.
- **Playwright Chromium binary revision mismatch in container:** Container ships Chromium headless shell rev `1247` while `@playwright/test@1.66.1` defaults to `1260`; local E2E runs pass `5/5` using an explicit `executablePath`.

## 2. Unconfigured External Production Services (Intentional Code-First Policy)
All external services remain unconfigured or disabled until the owner supplies credentials once via the **Go-Live Control Center** (`Admin CMS → Go-Live (24)`):
- **Paid Billing (`VISTA_ENABLE_BILLING=false`):** PayOS, Stripe, VNPay, and MoMo remain strictly disabled until legal, tax, and merchant approval.
- **Auto-Publishing (`VISTA_ENABLE_AUTO_PUBLISH=false`):** Editorial and social publishing require explicit human approval.
- **Newsletter Delivery (`NEWSLETTER_SENDER_VERIFIED=false`):** Returns `503` until Resend or SMTP credentials and SPF/DKIM/DMARC DNS records are verified.
- **Background Push (`VISTA_PUSH_BACKEND_VERIFIED=false`):** Server push dispatch remains disabled until VAPID/FCM backend is verified.
- **Ecosystem Bridges (`socivi`, `tim_tech_hub`):** Operate in explicit `dry_run_unconfigured` mode outbound and fail closed (`503`) inbound until shared HMAC-SHA256 secrets and HTTPS webhook URLs are configured.
- **AdSense (`ca-pub-3643806559525282`):** `public/ads.txt` is committed and served at `/ads.txt` (`200 text/plain`). Live ad units still require real Ad Unit Slot IDs from Google AdSense and Google domain approval/CMP certification.
- **AI Gateway (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`):** Free-first cap defaults to `VISTA_AI_MONTHLY_BUDGET_USD=0`; without API keys, AI routes return honest `503 NO_PROVIDER`.
- **Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`):** Required for durable rate limits, distributed cache, locks, and multi-instance operational state on Vercel serverless.

## 3. Accepted Moderate Dependency Advisories (Build/Lint Tooling Only)
`bun audit --audit-level=moderate` reports **0 critical, 0 high, 3 moderate** advisories, all inside transitive dev/build-tooling dependencies (not exposed to end-user browser requests):
- `glob@11.1.0` (`vite-plugin-pwa > workbox-build > glob`) — AbortSignal cancellation bypass (`GHSA-3g3m-2fjr-6pw4`).
- `minimatch@11.0.13, 5.1.9, 10.2.6` (`eslint`, `@firebase/eslint-plugin-security-rules`, `vite-plugin-pwa`) — globparts amplification & escape edge cases (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`).

Upgrading these requires breaking major-version bumps in `eslint` or `vite-plugin-pwa`. They are accepted as low-impact build-time risks until upstream tooling publishes compatible releases.

## 4. Market Data Transparency
`/api/utilities/daily` pulls real external data from Open-Meteo (weather & AQI), `open.er-api.com` (FX), Yahoo Finance `^VNINDEX.VN` (with CafeF failover), `api.gold-api.com` (XAU gold), and CoinGecko (BTC/ETH), returning timestamps (`updatedAt`). Secondary FX currencies return `0` if omitted by upstream rather than hardcoded placeholder rates. Domestic gold/fuel values are derived from real news/feed parsing when available and remain `null` when unavailable.
