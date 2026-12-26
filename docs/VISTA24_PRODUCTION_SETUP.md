# VISTA24 — Consolidated Production Setup Guide (`6.0.0-rc.2`)

Use this guide to take **`6.0.0-rc.2`** (superset of `5.6.0-rc.1` production finalization) from repository to a clean **Vercel Preview**, then to **Production (`https://vista24.asia`)**. Never commit secrets or API keys to Git.

---

## 1. Prerequisites
- GitHub repo: `https://github.com/taminhnghia/Tin-Moi-24h.git`
- **Package manager:** Bun (`bun.lock` is the repo lockfile — use `bun install --frozen-lockfile`).
- Firebase Project: `gen-lang-client-0963983235` (Firestore DB: `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`)
- Vercel project connected to the repo (`vercel.json` is preconfigured).

## 2. Environment Separation (Preview vs Production)
- **Vercel Preview:** Set `APP_URL` to your Preview URL, keep `VISTA_ENABLE_AUTO_PUBLISH=false` and `VISTA_ENABLE_BILLING=false`, and never send real AdSense requests from Preview.
- **Vercel Production:** Set `APP_URL=https://vista24.asia`, `VISTA_ALLOWED_ORIGINS=https://vista24.asia,https://www.vista24.asia`, and production-scoped server keys. Never place server secrets in `VITE_*` variables.

## 3. Core Setup Order (Free-Tier First)

### Step A — Firebase Auth & Firestore Rules (P0)
1. Confirm these env vars exist in Vercel (Preview & Production):
   - `FIREBASE_PROJECT_ID=gen-lang-client-0963983235`
   - `VITE_FIREBASE_PROJECT_ID=gen-lang-client-0963983235`
   - Public browser config keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_ID`)
2. In Firebase Console → Authentication → Settings → Authorized domains, add both `vista24.asia` and your Vercel Preview domain.
3. **Review and deploy `firestore.rules` before broad public rollout.**
4. *(Optional, upgraded user-owned Firebase only)*: If you later want server-side Firebase Admin IAM (`checkRevoked: true`, full `listUsers`), confirm project ownership, grant least-privilege IAM (`roles/datastore.user`), and supply `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` strictly in Vercel encrypted server env.

### Step B — Upstash Redis REST (P0 — Recommended for Serverless Durability)
1. Create a free Upstash Redis database (`https://console.upstash.com/`).
2. Add REST credentials to Vercel server env:
   - `UPSTASH_REDIS_REST_URL=https://...`
   - `UPSTASH_REDIS_REST_TOKEN=...`
3. After deploy, open **Admin CMS → Operations → Setup Wizard (21)** → click **Test Connection** on `Upstash Redis REST`. Confirm status turns `VERIFIED`.

### Step C — AI Provider Keys (P0 Primary / P2 Fallbacks)
- Primary: `GEMINI_API_KEY` (server-only; never `VITE_*`)
- Fallbacks: `GROQ_API_KEY`, `OPENROUTER_API_KEY`
- Caps: `VISTA_AI_DAILY_QUOTA=800`, `VISTA_AI_USER_DAILY_QUOTA=120`, `VISTA_RATE_LIMIT_PER_MIN=180`.

### Step D — Google Search Console, GA4 & AdSense (P0 / P1)
1. **GSC:** `GSC_VERIFICATION` / `VITE_GSC_VERIFICATION` match `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws`. Submit `https://vista24.asia/sitemap.xml` and `https://vista24.asia/sitemap-news.xml`.
2. **GA4:** Set `VITE_GA4_MEASUREMENT_ID` (Consent Mode v2 gated).
3. **AdSense:** Set `ADSENSE_CLIENT_ID=ca-pub-3643806559525282` and `VITE_ADSENSE_CLIENT_ID=ca-pub-3643806559525282`. Verify `https://vista24.asia/ads.txt` serves `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`. Enter only real Slot IDs in Admin CMS → Monetization and configure a certified CMP for EEA/UK traffic if applicable. Optional revenue sync: `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_OAUTH_REFRESH_TOKEN`, `ADSENSE_ACCOUNT_ID`.

### Step E — Email / Newsletter Provider (P1)
1. Create a Resend account (`https://resend.com/`) and verify SPF/DKIM/DMARC DNS records for `vista24.asia`.
2. Add to Vercel server env: `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, and flip `NEWSLETTER_SENDER_VERIFIED=true` **only after DNS verification passes**. (Optional SMTP fallback: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`.)
3. Test via `POST /api/vista/newsletter/test` as Admin.

### Step F — Optional Monitoring, Social & Payments (P1 / P2)
- Error monitoring: `SENTRY_DSN`.
- Social / SOCIVI webhooks: `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `LINKEDIN_ORG_URN`, `LINKEDIN_ACCESS_TOKEN`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `SOCIVI_WEBHOOK_URL`, `SOCIVI_WEBHOOK_SECRET`.
- Payments (keep disabled): `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `STRIPE_SECRET_KEY`, `VNPAY_HASH_SECRET`, `MOMO_SECRET_KEY`.

## 4. Keep Disabled Until Approved
- `VISTA_FEATURE_AUTO_EDITORIAL=false`
- `VISTA_FEATURE_AUTO_APPROVE=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

## 5. Verification Commands (Local / CI)
```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run test:integration
bun run test:rules
bunx eslint firestore.rules
bun audit --audit-level=high
bun run build
```
*(On machines/CI with Java JDK 11+, also run `npm run test:rules:emulator`.)*

## 6. Troubleshooting
- **503 on newsletter test:** Check `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, and `NEWSLETTER_SENDER_VERIFIED=true`.
- **503 on critical finance/ops writes in prod:** Server-side durable storage is missing; connect Upstash Redis REST or use client-authenticated Firestore sync.
- **503 on PayOS webhook:** `PAYOS_CHECKSUM_KEY` is unset. (`400` indicates rejected redirect-only proof.)
- **401 on `/api/ops/*`:** Confirm Firebase ID token is sent in `Authorization: Bearer <token>` and `FIREBASE_PROJECT_ID` matches the token audience.
- **Slow cold `/rss.xml` / `/sitemap-news.xml`:** Connect Upstash Redis REST to serve cached snapshots across serverless invocations.
