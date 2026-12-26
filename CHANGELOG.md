# CHANGELOG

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
