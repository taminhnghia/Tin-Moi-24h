# VISTA24 — Feature Matrix (`6.0.0-rc.1`)

| Capability | Workspace / Route | Status | Safety Gate / Dependency |
| --- | --- | --- | --- |
| Bilingual News Portal (VI default / EN) | `/` | **LIVE** | Public RSS feeds |
| Reader UX (Search, Bookmarks, History, Dark mode, PWA) | `/` | **LIVE** | `tm24_*` localStorage + Firestore sync |
| Original Content Studio | `/original`, `/api/content-studio` | **LIVE** | Auto-publish OFF |
| Newsroom 360 + 11 Bilingual Content Templates | Admin CMS → Operations | **LIVE** | Human approval enforced |
| VISTA Pulse, Business Radar (16 industries), Trust & Compare | `/intelligence` | **LIVE** | Public attributed RSS |
| Market Intelligence Catalog (6 slots) | `/intelligence` | **CATALOG ONLY** | Values `null` until licensed feed |
| AI Gateway (Gemini → Groq → OpenRouter) | `/api/ai/*`, `/api/vista/impact` | **GATED** | Honest `503 NO_PROVIDER` if unset |
| Technical SEO (`ads.txt`, `robots.txt`, Sitemaps, RSS, GSC meta) | Root & `/api/seo/*` | **LIVE** | Submit sitemaps in GSC |
| Newsletter Double Opt-In & Suppression | `/api/vista/newsletter/*` | **PARTIAL** | Dispatch returns `503` until Resend/SMTP set |
| Social Distribution + SOCIVI Webhook | Admin CMS → Operations | **READY (UNCONF)** | Returns `503` until tokens set |
| AdSense (8 slots) & Consent Mode v2 | `/admin`, `/ads.txt` | **LIVE (CONFIG)** | Real Slot IDs + CMP required |
| Media Kit & Advertiser Portal (11 slots) | `/media-kit`, `/advertiser` | **LIVE** | Tenant-isolated; quote-only unapproved pricing |
| Commercial Hub & VAT Invoice Drafts | Admin CMS → Commercial | **LIVE** | Billing OFF |
| Optional PayOS Adapter (Vietnam VietQR) | `/api/ops/payments/payos/status` | **DISABLED** | `VISTA_ENABLE_BILLING=false` |
| Membership Plans (Free/Plus/Pro/Business) | `/developers` | **PREVIEW ONLY** | `billingActive: false` |
| Developer Portal & B2B Data API v1 | `/developers`, `/api/v1/*` | **LIVE** | SHA-256 `v24_*` keys; attribution license header |
| CRM (tenant-isolated) & Finance Ledger | Admin CMS → Operations | **LIVE** | Prod fail-closed if no durable store |
| 9 Internal AI Agents | Admin CMS → Operations | **GATED** | Approval gate + daily caps |
| Automation Engine (10 workflows, DLQ, Retry, Pause All) | Admin CMS → Operations | **HARDENED** | Redis recommended for serverless |
| **Owner Setup Wizard (21 providers, P0–P2)** | Admin CMS → Operations → Setup Wizard | **LIVE** | Live **Test Connection**, zero secrets |
| Security Center & Non-Destructive Backup Export | `/api/ops/security`, `/api/ops/export` | **LIVE** | Schema `vista24-ops-v6.0` |
| ASEAN Expansion Readiness | `/api/vista/master-data` | **VN ACTIVE ONLY** | `SG/TH/ID/MY/PH` `planned_disabled` |
| Background Web Push | Service worker | **DISABLED** | `VISTA_PUSH_BACKEND_VERIFIED=false` |
