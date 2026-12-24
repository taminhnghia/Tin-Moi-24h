# VISTA24 Environment Setup Guide (V4.8 / V4.9)

All secrets must be stored **exclusively** in Vercel Environment Variables (or local `.env` ignored by git). Never prefix private secrets with `VITE_`.

## 1. Required Public / Core Variables
| Variable | Scope | Example / Value | Notes |
| :--- | :--- | :--- | :--- |
| `APP_URL` | Server | `https://vista24.asia` | Canonical origin for sitemaps & RSS |
| `FIREBASE_PROJECT_ID` | Server | `gen-lang-client-0963983235` | Strict JWT issuer/audience verification |
| `VITE_FIREBASE_PROJECT_ID` | Client | `gen-lang-client-0963983235` | Matches `firebase-applet-config.json` |
| `ADSENSE_CLIENT_ID` | Server | `ca-pub-3643806559525282` | Existing AdSense publisher ID |
| `VITE_ADSENSE_CLIENT_ID` | Client | `ca-pub-3643806559525282` | Existing AdSense publisher ID |
| `GSC_VERIFICATION` | Server | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Injected server-side into initial HTML |
| `VITE_GSC_VERIFICATION` | Client | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Client head fallback |
| `VISTA_ALLOWED_ORIGINS` | Server | `https://vista24.asia,https://www.vista24.asia` | CORS allowlist |

## 2. Safety Gates (Keep `false` Until Formal Approval)
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VISTA_ENABLE_AUTO_PUBLISH` | `false` | Blocks automatic publishing without human editor review |
| `VISTA_FEATURE_AUTO_EDITORIAL` | `false` | Disables automated editorial drafting |
| `VISTA_FEATURE_AUTO_APPROVE` | `false` | Blocks auto-approval |
| `VISTA_ENABLE_BILLING` | `false` | Keeps automated billing & payment checkout OFF |
| `VISTA_PUSH_BACKEND_VERIFIED` | `false` | Keeps background web-push OFF until verified |

## 3. Optional Infrastructure & Integrations (Paid/External — Owner Approval Required)
- **Redis REST (Upstash Free/Paid Tier)**: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — enables cross-instance dedup, counters, and cache. Without it, server falls back honestly to bounded per-instance memory.
- **Server-side AI Providers**: `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` — without keys, AI endpoints return `503 NO_PROVIDER` honestly.
- **Google AdSense Management API (read-only)**: `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_OAUTH_REFRESH_TOKEN`, `ADSENSE_ACCOUNT_ID`.
- **Google Analytics 4 (Consent Mode v2)**: `VITE_GA4_MEASUREMENT_ID` (remains denied until user grants consent).
- **Newsletter Email Delivery**: `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`), `NEWSLETTER_FROM_EMAIL`, and `NEWSLETTER_SENDER_VERIFIED=true` **only after** SPF/DKIM DNS verification completes.
- **Payment Gateways (V4.9+ only)**: `STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY`.

## Cost Transparency
Running Vercel Hobby/Pro + Firebase Spark free tier + Upstash Redis free tier keeps baseline infrastructure near `$0/month` for preview and early traffic. Do **not** upgrade to paid tiers without owner approval.
