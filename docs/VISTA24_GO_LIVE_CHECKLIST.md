# VISTA24 Go-Live Checklist (`6.0.0-rc.5`)

Release status: **Release Candidate (`6.0.0-rc.5`) — do NOT promote to `6.0.0` stable until owner-run gates below pass.**

## Completed Code-Level Gates (`6.0.0-rc.5`)
- [x] Version synced to `6.0.0-rc.5` across `package.json`, `src/lib/version.ts`, `server/vistaCore.ts`, `src/components/VistaOperationsSuite.tsx`, tests, and E2E.
- [x] Unified **Go-Live Control Center** (`OwnerSetupWizard` + `GET /api/ops/go-live`) covering all 24 providers grouped by **P0 → P1 → P2 → P3** with dependencies and zero exposed secrets.
- [x] Free-first cost controls (`VISTA_AI_MONTHLY_BUDGET_USD=0`, `VISTA_AI_MONTHLY_QUOTA=15000`, `autoSwitchToPaid: false`).
- [x] **SOCIVI & TIM Tech Hub** integration contracts with HMAC-SHA256 timing-safe webhook verification, dry-run mode, retries, and incident tracking.
- [x] Static security headers in `vercel.json` matched to Express API (`Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`).
- [x] Safety locks verified off by default: `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`, `NEWSLETTER_SENDER_VERIFIED=false`.
- [x] Market data honesty check completed (real external feeds; secondary FX fallback constants replaced with `0`).
- [x] Build, TypeScript (`tsc --noEmit`), unit (`28/28`), integration (`34/34`), static rules (`25/25`), ESLint rules, HTTP probes (`16/16`), and local Playwright E2E (`5/5`) passed.
- [x] All release documents reconciled to `6.0.0-rc.5`.

## Owner-Run External Gates (Required Before Stable `6.0.0`)
- [ ] Push `6.0.0-rc.5` commit to `https://github.com/taminhnghia/Tin-Moi-24h.git`.
- [ ] Confirm all 3 GitHub Actions jobs pass: `verify`, `firestore-rules-emulator` (JDK 21), and `e2e`.
- [ ] Deploy Vercel **Preview** first with isolated env vars (`APP_URL` = Preview URL).
- [ ] Run Playwright against Preview: `VISTA_E2E_BASE_URL=https://<preview>.vercel.app npx playwright test`.
- [ ] Verify Firestore rules & composite indexes deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`.
- [ ] Configure **P0** credentials (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`, Vercel domain `vista24.asia`).
- [ ] Configure **P1** credentials (`GEMINI_API_KEY`, `RESEND_API_KEY`/SMTP + DNS SPF/DKIM/DMARC, `VITE_GA4_MEASUREMENT_ID`, real AdSense Slot IDs + CMP).
- [ ] Only when ready for commercial/ecosystem activation: configure **P2** (`SOCIVI_*`, `TIM_TECH_HUB_*`, social tokens, `PAYOS_*` after legal/tax approval) and **P3** (optional expansion).
- [ ] Flip `VISTA_ENABLE_BILLING`, `VISTA_ENABLE_AUTO_PUBLISH`, or `NEWSLETTER_SENDER_VERIFIED` only after live verification passes.
