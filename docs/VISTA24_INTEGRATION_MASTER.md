# VISTA24 Integration Master (`6.0.0-rc.1`)

Complete inventory of all **21 integrations** managed by `server/vistaOperations.ts` and surfaced inside **Admin CMS → Operations → Setup Wizard (21) / Integrations (21)**.

> **Secret safety:** The Integration Hub **never** returns secret values, API keys, or tokens to the browser. Live connectivity tests run server-side via `POST /api/ops/integrations/:id/test` (administrator RBAC + audit logged).  
> **Honest status model:** Every integration reports one of: `NOT CONFIGURED` | `CONFIGURED` | `VERIFIED` | `DEGRADED` | `FAILED` | `DISABLED`.

---

## P0 — Foundation (7 Providers)

| ID | Provider | Category | Required / Optional | Env Vars (exact) | Current Local Status | Notes |
|---|---|---|---|---|---|---|
| `vercel` | Vercel Hosting | Core | Required | `APP_URL`, `VISTA_ALLOWED_ORIGINS` | `NOT CONFIGURED` (local dev) | Reports `VERIFIED` when `VERCEL` runtime env is present. |
| `firebase_firestore` | Firebase Firestore | Core | Required | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_DATABASE_ID` | `VERIFIED` (DB provisioned; review rules before broad launch) | Authoritative business store (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`). |
| `firebase_auth` | Firebase Authentication | Core | Required | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN` | `VERIFIED` (X509 JWT active) | Uses Google public X509 certificates; no IAM key needed. |
| `firebase_admin` | Firebase Admin SDK (IAM) | Core | Optional | `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | `NOT CONFIGURED` | Intentionally unconfigured until project ownership & IAM strategy are confirmed. |
| `redis` | Upstash Redis REST | Persistence | Recommended | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | `NOT CONFIGURED` | Enables distributed `SET NX EX` dedup, locks, rate limits & durable operational JSON. |
| `gemini` | Google Gemini API | AI | Recommended | `GEMINI_API_KEY`, `VISTA_AI_DAILY_QUOTA`, `VISTA_AI_USER_DAILY_QUOTA` | `NOT CONFIGURED` (server env unset) | Server-only; returns honest `503 NO_PROVIDER` when unset. |
| `gsc` | Google Search Console | SEO | Required | `GSC_VERIFICATION`, `VITE_GSC_VERIFICATION` | `VERIFIED` (token configured) | Token `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` injected into initial HTML. |

---

## P1 — Growth, Monetization & Reliability (5 Providers)

| ID | Provider | Category | Required / Optional | Env Vars (exact) | Current Local Status | Notes |
|---|---|---|---|---|---|---|
| `ga4` | Google Analytics 4 | Analytics | Recommended | `VITE_GA4_MEASUREMENT_ID` | `NOT CONFIGURED` | Consent Mode v2 gated; stays denied until explicit reader consent. |
| `adsense` | Google AdSense & CMP | Monetization | Recommended | `ADSENSE_CLIENT_ID`, `VITE_ADSENSE_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_OAUTH_REFRESH_TOKEN`, `ADSENSE_ACCOUNT_ID` | `CONFIGURED` (publisher ID + `/ads.txt` live; external approval & real Slot IDs unverified) | Preserves `ca-pub-3643806559525282`. Never sends ad requests from Preview or Admin CMS previews. |
| `resend` | Resend Email API | Growth | Recommended | `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, `NEWSLETTER_SENDER_VERIFIED` | `NOT CONFIGURED` | Reports `DEGRADED` if key is set while `NEWSLETTER_SENDER_VERIFIED=false`. |
| `smtp` | Verified SMTP Relay | Growth | Optional | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `NEWSLETTER_FROM_EMAIL`, `NEWSLETTER_SENDER_VERIFIED` | `NOT CONFIGURED` | Alternative mail transport if Resend is not used. |
| `sentry` | Sentry Error Monitoring | Operations | Recommended | `SENTRY_DSN` | `NOT CONFIGURED` | Structured JSON logs remain active on stdout even when unset. |

---

## P2 — Optional Expansion & Commercial (9 Providers)

| ID | Provider | Category | Required / Optional | Env Vars (exact) | Current Local Status | Notes |
|---|---|---|---|---|---|---|
| `groq` | Groq Fallback API | AI | Optional | `GROQ_API_KEY` | `NOT CONFIGURED` | Fast secondary AI fallback if Gemini fails/rate-limits. |
| `openrouter` | OpenRouter Fallback API | AI | Optional | `OPENROUTER_API_KEY` | `NOT CONFIGURED` | Tertiary multi-model fallback; apply spend caps. |
| `socivi` | SOCIVI Scheduler Webhook | Distribution | Optional | `SOCIVI_WEBHOOK_URL`, `SOCIVI_WEBHOOK_SECRET` | `NOT CONFIGURED` | Public HTTPS only (SSRF guard blocks internal IPs); human-approved dispatch only. |
| `facebook` | Facebook Page API | Distribution | Optional | `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN` | `NOT CONFIGURED` | Returns `503 NOT_CONFIGURED` until credentials exist. |
| `linkedin` | LinkedIn Organization API | Distribution | Optional | `LINKEDIN_ORG_URN`, `LINKEDIN_ACCESS_TOKEN` | `NOT CONFIGURED` | Official Company Page publishing for approved briefs. |
| `threads` | Meta Threads API | Distribution | Optional | `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN` | `NOT CONFIGURED` | Official Threads publishing for approved updates. |
| `telegram` | Telegram Bot Channel | Distribution | Optional | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID` | `NOT CONFIGURED` | Instant broadcasts for approved briefs via `@BotFather` bot. |
| `payments_existing` | Stripe / VNPay / MoMo | Commercial | Optional | `VISTA_ENABLE_BILLING`, `STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY` | `DISABLED` | Locked OFF while `VISTA_ENABLE_BILLING=false`. |
| `payos` | PayOS (Vietnam VietQR) | Commercial | Optional | `VISTA_ENABLE_BILLING`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | `DISABLED` | Zero-dependency adapter in `server/vistaPayos.ts` with timing-safe HMAC-SHA256 webhook verification. Locked OFF (`503`) while `VISTA_ENABLE_BILLING=false`. |

---

## Live Integration Endpoints (RBAC Protected)

| Endpoint | Method | Auth | Purpose |
|---|---|---|---|
| `/api/ops/integrations` | `GET` | Administrator+ | Returns all 21 providers with 15 setup/cost/troubleshooting metadata fields and zero secret values. |
| `/api/ops/integrations/:id/test` | `POST` | Administrator+ | Runs server-side connectivity check (e.g., Upstash Redis `PING`, provider readiness checks) and updates `lastSuccessAt` / `lastError`. |
| `/api/ops/payments/payos/status` | `GET` | Commercial/Admin | Returns PayOS adapter readiness (`configured`, `billingEnabled`, checkout guard status) with zero secret values. |
| `/api/ops/persistence/report` | `GET` | Administrator+ | Returns durable store report across all 10 operational domains. |
