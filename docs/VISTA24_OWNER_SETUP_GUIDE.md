# VISTA24 One-Time Owner Setup Guide — `6.0.0-rc.4`

Configure external services once in **P0 → P1 → P2** order inside Vercel Environment Variables (no API keys stored in browser or repo).

## P0 — Core Infrastructure (Required for Full Production)
1. **Vercel Hosting:** `APP_URL=https://vista24.asia`, `VISTA_ALLOWED_ORIGINS=https://vista24.asia` (use separate Preview URL for preview deploys).
2. **Firebase Firestore & Auth:** `FIREBASE_PROJECT_ID=gen-lang-client-0963983235`, `VITE_FIREBASE_DATABASE_ID=ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. Ensure `vista24.asia` is added to Firebase Console → Authentication → Authorized domains, and deploy `firestore.rules` + `firestore.indexes.json`.
3. **Upstash Redis REST (recommended for multi-instance durability & PayOS webhook idempotency):** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (free tier available for pilot scale).
4. **Google Gemini API (server-only):** `GEMINI_API_KEY`, `VISTA_AI_DAILY_QUOTA`, `VISTA_AI_USER_DAILY_QUOTA` (free tier available with quota caps).
5. **Google Search Console:** `GSC_VERIFICATION=zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` (submit `/sitemap.xml` and `/sitemap-news.xml` after launch).

## P1 — Growth, Monetization & Reliability (Optional at Launch, Recommended)
6. **Google Analytics 4:** `VITE_GA4_MEASUREMENT_ID` (Consent Mode v2 gated).
7. **Google AdSense & CMP:** `ADSENSE_CLIENT_ID=ca-pub-3643806559525282`, `VITE_ADSENSE_CLIENT_ID=ca-pub-3643806559525282`, optional server-only `ADSENSE_OAUTH_*` + real Ad Unit Slot IDs in Admin CMS.
8. **Resend (primary) or SMTP (alternative):** `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`), `NEWSLETTER_FROM_EMAIL`, and set `NEWSLETTER_SENDER_VERIFIED=true` **only after** SPF/DKIM/DMARC pass.
9. **Sentry:** `SENTRY_DSN` (optional free tier error monitoring).

## P2 — Deferred / Optional Ecosystem & Commercial (24 Providers Total)
- **AI fallbacks:** `GROQ_API_KEY`, `OPENROUTER_API_KEY`.
- **Social & Ecosystem Distribution:** `FACEBOOK_PAGE_*`, `YOUTUBE_CHANNEL_ID`/`YOUTUBE_API_KEY`, `TIKTOK_OPEN_ID`/`TIKTOK_ACCESS_TOKEN`, `LINKEDIN_*`, `THREADS_*`, `TELEGRAM_*`, `SOCIVI_WEBHOOK_*`, `TIM_TECH_HUB_WEBHOOK_*`. Keep unset in Preview/Demo to avoid accidental external posts.
- **PayOS (Vietnam VietQR — currently DISABLED):** `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`. Keep `VISTA_ENABLE_BILLING=false` until Upstash Redis REST is live, sandbox checks pass, and legal/tax sign-off is complete.
- **Stripe / VNPay / MoMo (currently DISABLED):** remain off until owner enables `VISTA_ENABLE_BILLING=true`.

## Safety Gates (Keep OFF in Production Until Approved)
- `VISTA_DEMO_MODE=false` (enforced blocked whenever `NODE_ENV=production`)
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`
