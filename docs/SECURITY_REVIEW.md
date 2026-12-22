# VISTA24 V3.0 — Security Review

## Controls Implemented & Verified

1. **API Rate Limiting & Response Headers (`server/vistaCore.ts`, `server/apiApp.ts`)**
   - Sliding-window per-IP rate limiting across route classes (`default`, `ai`, `cms`, `proxy`, `write`) with standard `X-RateLimit-*` headers and HTTP `429` responses.
   - `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` on all `/api/*` responses.
2. **Route Rewrite Hardening (`api/index.ts`)**
   - `?__route=` is sanitized through `sanitizeInternalRoutePath()` to prevent external URL redirects, protocol-relative URLs, and path traversal (`..`).
3. **SSRF Protection (`server/vistaCore.ts`, `server/apiApp.ts`)**
   - Feed ingestion restricts URLs to `ALLOWED_RSS_HOSTS`.
   - Helper `isSafeExternalUrl()` / `isPrivateOrUnsafeHost()` blocks loopback, private IPv4/IPv6 ranges, cloud metadata endpoints, and embedded URL credentials.
4. **Prompt-Injection Boundary Defense**
   - External article text sent to `/api/ai/intelligence` and `/api/cms/auto-editorial` is filtered with `sanitizePromptText()` and wrapped in `<UNTRUSTED_*>` XML-style data tags instructing the model to treat contents strictly as data.
5. **AI Quota & Cost Controls**
   - Daily server-side quota (`VISTA_AI_DAILY_QUOTA`, default 500/instance) and estimated token monitoring exposed via `/api/health` and `/api/vista/status`.
6. **PWA Cache Isolation (`vite.config.ts`)**
   - Workbox explicitly applies `NetworkOnly` to `/api/cms/*`, `/api/editorial-pins/*`, `/api/ai/*`, `/api/polls/*`, `/api/debate/*`, `/api/vista/*`, `/api/health`, and `firestore.googleapis.com` so private or mutable records are never cached.
7. **Firestore Security Rules (`firestore.rules`)**
   - Default-deny catch-all, strict schema validation, PII isolation, WordPress-style role hierarchy, and immutable timestamps. Existing rules remain intact and unchanged.
8. **Secret Hygiene**
   - No API keys or secrets are committed in client code or `.env.example`.

## Open Security Gaps / Follow-Up Recommendations
- Add server-side Firebase Admin ID token verification middleware for privileged `/api/cms/*` and `/api/editorial-pins/*` routes before opening multi-editor production workloads.
- Replace in-memory rate-limit/quota counters with shared Redis/Upstash storage across serverless instances.
- Review and update legacy `TinMới24` headers inside `firestore.rules.test.ts` and `security_spec.md` during next rules audit.
