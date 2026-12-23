# VISTA24 V4.0 — Production Activation Checklist

Use this checklist before enabling optional commercial or scale-out capabilities beyond free-tier Vercel deployment.

## 1. Security & Access Control
- [x] Verify Google public x509 RS256 ID token verification is active on protected API routes.
- [x] Confirm `POST /api/cms/auto-editorial`, `POST /api/cms/seo-titles`, `POST /api/news/sync-sources`, `POST/DELETE /api/editorial-pins/*`, and `GET /api/vista/audit-logs` reject unauthenticated (`401`) and unauthorized (`403`) requests.
- [ ] Set exact production `VISTA_ALLOWED_ORIGINS` (e.g., `https://vista24.asia,https://www.vista24.asia`).
- [ ] *(Optional — requires upgraded Firebase project + IAM)* Provision Firebase Admin service account to enable ID token revocation checks (`revocationCheckActive: true`).

## 2. Caching, Quotas & Reliability
- [x] Bounded in-memory LRU cache, RSS circuit breakers, exponential backoff, and last-known-good snapshot recovery enabled.
- [ ] *(Optional — multi-instance scale)* Provision Redis (`REDIS_URL`) and activate `RedisCacheAdapter` for shared cache, circuit breaker state, rate limits, and cross-instance AI quotas.
- [ ] *(Optional — requires IAM)* Enable `FirestoreCacheAdapter` for persistent RSS snapshots across cold starts.

## 3. AI Gateway
- [ ] Configure `GEMINI_API_KEY` (and optional `GROQ_API_KEY` / `OPENROUTER_API_KEY`) in Vercel Environment Variables.
- [ ] Confirm `/api/vista/ai-usage` reports the active provider and `quotaScope`.
- [ ] Monitor token spend and set provider-side billing alerts before public marketing pushes.

## 4. Legal, Privacy & Governance
- [ ] Have legal counsel review Privacy Policy, Terms of Use, Attribution, and AI Disclosure text in `VistaPoliciesView`.
- [ ] Define an operational SLA for reviewing `POST /api/vista/corrections` complaints and `POST /api/account/delete-request` requests.
- [ ] Keep `VISTA_ENABLE_AUTO_PUBLISH=false` unless human-in-the-loop editorial sign-off rules are enforced.

## 5. Commercial & Notifications (Keep OFF Until Ready)
- [ ] Keep `VISTA_ENABLE_BILLING=false` until payment processor webhooks, invoicing, and refund flows are integrated and tested.
- [ ] Keep `VISTA_PUSH_BACKEND_VERIFIED=false` until a verified scheduled push delivery backend is configured and tested end-to-end.

## 6. QA & CI
- [ ] Install Playwright & Chromium in CI or a staging runner and execute `e2e/vista.spec.ts`.
- [ ] Confirm GitHub Actions workflow `.github/workflows/ci.yml` passes on the default branch using `bun install --frozen-lockfile`.
