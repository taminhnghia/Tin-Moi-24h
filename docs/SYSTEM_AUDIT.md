# VISTA24 V4.0 — System Audit

**Release:** `4.0.0` (upgraded directly from `3.0.0`)
**Brand:** VISTA24 — *"Hiểu thế giới. Nắm cơ hội."* / *"Understand the World. Seize the Opportunity."*
**Positioning:** AI Information & Intelligence Platform (NOT a licensed press organization).

## 1. Key Findings Resolved in V4.0
1. **Unauthenticated sensitive server endpoints** — `/api/cms/auto-editorial`, `/api/cms/seo-titles`, `POST/DELETE /api/editorial-pins/*`, and `POST /api/news/sync-sources` previously lacked server-side token & role enforcement. Now protected via `requireRole(...)` using cryptographic Firebase ID token verification (`server/vistaAuth.ts`).
2. **Misleading `serverAuthStrictMode` flag** — Previously checked `FIREBASE_SERVICE_ACCOUNT_JSON` presence rather than real verifier initialization. Now derived directly from `getAuthRuntimeStatus().enforcing`.
3. **DNS rebinding gap on outbound fetches** — `/api/news/image-proxy` and `/api/news/extract` now call `assertSafeResolvedHost()` via `node:dns/promises` to block resolved loopback, private RFC1918, CGNAT, link-local, metadata, and IPv6 unique-local addresses (plus redirect hops).
4. **Legacy model / branding leftovers** — `/api/ai/ask-article` moved off `gemini-4-hydrogen` to the unified AI Gateway (`gemini-helium` / `gemini-3.5-flash-lite`, `store: false`), and legacy `TinMới24` strings in `/api/ai/podcast-script` and `/api/ai/ask-article` prompts were updated to `VISTA24`.
5. **Lack of storage abstraction & circuit breakers** — Added `server/vistaCache.ts` with bounded LRU memory cache, optional Firestore/Redis adapter interfaces, per-source circuit breakers, exponential backoff retries, and last-known-good RSS snapshot recovery.
6. **Fragmented AI calls & unmonitored quotas** — Added `server/vistaAiGateway.ts` with fallback chaining, caching, in-flight dedup, input/output caps, and explicit `quotaScope: "per-instance"` labeling.

## 2. Preserved Legacy Compatibility
- `metadata.json` untouched.
- `tm24_*` localStorage keys preserved (reading history, bookmarks, workspace, followed events, theme, language).
- Public reading routes work without Firebase Admin credentials or paid services.
- Automated publishing and billing remain disabled by default.
- Vercel serverless wrapper (`/api/index.ts`, `vercel.json`) preserved with zero background `setInterval` inside serverless handlers.

## 3. Remaining External Dependencies / Honest Limitations
- Distributed cache & global quotas require optional Redis or IAM-enabled Firestore.
- Token revocation checks (`checkRevoked: true`) and automatic Firebase Auth account deletion require IAM-backed Firebase Admin SDK on an upgraded Google Cloud project.
- Scheduled background Web Push notifications require a separate verified VAPID/FCM backend worker.
- Playwright E2E tests are configured (`playwright.config.ts`, `e2e/vista.spec.ts`) but not executed in this container because `@playwright/test` browser binaries are not installed.
