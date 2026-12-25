# VISTA24 — Consolidated Production Setup Guide (`5.6.0-rc.1`)

Use this guide to take `5.6.0-rc.1` from repository to a clean **Vercel Preview**, then to **Production (`https://vista24.asia`)**. Never commit secrets or API keys to Git.

---

## 1. Prerequisites
- GitHub repo: `https://github.com/taminhnghia/Tin-Moi-24h.git`
- **Package manager:** Bun (`bun.lock` is the repo lockfile — use `bun install --frozen-lockfile`).
- Firebase Project: `gen-lang-client-0963983235` (Firestore DB: `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`)
- Vercel project connected to the repo (`vercel.json` is preconfigured).

## 2. Environment Separation (Preview vs Production)
- **Vercel Preview:** Use test/staging values for external keys, keep `VISTA_ENABLE_AUTO_PUBLISH=false` and `VISTA_ENABLE_BILLING=false`.
- **Vercel Production:** Set `SITE_URL=https://vista24.asia` and production-scoped keys. Never place server secrets in `VITE_*` variables.

## 3. Core Setup Order (Recommended Free-Tier First)

### Step A — Firebase Auth & Firestore Rules
1. Confirm these env vars exist in Vercel (Preview & Production):
   - `FIREBASE_PROJECT_ID=gen-lang-client-0963983235`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID`
2. In Firebase Console → Authentication → Settings → Authorized domains, ensure `vista24.asia` and your Vercel preview domain are added.
3. Review and deploy `firestore.rules` before broad public rollout.
4. *(Optional, upgraded user-owned Firebase only)*: If you later want server-side Firebase Admin IAM (`checkRevoked: true`, full `listUsers`), confirm project ownership, grant least-privilege IAM (`roles/datastore.user`), and supply `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` only in Vercel encrypted server env.

### Step B — Upstash Redis REST (Strongly Recommended for Serverless Durability)
1. Create a free Upstash Redis database (`upstash.com`).
2. Copy the **REST URL** and **REST Token** into Vercel server env:
   - `UPSTASH_REDIS_REST_URL=https://...`
   - `UPSTASH_REDIS_REST_TOKEN=...`
3. After deploy, open Admin CMS → Operations → Integrations → click **Test** on `Upstash Redis REST`. Confirm status turns `VERIFIED`.
- **Free tier note:** Covers early traffic ($0). Upgrade only when usage approaches free daily command limits.

### Step C — AI Provider Keys (Optional Server-Side)
- Primary: `GEMINI_API_KEY` (Google AI Studio — free tier available with daily rate limits)
- Fallbacks: `GROQ_API_KEY`, `OPENROUTER_API_KEY`
- Always set as server-only env (never `VITE_*`).

### Step D — Email / Newsletter Provider (Resend or SMTP)
1. Create a free Resend account (`resend.com`) and verify DNS records (SPF/DKIM/DMARC) for `vista24.asia`.
2. Add to Vercel server env:
   - `RESEND_API_KEY`
   - `NEWSLETTER_FROM_EMAIL=newsletter@vista24.asia`
   - `NEWSLETTER_SENDER_VERIFIED=true` (only set `true` AFTER DNS passes!)
3. Test via `POST /api/vista/newsletter/test` as Admin.

### Step E — Google Search Console, GA4 & AdSense
1. **GSC:** `GSC_VERIFICATION` / `VITE_GSC_VERIFICATION` already match `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws`. Submit `https://vista24.asia/sitemap.xml` and `https://vista24.asia/sitemap-news.xml`.
2. **GA4:** Set `VITE_GA4_MEASUREMENT_ID` (consent-gated automatically via Consent Mode v2).
3. **AdSense:** Verify `https://vista24.asia/ads.txt` serves `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`. Add only real Slot IDs in Admin CMS → Monetization. Configure a certified CMP if serving EEA/UK users.

### Step F — Optional Social / SOCIVI / Error Monitoring
- Social channels: `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `LINKEDIN_ORG_URN`, `LINKEDIN_ACCESS_TOKEN`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`.
- SOCIVI webhook: `SOCIVI_WEBHOOK_URL` (must be HTTPS public host), `SOCIVI_WEBHOOK_SECRET`.
- Sentry: `SENTRY_DSN` (free developer tier available).

## 4. Keep Disabled Until Approved
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

## 5. Verification Commands (Local / CI)
```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run test:integration
bun audit --audit-level=high
bun run build
```

## 6. Troubleshooting
- **503 on newsletter test:** Check `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, and `NEWSLETTER_SENDER_VERIFIED=true`.
- **503 on finance ledger writes in prod:** Server-side Firestore IAM credentials are not set; use client-authenticated Firestore sync or explicitly save as `allowDegradedDraft: true`.
- **401 on `/api/ops/*`:** Confirm Firebase ID token is sent in `Authorization: Bearer <token>` and `FIREBASE_PROJECT_ID` matches the token audience.
- **Degraded persistence:** Verify `UPSTASH_REDIS_REST_URL` starts with `https://` and token is valid.
