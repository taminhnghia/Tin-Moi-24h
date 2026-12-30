# CHANGELOG

## [6.0.0-rc.5] — 2026-12-29 (Final Acceptance & Go-Live Control Center)
Baseline cited: `6.0.0-rc.4` (`9547b1438aefd0b09528b52f8602b9592cbf3c05`)

### Added & Reconciled
- **Unified Go-Live Control Center (`server/vistaOperations.ts`, `src/components/OwnerSetupWizard.tsx`, `GET /api/ops/go-live`):** Upgraded the existing Owner Setup Wizard into a unified P0–P3 Go-Live Control Center displaying release version, runtime/environment status, source/DB health, safety locks, `$0`/mo free-first cost cap, readiness counters across all 24 providers (with `dependencies`), backup export trigger, rollback guide path, incident counts, and recent audit history (zero secrets exposed).
- **P0–P3 Priority Reclassification & Free-First Cost Controls (`server/vistaOperations.ts`, `.env.example`):** Extended `SetupPriority` to `'P0' | 'P1' | 'P2' | 'P3'` (6 P0, 6 P1, 7 P2, 5 P3) and added `VISTA_AI_MONTHLY_BUDGET_USD=0` and `VISTA_AI_MONTHLY_QUOTA=15000` with `freeTierOnlyEnforced: true`, `autoSwitchToPaid: false`, and `80%` alert threshold.
- **SOCIVI & TIM Tech Hub Integration Contracts (`server/vistaEcosystem.ts`, `server/apiApp.ts`):** Added typed integration contracts with metadata, health snapshot, publishing queue, approval status, bounded retry helper, incident reporting, bounded logs, honest `dry_run_unconfigured` mode outbound, and timing-safe HMAC-SHA256 inbound webhook verification (`POST /api/ecosystem/:platform/webhook`, failing closed `503` unconfigured / `401` invalid signature) with exact raw-body capture.
- **Vercel Static Security Headers & Market Data Honesty (`vercel.json`, `server/apiApp.ts`):** Added `Referrer-Policy`, `Permissions-Policy`, and `X-Permitted-Cross-Domain-Policies` to `vercel.json` to match Express API responses; replaced hardcoded partial FX fallback constants with `0`.
- **Full Bilingual Ops UI (`src/components/VistaOperationsSuite.tsx`):** Fixed stale `(21)` provider label to dynamic `(24)` and localized remaining English labels across `audience`, `finance`, `integrations`, `cost`, and `security` tabs.
- **Emulator Coverage & Documentation Reconciliation:** Added cross-user `/users` isolation & non-admin enumeration test to `tests/firestore.emulator.test.ts` and reconciled all release docs (including stale `v4.5.0` `docs/KNOWN_LIMITATIONS.md` and `rc.2` `docs/VISTA24_SERVICE_COST_MATRIX.md`).
- **Verified:** `bun install --frozen-lockfile --dry-run`, `tsc --noEmit` (0 errors), `vite build`, 28/28 unit tests (`3.26s`), 34/34 integration tests (`5.69s`), 25/25 static rules invariants, `eslint firestore.rules` (0 errors/warnings), 16/16 live HTTP probes, 5/5 Chromium E2E across desktop/mobile/tablet (`14.2s`), `bun audit` (0 critical / 0 high / 3 moderate dev/build tooling).

## [6.0.0-rc.4] — 2026-12-26 (Final Release Hardening & Production Readiness)
Baseline cited: `6.0.0-rc.3`

### Added & Hardened
- **11-Role Newsroom Hierarchy (`server/vistaAuth.ts`):** Extended `VistaRole` and `ROLE_RANK` with `reader`, `subscriber`, `journalist`, `moderator`, `advertising_manager`, `finance_manager`, and `editor_in_chief` while keeping all legacy role aliases intact.
- **Consolidated Master Data (`server/vistaMasterData.ts`, `GET /api/vista/master-data`):** Added single-source registries for `MASTER_CATEGORIES` (12), `SOURCE_RELIABILITY_TIERS` (4), `CONTENT_RIGHTS_PROFILES` (5), `SUPPORTED_LANGUAGES` (`vi`/`en`), `MASTER_ROLES` (13), `AD_FORMAT_CATALOG` (6), `PAYMENT_STATUSES` (7), `EDITORIAL_WORKFLOW_STAGES` (10), `NOTIFICATION_TEMPLATES` (6), and `SOCIAL_CHANNEL_CATALOG` (10).
- **AI Editorial Risk Oversight (`server/vistaContentStudio.ts`):** Added `assessEditorialAiRisk()` populating `aiRiskLevel`, `aiRiskNote`, and `requiresHumanApproval` on every draft/update (explicitly clarifies automated warnings never prove factual accuracy) and authorized `editor_in_chief` for editorial approval/publishing.
- **Coupons/Promotions & Refund Ledger (`server/vistaCommercial.ts`, `server/apiApp.ts`):** Added RBAC-gated `/api/commercial/coupons`, `/api/commercial/coupons/validate`, and tenant-isolated `/api/commercial/refunds` while keeping `VISTA_ENABLE_BILLING=false`.
- **Social Ecosystem Expansion (`server/vistaAutomation.ts`, `server/vistaOperations.ts`, `.env.example`):** Added optional `youtube`, `tiktok`, and `tim_tech_hub` channels and Owner Setup Wizard entries (24 providers total), staying honestly `NOT CONFIGURED` / `503` until credentials are configured.
- **Demo/Production Isolation & `noindex` Guard (`server/vistaDemoMode.ts`, `server/apiApp.ts`, `server.ts`):** Added `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow">` in non-production demo mode plus admin-only `/api/ops/demo-mode/fixtures` and `/api/ops/demo-mode/reset` (strictly blocked `403` in production).
- **Composite Firestore Indexes (`firestore.indexes.json`):** Created index definitions matching actual composite queries in `src/` (`articles`, `comments`, `payouts`).
- **Root-Cause Fixes:** Removed erroneous `bt.unref()` on awaited retry backoff in `server/vistaAutomation.ts` (fixed intermittent early event-loop exit in workflow retries) and added `flex-wrap` to desktop/tablet footer rows in `src/App.tsx` (eliminated `111px` horizontal overflow at `768×1024`). Localized delete fallback message in `src/components/ContentStudioView.tsx`.
- **Verified:** `bun install --frozen-lockfile --dry-run` (`22ms`), `tsc --noEmit` (0 errors), `vite build`, 27/27 unit tests (`1.50s`), 34/34 integration tests (`2.14s`), 25/25 static rules invariants, `eslint firestore.rules` (0 errors/warnings), 5/5 Chromium E2E across mobile/tablet/desktop (`13.8s`), `bun audit` (0 critical / 0 high / 3 moderate dev/build tooling).

## [6.0.0-rc.3] — 2026-12-26 (RC3 Final Remediation)
Baseline cited: `6.0.0-rc.2` (`08cb21936907a5cb9ca084f72333bec3e3a67a53`)

### Fixed & Hardened
- **CI & Playwright E2E lifecycle (`playwright.config.ts`, `.github/workflows/ci.yml`):** Added Playwright `webServer` booting `tsx server.ts` and waiting on `/api/health`, external `VISTA_E2E_BASE_URL` passthrough, pinned `BUN_VERSION: 1.4.5`, and artifact uploads (`playwright-report/`, `test-results/`, `playwright-server.log`).
- **Durable state probe integrity (`server/vistaStateStore.ts`, `server/vistaPersistence.ts`):** Rewrote `verifyColdStartRoundTrip()` to use isolated `diag:probe:<domain>:<probeId>` keys with guaranteed cleanup in `finally` via `deleteDurableJson()`, ensuring real `domain:<domain>` snapshots are never overwritten.
- **PayOS webhook hardening (`server/vistaPayos.ts`, `server/vistaCommercial.ts`, `server/apiApp.ts`):** Enforced mandatory server-side invoice lookup & settlement (removed `expectedAmountVnd: null` and `Math.round()`), strict positive integer VND parsing, `VND` currency & code `00` validation, conflict rejection (`409`), durable settled ledger, and fail-closed `503` without Redis in production. Billing remains locked OFF (`VISTA_ENABLE_BILLING=false`).
- **Real Firestore Emulator rules suite (`tests/firestore.emulator.test.ts`, `package.json`, `.github/workflows/ci.yml`):** Added `@firebase/rules-unit-testing` runtime test suite for isolated `demo-vista24`, wired `npm run test:rules:emulator`, and added JDK 21 `firestore-rules-emulator` CI job.
- **Non-blocking RSS & sitemaps (`server/apiApp.ts`):** Added `getCachedFeedsNonBlocking()` and `precomputedXmlCache` so `/rss.xml`, `/sitemap-articles.xml`, and `/sitemap-news.xml` return in **`1.83ms`–`2.75ms` warm** and **`3.6ms`–`40.8ms` cold** (down from `13.08s`/`23.73s`).
- **Isolated demo mode (`server/vistaDemoMode.ts`, `GET /api/ops/demo-mode`):** Strictly blocks synthetic fixtures when `NODE_ENV=production`.
- **Verified:** `bun install --frozen-lockfile --dry-run` (`19ms`), `tsc --noEmit` (0 errors), `vite build`, 26/26 unit tests (`1.43s`), 34/34 integration tests (`3.95s`), 25/25 static rules invariants, `eslint firestore.rules` (0 errors/warnings), 5/5 Chromium E2E (`11.5s`), 16/16 live HTTP probes.

## [6.0.0-rc.2] — 2026-12-26 (Final Readiness Release Candidate)
Baseline cited: `6.0.0-rc.1` (`fb177c98f551ed8509800b82f88a3fa5ab0445bb`)

### Added
- **PayOS Sandbox Reconciliation & Webhook Safety (`server/vistaPayos.ts`, `server/apiApp.ts`):**
  - Added server-side integer VND amount validation (`409` on mismatch), idempotent webhook replay deduplication via Redis `SET NX EX` (with bounded memory fallback in non-prod; fail-closed `503` in prod on Redis error), explicit rejection of browser redirect-only proof (`400`), and append-only secret-free transaction audit trail.
  - Mounted `POST /api/ops/payments/payos/webhook`, `POST /api/ops/payments/payos/sandbox-verify` (Admin+), and `GET /api/ops/payments/payos/audit` (Admin+).
  - Billing remains locked OFF (`VISTA_ENABLE_BILLING=false`).
- **Firestore Rules Verification Suite (`firestore.rules.test.ts`, `scripts/verify-firestore-rules.ts`):**
  - Expanded adversarial TDD specification from 12 to **18 vectors** (anonymous private reads, cross-tenant advertiser profiles, advertiser self-verification escalation, cross-tenant commercial campaigns, newsletter PII list denial, append-only audit logs).
  - Added `npm run test:rules` (25/25 invariants PASS), `npm run test:rules:emulator` (for JDK 11+ runners), and integrated `test:rules` + `eslint firestore.rules` into `.github/workflows/ci.yml`.
- **Durable State Readiness (`server/vistaStateStore.ts`):**
  - Added `getFirebaseAdminReadiness()` (strictly opt-in, least-privilege `roles/datastore.user`) and `verifyColdStartRoundTrip()`.
- **API Security Headers (`server/apiApp.ts`):**
  - Added `Permissions-Policy: camera=(), microphone=(), geolocation=()` and `X-Permitted-Cross-Domain-Policies: none`.
- **One-Time Owner Setup Wizard UX (`src/components/OwnerSetupWizard.tsx`):**
  - Added live search input, 6-status counters, and explicit `lastSuccessAt` display across all 21 providers.
- **Final Documentation Deliverables:** Updated all 15 release-readiness documents (`VISTA24_FINAL_FEATURE_MATRIX.md`, `VISTA24_FUNCTIONAL_AUDIT.md`, `VISTA24_SECURITY_AUDIT.md`, `VISTA24_DATA_PERSISTENCE.md`, `VISTA24_FIRESTORE_RULES_TESTS.md`, `VISTA24_PERFORMANCE_REPORT.md`, `VISTA24_ENV_MASTER_DATA.md`, `VISTA24_OWNER_SETUP_GUIDE.md`, `VISTA24_SERVICE_COST_MATRIX.md`, `VISTA24_UAT_CHECKLIST.md`, `VISTA24_GO_LIVE_CHECKLIST.md`, `VISTA24_ROLLBACK_GUIDE.md`, `PRODUCTION_READINESS.md`, `TEST_RESULTS.md`, `CHANGELOG.md`).

### Fixed
- Removed literal fallback key string in `sandbox-verify` route; replaced with caller-supplied ephemeral key or server `PAYOS_CHECKSUM_KEY`.
- Fixed `appendServerAuditLog` field names in `server/apiApp.ts` to match `ServerAuditEntry`.

### Verified
- `vite build` PASS · `tsc --noEmit` 0 errors · `npx eslint firestore.rules` 0 errors · `npm run test:rules` 25/25 PASS · `npm test` 24/24 PASS · `npm run test:integration` 34/34 PASS · Playwright Chromium E2E 5/5 PASS · `bun audit` 0 critical / 0 high / 3 moderate · 16/16 live HTTP probes PASS.

---

## [6.0.0-rc.1] — 2026-12-25 (Consolidated V5.7–V6.0 Foundation)
- Added 21-provider Integration Hub & Owner Setup Wizard, durable operational state coordinator across 10 domains, optional PayOS Vietnam adapter, 11 bilingual Newsroom templates, ASEAN catalog (`VN` active only), Workbox `NetworkOnly` exclusions, explicit field picking on CRM/Finance routes, backoff + dead-letter queue + `pause-all`, and `vista24-ops-v6.0` export schema.
