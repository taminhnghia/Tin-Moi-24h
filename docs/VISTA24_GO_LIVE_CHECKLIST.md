# VISTA24 Go-Live Checklist (`6.0.0-rc.1`)

Pre-release gate checklist distinguishing verified engineering checks from remaining external owner approvals required before promoting **`6.0.0-rc.1`** to stable **`6.0.0`**.

---

## 1. Automated Engineering Gates (VERIFIED LOCALLY)

- [x] Version synchronized to `6.0.0-rc.1` (`package.json`, `src/lib/version.ts`, `server/vistaCore.ts`, tests).
- [x] Production build passes (`vite build`).
- [x] TypeScript type check passes (`tsc --noEmit`: 0 errors).
- [x] Unit tests pass (`tests/vista.test.ts`: **23/23 PASS**).
- [x] Integration tests pass (`tests/vista.integration.test.ts`: **34/34 PASS**).
- [x] Playwright Chromium E2E tests pass (`e2e/vista.spec.ts`: **5/5 PASS**).
- [x] Total automated tests: **62/62 PASS**.
- [x] Local HTTP probes pass (**13/13 PASS** on `http://127.0.0.1:3000`).
- [x] Dependency audit: **0 critical / 0 high / 3 moderate** transitive dev/build-tooling advisories (`bun audit`).
- [x] Zero fabricated metrics, prices, Slot IDs, credentials, or fake analytics.
- [x] Safety locks verified OFF: `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`.
- [x] Workbox `NetworkOnly` excludes all API/ops/commercial/monetization/health endpoints.
- [x] Fail-closed durability guard blocks critical production writes without durable server storage.

---

## 2. External Owner Gates — Vercel Preview First (PENDING)

- [ ] Push repository changes to GitHub (`taminhnghia/Tin-Moi-24h`) and trigger a **Vercel Preview** build (container has no `.git` directory).
- [ ] Verify lockfile install on CI/Vercel uses `bun.lock` (`bun install --frozen-lockfile`).
- [ ] Set isolated Preview env vars (`APP_URL` = Preview URL; keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`).
- [ ] Add Preview domain to Firebase Console → Authentication → Authorized domains.
- [ ] Test login popup, Admin CMS, Setup Wizard (21), and `/api/ops/*` `401` protections on Preview URL.
- [ ] Verify `/api/health`, `/api/ready`, `/api/vista/master-data`, `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-news.xml`, `/rss.xml` on Preview.

---

## 3. Production Go-Live Gates — `https://vista24.asia` (PENDING)

- [ ] **Review `firestore.rules`** thoroughly before broad public rollout.
- [ ] Configure **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) and confirm green **Test Connection** (`PING`).
- [ ] Configure server-only **Gemini API Key** (`GEMINI_API_KEY`) with daily quota caps.
- [ ] Verify **Google Search Console** ownership & submit `sitemap.xml` and `sitemap-news.xml`.
- [ ] Optional: configure **GA4** (`VITE_GA4_MEASUREMENT_ID`) and confirm Consent Mode v2 stays denied before consent.
- [ ] Optional: configure **Resend** (`RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`), verify SPF/DKIM/DMARC DNS, then flip `NEWSLETTER_SENDER_VERIFIED=true`.
- [ ] Optional: configure **Sentry** (`SENTRY_DSN`) for external error alerting.
- [ ] Confirm **Google AdSense** domain approval, EEA/UK CMP if applicable, and real Ad Unit Slot IDs (preserve `ca-pub-3643806559525282`).
- [ ] Only promote `6.0.0-rc.1` → **`6.0.0`** after all P0 gates pass and Production smoke checks are green.
