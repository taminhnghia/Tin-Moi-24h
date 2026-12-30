# VISTA24 (`6.0.0-rc.5`)

**AI Information, Digital Media & Commercial Ecosystem**  
Vietnamese: *Hiểu thế giới. Nắm cơ hội.*  
English: *Understand the World. Seize the Opportunity.*

- Website: https://vista24.asia/
- Repository: https://github.com/taminhnghia/Tin-Moi-24h.git
- Current release: **6.0.0-rc.5** (*Final Acceptance & Go-Live Control Center — NOT promoted to stable `6.0.0`*)
- Public routes: `/`, `/chuyen-muc/:slug`, `/tin/:slug--:id`, `/bai-viet/:slug`, `/media-kit`, `/advertiser`, `/intelligence`, `/original`, `/developers`
- Admin routes: Admin CMS → **Content Studio**, **Commercial Hub**, **Operations Suite**, **Go-Live Control Center** (24 providers across P0–P3)
- Safety defaults: `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`, `NEWSLETTER_SENDER_VERIFIED=false`, `VISTA_AI_MONTHLY_BUDGET_USD=0`

## Core Architecture
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, bilingual VI/EN.
- **Backend / Serverless**: Express app in `server/apiApp.ts`, mounted via `server.ts` locally and `api/index.ts` on Vercel.
- **Persistence**: Firebase Firestore (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`, `firestore.rules`, `firestore.indexes.json`) + optional Upstash Redis REST (`domain:*` operational snapshots & idempotency).
- **Auth & RBAC**: Google public x509 Firebase ID token verification (no IAM key required) with full 11-role newsroom hierarchy (`reader`, `subscriber`, `contributor`, `journalist`, `moderator`, `editor`, `advertising_manager`, `finance_manager`, `commercial_manager`, `editor_in_chief`, `administrator`, `super_admin` plus backward-compatible aliases).
- **AI Gateway**: Server-side proxy (`server/vistaAiGateway.ts`) using `@google/genai` (optional Groq / OpenRouter fallbacks), quota limits, `$0`/mo free-first budget guard, caching, and honest `NO_PROVIDER` fallback.

## What's New in `6.0.0-rc.5`
- Unified **Go-Live Control Center** (`OwnerSetupWizard` + `GET /api/ops/go-live`): P0–P3 grouping (6/6/7/5 = 24 providers), dependencies, safety locks, free-first `$0`/mo cost cap, backup export, rollback guide link, incidents, and audit history.
- **SOCIVI & TIM Tech Hub Integration Contracts** (`server/vistaEcosystem.ts`): HMAC-SHA256 timing-safe inbound webhook verification (`503` unconfigured / `401` invalid signature), dry-run outbound mode, retries, and incident tracking.
- Matched `vercel.json` static security headers (`Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`) to Express API responses and removed partial hardcoded FX fallback constants.
- Localized all remaining English labels across `VistaOperationsSuite.tsx`, updated dynamic provider count (`24`), expanded `tests/firestore.emulator.test.ts` with cross-user `/users` isolation, and reconciled all release docs.

## Quick Verification
```bash
bun install --frozen-lockfile --dry-run
npm run lint
npm test
npm run test:integration
npm run test:rules
npx eslint firestore.rules
npm run build
```

## Release Documentation
- `CHANGELOG.md`
- `docs/PRODUCTION_READINESS.md`
- `docs/VISTA24_FINAL_FEATURE_MATRIX.md`
- `docs/TEST_RESULTS.md`
- `docs/VISTA24_SECURITY_AUDIT.md`
- `docs/VISTA24_OWNER_SETUP_GUIDE.md`
- `docs/VISTA24_GO_LIVE_CHECKLIST.md`
- `docs/VISTA24_ROLLBACK_GUIDE.md`
