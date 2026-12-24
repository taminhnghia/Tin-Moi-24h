# VISTA24 Master Architecture (V5.0.0-rc.1)

**Brand:** VISTA24 — AI Information & Intelligence Platform  
**Taglines:** *"Hiểu thế giới. Nắm cơ hội."* / *"Understand the World. Seize the Opportunity."*  
**Production Domain:** `https://vista24.asia/`  
**Release:** `5.0.0-rc.1` (Release Candidate — external production credentials/approvals remain gated)

---

## 1. High-Level Topology

```
Reader / Advertiser / Developer / Admin Browser
        │
        ▼
Vercel Edge / Vite SPA (React 19, Tailwind CSS v4, lazy-loaded route chunks)
  ├── Public News, Reader, Audio, My Day, Event Graph, Pulse, Business Radar
  ├── /original         → VISTA Original Content (human-reviewed publications)
  ├── /intelligence     → VISTA Intelligence V5 (10 sectors, Semantic Search, Trust & Compare, 16-Industry Radar, Market Catalog)
  ├── /media-kit        → Public Media Kit & Campaign Inquiry intake
  ├── /advertiser       → Self-Service Advertiser Portal (Firebase auth, tenant-isolated)
  ├── /developers       → Membership Catalog, SHA-256 API Key Manager & B2B Data API v1 Docs (noindex)
  └── /cms (/admin)     → Admin CMS, Commercial Hub, Monetization Center, Control Center (noindex, RBAC)
        │
        ▼
Express Serverless API (/api/* via server/apiApp.ts)
  ├── X-Request-Id & structured safe JSON logging (>=500 or >=4000ms)
  ├── Rate Limiting, SSRF DNS checks, Prompt-Injection boundary wrapping
  ├── Firebase ID Token verification & RBAC middleware (server/vistaAuth.ts)
  ├── Intelligence Engine (server/vistaIntelligence.ts, server/vistaInfoEngine.ts)
  ├── Master Data Registry (server/vistaMasterData.ts)
  ├── Commercial & Monetization Engines (server/vistaCommercial.ts, server/vistaMonetization.ts)
  ├── B2B Data API v1 & Key Manager (server/vistaDataApi.ts)
  ├── Persistence & Health Adapter (server/vistaPersistence.ts, server/vistaCache.ts)
  └── SEO & Syndication (/sitemap.xml, /sitemap-news.xml, /sitemap-original.xml, /rss.xml, /ads.txt)
```

---

## 2. Core Design Principles

1. **Extend in place, zero duplication:** V5.0–V5.2 extends existing V4.8 modules rather than creating parallel platforms.
2. **Strict honesty & epistemic separation:** Zero fabricated news, prices, metrics, audience numbers, AdSense slot IDs, or AI outputs. Facts, estimates, and AI interpretations are clearly separated.
3. **Fail-closed defaults:** `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`.
4. **Tenant isolation & least privilege:** Advertiser profiles, campaigns, invoices, and developer API keys enforce strict `ownerUid` scoping.
5. **Backward compatibility:** Existing Firebase database ID (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`), AdSense publisher ID (`ca-pub-3643806559525282`), GSC verification token, and `tm24_*` local preferences are preserved.

---

## 3. Data & Persistence Boundaries

| Domain | Current Active Store | Production Target / Gate |
|---|---|---|
| User accounts & roles | Firebase Authentication | Active |
| Firestore database | `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` | Deployed rules; owner review recommended before broad rollout |
| Live RSS articles | Bounded in-memory cache (216 live items, gzip/deflate safe) | Optional Redis distributed cache on Vercel |
| Event dedup & rate limit | Memory + optional Upstash Redis `SET NX` | Configure `UPSTASH_REDIS_REST_URL` / `TOKEN` on Vercel |
| Commercial & financial records | Guarded against silent memory fallback in prod/Vercel | Requires verified persistent backend for live billing |
| B2B API keys | SHA-256 hashes in bounded server memory | Move hashes to Firestore/Redis before multi-instance GA |
