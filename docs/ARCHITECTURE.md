# VISTA24 V3.0 — Architecture

## High-Level Topology

```
Browser / PWA (React 19 + Vite 8 + Tailwind 4)
  ├── Unified 9-Module UI (VistaModulesNav)
  │     ├── Discover (Home, Category Menu, Executive Scan)
  │     ├── Intelligence (Briefing, Compare, Timeline, 3-Tier AI Brief)
  │     ├── Markets (BusinessRadarView)
  │     ├── Monitor (StoryWatch, Digest, MarketAlerts)
  │     ├── Media (Podcast, AudioQueue, Reels)
  │     ├── Learning (Bilingual VI/EN, Flashcards, Streak)
  │     ├── Lifestyle (LifeRelaxHubModal)
  │     ├── Workspace (ResearchWorkspaceView — localStorage tm24_vista_workspace_v1)
  │     └── VISTA Ask (VistaAssistantView)
  ├── Privacy & Data Controls (LibraryView export/clear)
  └── Control Center (AdminCMS + VistaControlCenterPanel)
         │
         ▼
Express API Layer (server/apiApp.ts + server/vistaCore.ts)
  ├── Mounted on Node (server.ts) OR Vercel Serverless (api/index.ts)
  ├── Middleware: Compression (Br/Gzip) + Security Headers + Sliding Rate Limiter
  ├── Endpoints: /health, /vista/status, /vista/sources, /news/live, /news/lifestyle,
  │              /utilities/daily, /ai/intelligence, /ai/ask-article, /cms/*, /sitemap.xml, /rss.xml
  └── Safety: URL canonicalization, SSRF checks, prompt-injection boundary wrappers, AI quota cap
         │
         ▼
External / Data Services
  ├── Public Vietnamese RSS Feeds (allowlisted hosts only, attribution enforced)
  ├── Public Delayed Market & Weather Feeds (Open-Meteo, FX, VN-Index, Gold, Crypto)
  ├── Firebase Firestore & Google Auth (strict firestore.rules RBAC)
  └── Gemini AI (server-side GEMINI_API_KEY, optional Groq/OpenRouter free fallbacks)
```

## Key Design Decisions

1. **Backward-Compatible Storage:** Public branding moved to `VISTA24`, while existing `tm24_*` localStorage keys and Firestore collections remain untouched so returning users keep all saved history, bookmarks, streaks, and workspace notes.
2. **Serverless First:** No background `setInterval` exists in `api/index.ts`. Caching uses Stale-While-Revalidate (`s-maxage` + `stale-while-revalidate`) headers plus bounded in-memory LRU/TTL caches.
3. **Zero Mandatory Paid Services:** Core aggregation, Business Radar, Research Workspace, and heuristic fallbacks operate free of charge without credit card requirements.
4. **Provenance Discipline:** Every piece of data distinguishes `source` (original publisher), `ai_summary` (AI analysis), `editorial` (internal note), and `demo` (configuration placeholders).
