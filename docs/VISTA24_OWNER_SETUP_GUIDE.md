# VISTA24 One-Time Owner Setup Guide — `6.0.0-rc.5`

Configure external services once inside Vercel Environment Variables in **P0 → P1 → P2 → P3** order via **Admin CMS → Go-Live (24)** (no API keys stored in the browser or repo).

## P0 — Core Hosting, DB/Auth/Rules, Durable Redis & Monitoring (6)
1. **Vercel Hosting:** `APP_URL=https://vista24.asia`, `VISTA_ALLOWED_ORIGINS=https://vista24.asia` (use separate Preview URL for preview deploys).
2. **Firebase Firestore:** `FIREBASE_PROJECT_ID=gen-lang-client-0963983235`, `VITE_FIREBASE_DATABASE_ID=ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. Deploy `firestore.rules` + `firestore.indexes.json`.
3. **Firebase Auth:** Add `vista24.asia` and Preview domains under Authentication → Authorized domains.
4. **Firebase Admin SDK (optional IAM):** `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (only on user-owned upgraded GCP project; server-only).
5. **Upstash Redis REST (recommended for serverless durability & idempotency):** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
6. **Sentry:** `SENTRY_DSN` (developer free tier for error monitoring).

## P1 — AI, Email Delivery, Search Console, Analytics & AdSense (6)
7. **Google Gemini API (server-only):** `GEMINI_API_KEY`, `VISTA_AI_DAILY_QUOTA=800`, `VISTA_AI_MONTHLY_QUOTA=15000`, `VISTA_AI_MONTHLY_BUDGET_USD=0` (free-first default).
8. **Resend Email API (primary):** `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, set `NEWSLETTER_SENDER_VERIFIED=true` **only after** SPF/DKIM/DMARC DNS verification.
9. **Verified SMTP Relay (alternative):** `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `NEWSLETTER_FROM_EMAIL`.
10. **Google Search Console:** `GSC_VERIFICATION=zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` (submit `/sitemap.xml` and `/sitemap-news.xml`).
11. **Google Analytics 4:** `VITE_GA4_MEASUREMENT_ID` (Consent Mode v2 gated).
12. **Google AdSense & CMP:** `ADSENSE_CLIENT_ID=ca-pub-3643806559525282`, real Ad Unit Slot IDs in Admin CMS, plus CMP certification.

## P2 — PayOS, Ecosystem Bridges & Core Social Distribution (7)
13. **PayOS (VietQR — disabled by default):** `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`. Keep `VISTA_ENABLE_BILLING=false` until Upstash Redis, sandbox checks, and legal/tax sign-off are complete.
14. **SOCIVI Scheduler Webhook:** `SOCIVI_WEBHOOK_URL`, `SOCIVI_WEBHOOK_SECRET` (dry-run mode until set).
15. **TIM Tech Hub Bridge:** `TIM_TECH_HUB_WEBHOOK_URL`, `TIM_TECH_HUB_WEBHOOK_SECRET` (dry-run mode until set).
16. **Facebook Page, LinkedIn, Threads, Telegram:** Official server-only tokens; keep unset in Preview/Demo.

## P3 — Optional Expansion (5)
17. **Stripe / VNPay / MoMo:** Disabled (`VISTA_ENABLE_BILLING=false`).
18. **Groq & OpenRouter AI Fallbacks:** `GROQ_API_KEY`, `OPENROUTER_API_KEY`.
19. **YouTube Data API & TikTok Content Posting API:** Optional video channels.

## Safety Locks (Keep Default OFF Until Approved)
- `VISTA_DEMO_MODE=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`
- `NEWSLETTER_SENDER_VERIFIED=false`
- `VISTA_AI_MONTHLY_BUDGET_USD=0`
