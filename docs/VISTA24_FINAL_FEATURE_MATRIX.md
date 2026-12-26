# VISTA24 Final Feature Matrix — `6.0.0-rc.3`

| Module / Capability | Status | Evidence / Notes |
| :--- | :--- | :--- |
| Bilingual VI/EN News Aggregator | **READY** | Live VN RSS feeds, circuit breakers, non-blocking SWR snapshots |
| Non-Blocking RSS & News Sitemaps | **READY (RC3)** | `getCachedFeedsNonBlocking()` + `precomputedXmlCache`; `<5ms` warm / `<41ms` cold |
| SEO SSR Metadata & 404 Routing | **READY** | `/`, `/chuyen-muc/:slug`, `/tin/:slug--:id`, `/bai-viet/:slug`, `/media-kit`, `/original`; HTTP `404` for invalid slugs |
| Unified Firebase Auth (X509 JWT) | **READY** | Strict server verification, RBAC roles, `COOP: same-origin-allow-popups` |
| Firestore Rules + Emulator Suite | **CODE READY (CI RUN)** | 25/25 static invariants + ESLint pass; `tests/firestore.emulator.test.ts` ready for JDK 21 CI |
| Durable State Store Coordinator | **HARDENED (RC3)** | Isolated `diag:probe:<domain>:<id>` round-trip probe; fail-closed `503` for critical prod writes |
| PayOS Payment Adapter (Vietnam) | **DISABLED / HARDENED (RC3)** | `VISTA_ENABLE_BILLING=false`; strict int VND, currency, code `00`, server order lookup, durable dedup |
| Isolated Demo / Sandbox Mode | **READY (RC3)** | `server/vistaDemoMode.ts`; strictly blocked when `NODE_ENV=production` |
| Owner Setup Wizard (21 providers) | **READY** | Live search, 6 status counters, exact env var parity (`APP_URL`, `PAYOS_*`, etc.) |
| CI & Playwright E2E Lifecycle | **FIXED (RC3)** | Playwright `webServer` waiting on `/api/health`, `VISTA_E2E_BASE_URL`, pinned Bun `1.4.5`, artifact uploads |
| Google AdSense & CMP | **PREPARED** | Publisher `ca-pub-3643806559525282`, `/ads.txt` HTTP `200`, consent-gated script load |
| Newsletter / Email Delivery | **AWAITING PROVIDER** | Returns honest `503` until `RESEND_API_KEY` or `SMTP_*` + DNS verification |
| Auto-Publish & Background Push | **DISABLED** | `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_PUSH_BACKEND_VERIFIED=false` |
