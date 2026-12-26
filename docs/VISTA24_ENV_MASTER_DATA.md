# VISTA24 Environment Variables Master Data (`6.0.0-rc.2`)

Synchronized with `/.env.example`, `server/vistaOperations.ts`, and `server/vistaPayos.ts`.

> **Rules:** Never commit secrets to Git. Only public browser identifiers may use the `VITE_` prefix. Keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` until formal owner/legal approval.

| Tier | Variables | Scope | Purpose / Notes |
|---|---|---|---|
| **P0 Core** | `PORT`, `NODE_ENV`, `APP_URL`, `VISTA_ALLOWED_ORIGINS` | Server | `APP_URL` = Preview URL on Preview, `https://vista24.asia` on Production. |
| **P0 Firebase** | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_ID` | Server + Client public | Named DB `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. |
| **P0 Firebase Admin (Opt-in)** | `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Server-only | Leave empty unless project ownership & `roles/datastore.user` confirmed. |
| **P0 Redis** | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `REDIS_URL` | Server-only | Enables distributed `SET NX EX` dedup, locks, rate limits & durable operational JSON. |
| **P0 AI** | `GEMINI_API_KEY`, `VISTA_AI_DAILY_QUOTA`, `VISTA_AI_USER_DAILY_QUOTA`, `VISTA_RATE_LIMIT_PER_MIN` | Server-only | Defaults: `800`/day instance, `120`/day user, `180`/min API. |
| **P0 SEO** | `GSC_VERIFICATION`, `VITE_GSC_VERIFICATION` | Server + Client public | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws`. |
| **P1 Analytics** | `VITE_GA4_MEASUREMENT_ID` | Client public | Gated behind Consent Mode v2 (denied until explicit consent). |
| **P1 AdSense** | `ADSENSE_CLIENT_ID`, `VITE_ADSENSE_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_OAUTH_REFRESH_TOKEN`, `ADSENSE_ACCOUNT_ID` | Public ID + Server OAuth | Preserves `ca-pub-3643806559525282`. Never send ad requests from Preview. |
| **P1 Email** | `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `NEWSLETTER_FROM_EMAIL`, `NEWSLETTER_SENDER_VERIFIED` | Server-only | Keep `NEWSLETTER_SENDER_VERIFIED=false` until SPF/DKIM/DMARC DNS verified. |
| **P1 Monitoring** | `SENTRY_DSN` | Server-only | Optional external exception alerting. |
| **P2 AI Fallbacks** | `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Server-only | Optional redundancy with spend limits. |
| **P2 Social / Scheduler** | `SOCIVI_WEBHOOK_URL`, `SOCIVI_WEBHOOK_SECRET`, `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `LINKEDIN_ORG_URN`, `LINKEDIN_ACCESS_TOKEN`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`, `TELEGRAM_CHANNEL_ID`, `TELEGRAM_BOT_TOKEN` | Server-only | Keep unset in Preview to prevent accidental posts. |
| **P2 Payments (Disabled)** | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY` | Server-only | Strictly blocked (`503`) while `VISTA_ENABLE_BILLING=false`. |
| **Safety Locks** | `VISTA_FEATURE_AUTO_EDITORIAL`, `VISTA_FEATURE_AUTO_APPROVE`, `VISTA_ENABLE_AUTO_PUBLISH`, `VISTA_ENABLE_BILLING`, `VISTA_PUSH_BACKEND_VERIFIED` | Server-only | **MUST remain `false`** until owner/legal approval. |
