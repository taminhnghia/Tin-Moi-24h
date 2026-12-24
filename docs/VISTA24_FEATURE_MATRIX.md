# VISTA24 Feature Matrix (V5.0.0-rc.1)

Legend: **LIVE** = verified working in current build · **SCAFFOLD** = implemented with honest unconfigured external feed · **GATED** = intentionally disabled pending owner approval/credentials

| Module | Key Capabilities | Status | Notes |
|---|---|---|---|
| **News Aggregation & RSS** | Live Vietnamese RSS ingestion (gzip/deflate safe), circuit breakers, source health tracking | LIVE | 216 cached live articles verified |
| **VISTA Intelligence — 10 Sectors** | Live RSS classification across 10 macro/business sectors with source attribution | LIVE | `/intelligence`, `/api/intelligence/snapshot` |
| **VISTA Intelligence — Semantic Search** | Diacritic-insensitive Vietnamese/English scoring over public RSS titles & summaries | LIVE | `/api/intelligence/search` |
| **Trust & Compare** | Cross-source diversity count, news-report vs commentary/estimate cues, explicit disclaimer | LIVE | `/api/intelligence/trust-compare` |
| **16-Industry Business Radar** | Centralized 16 industries & 5 regions, daily (48h) / weekly (7d) / monthly (30d) reports | LIVE | `/api/vista/master-data`, `/api/intelligence/radar-report` |
| **Market Intelligence Catalog** | Gold, FX, Coffee, Energy, Stocks, Macro indicator registry | SCAFFOLD | `value: null`, zero fake prices until licensed feeds connect |
| **Event Graph & Pulse** | Multi-source clustering, citations, methodology disclosure | LIVE | Zero synthetic debate vote seeding (`0 / 0`) |
| **AI Reader, Briefings & Impact** | Server-side AI gateway with prompt-injection guards & honest `NO_PROVIDER` fallback | LIVE | Human review required for publishing |
| **VISTA Original Content Studio** | Editorial workflow, citations, calendar, `/original`, `/sitemap-original.xml` | LIVE | Auto-publish strictly OFF |
| **SEO & Google News Readiness** | GSC meta tag in initial HTML, `/sitemap.xml`, `/sitemap-news.xml`, `/sitemap-categories.xml`, `/rss.xml`, SSR metadata | LIVE | `robots.txt` blocks `/admin`, `/cms`, `/advertiser`, `/developers`, `/api/` |
| **Google AdSense & Monetization** | `ca-pub-3643806559525282`, `/ads.txt`, 8 slots, consent gating, emergency disable switch | LIVE | Real Slot IDs & CMP verification managed by owner |
| **Commercial Hub & Media Kit** | Advertisers, agencies, inventory, bookings, overlap checks (409), invoices (VAT math), `/media-kit` | LIVE | Automated payment collection OFF |
| **Self-Service Advertiser Portal** | Tenant-isolated campaigns & invoices (`/advertiser`) | LIVE | `noindex, nofollow` enforced |
| **Newsletter Engine** | Explicit consent, double opt-in, unsubscribe, deletion, bounce suppression | GATED | Sending returns `503` / `sent: false` until verified sender & API key |
| **VISTA Membership (4 Tiers)** | Free, Plus, Pro, Business catalog & quotas (`/developers`, `/api/membership/plans`) | GATED | `billingActive: false`; paid tiers quote-only |
| **B2B Data API v1 & Key Manager** | SHA-256 hashed keys, copy-once, scopes, daily quotas, revocation, `X-Vista-License` header | LIVE | Keys stored in bounded memory until persistent store enabled |
| **Background Web Push** | Client hook present | GATED | `VISTA_PUSH_BACKEND_VERIFIED=false` |
