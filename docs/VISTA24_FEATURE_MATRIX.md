# VISTA24 — Feature Matrix (`5.6.0-rc.1`)

| Module | Route / Location | Runtime Status | Auth / Access | External Dependency |
| --- | --- | --- | --- | --- |
| Bilingual News Portal (VI default / EN) | `/` | **LIVE** | Public | Public RSS feeds |
| Editorial CMS & Pins | `/admin` | **LIVE** | Admin / Editor | Firebase Auth + Firestore |
| Monetization Center & AdSense (8 slots) | `/admin` + `/ads.txt` | **LIVE (CONFIG)** | Admin (`ads.txt` public) | Real Slot IDs + CMP on `vista24.asia` |
| Consent Mode v2 & Privacy Controls | Global banner + footer | **LIVE** | Public | Certified CMP for EEA/UK |
| SEO Engine (Sitemaps, RSS, GSC meta, SSR meta) | `/sitemap*.xml`, `/rss.xml`, `/robots.txt` | **LIVE** | Public | Google Search Console submission |
| Original Content Studio | `/original`, `/api/content-studio` | **LIVE** | Public read (published) / Role write | Auto-publish OFF by default |
| Public Media Kit & Inquiries | `/media-kit`, `/api/media-kit` | **LIVE** | Public | Quote-only until price approval |
| Advertiser Self-Service Portal | `/advertiser`, `/api/advertiser/*` | **LIVE** | Verified Advertiser (tenant-isolated) | Billing OFF by default |
| Commercial Hub (11 slots, lifecycle, VAT drafts) | `/admin`, `/api/commercial/*` | **LIVE** | Commercial Manager / Admin | Payment gateways DISABLED |
| VISTA Intelligence Engine (10 sectors, search, trust) | `/intelligence`, `/api/intelligence/*` | **LIVE** | Public | Live RSS corpus |
| 16-Industry Business Radar & Regions | `/intelligence`, `/api/vista/master-data` | **LIVE** | Public | Live RSS corpus |
| Market Intelligence Catalog (6 slots) | `/intelligence`, `/api/market-intelligence/catalog` | **CATALOG ONLY** | Public | All values `null` until licensed feed |
| Developer Portal & B2B Data API v1 | `/developers`, `/api/v1/*` | **LIVE** | API Key (`v24_*`, SHA-256) | `X-Vista-License: metadata-attribution-only` |
| Membership Plans (4 tiers) | `/developers`, `/api/membership/plans` | **PREVIEW ONLY** | Public | `billingActive: false` |
| Automation Engine (10 workflows + DLQ + Retry + Pause All) | Admin CMS → Operations | **HARDENED** | Admin / Editor | Redis recommended for serverless durability |
| Newsroom 360 Assignments | Admin CMS → Operations | **LIVE (MEM/OPT REDIS)** | Editor / Admin | Human-approval gate enforced |
| Source Intelligence Governance | Admin CMS → Operations | **LIVE** | Viewer / Admin | SSRF guard + duplicate detection |
| Social Distribution + SOCIVI Webhook | Admin CMS → Operations | **READY (UNCONF)** | Editor approve / Admin dispatch | Returns `503` until channel/webhook tokens set |
| Audience 360 | Admin CMS → Operations | **PARTIAL** | Admin | `registeredUsers: NOT AVAILABLE` w/o Admin IAM |
| Lightweight Commercial CRM | Admin CMS → Operations | **LIVE (TENANT-ISO)** | Auth (tenant-isolated) | Server persistence recommended |
| 9 Internal AI Agents | Admin CMS → Operations | **GATED** | Editor / Admin | Returns `no_provider` if no AI key set |
| Finance & Revenue Ledger | Admin CMS → Operations | **HARDENED** | Commercial / Admin | Blocks silent memory fallback in production |
| Integration Hub (14 providers + live Test) | Admin CMS → Operations | **LIVE** | Admin | Zero secret exposure |
| Cost Control & Budget Alerts | Admin CMS → Operations | **LIVE** | Admin | Paid auto-enable OFF |
| Security Center & Disaster Recovery Export | Admin CMS → Operations (`/api/ops/export`) | **LIVE** | Admin | Schema `vista24-ops-v5.6` |
| Newsletter Double Opt-In & Suppression | `/api/vista/newsletter/*` | **PARTIAL** | Public subscribe / Admin list | Email send disabled (`503`) until Resend/SMTP set |
| Background Web Push | Service worker / settings | **DISABLED** | Optional | `VISTA_PUSH_BACKEND_VERIFIED=false` |
