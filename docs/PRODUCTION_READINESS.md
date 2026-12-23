# VISTA24 V4.0 — Production Readiness Assessment

**Release Version**: `4.0.0`  
**Status**: Ready for controlled free-tier / Vercel staging & public reading deployment (commercial monetization and scheduled background workers remain intentionally OFF).

## Ready Now (Verified)
- **Public Reading & Discovery**: Works without Firebase Admin credentials or paid services; includes RSS stale-while-revalidate caching, circuit breakers, exponential backoff, and last-known-good snapshot recovery.
- **Server Authentication & Role Enforcement**: Google public x509 RS256 Firebase ID token verification works on Starter Tier and Vercel serverless; protected CMS/editorial/admin routes fail closed (`401` / `403`).
- **SSRF, CORS, Redaction & CSV Safety**: DNS-resolving host validation on extract/image proxy redirects, origin allowlist CORS, secret redaction in logs/errors, bounded redacted audit log, and formula-neutralized CSV exports.
- **Bilingual V4 Features**: My Day briefing, Event Graph (SVG + accessible table, citations, follow/notes, Markdown export), Research Studio V4 (CSV/print), 10 Business Radar templates, Trust Lens AI Assistant, Policies & Privacy (corrections intake, export, wipe, deletion request), Command Palette (`Cmd/Ctrl+K`), and V4 Control Center.
- **Automated Verification**: Unit tests (`12/12`), integration tests (`14/14`), TypeScript check (`0` errors), and Vite production build are green.

## Intentionally Disabled by Default
- `VISTA_ENABLE_BILLING=false` (no active payment processing).
- `VISTA_ENABLE_AUTO_PUBLISH=false` (no unreviewed automated publishing).
- `VISTA_PUSH_BACKEND_VERIFIED=false` (no verified scheduled push backend).

## Constraints & Optional Upgrades for Scale
1. **Per-Instance Memory State**: LRU cache, circuit breaker state, rate limits, AI quotas (`quotaScope: 'per-instance'`), corrections log, and audit logs live in per-instance memory and reset on serverless cold starts.
2. **Firebase IAM Features**: Token revocation checks (`revocationCheckActive: false`), server-side Firestore cache persistence (`FirestoreCacheAdapter`), and automated Firebase Auth user deletion require IAM service account credentials on an upgraded Firebase project.
3. **Redis Adapter**: `RedisCacheAdapter` is a guarded inactive interface until `REDIS_URL` and a production Redis client are provisioned.
4. **Lockfile Tooling**: Repository uses `bun.lock` (no `package-lock.json`); CI uses `bun install --frozen-lockfile`.
5. **E2E Browser Tests**: Playwright config and smoke specs (`playwright.config.ts`, `e2e/vista.spec.ts`) are authored but not executed in this container because `@playwright/test` and Chromium binaries are not installed.
