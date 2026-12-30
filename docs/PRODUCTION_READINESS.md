# VISTA24 Production Readiness — `6.0.0-rc.5`

- **Version:** `6.0.0-rc.5` (Final Acceptance & Go-Live Control Center — NOT promoted to stable `6.0.0`)
- **Production Domain:** `https://vista24.asia/`
- **Repository:** `https://github.com/taminhnghia/Tin-Moi-24h.git`
- **Overall Classification:** **CODE-COMPLETE RELEASE CANDIDATE (Ready for Owner Push, CI Emulator Run, Vercel Preview E2E & One-Time Service Setup)**

## Verified RC.5 Improvements
1. **Unified Go-Live Control Center (`OwnerSetupWizard.tsx`, `server/vistaOperations.ts`, `GET /api/ops/go-live`):** Single-screen readiness dashboard aggregating release version, runtime/env status, source/DB health, safety locks, `$0`/mo free-first cost cap, backup export, rollback guide link, incidents, audit slice, and all **24 providers** grouped by **P0 (6) / P1 (6) / P2 (7) / P3 (5)** with dependencies and zero exposed secrets.
2. **Free-First Cost Controls (`server/vistaOperations.ts`, `.env.example`):** Added `VISTA_AI_MONTHLY_BUDGET_USD=0` and `VISTA_AI_MONTHLY_QUOTA=15000` with `freeTierOnlyEnforced: true`, `autoSwitchToPaid: false`, and `80%` utilization alert.
3. **SOCIVI & TIM Tech Hub Integration Contracts (`server/vistaEcosystem.ts`, `server/apiApp.ts`):** Typed metadata, health, publishing queue, approval status, retries, incident reporting, bounded logs, `dry_run_unconfigured` outbound mode, and raw-body HMAC-SHA256 timing-safe webhook verification (`503` unconfigured / `401` invalid signature).
4. **Vercel Security Headers & Market Data Honesty (`vercel.json`, `server/apiApp.ts`):** Added `Referrer-Policy`, `Permissions-Policy`, and `X-Permitted-Cross-Domain-Policies` to static routes; removed partial hardcoded FX fallback constants.
5. **Bilingual Ops UI & Emulator Coverage (`VistaOperationsSuite.tsx`, `tests/firestore.emulator.test.ts`):** Fixed stale `(21)` count to dynamic `(24)`, localized remaining English labels, and added cross-user `/users` isolation & non-admin enumeration emulator test.
6. **Documentation Reconciliation:** Updated all 11 release/audit/setup/cost/limitation documents to one consistent `6.0.0-rc.5` baseline.

## Safety Locks (Verified OFF)
- `VISTA_DEMO_MODE=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`
- `NEWSLETTER_SENDER_VERIFIED=false`
- `VISTA_AI_MONTHLY_BUDGET_USD=0`

## Remaining Owner-Run Blockers Before Stable `6.0.0`
- No `.git` in container → push `6.0.0-rc.5` to GitHub to execute `verify`, `firestore-rules-emulator`, and `e2e` workflows and deploy Vercel Preview/Production.
- No Java JDK in container → run `tests/firestore.emulator.test.ts` via GitHub Actions `firestore-rules-emulator` job (JDK 21).
- No live Vercel Preview URL access → run `VISTA_E2E_BASE_URL=<preview> npx playwright test` externally after deployment.
- Live external credentials (Redis, Sentry, Gemini, Resend/SMTP + DNS, GA4, AdSense Slot IDs + CMP, SOCIVI/TIM Tech Hub, PayOS when approved) remain owner-supplied via **Go-Live Control Center**.
- 3 moderate build/dev-tooling advisories (`glob`, `minimatch`); 0 critical / 0 high.
