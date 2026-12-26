# VISTA24 Final Feature Matrix — `6.0.0-rc.4`

Standard status labels: `IMPLEMENTED AND TESTED` | `IMPLEMENTED BUT UNVERIFIED` | `SIMULATED` | `REQUIRES EXTERNAL CONFIGURATION` | `BLOCKED` | `NOT IMPLEMENTED`

| Module / Capability | Status | Evidence / Notes |
| :--- | :--- | :--- |
| Bilingual VI/EN News Aggregator | `IMPLEMENTED AND TESTED` | Live VN RSS feeds, circuit breakers, non-blocking SWR snapshots |
| Non-Blocking RSS & News Sitemaps | `IMPLEMENTED AND TESTED` | `/rss.xml`, `/sitemap-articles.xml`, `/sitemap-news.xml` (`2ms`–`66ms` measured live) |
| SEO SSR Metadata & 404 Routing | `IMPLEMENTED AND TESTED` | `/`, `/chuyen-muc/:slug`, `/tin/:slug--:id`, `/bai-viet/:slug`, `/media-kit`, `/original`; HTTP `404` for invalid slugs |
| Consolidated Master Data (12 categories, 10 stages, 10 channels) | `IMPLEMENTED AND TESTED` | `server/vistaMasterData.ts` & `GET /api/vista/master-data` verified live and in unit/integration tests |
| 11-Role Newsroom Hierarchy & Server RBAC | `IMPLEMENTED AND TESTED` | `server/vistaAuth.ts` Google public x509 JWT verification + full role ranks |
| AI Editorial Risk Oversight & Human Approval | `IMPLEMENTED AND TESTED` | `assessEditorialAiRisk()` in `server/vistaContentStudio.ts`; high-risk warnings never claim factual proof |
| Live AI Generation (Gemini / Groq / OpenRouter) | `REQUIRES EXTERNAL CONFIGURATION` | Server proxy ready; returns honest `NO_PROVIDER` until API keys are set in env |
| Firestore Rules (static invariants + ESLint) | `IMPLEMENTED AND TESTED` | `npm run test:rules` 25/25 PASS (18 vectors); `eslint firestore.rules` 0 errors/warnings |
| Firestore Rules (runtime Java emulator) | `IMPLEMENTED BUT UNVERIFIED` | `tests/firestore.emulator.test.ts` wired for JDK 21 CI; container lacks Java JDK |
| Composite Firestore Indexes (`firestore.indexes.json`) | `IMPLEMENTED BUT UNVERIFIED` | Matches real `articles`, `comments`, `payouts` composite queries; deploy via Firebase CLI/CI |
| Durable State Store Coordinator (Upstash Redis REST) | `REQUIRES EXTERNAL CONFIGURATION` | Mocked/isolated probe tests pass; live multi-instance persistence requires `UPSTASH_REDIS_REST_*` |
| Coupons / Promotions & Refund Request Ledger | `IMPLEMENTED AND TESTED` | RBAC-gated endpoints verified; manual review only while billing is disabled |
| PayOS Payment Adapter (Vietnam VietQR) | `REQUIRES EXTERNAL CONFIGURATION` | `VISTA_ENABLE_BILLING=false`; strict int VND, currency, code `00`, order lookup, fail-closed `503` without Redis |
| Stripe / VNPay / MoMo Gateways | `BLOCKED` | Intentionally locked OFF until owner sets keys and enables `VISTA_ENABLE_BILLING=true` |
| Demo / Sandbox Isolation & `noindex` Guard | `IMPLEMENTED AND TESTED` | `X-Robots-Tag: noindex, nofollow` + `<meta name="robots">`; `/api/ops/demo-mode/reset` blocked `403` in prod |
| Owner Setup Wizard (24 providers) | `IMPLEMENTED AND TESTED` | Live search, 6 status counters, exact env var parity incl. YouTube, TikTok, TIM Tech Hub |
| Social Distribution (Facebook, YouTube, TikTok, LinkedIn, Threads, Telegram, SOCIVI, TIM Tech Hub) | `REQUIRES EXTERNAL CONFIGURATION` | Returns honest `503 NOT_CONFIGURED` until provider credentials/webhooks are configured |
| Simulated Demo Fixtures (non-prod opt-in only) | `SIMULATED` | Strictly tagged `synthetic: true` and `[DEMO]`; blocked whenever `NODE_ENV=production` |
| Google AdSense & CMP | `REQUIRES EXTERNAL CONFIGURATION` | `ca-pub-3643806559525282`, `/ads.txt` HTTP `200`; live revenue API & Slot IDs need owner config |
| Newsletter / Email Delivery (Resend / SMTP) | `REQUIRES EXTERNAL CONFIGURATION` | Honest `503` until `RESEND_API_KEY` or `SMTP_*` + verified sender domain |
| Live Market Data Feeds (Gold, FX, Stocks, Commodities) | `NOT IMPLEMENTED` | Honest `null` placeholders in catalog until licensed real-time feeds are contracted |
| Responsive Consumer UI (Mobile / Tablet / Desktop) | `IMPLEMENTED AND TESTED` | Playwright Chromium E2E 5/5 PASS; tablet `768×1024` footer overflow fixed |
| Auto-Publish & Background Web Push | `BLOCKED` | `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_PUSH_BACKEND_VERIFIED=false` |
| GitHub Actions CI Run & Vercel Preview/Prod Deploy | `IMPLEMENTED BUT UNVERIFIED` | Container has no `.git`; owner push required to execute CI & deployment |
