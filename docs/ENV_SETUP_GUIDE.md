# VISTA24 Environment Setup Guide (V5.0.0-rc.1)

Configure these variables in Vercel (separate Preview vs Production values). Never commit secrets or place private keys in `VITE_*` variables.

## 1. Required for Core Runtime

| Variable | Scope | Purpose |
|---|---|---|
| `VITE_GSC_VERIFICATION` / `GSC_VERIFICATION` | Client / Server | Google Search Console meta verification (`zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws`) |
| `FIREBASE_PROJECT_ID` | Server | Project ID (`gen-lang-client-0963983235`) |
| `GEMINI_API_KEY` | Server | Optional server-side AI summaries & impact analysis |

## 2. Optional Distributed Persistence & Email (Required for GA)

| Variable | Scope | Purpose |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` | Server | Distributed rate limiting, caching, and atomic `SET NX` event dedup |
| `UPSTASH_REDIS_REST_TOKEN` | Server | Upstash Redis REST bearer token |
| `RESEND_API_KEY` (or SMTP vars) | Server | Newsletter delivery & test email (`POST /api/vista/newsletter/test`) |
| `NEWSLETTER_FROM_EMAIL` | Server | Verified `vista24.asia` sender address |

## 3. Safety Feature Flags (Keep `false` Until Owner Approval)

| Variable | Default | Purpose |
|---|---|---|
| `VISTA_ENABLE_AUTO_PUBLISH` | `false` | Blocks automated editorial publishing |
| `VISTA_ENABLE_BILLING` | `false` | Blocks automated online payments/billing |
| `VISTA_PUSH_BACKEND_VERIFIED` | `false` | Blocks unverified background Web Push claims |

## 4. Package Install Note

This repository uses **`bun.lock`** (no `package-lock.json`). For reproducible CI installs, run `bun install --frozen-lockfile`.
