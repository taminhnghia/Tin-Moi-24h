# VISTA24 Security Audit — `6.0.0-rc.5`

## Plain-Language Security Summary
- **Server-side identity & role enforcement:** Protected API routes (including `/api/ops/go-live` and `/api/ops/ecosystem/*`) verify signed Firebase ID tokens against Google's public certificates and enforce an explicit 11-role newsroom hierarchy. Unauthenticated requests return HTTP `401`; non-admin requests return HTTP `403`.
- **Signed ecosystem webhooks (`SOCIVI` & `TIM Tech Hub`):** Inbound webhooks (`/api/ecosystem/:platform/webhook`) validate an exact raw-body HMAC-SHA256 signature using a timing-safe comparison. They fail closed with HTTP `503` when the shared secret is unconfigured and reject invalid signatures with HTTP `401`. Outbound dispatch requires human approval (`409` otherwise) and runs in explicit dry-run mode when unconfigured.
- **Zero secrets in Go-Live Control Center:** `/api/ops/go-live` reports only environment variable names, readiness booleans, and non-sensitive operational metadata — never stored API keys, tokens, or secrets.
- **Matched static & API security headers:** Both Express API responses and `vercel.json` static routes emit `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Permitted-Cross-Domain-Policies: none`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
- **Safe demo, billing & AI defaults:** `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`, `NEWSLETTER_SENDER_VERIFIED=false`, and `VISTA_AI_MONTHLY_BUDGET_USD=0` (never auto-switches to paid services).
- **Firestore rules & emulator coverage:** 25/25 static rule invariants pass and `eslint firestore.rules` passes with 0 errors/warnings. `tests/firestore.emulator.test.ts` covers unauthorized, cross-user profile isolation, role escalation, editor/admin, financial invoice protection, append-only audit logs, and non-admin user enumeration blocks (ready for JDK 21 GitHub Actions execution).

## Dependency Security (`bun audit --audit-level=moderate`)
- **Critical:** 0
- **High:** 0
- **Moderate:** 3 (`glob@11.1.0` and `minimatch@11.0.13, 5.1.9, 10.2.6` in transitive dev/build tooling: `vite-plugin-pwa`, `eslint`, `@firebase/eslint-plugin-security-rules`). Accepted build-time risk; no breaking major upgrades forced.

## Owner Actions Before Going Live
- Push `6.0.0-rc.5` to GitHub to run the live JDK 21 Firestore rules emulator and E2E CI jobs.
- Provision Upstash Redis REST before enabling any live payment webhooks.
- Keep safety locks off until formal legal, tax, and editorial sign-off.
