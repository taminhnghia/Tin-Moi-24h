# VISTA24 Security Audit — `6.0.0-rc.3`

## Summary of RC3 Security Fixes
- **State probe integrity fix:** Diagnostic round-trip probes (`verifyColdStartRoundTrip`) now use unique temporary keys (`diag:probe:<domain>:<probeId>`) with cleanup in `finally` rather than writing into real business domain keys (`domain:<domain>`).
- **Payment webhook hardening:**
  - Server-side order lookup is mandatory for live PayOS webhooks (`expectedAmountVnd: null` removed).
  - Strict positive integer parsing rejects decimals/strings (`Math.round()` removed).
  - Rejects non-`VND` currencies (`400`), non-`00` provider status codes (`400`), missing orders (`404`), cancelled invoices (`409`), and conflicting second settlement references (`409`).
  - Fails closed (`503`) in production when durable Redis idempotency storage is missing or returns an error.
  - Browser redirect query params are always rejected (`400`) as payment proof.
- **Production demo isolation:** `server/vistaDemoMode.ts` prevents synthetic fixtures from activating when `NODE_ENV=production` even if `VISTA_DEMO_MODE=true`.
- **Firestore access control:** 25/25 static invariants pass, `eslint firestore.rules` reports 0 errors / 0 warnings, and a real `@firebase/rules-unit-testing` runtime suite (`tests/firestore.emulator.test.ts`) is wired for JDK 21 CI.
- **HTTP security headers verified live:** `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Permitted-Cross-Domain-Policies: none`, `X-Request-Id`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`.

## Dependency Security (`bun audit`)
- **Critical:** 0
- **High:** 0
- **Moderate:** 3 (`glob@11.1.0` in `vite-plugin-pwa > workbox-build`; `minimatch` in `eslint`, `@firebase/eslint-plugin-security-rules`, and `vite-plugin-pwa`). All are dev/build-time tooling, not runtime browser/API dependencies; major forced overrides were avoided to prevent breaking toolchains.

## Open Operational Security Actions (Owner)
- Confirm Upstash Redis REST is provisioned in Vercel Production before enabling live PayOS webhooks.
- Keep `VISTA_ENABLE_BILLING=false` and `VISTA_ENABLE_AUTO_PUBLISH=false` until formal legal/owner sign-off.
- Do not add IAM service-account credentials (`FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`) unless project ownership and least-privilege `roles/datastore.user` scope are confirmed.
