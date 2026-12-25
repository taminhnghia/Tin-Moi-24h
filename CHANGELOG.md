# Changelog

All notable changes to VISTA24 are documented in this file.

## [6.0.0-rc.1] — 2026-12-25 (Consolidated V5.7 + V5.8 + V5.9 + V6.0 Foundation)

### Added & Consolidated
- **Consolidated Owner Setup Wizard (`src/components/OwnerSetupWizard.tsx`, Admin CMS → Operations → `Setup Wizard (21)`)**: Unified P0 → P1 → P2 workspace covering all **21 providers** (`vercel`, `firebase_firestore`, `firebase_auth`, `firebase_admin`, `redis`, `gemini`, `gsc`, `ga4`, `adsense`, `resend`, `smtp`, `sentry`, `groq`, `openrouter`, `socivi`, `facebook`, `linkedin`, `threads`, `telegram`, `payments_existing`, `payos`) with all 15 metadata fields (official URL, exact repo env var names, Preview/Prod separation, free-tier limits, commercial notes, estimated cost, troubleshooting, owner-approval indicator, and live **Test Connection** button).
- **Exact Repo Env Var Alignment**: Fixed Integration Hub references to match `.env.example` (`APP_URL`, `ADSENSE_CLIENT_ID`, `VITE_ADSENSE_CLIENT_ID`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`).
- **Optional Vietnam PayOS Adapter (`server/vistaPayos.ts`, `GET /api/ops/payments/payos/status`)**: Timing-safe canonical HMAC-SHA256 webhook signature verifier, strict `DISABLED` status while `VISTA_ENABLE_BILLING=false`, zero secret leakage.
- **Durable State Coordinator (`server/vistaStateStore.ts`, `GET /api/ops/persistence/report`)**: Maps all 10 durable operational/business domains, uses Redis REST locks for cross-instance snapshots, and fails closed (`503`) for critical production writes when durable storage is absent.
- **11 Reusable Bilingual Newsroom Templates (`server/vistaNewsroomTemplates.ts`, `GET /api/ops/newsroom/templates`)**: Added `breaking_news`, `daily_brief`, `business_news`, `industry_report`, `market_report`, `explainer`, `interview`, `editorial_analysis`, `research_report`, `weekly_review`, and `monthly_outlook` with citation minimums, editorial checklists, and sponsored/disclosure notes. Wired into Newsroom 360 UI along with **Verify & Approve** buttons.
- **V6.0 Foundation & ASEAN Expansion Readiness (`server/vistaMasterData.ts`)**: Added `ASEAN_EXPANSION_CATALOG` (`VN` active primary; `SG`, `TH`, `ID`, `MY`, `PH` strictly `planned_disabled`) and V6 foundation release flags.
- **Export Schema**: Bumped non-destructive backup export to `vista24-ops-v6.0`.
- **15 Documentation Deliverables**: Updated/created the full V6.0 documentation suite in `/docs/` and root `/CHANGELOG.md`.

### Verified
- `vite build`: PASS · `tsc --noEmit`: PASS (0 errors) · `npm test`: **23/23** · `npm run test:integration`: **34/34** (8 suites) · Playwright Chromium E2E: **5/5** (**62/62** total).
- `bun audit`: 0 critical / 0 high (3 moderate transitive build/dev-tooling advisories in `glob` / `minimatch` kept stable without forced major overrides).
- Live `curl` probes on `127.0.0.1:3000`: **13/13 PASS**.

## [5.6.0-rc.1] — 2026-12-25

### Changed & Hardened
- **Version Synchronization**: Unified active Release Candidate version at `5.6.0-rc.1` across `package.json`, `src/lib/version.ts`, `server/vistaCore.ts`, `VistaOperationsSuite.tsx`, tests, and docs. Not promoted to stable `5.6.0` until external Vercel/Redis/Email/AdSense/Owner gates pass.
- **Persistence & Concurrency (`server/vistaPersistence.ts`)**: Added Upstash Redis REST distributed locks (`acquireRedisLock` / `releaseRedisLock` using `SET NX EX` with ownership-verified release) and durable JSON helpers (`persistDurableJson` / `loadDurableJson`) for cross-instance operational state without requiring unverified IAM-backed Firebase Admin keys.
- **Automation Reliability (`server/vistaAutomation.ts`)**: Added exponential backoff on retry attempts, a bounded **Dead-Letter Queue** (`listDeadLetterJobs`), manual retry (`retryDeadLetterJob`), and emergency **Pause All Workflows** (`pauseAllWorkflows`).
- **Enhanced Integration Hub (`server/vistaOperations.ts`)**: Added `DISABLED` status (e.g., Payment Gateways intentionally off), `purpose`, `requiredEnv`, `requiredOrOptional`, `freeTierNote`, `estimatedCostNote`, `lastSuccessAt`, `lastError`, and live secret-free connectivity probe `testIntegrationConnection()`.
- **Operations API & UI (`server/apiApp.ts`, `src/components/VistaOperationsSuite.tsx`)**: Added `GET /api/ops/automation/dead-letter`, `POST /api/ops/automation/dead-letter/:id/retry`, `POST /api/ops/automation/pause-all`, and `POST /api/ops/integrations/:id/test` (all admin-RBAC protected with audit logging). Eliminated raw `req.body` object spreads on CRM and Finance creation routes. Connected UI controls for Pause All, Dead-Letter Retry, Social Draft Approve/Dispatch, and Integration Hub Test.
- **Service Worker Caching (`vite.config.ts`)**: Expanded Workbox `NetworkOnly` exclusion regex to cover `ops`, `commercial`, `advertiser`, `developer`, `v1`, `intelligence`, `media-kit`, `monetization`, `analytics`, `newsletter`, `ready`, and `status` API prefixes so private/authenticated/mutable responses are never cached.
- **CI Workflow (`.github/workflows/ci.yml`)**: Added `bun audit --audit-level=high` step alongside `bun install --frozen-lockfile`, `bun run lint`, `bun run test`, `bun run test:integration`, `bun run build`, and Playwright E2E.
- **Go-Live Documentation**: Updated/added all 9 V5.6 deliverables (`PRODUCTION_READINESS.md`, `TEST_RESULTS.md`, `CHANGELOG.md`, `VISTA24_FEATURE_MATRIX.md`, `VISTA24_PRODUCTION_SETUP.md`, `VISTA24_ENV_MASTER_DATA.md`, `VISTA24_SECURITY_AUDIT.md`, `VISTA24_GO_LIVE_CHECKLIST.md`, `VISTA24_ROLLBACK_GUIDE.md`).

### Verified
- `vite build`: PASS · `tsc --noEmit`: PASS (0 errors) · `npm test`: **22/22** · `npm run test:integration`: **34/34** (8 suites) · Playwright Chromium E2E: **5/5** (**61/61** total).
- `bun audit`: 0 critical / 0 high (3 moderate transitive build/dev-tooling advisories in `glob` / `minimatch`).
- Live `curl` probes on `127.0.0.1:3000`: `/api/health` 200, `/api/ready` 200, `/api/does-not-exist-v56` 404 JSON, `/ads.txt` 200, `/robots.txt` 200, `/sitemap.xml` 200, `/sitemap-news.xml` 200, `/rss.xml` 200, `/api/ops/*` 401 JSON.

## [5.0.0-rc.1 — Operations Suite V5.3–V5.5] — 2026-12-25

### Added
- **V5.3 Automation Engine, Newsroom 360, Source Intelligence & Social Distribution (`server/vistaAutomation.ts`)**: 10 server-side workflows with idempotency keys, timeouts, retries, execution logs, and mandatory human-approval gates (`409 awaiting_approval`); Newsroom 360 assignments enforcing `sourcesVerified + factChecked + humanApproved` before `approved`/`done`; Source Intelligence governance (licensing, duplicate-domain detection, suspension, safe URL validation); Social Distribution workspace supporting Facebook, LinkedIn, Threads, Telegram, and optional **SOCIVI** webhook (returns honest `503 NOT_CONFIGURED` until credentials exist).
- **V5.4–V5.5 Operations Suite (`server/vistaOperations.ts`, `src/components/VistaOperationsSuite.tsx`, Admin CMS → `Operations V5.3–V5.5`)**:
  - **Executive Dashboard** (unavailable user metrics explicitly labeled `NOT AVAILABLE`).
  - **Audience 360** (real newsletter stats, consent/unsubscribe/suppression counts, privacy export).
  - **Lightweight Commercial CRM** (tenant-isolated leads/customers/partners/support).
  - **9 Internal AI Agents** with allowed tools, daily run caps, human-approval gating, cancellation, and honest `no_provider` status.
  - **Finance & Revenue Ledger** strictly separating `actual` / `forecast` / `estimated` values and guarded by `assertFinancialWriteAllowed()`.
  - **Integration Hub** reporting 14 providers (`NOT CONFIGURED` / `CONFIGURED` / `VERIFIED` / `DEGRADED` / `FAILED`) with zero secrets exposed.
  - **Cost Control**, **Security Center**, and non-destructive **Disaster Recovery Backup Export** (`GET /api/ops/export`).
- **Docs**: Added/updated `VISTA24_AUTOMATION_ARCHITECTURE.md`, `VISTA24_OPERATIONS_MANUAL.md`, `VISTA24_COMMERCIAL_MASTER_DATA.md`, `VISTA24_ROLE_PERMISSION_MATRIX.md`, `VISTA24_AI_AGENT_REGISTRY.md`, `VISTA24_INTEGRATION_GUIDE.md`, `VISTA24_COST_CONTROL.md`, `VISTA24_DISASTER_RECOVERY.md`, `PRODUCTION_READINESS.md`, and `TEST_RESULTS.md`.
- Added optional social/SOCIVI/monitoring placeholders (empty, no secrets) to `.env.example`.

### Verified
- `vite build`: PASS · `tsc --noEmit`: PASS (0 errors) · `npm test`: **21/21** · `npm run test:integration`: **34/34** (8 suites) · Playwright Chromium E2E: **5/5** (**60/60** total).
- Version intentionally kept at `5.0.0-rc.1` until external Vercel/Redis/Email/AdSense/Owner release gates pass.

## [5.0.0-rc.1] — 2026-12-24

### Added
- **Centralized Master Data (`server/vistaMasterData.ts`, `GET /api/vista/master-data`)**: Single source of truth for 16 Business Radar industries, 5 regions, 4 VISTA Membership plans (`free`, `plus`, `pro`, `business` — `billingActive: false`, paid pricing quote-only), honest Market Intelligence catalog (6 indicator groups strictly `value: null`), and V5 release flags.
- **VISTA Intelligence Engine V5 (`server/vistaIntelligence.ts`, `src/components/VistaIntelligenceView.tsx`)**: Added diacritic-insensitive **Semantic Search** (`/api/intelligence/search`), **Trust & Compare** (`/api/intelligence/trust-compare` with source diversity counts, news-vs-commentary heuristic cues, and explicit disclaimer), **16-Industry Radar Reports** (`/api/intelligence/radar-report` for 48h / 7d / 30d), and **Market Intelligence Catalog** (`/api/market-intelligence/catalog`).
- **Developer Portal & B2B Data API v1 (`src/components/DeveloperPortalView.tsx`, `server/vistaDataApi.ts`, `/developers`)**: Firebase-authenticated, tenant-isolated API key manager storing only SHA-256 hashes (raw key displayed once on create), per-key scopes, daily quotas, revocation, and metadata/attribution-only endpoints (`/api/v1/meta`, `/api/v1/intelligence`, `/api/v1/industries`, `/api/v1/market-status`) setting `X-Vista-License: metadata-attribution-only`.
- **Indexing & Security Guards**: Added `/developers` to `X-Robots-Tag: noindex, nofollow` in `vercel.json`, `Disallow: /developers` in `public/robots.txt`, SSR metadata for `/developers`, and quiet footer link `API & Membership`.
- **Documentation Suite**: Added/updated `docs/VISTA24_MASTER_ARCHITECTURE.md`, `docs/VISTA24_FEATURE_MATRIX.md`, `docs/PRODUCTION_READINESS.md`, `docs/INTELLIGENCE_ENGINE.md`, `docs/COMMERCIAL_ARCHITECTURE.md`, `docs/DATA_GOVERNANCE.md`, `docs/SECURITY_REVIEW.md`, `docs/ENV_SETUP_GUIDE.md`, `docs/TEST_RESULTS.md`, and `docs/RELEASE_ROADMAP.md`.

### Changed
- Bumped platform version to `5.0.0-rc.1` (`package.json`, `src/lib/version.ts`, `server/vistaCore.ts`).
- Kept `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false`.

### Verified
- `vite build`: PASS · `tsc --noEmit`: PASS (0 errors) · `npm test`: **19/19** · `npm run test:integration`: **33/33** (8 suites) · Playwright Chromium E2E: **5/5** (**57/57** total).

## [4.8.0] — 2026-12-24

### Added
- **VISTA Commercial Hub (`src/components/CommercialHubView.tsx`, `server/vistaCommercial.ts`, `/api/commercial/*`)**: Centralized Admin CMS ecosystem unifying packages (with explicit price approval gating — zero fabricated public prices), agencies, 11-slot advertising inventory catalog + live booking conflict checker, advertiser verification workflow, 10-stage campaign lifecycle (`draft` → `archived`), affiliate partners, VND/USD + VAT invoice drafts, Media Kit inquiries, and commercial settings. Automated online billing stays disabled.
- **Advertiser Self-Service Portal (`src/components/AdvertiserPortalView.tsx`, `/advertiser`, `/api/advertiser/*`)**: Firebase-authenticated tenant-isolated portal for business verification, campaign planning with live availability check & mandatory disclosure preview, 10-stage lifecycle tracking, formula-safe CSV export, and invoice viewing.
- **Public Media Kit (`/media-kit`, `src/components/MediaKitView.tsx`)**: Transparent advertising inventory, admin-approved packages, honest audience status disclaimer, downloadable HTML Media Kit, and campaign inquiry intake.
- **VISTA Intelligence Foundation (`/intelligence`, `src/components/VistaIntelligenceView.tsx`, `server/vistaIntelligence.ts`)**: 10-sector live RSS signal explorer with explicit Facts / Estimates / AI Interpretation notices.
- **VISTA Original Public Showcase (`/original`, `src/components/VistaOriginalPublicView.tsx`)**: Public human-reviewed showcase displaying citations and disclosure labels with honest empty state when no pieces are published.
- **Live Persistence Health & Retention Scheduler**: `GET /api/vista/persistence/health` actively pings Redis REST and probes Firestore REST; `POST /api/vista/persistence/cleanup` and periodic 6-hour `.unref()`'d cleanup prune expired records.
- **Newsletter V2 Double Opt-In & Bounce Suppression**: Added `POST /api/vista/newsletter/confirm`, `POST /api/vista/newsletter/bounce`, and `GET /api/vista/newsletter/delivery-logs`.
- **RBAC Roles**: Added `advertiser`, `support`, `analyst`, and `commercial_manager` roles in `server/vistaAuth.ts`.
- **Docs**: Added `docs/COMMERCIAL_HUB_GUIDE.md` and `docs/ADVERTISER_PORTAL_GUIDE.md`.

### Fixed
- **P0 Redis `SET NX` Dedup Semantics (`server/vistaPersistence.ts`)**: Added `redisRestExecute()` with 1 transient retry and `checkRedisEventDedupOutcome()` returning strictly `'new' | 'duplicate' | 'error' | 'unconfigured'`, eliminating conflation of duplicate events with network failures.
- **P0 Zero Fabricated Debate Counts (`server/apiApp.ts`)**: Removed hash-seeded debate vote counts (`proCount`/`conCount` now start strictly at `0`).
- **P1 Gzipped RSS XML Parsing (`server/apiApp.ts`)**: Added `fetchAndParseRssFeed()` handling raw gzip (`0x1f 0x8b`) / zlib streams and UTF-8 BOM stripping — recovering live Vietnamese feeds (`giaoducthoidai.vn`, `anninhthudo.vn`, `tienphong.vn`) to **60 healthy / 3 degraded / 0 open circuits**.
- **Financial Memory Fallback Guard**: Added `assertFinancialWriteAllowed()` preventing silent in-memory fallback for financial invoices in production.
- **Initial HTML GSC Verification**: Added `google-site-verification` meta tag in `index.html` and SSR injection in `server.ts`.
- **Observability, SEO & Email Controls**: Added `X-Request-Id` & safe structured JSON logs, `GET /api/ready`, RBAC `GET /api/vista/integrations` (`CONNECTED` / `DEGRADED` / `NOT_CONFIGURED` / `FAILED`), `GET /sitemap-news.xml`, `X-Robots-Tag: noindex, nofollow` in `vercel.json`, `Disallow: /advertiser` in `public/robots.txt`, and Admin Email Config & Test endpoints (`GET /api/vista/newsletter/config`, `POST /api/vista/newsletter/test`) wired inside `VistaControlCenterPanel.tsx`.
- **Vercel Sitemap Rewrites**: Excluded `/sitemap-categories.xml`, `/sitemap-articles.xml`, `/sitemap-original.xml`, and `/sitemap-news.xml` from SPA fallback in `vercel.json`.

### Changed
- Bumped version to `4.8.0` (`package.json`, `src/lib/version.ts`, `server/vistaCore.ts`).
- Reorganized `AdminCMS` sidebar into logical command center groups and added `Commercial Hub` tab.
- Extended `firebase-blueprint.json` and `firestore.rules` (ESLint clean, deployed) with tenant-isolated `advertiserProfiles`, `commercialCampaigns`, `commercialInvoices`, and `commercialInquiries`.

## [4.7.0] — 2026-12-23

### Added
- **Durable Persistence Status & Optional Redis REST Adapter (`server/vistaPersistence.ts`)**: Honest runtime mode reporting (`firestore_rest`, `redis_rest`, or `degraded_in_memory`) via `GET /api/vista/persistence/status`, plus optional Upstash Redis REST `SET NX EX` deduplication, counters, and bounded JSON cache.
- **Original Content Studio (`server/vistaContentStudio.ts`, `src/components/ContentStudioView.tsx`, `/api/content-studio/*`)**: 10 content types, 8-stage workflow (`research` → `archived`), verified source/citation enforcement before publish, VI/EN fields, AI disclosure labels, correction notices, SEO preview, revision history, and `VISTA_ENABLE_AUTO_PUBLISH=false` safety gate.
- **SEO Sitemap Index & Diagnostics**: `/sitemap.xml` now serves a `<sitemapindex>` linking `/sitemap-categories.xml`, `/sitemap-articles.xml`, and `/sitemap-original.xml`. Added `/bai-viet/:slug` SSR metadata (`Article`/`NewsArticle` + `BreadcrumbList` JSON-LD), `hreflang` alternates, configurable `VITE_GSC_VERIFICATION`, and Admin **SEO Diagnostics** (`/api/seo/diagnostics`).
- **TCF v2.2 Consent Integration & Monetization Readiness**: Upgraded `src/lib/consent.ts` to listen to real `__tcfapi('addEventListener', 2, ...)` events (never treating mere `__tcfapi` presence as valid consent), added duplicate-banner suppression when Google Funding Choices is active, storage availability detection, and **Monetization Readiness** (`/api/monetization/readiness` + Diagnostics UI).
- **Audience Growth, Newsletter V2 & Unified Analytics (`src/components/VistaAnalyticsDashboard.tsx`, `src/components/NewsletterPreferencesCard.tsx`)**: 5 newsletter editions, double opt-in state, suppression list (`/api/vista/newsletter/unsubscribe`), data erasure (`/api/vista/newsletter/deletion-request`), honest inactive email provider status, eventId deduplication, unique anonymous visitors, device breakdown, reading completion, date filters, comparison deltas, and formula-safe CSV export.
- **Docs**: Added `docs/SEO_GUIDE.md`, `docs/AUDIENCE_GROWTH_GUIDE.md`, `docs/EDITORIAL_WORKFLOW.md`, `docs/DATA_ARCHITECTURE.md`.

### Fixed
- Cleared and `.unref()`'d `Promise.race` timeout handles in `server/vistaAiGateway.ts` and `server/apiApp.ts` so integration tests exit cleanly without hanging handles.
- Added `@playwright/test` to `devDependencies`.

### Changed
- Bumped version to `4.7.0` (`package.json`, `src/lib/version.ts`, `server/vistaCore.ts`).
- Extended `firebase-blueprint.json` and `firestore.rules` (ESLint clean, deployed) with `originalContent`, owner-isolated `readerPreferences`, and optional Newsletter V2 fields.

## [4.6.0] — 2026-12-23

### Added
- **Reactive Centralized Consent Store (`src/lib/consent.ts`)**: Replaced ad-hoc localStorage reads with reactive state (`useConsentState()`), synced `gtag('consent', 'update', ...)`, withdraw-all action, and footer Cookie Preferences trigger (`openConsentPreferences()`).
- **Consent-Gated Analytics & Newsletter (`src/lib/analytics.ts`, `server/vistaAnalytics.ts`)**: Added optional GA4 Consent Mode v2 loader (`VITE_GA4_MEASUREMENT_ID`), privacy-safe first-party readership summary (`GET /api/vista/analytics/summary`, admin RBAC), and newsletter subscription (`POST/GET /api/vista/newsletter`) requiring explicit consent.
- **Monetization Center V1.1 (`src/components/MonetizationCenter.tsx`)**: Added Global Emergency Ad Disable Switch (`globalEnabled`), optional Google Funding Choices CMP script URL (`cmpScriptUrl`), **Contracts & Invoices** tab (`adContracts` Firestore collection + `/api/monetization/contracts`), **Sponsored Articles** tab, separated Estimated / Contracted / Invoiced / Collected revenue ledger, all 9 AdSense Management API states, and live first-party readership summary.
- **Viewable Ad Tracking & Hardening**: Switched direct campaign impressions to `IntersectionObserver` (`threshold: 0.5`, ≥1000ms), added bot User-Agent filtering (`filtered_bot`) and bounded TTL deduplication (`deduplicated`), plus safe URL validation (`isSafeExternalUrl`, `isAllowedCertifiedCmpUrl`).
- **SSR Metadata & SEO Status Codes (`server/apiApp.ts`, `server.ts`)**: Added `resolveSsrMeta()` & `GET /api/seo/meta`, dynamic `NewsArticle` JSON-LD / OpenGraph / `<noscript>` excerpt injection in production `server.ts`, proper `404` status for unknown `/chuyen-muc/*` and `/tin/*` routes, fixed `phap-luat` in `SEO_CATEGORIES` (replaced `doi-song`), and updated `public/robots.txt`.
- **Docs**: Added `docs/MONETIZATION_GUIDE.md` and `docs/PRODUCTION_CHECKLIST.md`; updated `CHANGELOG.md` and `docs/TEST_REPORT.md`.

### Fixed
- Removed unconditional inline `adsbygoogle.js` loader from `index.html` (now loaded strictly once on production hosts when permitted by consent).
- Fixed `consent=unset` bug in `AdSenseSlot.tsx` (`hasAdConsent()` now blocks both `'unset'` and `'rejected'`).
- Removed silent `accounts[0]` fallback in `server/vistaAdSenseApi.ts`; strictly enforces account/publisher match (`403 account_mismatch`) and redacts tokens from errors.
- Wired `globalEnabled` emergency kill switch across all 8 placements in `src/App.tsx` and `src/components/ArticleReader.tsx`.
- Fixed duplicate `previewAdsInAdmin` JSX prop and `trackArticleRead()` argument shape.
- Added honest disclaimers that the built-in consent banner is local storage only and NOT a Google-certified TCF v2.2 CMP.

### Changed
- Renamed package from `react-example` to `vista24` and bumped version to `4.6.0` (`package.json`, `src/lib/version.ts`, `server/vistaCore.ts`).
- Extended `firebase-blueprint.json` and `firestore.rules` (ESLint clean, deployed) with optional `cmpScriptUrl`, admin-only `adContracts`, and PII-isolated `newsletterSubscribers`.
- Updated `tests/vista.test.ts` (14/14 pass), `tests/vista.integration.test.ts` (26/26 pass), and `e2e/vista.spec.ts` (ready for CI/local Playwright).

## [4.5.0] — 2026-12-22

### Added
- **VISTA Pulse (`GET /api/vista/pulse`)**: Transparent trending-topic clustering & scoring snapshot distinguishing coverage volume from verified importance, surfaced in Event Graph 2.0 and My Day 2.0.
- **Event Graph 2.0**: Added live VISTA Pulse strip with expandable methodology note, 3 view modes (`graph`, `timeline`, `list`/table), blue industry nodes in SVG, `epistemicNote`, clickable citation links, and V4.5 Markdown export.
- **Evidence-Based Impact Analysis (`POST /api/vista/impact` + `VistaImpactCard.tsx`)**: Separates source-stated facts from cautious hypotheses across 6 lenses (`consumers`, `businesses`, `supplyChain`, `costs`, `regulation`, `strategy`), uncertainties, suggested actions, and honest `NO_PROVIDER`/`QUOTA_EXCEEDED` states. Wired as a compact `Impact` / `Tác động` button inside `ArticleReader`'s unified `VISTA AI` toolbar.
- **My Day 2.0**: Added `3m` / `5m` / `10m` modes, Morning Brief / Midday Update / Evening Recap, reorderable/hideable sidebar layout persisted in `tm24_myday_layout_v1`, live VISTA Pulse highlights, Saved Research notes, and Daily Learning Suggestion.
- **Business Radar 2.0**: Updated all 10 editable industry monitoring templates (`coffee-agri`, `fmcg-retail`, `erp-saas`, `digital-office`, `real-estate`, `travel-local`, `b2b-marketplace`, `education-jobs`, `digital-media`, `manufacturing-supply`), added Daily (24h) / Weekly (7d) toggle, keyword filter input, and saved reports archive (`tm24_radar_reports_v1`).
- **Control Center Integration Status Matrix**: Added real-time `integrations` status map (`ACTIVE` / `DEGRADED` / `OPTIONAL` / `NOT_CONFIGURED` / `DISABLED`) to `GET /api/vista/status` and `VistaControlCenterPanel.tsx`.
- **Bounded RSS Concurrency & Jitter**: Added `runWithConcurrencyLimit()` (max 8 concurrent RSS fetches) and jittered `withExponentialBackoff()` inside `server/vistaCache.ts`.
- **Docs**: Added `README.md`, `docs/VISTA24_V5_ROADMAP.md`, and `docs/KNOWN_LIMITATIONS.md`; updated core V4.5 docs.

### Changed
- Bumped version from `4.0.0` to `4.5.0` across `package.json`, `src/lib/version.ts`, and `server/vistaCore.ts`. (Version `5.0.0-beta` is intentionally deferred until Playwright E2E and public beta criteria run green in CI/browser.)
- Hardened `server/vistaAuth.ts` with `nbf` (not-before) claim enforcement, Google certificate key-rotation refetch guard when `kid` is missing, and `X509Certificate` validity window verification.
- Compacted `ArticleReader` utility/AI chrome into a single sleek card combining `3-tier brief`, `Impact`, `Bilingual`, `Ask AI`, and `Summary`.
- Updated `tests/vista.test.ts` and `tests/vista.integration.test.ts` with V4.5 concurrency, jitter, VISTA Pulse, industry inference, integrations matrix, and `/api/vista/impact` coverage.
- Added `test:e2e` script to `package.json` and Playwright Chromium CI job to `.github/workflows/ci.yml` (unexecuted inside this container).

### Security & Governance
- Kept `VISTA_ENABLE_BILLING=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false`.
- Preserved existing Firebase records, accounts, `metadata.json`, and `tm24_*` localStorage keys.

## [4.0.0] — 2026-12-21

### Added
- `server/vistaAuth.ts`: Zero-IAM Google public x509 RS256 Firebase ID token verification (Starter Tier & Vercel serverless compatible), 8-role RBAC (`guest`, `user`, `workspace_member`, `contributor`, `workspace_admin`, `editor`, `administrator`, `super_admin`), `optionalAuth`/`requireAuth`/`requireRole`, truthful `getAuthRuntimeStatus()`, origin-allowlist CORS, private/reserved IP checks, DNS-resolving `assertSafeResolvedHost`, secret redaction (`redactSecrets`), and bounded 250-entry redacted server audit log.
- `server/vistaCache.ts`: `VistaCacheStore` abstraction with active bounded `MemoryLruCacheStore`, guarded inactive `FirestoreCacheAdapter` and `RedisCacheAdapter` interfaces, `CircuitBreakerRegistry`, `withExponentialBackoff`, and storage health snapshot.
- `server/vistaAiGateway.ts`: Unified AI Gateway (`gemini-3.5-flash-lite` / `gemini-helium` via `ai.interactions.create` with `store: false` → Groq → OpenRouter fallback), atomic per-instance quotas (`quotaScope: 'per-instance'`), caching, in-flight deduplication, untrusted content wrapping, input/output caps, and honest `NO_PROVIDER` fallback.
- `server/vistaInfoEngine.ts`: Unified entity model, Jaccard event clustering, deterministic org/location extraction, citation-backed `InfoEventEdge`, `buildEventGraph`, and runtime `CorrectionRecord` intake.
- New API endpoints: `GET /api/vista/events`, `GET /api/vista/ai-usage`, `GET /api/vista/audit-logs` (`administrator`), `GET/POST /api/vista/corrections`, `PATCH /api/vista/corrections/:id` (`editor`/`administrator`), `POST /api/account/delete-request` (`requireAuth`).
- `src/lib/vistaEntities.ts`: Unified client entities, 10 editable `BUSINESS_RADAR_TEMPLATES`, and formula-safe CSV export helpers (`escapeCsvCell`, `buildCsvDocument`).
- `src/components/VistaMyDayView.tsx`: Personalized morning/midday/evening briefing with duration presets, daily context, business alerts, saved reading, and honest push notice.
- `src/components/VistaEventGraphView.tsx`: Interactive radial SVG Event Graph + accessible table view, follow/notes persistence (`tm24_followed_events_v1`, `tm24_event_notes_v1`), citations, and Markdown export.
- `src/components/VistaPoliciesView.tsx`: Privacy, Terms, Attribution, AI Disclosure, Complaints & Corrections form (`POST /api/vista/corrections`), and Your Data & Deletion controls.
- `src/components/VistaCommandPalette.tsx`: `Cmd/Ctrl+K` quick-jump palette and live headline search.
- `tests/vista.integration.test.ts` (`npm run test:integration`, 14 passing tests), `playwright.config.ts`, `e2e/vista.spec.ts` (authored, unexecuted in container), and `.github/workflows/ci.yml` (`bun install --frozen-lockfile`).
- V4 documentation suite: `docs/VISTA24_V4_ROADMAP.md`, `docs/DATA_MODEL.md`, `docs/API_REFERENCE.md`, `docs/AI_GATEWAY.md`, `docs/PRODUCTION_ACTIVATION_CHECKLIST.md`, plus updated audit, inventory, architecture, security, legal, deployment, readiness, and test reports.

### Changed
- Bumped version from `3.0.0` to `4.0.0` across `package.json`, `src/lib/version.ts`, and `server/vistaCore.ts`.
- Wired `server/apiApp.ts` with `trust proxy`, `createCorsMiddleware()`, `optionalAuth`, RBAC guards on CMS/editorial/sync routes, DNS-checked SSRF validation on `/news/extract` and every redirect hop in `/news/image-proxy`, RSS circuit breakers/backoff/last-known-good snapshots, and scrubbed error responses.
- Upgraded `BusinessRadarView` (10 editable templates), `ResearchWorkspaceView` (Research Studio V4 with safe CSV export & print), `VistaAssistantView` (Trust Lens: `verifiedFacts`, `reportedClaims`, `insufficientEvidence`), and `VistaControlCenterPanel` (V4 runtime health, auth, storage, AI Gateway, and corrections).
- Updated `App.tsx` with lazy-loaded `myday`, `events`, and `policies` views, `Cmd/Ctrl+K` shortcut, footer links, and `rt.lib.auth.currentUser` ID token resolution.
- Preserved `metadata.json`, existing Firebase records, user accounts, and `tm24_*` localStorage keys.

### Fixed
- Tightened JWT signature matching in `redactSecrets()` inside `server/vistaAuth.ts` so short test/partial JWT signatures are properly redacted.
- Fixed `src/App.tsx` ID token lookup to use `rt.lib.auth.currentUser`.
- Replaced legacy `gemini-4-hydrogen` / `TinMới24` references inside `/ai/ask-article` and `/ai/podcast-script` with the unified AI Gateway and `VISTA24` branding.
- Excluded Playwright E2E files from `tsconfig.json` so `tsc --noEmit` succeeds cleanly when `@playwright/test` is not installed.

## [3.0.0] — 2026-12-21

### Added
- `server/vistaCore.ts`: Centralized serverless-compatible rate limiting, AI usage & daily quota telemetry, prompt-injection boundary defense, URL canonicalization, SSRF validation, source health tracking, env-driven feature flags, commercial entitlements matrix (`Free`..`API`), and SWR header helpers.
- New API routes: `GET /api/vista/status`, `GET /api/vista/sources`, `POST /api/ai/intelligence`.
- `src/lib/vistaPlatform.ts`: Unified 9-module platform registry, provenance metadata (`source`, `ai_summary`, `editorial`, `demo`), guest-first Research Workspace store (`tm24_vista_workspace_v1`), local Audit Log store (`tm24_audit_log_v1`), and privacy JSON export/clear helpers.
- `src/components/VistaModulesNav.tsx`: Unified 9-module workspace navigator.
- `src/components/BusinessRadarView.tsx`: Business Radar with delayed market snapshot disclosures, company/industry watchlists, risk/opportunity/policy signal lenses, and Markdown brief export.
- `src/components/ResearchWorkspaceView.tsx`: Topic folders, source-cited notes, provenance tags, and Markdown/JSON report exports.
- `src/components/VistaAssistantView.tsx`: VISTA Ask hub for source-grounded Q&A and 3-tier AI intelligence briefs.
- `src/components/VistaIntelligenceBriefCard.tsx`: Inline on-demand 3-tier AI brief card inside `ArticleReader`.
- `src/components/VistaControlCenterPanel.tsx`: System health, AI usage, feature flags, entitlements matrix, source registry, and local audit log tab inside `AdminCMS`.
- `tests/vista.test.ts` + `npm test` script (12 passing unit tests).
- V3 deliverable docs: `docs/SYSTEM_AUDIT.md`, `docs/FEATURE_INVENTORY.md`, `docs/ARCHITECTURE.md`, `docs/VISTA24_V3_ROADMAP.md`, `docs/VERCEL_DEPLOYMENT.md`, `docs/SECURITY_REVIEW.md`, `docs/LEGAL_READINESS.md`, `docs/PRODUCTION_READINESS.md`, `docs/TEST_REPORT.md`.

### Changed
- Rebranded public-facing identity from `TinMới24` to `VISTA24` (`https://vista24.asia/`) while preserving `tm24_*` storage keys and `metadata.json`.
- Updated `index.html` Schema.org JSON-LD from `NewsMediaOrganization` to `Organization` + `WebApplication` and added FAQ clarifying VISTA24 is not a licensed press organization.
- Hardened `vite.config.ts` PWA Workbox with `cleanupOutdatedCaches: true` and explicit `NetworkOnly` rules for private/mutable API and Firestore routes.
- Hardened `api/index.ts` `?__route=` rewriting via `sanitizeInternalRoutePath()`.
- Changed `AdminCMS` 3-hour auto-approve default (`tm24_auto_approve_3h`) from enabled to **disabled (`false`)**.
- Added Privacy & Data Controls (export JSON, clear local data, transparent tab-open alert disclosure) to `LibraryView`.
- Updated `scripts/sync-installer-meta.mjs` defaults to version `3.0.0` and `https://vista24.asia`.
- Expanded `.env.example` with documented V3 placeholders (no secrets).

### Fixed
- Fixed `POST /api/ai/ask-article` payload shape in `VistaAssistantView.tsx` to pass `{ title, content, question, lang }`.
- Wrapped untrusted RSS excerpts inside `<UNTRUSTED_*>` delimiters in `/api/cms/auto-editorial` and `/api/ai/intelligence`.
