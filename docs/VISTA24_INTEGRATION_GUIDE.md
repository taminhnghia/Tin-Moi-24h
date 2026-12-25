# VISTA24 Integration Guide (V5.5)

Live status across all **14 providers** is exposed (without secrets) at `GET /api/ops/integrations` (Admin/Super Admin only) using strictly: `NOT CONFIGURED`, `CONFIGURED`, `VERIFIED`, `DEGRADED`, or `FAILED`.

| Provider | Server / Client Env Vars | Notes |
|---|---|---|
| Firebase Auth & Firestore | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID` | X509 JWT verification active; deploy `firestore.rules` |
| Vercel Hosting | Runtime (`VERCEL`) | Deploy Preview first with isolated env vars |
| Google Gemini API | `GEMINI_API_KEY` (server) | Primary AI provider |
| Groq API | `GROQ_API_KEY` (server) | Optional AI fallback |
| OpenRouter API | `OPENROUTER_API_KEY` (server) | Optional AI fallback |
| Google Analytics 4 | `VITE_GA4_MEASUREMENT_ID` | Consent Mode v2 gated |
| Google Search Console | `GSC_VERIFICATION`, `VITE_GSC_VERIFICATION` | Meta tag injected into initial HTML |
| Google AdSense | `ADSENSE_CLIENT_ID`, `VITE_ADSENSE_CLIENT_ID`, optional OAuth | Publisher `ca-pub-3643806559525282`; `/ads.txt` active |
| Upstash Redis REST | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Required for durable serverless dedup/rate limits/cache |
| Email / Newsletter | `RESEND_API_KEY` or `SMTP_*`, `NEWSLETTER_FROM_EMAIL`, `NEWSLETTER_SENDER_VERIFIED` | Returns `503` until sender verified |
| Payment Gateways | `STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY`, `VISTA_ENABLE_BILLING=false` | Disabled until legal/owner approval |
| Official Social APIs | `FACEBOOK_*`, `LINKEDIN_*`, `THREADS_*`, `TELEGRAM_*` | Returns `503 NOT_CONFIGURED` when unset |
| SOCIVI / Scheduler Webhook | `SOCIVI_WEBHOOK_URL`, `SOCIVI_WEBHOOK_SECRET` | Validated for safe external HTTPS URL |
| Error Monitoring | `SENTRY_DSN` (server) | Structured JSON logs active by default |

**Never** expose private tokens or API keys via `VITE_*` variables.
