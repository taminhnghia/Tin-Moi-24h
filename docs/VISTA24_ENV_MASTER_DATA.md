# VISTA24 Environment Variables Master Data (`6.0.0-rc.1`)

Synchronized directly with `/.env.example` and `server/vistaOperations.ts`.

> **Critical security rules:**
> - Never commit real secrets, private keys, or tokens into Git.
> - Only public browser identifiers may use the `VITE_` prefix. All AI keys, Redis tokens, OAuth secrets, email API keys, social tokens, and payment credentials stay strictly **server-side**.
> - Keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` until formal owner/legal approval.

---

## 1. Core Runtime & Domain Routing (P0)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `PORT` | Server | `3000` | Express server port in local/container runtimes. |
| `NODE_ENV` | Server | `development` / `production` | Enables strict production fail-closed durability guards when `production`. |
| `APP_URL` | Server | `https://vista24.asia` | Canonical site URL for SEO, sitemaps, CORS, and webhooks. Set Preview URL in Vercel Preview. |
| `VISTA_ALLOWED_ORIGINS` | Server | `https://vista24.asia,https://www.vista24.asia` | Comma-separated CORS origin allowlist. |

---

## 2. Firebase Auth & Firestore (P0)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `FIREBASE_PROJECT_ID` | Server | `gen-lang-client-0963983235` | Issuer/audience check for Google X509 JWT verification. |
| `VITE_FIREBASE_PROJECT_ID` | Client | `gen-lang-client-0963983235` | Public Firebase project identifier. |
| `VITE_FIREBASE_API_KEY` | Client (via config) | *(from Firebase Web app config)* | Public Firebase Web API key (protected by `firestore.rules` & authorized domains). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (via config) | *(from Firebase Web app config)* | Authorized login popup/redirect domain. |
| `VITE_FIREBASE_DATABASE_ID` | Client (via config) | `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` | Named Firestore database ID. |
| `FIREBASE_CLIENT_EMAIL` | Server (Optional IAM) | *(leave empty unless confirmed)* | Optional Admin SDK service account email. |
| `FIREBASE_PRIVATE_KEY` | Server (Optional IAM) | *(leave empty unless confirmed)* | Optional Admin SDK private key (never `VITE_*`). |

---

## 3. Distributed Cache & Persistence (P0)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `UPSTASH_REDIS_REST_URL` | Server | `https://<db>.upstash.io` | Upstash Redis REST endpoint for `SET NX EX` dedup, locks, rate limits & durable operational JSON. |
| `UPSTASH_REDIS_REST_TOKEN` | Server | *(secret)* | Upstash Redis REST bearer token. |
| `REDIS_URL` | Server (Optional) | *(leave empty if using REST)* | Legacy TCP Redis URL placeholder (serverless prefers REST above). |

---

## 4. AI Gateway & Quotas (P0 / P2)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Server | *(secret)* | Primary server-side Gemini provider key. |
| `GROQ_API_KEY` | Server | *(secret)* | Optional secondary AI fallback key. |
| `OPENROUTER_API_KEY` | Server | *(secret)* | Optional tertiary multi-model fallback key. |
| `VISTA_AI_DAILY_QUOTA` | Server | `800` | Per-instance daily AI request cap. |
| `VISTA_AI_USER_DAILY_QUOTA` | Server | `120` | Per-user daily AI request cap. |
| `VISTA_RATE_LIMIT_PER_MIN` | Server | `180` | Server API rate limit per minute. |

---

## 5. SEO, Analytics & Advertising (P0 / P1)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `GSC_VERIFICATION` | Server | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Injected server-side into initial HTML meta tag. |
| `VITE_GSC_VERIFICATION` | Client | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Matching client-side Search Console verification token. |
| `VITE_GA4_MEASUREMENT_ID` | Client | `G-XXXXXXXXXX` *(empty)* | GA4 ID gated behind Consent Mode v2. |
| `ADSENSE_CLIENT_ID` | Server | `ca-pub-3643806559525282` | AdSense publisher ID for server checks/reporting. |
| `VITE_ADSENSE_CLIENT_ID` | Client | `ca-pub-3643806559525282` | AdSense publisher ID for client consent-gated loader. |
| `ADSENSE_OAUTH_CLIENT_ID` | Server (Optional) | *(secret)* | AdSense Management API OAuth client ID for real revenue sync. |
| `ADSENSE_OAUTH_CLIENT_SECRET` | Server (Optional) | *(secret)* | AdSense Management API OAuth client secret. |
| `ADSENSE_OAUTH_REFRESH_TOKEN` | Server (Optional) | *(secret)* | AdSense Management API refresh token. |
| `ADSENSE_ACCOUNT_ID` | Server (Optional) | *(empty)* | AdSense account ID for API reports. |

---

## 6. Newsletter & Transactional Email (P1)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `RESEND_API_KEY` | Server | *(secret)* | Primary transactional email API key. |
| `SMTP_HOST` | Server | *(empty)* | Optional SMTP relay host (fallback when Resend unused). |
| `SMTP_USER` | Server | *(empty)* | Optional SMTP username. |
| `SMTP_PASS` | Server | *(secret)* | Optional SMTP password/app password. |
| `NEWSLETTER_FROM_EMAIL` | Server | *(empty)* | Verified sender email address. |
| `NEWSLETTER_SENDER_VERIFIED` | Server | `false` | Flip to `true` only after SPF/DKIM/DMARC DNS verification passes. |

---

## 7. Error Monitoring & Social Distribution (P1 / P2)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `SENTRY_DSN` | Server | *(secret/DSN)* | Optional external error tracking DSN. |
| `FACEBOOK_PAGE_ID` | Server | *(empty)* | Optional Meta Graph API Page ID. |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Server | *(secret)* | Optional Meta Page Access Token. |
| `LINKEDIN_ORG_URN` | Server | *(empty)* | Optional LinkedIn Organization URN. |
| `LINKEDIN_ACCESS_TOKEN` | Server | *(secret)* | Optional LinkedIn OAuth access token. |
| `THREADS_USER_ID` | Server | *(empty)* | Optional Meta Threads User ID. |
| `THREADS_ACCESS_TOKEN` | Server | *(secret)* | Optional Threads access token. |
| `TELEGRAM_CHANNEL_ID` | Server | *(empty)* | Optional Telegram channel handle/ID. |
| `TELEGRAM_BOT_TOKEN` | Server | *(secret)* | Optional Telegram bot token from `@BotFather`. |
| `SOCIVI_WEBHOOK_URL` | Server | *(empty)* | Optional HTTPS scheduler webhook (public host only). |
| `SOCIVI_WEBHOOK_SECRET` | Server | *(secret)* | Shared secret for webhook payload signing. |

---

## 8. Commercial Payments — Disabled by Default (P2)

| Variable | Scope | Example / Default | Purpose |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | Server | *(empty)* | Optional Stripe secret key (inactive while billing OFF). |
| `VNPAY_HASH_SECRET` | Server | *(empty)* | Optional VNPay hash secret (inactive while billing OFF). |
| `MOMO_SECRET_KEY` | Server | *(empty)* | Optional MoMo secret key (inactive while billing OFF). |
| `PAYOS_CLIENT_ID` | Server | *(empty)* | Optional PayOS Vietnam VietQR Client ID. |
| `PAYOS_API_KEY` | Server | *(empty)* | Optional PayOS API Key. |
| `PAYOS_CHECKSUM_KEY` | Server | *(empty)* | Optional PayOS HMAC-SHA256 webhook checksum key. |

---

## 9. Governance & Safety Locks (MUST remain `false` at RC stage)

| Variable | Default | Rule |
|---|---|---|
| `VISTA_FEATURE_AUTO_EDITORIAL` | `false` | Keeps automated editorial generation off. |
| `VISTA_FEATURE_AUTO_APPROVE` | `false` | Prevents automatic editorial approval without human review. |
| `VISTA_ENABLE_AUTO_PUBLISH` | `false` | Blocks autonomous public publishing. |
| `VISTA_ENABLE_BILLING` | `false` | Blocks automated checkout across Stripe/VNPay/MoMo/PayOS (`503`). |
| `VISTA_PUSH_BACKEND_VERIFIED` | `false` | Marks background Web Push backend as honestly unverified. |
