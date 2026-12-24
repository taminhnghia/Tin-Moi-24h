# VISTA24 (v4.8.0)

**AI Information, Digital Media & Commercial Ecosystem**  
Vietnamese: *Hiểu thế giới. Nắm cơ hội.*  
English: *Understand the World. Seize the Opportunity.*

- Website: https://vista24.asia/
- Repository: https://github.com/taminhnghia/Tin-Moi-24h.git
- Current release: **4.8.0** (*Digital Media & Commercial Ecosystem*)
- Commercial Hub & Advertiser Portal: `/media-kit`, `/advertiser`, `/intelligence`, `/original`, Admin CMS → **Commercial Hub**
- Safety defaults: automated publishing, automated online payments, and unverified newsletter sending remain **disabled**.

## Core Architecture
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, bilingual VI/EN.
- **Backend / Serverless**: Express app in `server/apiApp.ts`, mounted via `server.ts` locally and `api/index.ts` on Vercel.
- **Persistence**: Firebase Firestore + Firebase Auth (preserving all existing accounts and `tm24_*` `localStorage` keys).
- **AI Gateway**: Server-side proxy (`server/vistaAiGateway.ts`) using `@google/genai` (with optional Groq / OpenRouter fallbacks), per-instance quota enforcement, caching, and honest `NO_PROVIDER` responses when keys are unset.

## Key Modules in V4.5.0
- **Discover** & **ArticleReader** (compact single-row `VISTA AI` toolbar with `3-tier brief`, `Impact`, `Bilingual`, `Ask AI`, `Summary`)
- **My Day 2.0** (`3m`/`5m`/`10m`, Morning/Midday/Evening, reorderable layout, VISTA Pulse, Saved Research)
- **Event Graph 2.0 & VISTA Pulse** (`graph` / `timeline` / `table` views, industry nodes, transparent scoring methodology)
- **Business Radar 2.0** (10 editable industry templates, Daily/Weekly toggle, keyword filter, local report archive)
- **Research Workspace** (folders, cited notes, safe CSV/Markdown/JSON export)
- **Control Center** (runtime health, source registry, live `integrations` matrix, corrections intake, audit logs)

## Quick Verification
```bash
bun install --frozen-lockfile
bun run lint
bun run test
bun run test:integration
bun run build
```

## Monetization & Google AdSense (V1.0)
- **Publisher ID**: `ca-pub-3643806559525282` (configured via Admin > Monetization or `ADSENSE_CLIENT_ID` / `VITE_ADSENSE_CLIENT_ID`).
- **Authorized Digital Sellers**: `GET /ads.txt` (HTTP `200`, `text/plain; charset=utf-8`) + static `public/ads.txt`.
- **Production-Only Guard**: AdSense script loads **strictly once** and only on `vista24.asia` / `www.vista24.asia` outside `/admin`, `/cms`, and error pages.
- **Honest Revenue Reporting**: Direct Advertising tracks real impressions/clicks; Google AdSense Management API shows `NOT CONNECTED` until server-side OAuth credentials are configured.

## Safety Defaults
- `VISTA_ENABLE_BILLING=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

See `docs/KNOWN_LIMITATIONS.md`, `docs/SECURITY_REVIEW.md`, and `docs/VERCEL_DEPLOYMENT.md` for operational details.
