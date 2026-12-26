# VISTA24 Security Audit (`6.0.0-rc.2`)

Plain-language security verification across authentication, access control, payment webhooks, data durability, headers, and dependencies.

---

## 1. Access Control & Session Safety

- **Server token verification:** Uses Google's public signing certificates (`securetoken@system.gserviceaccount.com`) with RSA-SHA256 inside `server/vistaAuth.ts` — no IAM service account required on Starter Tier projects.
- **Role-based protection:** Unified 12-role hierarchy protects every `/api/ops/*`, `/api/cms/*`, commercial, monetization, developer, and persistence route. Live probes confirm unauthenticated requests to `/api/ops/*` return `401`.
- **Cross-tenant isolation:** Self-service advertisers only read/write their own profiles and campaigns (`ownerUid == request.auth.uid`); non-owner requests return `403`.
- **Firestore rules lint & invariants:** `npx eslint firestore.rules` passed with **0 errors / 0 warnings**, and `npm run test:rules` passed **25/25 invariants** covering **18 adversarial vectors** (anonymous private reads, role escalation, shadow fields, unverified email spoofing, cross-tenant advertiser/campaign access, newsletter PII listing, and append-only audit logs).
- **Owner reminder:** Review `firestore.rules` before broad public rollout.

---

## 2. Payment Webhook & Financial Protections

- **Fail-closed billing lock:** `VISTA_ENABLE_BILLING=false` keeps online checkout returning `503`.
- **Signature & timing safety:** `server/vistaPayos.ts` verifies canonical sorted-key HMAC-SHA256 signatures using constant-time buffer comparison (`crypto.timingSafeEqual`).
- **No redirect-only trust:** Browser redirect claims (`redirectOnly: true`) are explicitly rejected with `400`.
- **Server-side amount validation & idempotency:** Reconciled webhooks verify exact integer VND amounts (`409` on mismatch) and deduplicate replays atomically via Redis `SET NX EX` (with bounded memory ledger in non-prod; fails closed `503` in prod if Redis dedup errors).
- **Zero secret leaks:** No API keys, tokens, or checksum keys appear in client code, Integration Hub responses, or transaction audit entries.

---

## 3. HTTP Headers, Cache Safety & Outbound Guards

Verified live on `http://127.0.0.1:3000/api/health`:
- `X-Request-Id` present for request tracing
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Permitted-Cross-Domain-Policies: none`
- **Service Worker cache bypass:** Workbox `NetworkOnly` excludes all API, ops, commercial, monetization, analytics, newsletter, AI, and health routes.
- **Explicit request field picking:** CRM and Finance mutations avoid spreading raw request bodies.
- **Outbound URL safety:** External webhook and RSS paths validate URLs and block internal/private host addresses.

---

## 4. Dependency Audit (`bun audit`)

- **Critical:** `0`
- **High:** `0`
- **Moderate:** `3` — transitive build/development tooling advisories only:
  1. `glob@11.1.0` inside `vite-plugin-pwa > workbox-build` (`GHSA-3g3m-2fjr-6pw4`)
  2. `minimatch` inside `eslint`, `@firebase/eslint-plugin-security-rules`, and `vite-plugin-pwa > workbox-build` (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`)
- **Exposure & mitigation:** None of these packages execute on the production Express/Vercel API request path. Left un-overridden across major versions to avoid breaking the production build (`vite build`). Re-evaluate when upstream `vite-plugin-pwa` / `eslint` publish compatible minor updates.
