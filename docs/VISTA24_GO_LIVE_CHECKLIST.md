# VISTA24 Go-Live Checklist — `6.0.0-rc.3`

## Completed in Code (`6.0.0-rc.3`)
- [x] Version synced to `6.0.0-rc.3` across package, client, server, unit, integration, and E2E suites
- [x] Playwright `webServer` lifecycle + `VISTA_E2E_BASE_URL` + pinned Bun `1.4.5` + artifact uploads configured
- [x] `verifyColdStartRoundTrip()` fixed to use isolated `diag:probe:` keys with cleanup
- [x] PayOS live webhook hardened (strict int VND, currency, code `00`, mandatory server order lookup, fail-closed `503` without Redis in prod)
- [x] Real `@firebase/rules-unit-testing` test suite (`tests/firestore.emulator.test.ts`) + JDK 21 CI job created
- [x] Non-blocking RSS & sitemap snapshots implemented (`<5ms` warm / `<41ms` cold)
- [x] Isolated demo mode guard added (strictly blocked when `NODE_ENV=production`)
- [x] `compile_applet`, `lint_applet`, `npm test` (26/26), `npm run test:integration` (34/34), `npm run test:rules` (25/25), `eslint firestore.rules`, and Chromium E2E (5/5) all passing

## Required Before Promoting `6.0.0-rc.3` → Stable `6.0.0`
- [ ] Commit & push RC3 to GitHub (`taminhnghia/Tin-Moi-24h`) and confirm all 3 CI jobs pass (`verify`, `firestore-rules-emulator`, `e2e`)
- [ ] Deploy Vercel Preview, run Playwright against Preview via `VISTA_E2E_BASE_URL`
- [ ] Provision Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) in Production
- [ ] Verify Resend/SMTP DNS (SPF/DKIM/DMARC) before setting `NEWSLETTER_SENDER_VERIFIED=true`
- [ ] Confirm `firestore.rules` deployed and `vista24.asia` listed under Firebase Authorized Domains
- [ ] Submit `https://vista24.asia/sitemap.xml` & `/sitemap-news.xml` in Google Search Console
- [ ] Keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false` until formal owner sign-off
