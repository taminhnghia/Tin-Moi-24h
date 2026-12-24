# VISTA24 Intelligence Engine (V5.0.0-rc.1)

**Core Modules:** `server/vistaIntelligence.ts`, `server/vistaInfoEngine.ts`, `server/vistaMasterData.ts`  
**UI Surface:** `src/components/VistaIntelligenceView.tsx` (`/intelligence`)

---

## 1. Architecture & Endpoints

| Endpoint | Purpose | Output Guarantee |
|---|---|---|
| `GET /api/vista/master-data` | Single source of truth for 16 industries, 5 regions, 4 membership tiers, release flags | Deterministic config |
| `GET /api/intelligence/sectors` | Lists the 10 high-level intelligence sectors | Deterministic config |
| `GET /api/intelligence/snapshot?sector=` | Classifies live public RSS articles into sectors with active source counts | `MEASURED_FROM_PUBLIC_RSS` |
| `GET /api/intelligence/search?q=&limit=` | Diacritic-insensitive Vietnamese/English relevance scoring across titles & summaries | Exact phrase bonus (`+6` title / `+3` summary) + per-term weighting |
| `GET /api/intelligence/trust-compare?q=` | Source diversity breakdown + heuristic news-report vs commentary/estimate cues | Explicit `truthDisclaimer` |
| `GET /api/intelligence/radar-report?industry=&period=&keywords=` | 16-industry Radar report (`daily` 48h / `weekly` 168h / `monthly` 720h) | Direct source links only |
| `GET /api/market-intelligence/catalog` | Gold, FX, coffee, energy, stocks, macro slot registry | `value: null`, `liveFeedConnected: false` |

---

## 2. Epistemic Honesty Standards

- **Verified Facts:** Headlines, publisher names, publication timestamps, and source URLs from live RSS feeds.
- **Estimates / Commentary:** Flagged via explicit keyword cues (`commentary_or_estimate`) — never presented as settled truth.
- **AI Interpretations:** Isolated through `server/vistaAiGateway.ts` with prompt-injection boundaries (`wrapUntrustedContent`) and explicit `NO_PROVIDER` fallback when no model key is configured.
- **Zero Fabrication Rule:** When a licensed financial or commodity feed is absent, the API returns `value: null` and an explicit status (`NOT_CONNECTED` or `DELAYED_PUBLIC_NEWS_ONLY`).

---

## 3. Centralized 16 Industries

`fmcg`, `retail`, `ecommerce`, `banking`, `finance`, `real_estate`, `technology`, `ai`, `logistics`, `manufacturing`, `agriculture`, `coffee`, `education`, `healthcare`, `tourism`, `energy`.
