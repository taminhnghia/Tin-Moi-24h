# VISTA24 Owner Setup Guide (`6.0.0-rc.1`)

One consolidated setup session from **P0 → P1 → P2** so you never have to jump back and forth across multiple tools. Open **Admin CMS → Operations → Setup Wizard (21)** (`src/components/OwnerSetupWizard.tsx`) alongside this guide to check live status and run server-side connection tests.

---

## Before You Start: Preview vs Production Rules

- Deploy a **Vercel Preview** environment first before touching Production (`https://vista24.asia`).
- Set `APP_URL` to your Preview URL on Preview deployments and `https://vista24.asia` on Production only.
- **Keep safety locks OFF** in both environments until you finish legal/editorial reviews:
  - `VISTA_ENABLE_AUTO_PUBLISH=false`
  - `VISTA_ENABLE_BILLING=false`
  - `VISTA_PUSH_BACKEND_VERIFIED=false`
- **Never** send real Google AdSense requests from Preview or Admin CMS previews.
- Note on package lockfile: this project uses `bun.lock` (`bun install --frozen-lockfile`).

---

## Stage 1 — P0 Foundation (Required for Real Production Launch)

1. **Vercel Hosting (`vercel`)**
   - Connect `taminhnghia/Tin-Moi-24h` in Vercel Dashboard.
   - Set `APP_URL`, `VISTA_ALLOWED_ORIGINS`, and verify custom domain `vista24.asia` resolves with valid TLS.
   - **Estimated cost:** `$0` (Hobby non-commercial) / `~$20/mo` (Pro for commercial use).
   - **Troubleshooting:** Check Vercel Function logs for 500/timeout errors and confirm `vercel.json` rewrites.

2. **Firebase Firestore (`firebase_firestore`) & Auth (`firebase_auth`)**
   - Confirm project `gen-lang-client-0963983235` and named database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`.
   - Add both your **Preview domain** and `vista24.asia` to Firebase Console → Authentication → Settings → Authorized domains.
   - **Review `firestore.rules` carefully before broad public rollout** (owner approval required).
   - **Estimated cost:** `$0` under Spark free tier; metered on Blaze when needed for PITR backups.

3. **Firebase Admin SDK (`firebase_admin`) — Optional**
   - Leave `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` **unset** unless you explicitly confirm ownership of an upgraded GCP project and need IAM-backed `listUsers` / token revocation. Server auth already uses Google X509 JWT verification safely.

4. **Upstash Redis REST (`redis`) — Recommended**
   - Create a database at Upstash Console → copy **HTTPS REST URL** and **Token**.
   - Store `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as **server-only** encrypted Vercel env vars.
   - Use separate databases (or key prefixes) for Preview vs Production.
   - Click **Test Connection** in Setup Wizard to execute a live `PING`.
   - **Estimated cost:** `$0` free tier; `~$1–$10/mo` at moderate scale.

5. **Google Gemini API (`gemini`) — Recommended**
   - Create a key in Google AI Studio and save as `GEMINI_API_KEY` (server-only; **never** `VITE_*`).
   - Keep `VISTA_AI_DAILY_QUOTA=800` and `VISTA_AI_USER_DAILY_QUOTA=120` (lower on Preview).
   - **Estimated cost:** `$0` free tier; token-metered on billed tier with budget alerts.

6. **Google Search Console (`gsc`)**
   - Confirm `GSC_VERIFICATION` and `VITE_GSC_VERIFICATION` match `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws`.
   - After Production is live, submit `https://vista24.asia/sitemap.xml` and `https://vista24.asia/sitemap-news.xml`.
   - **Estimated cost:** `$0`.

---

## Stage 2 — P1 Growth, Monetization & Reliability

7. **Google Analytics 4 (`ga4`)**
   - Optional: set `VITE_GA4_MEASUREMENT_ID` (`G-XXXX`). Stays blocked until the reader accepts analytics consent (Consent Mode v2). Use a separate stream for Preview if testing.

8. **Google AdSense & CMP (`adsense`)**
   - Verify `https://vista24.asia/ads.txt` returns `200 text/plain` with `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`.
   - Wait for Google AdSense domain approval, configure a certified CMP for EEA/UK traffic if required, and enter **real Ad Unit Slot IDs** inside Admin CMS → Monetization (never fake IDs).
   - Optional revenue sync: add server-only `ADSENSE_OAUTH_*` and `ADSENSE_ACCOUNT_ID`.

9. **Newsletter Email (`resend` or `smtp`)**
   - Recommended: Resend API (`RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`).
   - Add SPF, DKIM, and DMARC DNS records in your domain registrar and confirm verification **before** setting `NEWSLETTER_SENDER_VERIFIED=true`.
   - **Estimated cost:** `$0` starter free tier; `~$20/mo` at scale.

10. **Sentry Error Monitoring (`sentry`)**
    - Set server-side `SENTRY_DSN` for external exception alerts and tag Preview vs Production.
    - **Estimated cost:** `$0` developer tier.

---

## Stage 3 — P2 Optional Expansion & Commercial (Enable Only When Needed)

11. **AI Fallbacks (`groq`, `openrouter`)**: Add server-only keys only if you need multi-provider redundancy. Set spend limits in provider dashboards.
12. **Social Distribution (`socivi`, `facebook`, `linkedin`, `threads`, `telegram`)**: Keep unset in Preview to prevent accidental public posts. All dispatches require human approval.
13. **Payments (`payments_existing`, `payos`)**:
    - PayOS (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) or Stripe/VNPay/MoMo remain **DISABLED** (`503`) until you have legal/tax/accounting approval and explicitly flip `VISTA_ENABLE_BILLING=true`.

---

## Exit Verification (After Completing Stage 1)

1. Run **Test Connection** on `redis`, `firebase_auth`, `firebase_firestore`, and `gemini` inside **Admin CMS → Operations → Setup Wizard (21)**.
2. Verify `/api/health`, `/api/ready`, `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-news.xml`, and `/rss.xml` on your Vercel Preview URL.
3. Confirm unauthenticated calls to `/api/ops/integrations`, `/api/ops/persistence/report`, and `/api/ops/newsroom/templates` return `401`.
4. Only after Preview checks pass and `firestore.rules` is reviewed should you promote the release from `6.0.0-rc.1` toward stable `6.0.0`.
