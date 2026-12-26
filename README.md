# VISTA24 (`6.0.0-rc.4`)

**AI Information, Digital Media & Commercial Ecosystem**  
Vietnamese: *Hiểu thế giới. Nắm cơ hội.*  
English: *Understand the World. Seize the Opportunity.*

- Website: https://vista24.asia/
- Repository: https://github.com/taminhnghia/Tin-Moi-24h.git
- Current release: **6.0.0-rc.4** (*Final Release Hardening & Production Readiness — NOT promoted to stable `6.0.0`*)
- Public routes: `/`, `/chuyen-muc/:slug`, `/tin/:slug--:id`, `/bai-viet/:slug`, `/media-kit`, `/advertiser`, `/intelligence`, `/original`, `/developers`
- Admin routes: Admin CMS → **Content Studio**, **Commercial Hub**, **Operations Suite**, **Owner Setup Wizard** (24 providers)
- Safety defaults: `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`

## Core Architecture
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, bilingual VI/EN.
- **Backend / Serverless**: Express app in `server/apiApp.ts`, mounted via `server.ts` locally and `api/index.ts` on Vercel.
- **Persistence**: Firebase Firestore (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`, `firestore.rules`, `firestore.indexes.json`) + optional Upstash Redis REST (`domain:*` operational snapshots & idempotency).
- **Auth & RBAC**: Google public x509 Firebase ID token verification (no IAM key required) with full 11-role newsroom hierarchy (`reader`, `subscriber`, `contributor`, `journalist`, `moderator`, `editor`, `advertising_manager`, `finance_manager`, `commercial_manager`, `editor_in_chief`, `administrator`, `super_admin` plus backward-compatible aliases).
- **AI Gateway**: Server-side proxy (`server/vistaAiGateway.ts`) using `@google/genai` (optional Groq / OpenRouter fallbacks), quota limits, caching, and honest `NO_PROVIDER` fallback.

## What's New in `6.0.0-rc.4`
- Consolidated single-source Master Data registries (`GET /api/vista/master-data`): 12 categories, 16 industries, 5 regions, 4 reliability tiers, 5 rights profiles, 2 languages (`vi`/`en`), 13 roles, 6+ ad formats, 7 payment statuses, 10-step editorial workflow, 6 notification templates, and 10 social/ecosystem channels (including YouTube, TikTok, and TIM Tech Hub).
- AI Editorial Risk assessment (`assessEditorialAiRisk()` in `server/vistaContentStudio.ts`) flagging sensitive/uncited AI drafts as `high` risk with mandatory human approval (explicitly notes automated risk flags do not prove factual accuracy).
- Commercial coupons/promotions validation & manual refund request ledger (`server/vistaCommercial.ts`, RBAC-gated, strictly respects `VISTA_ENABLE_BILLING=false`).
- Demo/Production isolation hardening (`server/vistaDemoMode.ts`, `server/apiApp.ts`, `server.ts`): injects `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow">` in non-production demo mode; exposes admin-only `/api/ops/demo-mode/fixtures` and `/api/ops/demo-mode/reset` strictly blocked (`403`) in production.
- Composite `firestore.indexes.json` aligned with real Firestore queries in `src/`.
- Fixed root-cause event-loop early exit on awaited workflow retry backoff (`server/vistaAutomation.ts`) and horizontal tablet (`768×1024`) footer overflow (`src/App.tsx`).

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
