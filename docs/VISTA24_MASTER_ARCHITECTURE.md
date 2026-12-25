# VISTA24 — Master Architecture (`6.0.0-rc.1`)

**Brand:** VISTA24 – AI Information & Intelligence Platform  
**Tagline (VI):** Hiểu thế giới. Nắm cơ hội.  
**Tagline (EN):** Understand the World. Seize the Opportunity.

## Unified Architecture (Single Platform, Role-Based Workspaces)
- **Public Frontend (`src/App.tsx`, React 19 + Vite + Tailwind v4 + PWA):** Bilingual VI (default) / EN experience serving homepage news, article reader, `/intelligence`, `/original`, `/media-kit`, `/advertiser`, `/developers`, and `/admin`.
- **Express Serverless Backend (`server/apiApp.ts`, deployed via `api/index.ts` on Vercel):**
  - Auth & RBAC (`server/vistaAuth.ts`): Google X509 JWT verification (no IAM required), 12-tier role rank, SSRF DNS guard, secret redaction, audit log.
  - Core & RSS (`server/vistaCore.ts`, `server/vistaCache.ts`, `server/vistaInfoEngine.ts`): Rate limits, canonical URL dedup, circuit breakers, SWR caching, story clustering.
  - Intelligence & AI (`server/vistaIntelligence.ts`, `server/vistaAiGateway.ts`): 10 sectors, semantic search, trust & source compare, 16-industry radar, quota-gated Gemini → Groq → OpenRouter fallback.
  - Commercial & Monetization (`server/vistaMonetization.ts`, `server/vistaCommercial.ts`, `server/vistaPayos.ts`, `server/vistaDataApi.ts`): AdSense (`ca-pub-3643806559525282`), 8 AdSense placements, 11 direct inventory slots, Advertiser Portal, PayOS optional Vietnam adapter (disabled), SHA-256 `v24_*` B2B Data API v1.
  - Operations & Automation (`server/vistaAutomation.ts`, `server/vistaOperations.ts`, `server/vistaNewsroomTemplates.ts`): 10 workflows + exponential backoff + Dead-Letter Queue + Pause All, 11 reusable Newsroom templates, CRM, Finance ledger, 9 AI agents, 21-provider P0–P2 Integration Hub & Owner Setup Wizard.
  - Persistence (`server/vistaPersistence.ts`, `server/vistaStateStore.ts`): Authoritative client-authenticated Firestore (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`) + optional Upstash Redis REST (distributed locks, dedup, rate limits, durable operational snapshots). Critical production writes fail closed (`503`) if durable storage is unavailable.
- **V6.0 Foundation:** Centralized `server/vistaMasterData.ts` (16 industries, 5 regions, 4 membership plans, 6 honest market indicator slots, ASEAN expansion readiness with only `VN` active), strict `NetworkOnly` service worker exclusion for all private/mutable `/api/*` routes, and versioned APIs (`/api/v1/*`).
