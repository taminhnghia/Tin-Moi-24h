# VISTA24 V4.0 — Vercel Deployment & Rollback Guide

## Compatibility Principles
- All server routes execute through `server/apiApp.ts` (mounted by `api/index.ts` on Vercel serverless and `server.ts` in local/Node production).
- No persistent background `setInterval` timers or external worker processes are required for reading, caching, or API health checks.
- RSS refresh uses stale-while-revalidate, bounded in-memory LRU caching (`MemoryLruCacheStore`), circuit breakers (`rssCircuitBreakers`), exponential backoff retries, and last-known-good snapshot recovery (`rss:last_good`).
- Safe defaults keep commercial billing (`VISTA_ENABLE_BILLING=false`), automated publishing (`VISTA_ENABLE_AUTO_PUBLISH=false`), and scheduled push (`VISTA_PUSH_BACKEND_VERIFIED=false`) disabled on deploy.

## Required Environment Variables (Baseline)
See `.env.example` for the full list without secrets:
- `GEMINI_API_KEY` *(optional for public reading; required for Gemini AI features)*
- `GROQ_API_KEY` / `OPENROUTER_API_KEY` *(optional AI fallback providers)*
- `VISTA_ALLOWED_ORIGINS` *(comma-separated allowlist including `https://vista24.asia`)*
- `VISTA_ENABLE_BILLING=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

## Optional Production Services
- **Firebase Admin / IAM Service Account** — Required only for server-side Firestore persistent cache, ID token revocation checks, and automated Firebase Auth account deletion. Standard RS256 ID token verification works on Starter Tier using Google's public x509 certificates with zero IAM setup.
- **Redis (`REDIS_URL`)** — Optional future adapter (`RedisCacheAdapter`) for cross-instance caching, circuit breaker state, and distributed AI quotas.
- **Payment Provider & Push Infrastructure** — Optional; disabled by default until verified.

## Build & Deploy Steps
1. Install dependencies with Bun (this repository uses `bun.lock` and does not include `package-lock.json`):
   ```bash
   bun install --frozen-lockfile
   ```
2. Validate types, tests, and production bundle:
   ```bash
   npm run lint
   npm test
   npm run test:integration
   npm run build
   ```
3. Push to the connected Git repository or run Vercel deploy (`vercel --prod`).
4. Verify live endpoints after deployment:
   - `GET /api/health` returns `version: "4.0.0"` and truthful `services`, `auth`, `storage`, `aiGateway`, `stale`, and `lastGoodSnapshotAt`.
   - `GET /api/vista/status` and `GET /api/vista/sources` respond cleanly.
   - `POST /api/cms/auto-editorial` returns `401` without a valid Bearer token.

## Rollback Instructions
1. **Vercel Instant Rollback**: In the Vercel Dashboard → Deployments, select the prior verified `3.0.0` deployment and click **Promote to Production**.
2. **Git Rollback**: Revert the V4.0 merge/release commit on the deployment branch and push to trigger a clean rebuild.
3. **Data Safety**: V4.0 preserves existing Firestore collections, user accounts, and `tm24_*` browser `localStorage` keys, so rolling back to V3.0.0 does not require database restoration or destructive migrations.
4. **Feature Gate Kill-Switch**: If an issue involves AI, billing, auto-publishing, or push only, set the corresponding env var (`VISTA_ENABLE_BILLING`, `VISTA_ENABLE_AUTO_PUBLISH`, `VISTA_PUSH_BACKEND_VERIFIED`) to `false` and redeploy.
