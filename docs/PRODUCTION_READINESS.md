# VISTA24 V4.8 / V4.9 — Production Readiness & Release Gates

**Date**: 2026-12-24  
**Version**: `4.8.0`  
**Target**: Vercel Preview → Production (`https://vista24.asia/`)

## Mandatory Release Gates

| Gate | Status | Evidence |
| :--- | :--- | :--- |
| TypeScript (`tsc --noEmit`) | **PASS** | `0` errors |
| Production build (`vite build`) | **PASS** | Clean output in `dist/` |
| Firestore rules lint (`npx eslint firestore.rules`) | **PASS** | Exit `0`, deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` |
| Unit tests (`npm test`) | **PASS** | `16/16` passed |
| Integration tests (`npm run test:integration`) | **PASS** | `32/32` passed (`8/8` suites) |
| Playwright Chromium E2E (`e2e/vista.spec.ts`) | **PASS** | `5/5` passed against `http://127.0.0.1:3000` |
| Synthetic/fake metrics removed | **PASS** | Zero fake revenue, audience, prices, or debate vote counts |
| Billing & auto-publish safety gates | **PASS (OFF)** | `VISTA_ENABLE_BILLING=false`, `VISTA_ENABLE_AUTO_PUBLISH=false` |
| Server durable Redis/IAM Firestore | **PENDING OWNER** | Configure on Vercel (`UPSTASH_REDIS_REST_*` optional free tier) |
| Verified Email Sender (`RESEND_API_KEY` / SMTP) | **PENDING OWNER** | Unverified sender keeps dispatch disabled |
| Payment Gateway credentials | **INTENTIONALLY OFF** | Keep disabled until legal/tax/gateway approval |
| Google AdSense OAuth & CMP live check | **PENDING OWNER** | Verify on `https://vista24.asia/` |

## Commercial Readiness Split
- **V4.8 (Ready for Vercel Preview)**: All P0 code/security/data-engine/SEO/routing fixes complete and verified (**53/53 automated tests passing**).
- **V4.9 (Ready After External Credentials)**: Enable Redis REST, verified email sender, AI provider key, and AdSense OAuth in Vercel Production, then verify live traffic, field CWV, and preview smoke tests before promoting to Production.

## Deployment & Rollback Instructions
### Deploy (Vercel Preview First)
```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run test:integration
bun run build
# Push to a non-production branch for Vercel Preview, or:
npx vercel
```
Verify on the Preview URL:
1. `GET /api/health` (`version: "4.8.0"`, `autoPublishEnabled: false`, `billingEnabled: false`)
2. `GET /api/ready` (`ready: true`, `X-Request-Id` header present)
3. `GET /ads.txt` (`HTTP 200`, `text/plain`, `pub-3643806559525282`)
4. `GET /sitemap.xml`, `GET /sitemap-news.xml`, `GET /sitemap-categories.xml`, `GET /rss.xml`
5. Home page initial HTML contains `<meta name="google-site-verification" ... />`
6. Routes `/media-kit`, `/intelligence`, `/original`, and Admin CMS → Commercial Hub load cleanly.

### Promote to Production
Promote only after Preview smoke checks pass:
```bash
npx vercel --prod
```

### Rollback
- In Vercel Dashboard → **Deployments**, click **Instant Rollback** on the previous verified production deployment (`V4.7.0` or prior stable build).
- Because Firestore changes are strictly **additive** (`advertiserProfiles`, `commercialCampaigns`, `commercialInvoices`, `commercialInquiries`), rolling back the app bundle does **not** break existing V4.7.0 collections or user data.
- Re-deploy previous `firestore.rules` only if strictly necessary from git history.
