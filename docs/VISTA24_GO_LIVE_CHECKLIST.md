# VISTA24 — Go-Live Checklist (`5.6.0-rc.1` → `5.6.0`)

Do **not** promote `5.6.0-rc.1` to stable `5.6.0` until every mandatory box below is checked with evidence.

---

## Gate 1 — Repository & Build (Completed)
- [x] `bun.lock` lockfile verified; CI workflow uses `oven-sh/setup-bun` + `bun install --frozen-lockfile`.
- [x] Version synchronized to `5.6.0-rc.1` across `package.json`, `src/lib/version.ts`, `server/vistaCore.ts`.
- [x] `tsc --noEmit` passes (0 errors).
- [x] `vite build` passes cleanly.
- [x] Automated tests pass (**61/61**: 22 unit + 34 integration + 5 Chromium E2E).
- [x] `bun audit` shows 0 critical / 0 high advisories.
- [x] Service worker `NetworkOnly` excludes all private/authenticated/mutable API prefixes.
- [x] Unknown `/api/*` paths return JSON `404` (never HTML `200`).

## Gate 2 — Vercel Preview Deployment (Owner Action)
- [ ] Push release branch to GitHub and verify green CI (`verify` + `e2e` jobs).
- [ ] Deploy **Vercel Preview** with isolated Preview environment variables.
- [ ] Verify `/api/health`, `/api/ready`, `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-news.xml`, `/rss.xml`, `/api/does-not-exist` (404 JSON) on Preview URL.
- [ ] Sign in as Admin on Preview and inspect Admin CMS → `Operations V5.3–V5.5` (all 12 tabs load cleanly).
- [ ] Sign in as regular non-admin user and confirm `/api/ops/*` returns `403`.

## Gate 3 — External Services & Durability (Owner Action)
- [ ] Connect Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) and confirm **Test** shows `VERIFIED`.
- [ ] Configure Email provider (`RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, DNS SPF/DKIM/DMARC, `NEWSLETTER_SENDER_VERIFIED=true`) and confirm real test email delivery.
- [ ] Confirm Firebase Auth authorized domains include `vista24.asia`.
- [ ] Review `firestore.rules` before broad public commercial access.
- [ ] Optional: configure `GEMINI_API_KEY`, `GROQ_API_KEY`, `SENTRY_DSN`, and social/SOCIVI tokens.

## Gate 4 — Monetization, SEO & Compliance (Owner Action)
- [ ] Confirm `https://vista24.asia/ads.txt` serves `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`.
- [ ] Add only real AdSense Slot IDs (zero placeholder/fake IDs).
- [ ] Verify Consent Mode v2 banner blocks ads/analytics when consent is unset or rejected.
- [ ] Confirm certified CMP if serving EEA/UK traffic.
- [ ] Submit `https://vista24.asia/sitemap.xml` and `https://vista24.asia/sitemap-news.xml` in Google Search Console.

## Gate 5 — Final Owner Sign-Off
- [ ] Keep `VISTA_ENABLE_AUTO_PUBLISH=false` until editorial review approves.
- [ ] Keep `VISTA_ENABLE_BILLING=false` until accounting/legal approves payment gateways.
- [ ] Download a fresh config backup from `GET /api/ops/export` before production promotion.
- [ ] Promote Preview to Production on `https://vista24.asia`, then re-run Gate 2 live smoke checks.
- [ ] Only after 48h stable production monitoring: bump version from `5.6.0-rc.1` → `5.6.0`.
