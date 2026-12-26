# VISTA24 One-Time Owner Setup Guide (`6.0.0-rc.2`)

Complete all external setup in **one single session** inside **Admin CMS → Operations → Setup Wizard (21)** (`src/components/OwnerSetupWizard.tsx`). Use the built-in search bar, P0/P1/P2 tabs, live status counters, and **Test Connection** buttons.

---

## Step 0 — Safety & Preview Separation

- Deploy **Vercel Preview** first using `bun.lock` (`bun install --frozen-lockfile`).
- Set `APP_URL` to the Preview URL on Preview, and `https://vista24.asia` on Production only.
- Keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false`.
- **Never** trigger real AdSense requests from Preview or Admin CMS previews.

---

## Step 1 — P0 Core Infrastructure (Required for Public Launch)

1. **Vercel Hosting (`vercel`):** Connect `taminhnghia/Tin-Moi-24h`, set `APP_URL` & `VISTA_ALLOWED_ORIGINS`, verify domain `vista24.asia`.
2. **Firebase Firestore & Auth (`firebase_firestore`, `firebase_auth`):** Confirm project `gen-lang-client-0963983235` & DB `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. Add Preview + `vista24.asia` to Authorized Domains. **Review `firestore.rules` before broad rollout.**
3. **Firebase Admin IAM (`firebase_admin`, optional):** Leave unset unless you explicitly confirm ownership of an upgraded GCP project and create a least-privilege service account (`roles/datastore.user`).
4. **Upstash Redis REST (`redis`):** Copy HTTPS REST URL & Token into server-only env vars (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). Click **Test Connection** to confirm live `PING`.
5. **Primary AI Provider (`gemini`):** Add server-only `GEMINI_API_KEY` with daily quota caps (`VISTA_AI_DAILY_QUOTA=800`, `VISTA_AI_USER_DAILY_QUOTA=120`).
6. **Google Search Console (`gsc`):** Confirm `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` and submit `/sitemap.xml` & `/sitemap-news.xml` after launch.

---

## Step 2 — P1 Growth, Monetization & Monitoring

7. **Google Analytics 4 (`ga4`):** Optional `VITE_GA4_MEASUREMENT_ID` (Consent Mode v2 gated).
8. **Google AdSense & CMP (`adsense`):** Confirm `/ads.txt` returns `200 text/plain` with `ca-pub-3643806559525282`, await Google domain approval, configure certified CMP for EEA/UK traffic if applicable, and enter **real Slot IDs** inside Admin CMS → Monetization.
9. **Resend Email / SMTP (`resend`, `smtp`):** Configure `RESEND_API_KEY` + `NEWSLETTER_FROM_EMAIL`, verify SPF/DKIM/DMARC DNS, then flip `NEWSLETTER_SENDER_VERIFIED=true`.
10. **Sentry (`sentry`):** Optional server-side `SENTRY_DSN`.

---

## Step 3 — P2 Optional Commercial & Distribution (Not Required for Core Launch)

11. **AI Fallbacks (`groq`, `openrouter`):** Optional spend-capped keys.
12. **Social / Scheduler (`socivi`, `facebook`, `linkedin`, `threads`, `telegram`):** Keep unset in Preview; human approval required for all dispatches.
13. **Payments (`payos`, `payments_existing`):** Keep `VISTA_ENABLE_BILLING=false` until business registration, tax/e-invoicing compliance, sandbox webhook test (`POST /api/ops/payments/payos/sandbox-verify`), and owner approval are complete.

---

## Exit Check After Session

- Confirm `VERIFIED` / `CONFIGURED` status on P0 providers inside **Setup Wizard (21)**.
- Confirm `GET /api/health` returns `version: "6.0.0-rc.2"` and `GET /api/ready` returns `200`.
- Confirm unauthenticated `/api/ops/*` calls return `401`.
