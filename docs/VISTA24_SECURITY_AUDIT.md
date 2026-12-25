# VISTA24 — Security Audit (`5.6.0-rc.1`)

**Audit Date:** 2026-12-25  
**Scope:** Backend API routes (`server/*.ts`), authentication & RBAC, Firestore rules (`firestore.rules`), service worker caching (`vite.config.ts`), secret handling, outbound URL validation, and dependency audit (`bun audit`).

---

## 1. Plain-Language Security Findings & Fixes Applied in V5.6

1. **Browser Offline Cache Could Match New Authenticated Routes (Fixed)**
   - **What we found:** The service worker's "always fetch from network" rule skipped caching for older routes (`/api/cms`, `/api/ai`, `/api/vista`), but did not yet list the newer private/authenticated routes (`/api/ops`, `/api/commercial`, `/api/advertiser`, `/api/developer`, `/api/v1`, `/api/analytics`, `/api/newsletter`, `/api/monetization`, `/api/intelligence`, `/api/media-kit`, `/api/ready`, `/api/status`).
   - **Fix applied:** Updated `vite.config.ts` so every private, authenticated, operations, commercial, developer, and mutable API path strictly uses `NetworkOnly` and is never stored in the browser cache.

2. **Raw Request Body Spreading on CRM & Finance Endpoints (Hardened)**
   - **What we found:** `POST /api/ops/crm` and `POST /api/ops/finance/entries` copied the incoming JSON body object directly before overriding `ownerUid` / `createdBy`.
   - **Fix applied:** Updated `server/apiApp.ts` to pick only the explicit allowed fields from the request body, preventing unexpected properties from entering internal records.

3. **Unauthenticated Admin / Operations / Financial Endpoints (Verified Blocked)**
   - All `/api/ops/*`, `/api/commercial/*`, `/api/monetization/readiness`, `/api/developer/keys`, and `/api/ops/export` routes strictly require verified Firebase ID tokens and role checks (`401` unauthenticated, `403` wrong role). Verified live on `http://127.0.0.1:3000`.

4. **Secret Exposure & API Keys (Verified Clean)**
   - `server/vistaDataApi.ts` stores only SHA-256 hashes of `v24_*` keys and returns raw keys once on creation.
   - `getIntegrationHub()` and `testIntegrationConnection()` never return API keys, tokens, or passwords.
   - Audit logs redact common secret patterns automatically.

5. **Outbound Request Safety (Verified Clean)**
   - Custom RSS feeds, article URLs, image URLs, and SOCIVI webhook URLs pass `isSafeExternalUrl()`, blocking loopback, private IP ranges, metadata endpoints, and embedded credentials.

6. **HTML / Script Safety Check (Verified Clean)**
   - Repo scan found zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, `new Function`, `rejectUnauthorized: false`, or `child_process` inside `server/` and `src/`.

7. **Production Financial Safety Guard (Verified Active)**
   - `assertFinancialWriteAllowed()` blocks silent fallback to volatile memory for financial ledger writes when running in production without durable Firestore credentials.

## 2. Firestore Rules Review (`firestore.rules`)
- Default-deny posture with schema validation helpers (`isValidId`, `isValidAdvertiserProfile`, `isValidCommercialCampaign`, `isValidCommercialInvoice`, `isValidCommercialInquiry`).
- Tenant isolation enforced across `advertiserProfiles`, `commercialCampaigns`, `commercialInvoices`, and `readerPreferences` via `ownerUid == request.auth.uid` / `isOwner(userId)`.
- Financial/client records (`adContracts`, `adAuditLogs`, `commercialInquiries`, `newsletterSubscribers` reads) are restricted to verified admins.
- **Owner reminder:** Please review `firestore.rules` in full before broad commercial launch.

## 3. Dependency Audit (`bun audit`)
- **Critical vulnerabilities:** `0`
- **High vulnerabilities:** `0`
- **Moderate vulnerabilities:** `3` (all transitive build/dev-tooling dependencies — `glob@11.1.0` inside `vite-plugin-pwa > workbox-build`, and `minimatch` inside `eslint`, `@firebase/eslint-plugin-security-rules`, and `vite-plugin-pwa`). None of these run in production request handling.
- CI now executes `bun audit --audit-level=high` on every pull request and push to `main`.

## 4. Residual Operational Risks Requiring Owner Action
- Server-side token revocation checking (`checkRevoked: true`) requires IAM-backed Firebase Admin Auth on an upgraded user-owned Firebase project; currently honestly reported as inactive (`revocationCheckActive: false`).
- Multi-instance rate limiting, event deduplication, and automation dead-letter durability require connecting Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).
