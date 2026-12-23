# VISTA24 V4.0 — Architecture

```text
[ Browser / PWA / Desktop / Mobile ]
   │  React 19 + Vite 8 + Tailwind v4
   │  Views: Discover, My Day, Event Graph, Business Radar,
   │         VISTA Ask (Trust Lens), Research Studio, Policies, CMS
   │  Navigation: Top Bar + 9 Modules Drawer + Command Palette (Cmd/Ctrl+K)
   ▼
[ Express API (`server/apiApp.ts`) & Vercel Wrapper (`api/index.ts`) ]
   ├── `server/vistaAuth.ts`       — Google x509 Firebase JWT check, 8-role RBAC, CORS allowlist, DNS SSRF guard, secret redaction, audit log
   ├── `server/vistaCache.ts`      — VistaCacheStore (Memory LRU + optional Firestore/Redis), CircuitBreakerRegistry, exponential backoff
   ├── `server/vistaAiGateway.ts`  — Unified AI Gateway (Gemini Interactions -> Groq -> OpenRouter), per-instance quotas, cache, dedup
   ├── `server/vistaInfoEngine.ts` — Event clustering, deterministic entity extraction, citation-backed graph edges, corrections store
   └── `server/vistaCore.ts`       — Rate limiter, canonical URL normalization, prompt-injection boundary wrapper, feature flags, entitlements
   ▼
[ External Services (Optional / Public) ]
   ├── Public Vietnamese Press RSS feeds (allowlisted, circuit-broken)
   ├── Open-Meteo / Public FX / Market feeds (with delay & availability labels)
   ├── Firebase Auth + Client Firestore (existing `tm24_*` & user docs)
   └── Gemini / Groq / OpenRouter APIs (optional server-side keys)
```

## Serverless Design Principles
- Zero `setInterval` timers inside `api/index.ts` or `createApiApp({ isServerless: true })`.
- Stale-while-revalidate caching headers (`s-maxage`, `stale-while-revalidate`) on public endpoints.
- Last-known-good RSS snapshot recovery avoids replacing warm real headlines with fallback stubs during transient outages.
- Cold-start safe: in-memory caches and counters explicitly declare their `per-instance` scope in `/api/health` and `/api/vista/status`.
