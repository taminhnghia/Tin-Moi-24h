# VISTA24 Security Review (`6.0.0-rc.1`)

Plain-language security posture summary for VISTA24 ahead of Vercel Preview deployment and owner review.

---

## 1. Authentication, Access Control & Tenant Isolation

- **Server token verification:** Uses Google's public signing certificates (`securetoken@system.gserviceaccount.com`) with RSA-SHA256 verification inside `server/vistaAuth.ts`, requiring no IAM service account keys on Starter Tier projects.
- **Role-based access control:** Unified 12-role hierarchy (`guest` through `super_admin`) protects all administrative, editorial, commercial, financial, integration, and persistence routes. Unauthenticated probes to `/api/ops/*` return `401`.
- **Self-service advertiser isolation:** Advertisers only view and manage their own CRM, profile, and campaign records; cross-tenant updates return `403`.
- **Firestore rules reminder:** Authoritative business records live in Firestore (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`) protected by `firestore.rules`. **Owner should review `firestore.rules` before broad public rollout.**

---

## 2. Fail-Closed Storage & Safe Request Handling

- **No silent memory fallback in production:** `server/vistaStateStore.ts` (`assertDurableStateWriteAllowed`) blocks critical production writes (`finance_records`, `advertising_campaigns`, `api_key_metadata`, `audit_records`) with `503` if durable server storage is absent unless explicitly marked as a draft pending Firestore sync.
- **Explicit request field picking:** `POST /api/ops/crm` and `POST /api/ops/finance/entries` in `server/apiApp.ts` validate and pick allowed fields explicitly rather than spreading raw request bodies.
- **Service Worker API bypass:** `vite.config.ts` Workbox `NetworkOnly` rules exclude authenticated, operational, commercial, analytics, monetization, and health API routes from client caching.

---

## 3. Secrets, Webhooks & Outbound Safety

- **Zero secrets in client bundles:** All AI provider keys, Redis tokens, OAuth secrets, email API keys, social tokens, and payment credentials remain strictly server-side (never prefixed with `VITE_`). Integration Hub responses never return secret values.
- **Timing-safe payment webhook check:** `server/vistaPayos.ts` verifies PayOS webhook signatures using sorted-key HMAC-SHA256 and constant-time buffer comparison, while keeping live checkout blocked (`503`) until `VISTA_ENABLE_BILLING=true`.
- **Outbound URL safety:** External webhook and RSS fetch paths check URL scheme/host rules and block internal/private IP addresses to guard against server-side request forgery.
- **Safety locks enforced:** `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` remain off by default.

---

## 4. Dependency Audit (`bun audit`)

- **Critical advisories:** `0`
- **High advisories:** `0`
- **Moderate advisories:** `3` — transitive build/development tooling dependencies (`glob@11.1.0` inside `vite-plugin-pwa > workbox-build`; `minimatch` inside `eslint`, `@firebase/eslint-plugin-security-rules`, and `vite-plugin-pwa`). These do not run on the production request path and were intentionally not force-overridden across major versions to preserve build stability.

---

## 5. Known Security Limitations / Unverified Items

- **Token revocation (`checkRevoked`):** Not active until IAM-backed Firebase Admin Auth credentials are intentionally configured on an owner-confirmed GCP project.
- **External penetration testing & live production headers:** Not yet run against `https://vista24.asia` because Vercel Preview/Production deployment has not been executed from this container.
- **Distributed rate limiting:** Relies on Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`); falls back to per-instance limits until configured.
