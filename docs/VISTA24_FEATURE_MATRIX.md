# VISTA24 — Feature Matrix (`6.0.0-rc.2`)

Consolidated feature matrix covering all **V5.6 Production Finalization** requirements plus **V5.7–V6.0 Foundation**.

| Capability | Workspace / Route | Status | Safety Gate / Dependency |
| --- | --- | --- | --- |
| Bilingual News Portal (VI default / EN) | `/` | **LIVE** | Public attributed RSS feeds |
| Reader UX (Search, Bookmarks, History, Dark mode, PWA) | `/` | **LIVE** | `tm24_*` localStorage + Firestore sync |
| Original Content Studio | `/original`, `/api/content-studio` | **LIVE** | Auto-publish OFF |
| Newsroom 360 + 11 Bilingual Content Templates | Admin CMS → Operations | **LIVE** | Minimum citations & human approval enforced |
| VISTA Pulse, Business Radar (16 industries), Trust & Compare | `/intelligence` | **LIVE** | Public attributed RSS |
| Market Intelligence Catalog (6 slots) | `/intelligence` | **CATALOG ONLY** | Values `null` until licensed feed |
| AI Gateway (Gemini → Groq → OpenRouter) | `/api/ai/*`, `/api/vista/impact` | **GATED** | Honest `503 NO_PROVIDER` if unset |
| Technical SEO (`ads.txt`, `robots.txt`, Sitemaps, RSS, GSC meta) | Root & `/api/seo/*` | **LIVE** | Submit sitemaps in GSC |
| Newsletter Double Opt-In, Unsub, Preferences & Suppression | `/api/vista/newsletter/*` | **PARTIAL** | Dispatch returns `503` until Resend/SMTP DNS verified |
| Social Distribution + SOCIVI Webhook | Admin CMS → Operations | **READY (UNCONF)** | Returns `503` until tokens set; human approval required |
| AdSense (8 placements) & Consent Mode v2 | `/admin`, `/ads.txt` | **LIVE (CONFIG)** | Preserves `ca-pub-3643806559525282`; real Slot IDs + CMP required |
| Media Kit & Advertiser Portal (11 slots) | `/media-kit`, `/advertiser` | **LIVE** | Tenant-isolated; quote-only unapproved pricing |
| Commercial Hub & VAT Invoice Drafts | Admin CMS → Commercial | **LIVE** | Billing OFF |
| Optional PayOS Adapter (Vietnam VietQR) + Sandbox Webhook/Audit | `/api/ops/payments/payos/*` | **DISABLED** | `VISTA_ENABLE_BILLING=false`; HMAC, amount check, idempotency & redirect rejection verified |
| Membership Plans (Free/Plus/Pro/Business) | `/developers` | **PREVIEW ONLY** | `billingActive: false`; paid prices `null` |
| Developer Portal & B2B Data API v1 | `/developers`, `/api/v1/*` | **LIVE** | SHA-256 `v24_*` keys; `metadata-attribution-only` |
| CRM (tenant-isolated) & Finance Ledger | Admin CMS → Operations | **LIVE** | Explicit field pick; prod fail-closed without durable store |
| 9 Internal AI Agents | Admin CMS → Operations | **GATED** | Approval gate + daily caps |
| Automation Engine (10 workflows, Backoff, DLQ, Retry, Pause All) | Admin CMS → Operations | **HARDENED** | Redis recommended for serverless |
| **Owner Setup Wizard (21 providers, P0–P2)** | Admin CMS → Operations → Setup Wizard | **LIVE** | Search, 6-status counts, `lastSuccessAt`, live **Test Connection**, zero secrets |
| Durable State Coordinator + Admin SDK Readiness | `/api/ops/persistence/report` | **LIVE** | 10 domains; opt-in `roles/datastore.user` readiness |
| Firestore Rules Suite (18 vectors + ESLint) | `firestore.rules`, `scripts/verify-firestore-rules.ts` | **VERIFIED STATICALLY** | `25/25` invariants, `0` ESLint errors; Java emulator ready for JDK 11+ |
| API Security Headers & Workbox `NetworkOnly` | `server/apiApp.ts`, `vite.config.ts` | **LIVE** | `X-Request-Id`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies` |
| Security Center & Non-Destructive Backup Export | `/api/ops/security`, `/api/ops/export` | **LIVE** | Schema `vista24-ops-v6.0` |
| ASEAN Expansion Readiness | `/api/vista/master-data` | **VN ACTIVE ONLY** | `SG/TH/ID/MY/PH` `planned_disabled` |
| Background Web Push | Service worker | **DISABLED** | `VISTA_PUSH_BACKEND_VERIFIED=false` |
