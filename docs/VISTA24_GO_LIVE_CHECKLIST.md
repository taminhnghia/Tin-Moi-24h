# VISTA24 Go-Live Checklist — `6.0.0-rc.4`

## Completed in Code (`6.0.0-rc.4`)
- [x] Version synced to `6.0.0-rc.4` across `package.json`, client, server, Operations Suite, unit, integration, and E2E suites
- [x] 11-role newsroom hierarchy (`reader` → `editor_in_chief` → `super_admin`) enforced server-side
- [x] Consolidated Master Data exposed via `GET /api/vista/master-data` (12 categories, 10-step workflow, 10 social/ecosystem channels, 13 roles)
- [x] AI Editorial Risk oversight (`assessEditorialAiRisk()`) flags sensitive/uncited AI drafts honestly for human review
- [x] Coupons/promotions & manual refund request ledger wired behind RBAC while `VISTA_ENABLE_BILLING=false`
- [x] YouTube, TikTok, and TIM Tech Hub added to social registry & Owner Setup Wizard (24 providers total; honest `503 NOT_CONFIGURED`)
- [x] Demo mode `X-Robots-Tag: noindex, nofollow`, `<meta name="robots">`, and production-blocked fixtures/reset verified
- [x] `firestore.indexes.json` created matching real composite queries in `src/`
- [x] Awaited workflow retry backoff bug (`server/vistaAutomation.ts`) and tablet `768×1024` footer overflow (`src/App.tsx`) fixed
- [x] All local gates passing: `bun install --frozen-lockfile --dry-run`, `compile_applet`, `lint_applet`, `npm test` (27/27), `npm run test:integration` (34/34), `npm run test:rules` (25/25), `eslint firestore.rules`, Playwright Chromium E2E (5/5 mobile/tablet/desktop)

## Required Before Promoting `6.0.0-rc.4` → Stable `6.0.0`
- [ ] Commit & push `6.0.0-rc.4` to GitHub (`taminhnghia/Tin-Moi-24h`) and confirm all 3 CI jobs pass (`verify`, `firestore-rules-emulator`, `e2e`)
- [ ] Deploy Vercel Preview, run Playwright against Preview via `VISTA_E2E_BASE_URL`
- [ ] Deploy `firestore.rules` and `firestore.indexes.json` to Firebase project `gen-lang-client-0963983235`
- [ ] Provision Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) in Production
- [ ] Verify Resend/SMTP DNS (SPF/DKIM/DMARC) before setting `NEWSLETTER_SENDER_VERIFIED=true`
- [ ] Confirm `vista24.asia` is listed under Firebase Authorized Domains and submit `/sitemap.xml` + `/sitemap-news.xml` in Google Search Console
- [ ] Keep `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` until formal owner sign-off
