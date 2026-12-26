# VISTA24 Production Readiness — `6.0.0-rc.3`

- **Version:** `6.0.0-rc.3` (RC3 Final Remediation — NOT promoted to stable `6.0.0`)
- **Production Domain:** `https://vista24.asia/`
- **Repository:** `https://github.com/taminhnghia/Tin-Moi-24h.git`
- **Overall Classification:** **CODE-COMPLETE RELEASE CANDIDATE (External Services & GitHub/Vercel Run Pending Owner Execution)**

## Verified RC3 Remediations
1. **CI Playwright Server Lifecycle:** Configured `webServer` in `playwright.config.ts` waiting for `http://127.0.0.1:3000/api/health`, added `VISTA_E2E_BASE_URL` passthrough, pinned `BUN_VERSION: 1.4.5`, and added artifact uploads (`playwright-report/`, `test-results/`, `playwright-server.log`) in `.github/workflows/ci.yml`.
2. **Durable State Probe Isolation:** Fixed `verifyColdStartRoundTrip()` in `server/vistaStateStore.ts` to write/read/delete isolated `diag:probe:<domain>:<probeId>` keys instead of overwriting real `domain:<domain>` snapshots. Added `deleteDurableJson()` and regression test.
3. **PayOS Webhook Hardening:** Enforced strict positive integer VND parsing (no rounding), currency `VND` check, provider code `00` check, mandatory server-side invoice lookup (`404` missing / `409` mismatch or conflict), durable settled ledger, and fail-closed `503` in production when Redis is unconfigured or errors. `VISTA_ENABLE_BILLING=false` remains locked.
4. **Real Firestore Emulator Rules Suite:** Added `tests/firestore.emulator.test.ts` using `@firebase/rules-unit-testing`, wired `npm run test:rules:emulator` to `demo-vista24`, and added JDK 21 `firestore-rules-emulator` CI job. (Live execution requires Java, which is absent in this container; runs in GitHub Actions.)
5. **Non-Blocking RSS & Sitemaps:** Added `getCachedFeedsNonBlocking()` and `precomputedXmlCache` in `server/apiApp.ts`. Measured latency improved from `13.08s`/`23.73s` to **`1.83ms`–`2.75ms` warm** and **`3.6ms`–`40.8ms` cold**.
6. **Isolated Demo Mode:** Added `server/vistaDemoMode.ts` (`GET /api/ops/demo-mode` admin-only) blocking synthetic fixtures whenever `NODE_ENV === 'production'`.

## Safety Locks (Verified OFF)
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

## Remaining Honest Blockers Before Stable `6.0.0`
- Container has no `.git` directory: push RC3 changes to GitHub to re-run CI (run `51922772002` replacement) and trigger Vercel Preview/Production deploys.
- Container has no Java runtime: live Firestore Emulator execution runs in GitHub Actions `firestore-rules-emulator` job.
- External live credentials (Upstash Redis REST, Resend/SMTP + DNS verification, AdSense Unit Slot IDs, PayOS merchant keys if billing approved, Sentry DSN) remain owner-configured.
- 3 moderate dev/build-tooling advisories (`glob`, `minimatch`) inside `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`; 0 high / 0 critical.
