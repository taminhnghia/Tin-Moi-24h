# VISTA24 Final Feature Acceptance Matrix (`6.0.0-rc.2`)

- **Baseline commit cited:** `fb177c98f551ed8509800b82f88a3fa5ab0445bb` (`6.0.0-rc.1`)
- **Consolidated Release Candidate:** **`6.0.0-rc.2`** (not promoted to stable `6.0.0` until external owner gates pass)
- **Honesty policy:** No fabricated metrics, prices, Slot IDs, revenue, users, or mock production verification.

| Feature / Workspace | Route / Surface | Implementation Status | Automated Test Coverage | External Gate Required? |
|---|---|---|---|---|
| Public Homepage & Breaking News | `/` | Implemented | E2E + Unit + HTTP `200` | None (Core Launch A) |
| News Categories (12) | `/chuyen-muc/:slug` | Implemented | SSR + Sitemap + Unit | None (Core Launch A) |
| Article Detail & Reader | `/tin/:slug--:id` | Implemented | SSR + Unit | None (Core Launch A) |
| Search & Command Palette | Global (`Ctrl+K`) | Implemented | E2E (`Ctrl+K`, `Escape`) | None (Core Launch A) |
| Trending & VISTA Pulse | `/intelligence` | Implemented | E2E + Integration | None (Core Launch A) |
| VISTA Daily & Briefings | Modal / Module | Implemented | Unit | AI key optional (falls back honestly to `503`) |
| VISTA Business & 16-Industry Radar | `/intelligence` | Implemented | Integration (`16` industries) | None |
| VISTA Market Catalog | `/api/market-intelligence/catalog` | Implemented (`value: null` honest slots) | Integration | Licensed market feed optional (P2) |
| VISTA Research Workspace | Module | Implemented | Unit | Optional AI key |
| VISTA AI Gateway | `/api/ai/*` | Implemented (fail-honest `503 NO_PROVIDER`) | Integration | `GEMINI_API_KEY` (P0/P1) |
| Original Content Studio & 11 Templates | `/original`, `/api/ops/newsroom/templates` | Implemented (human-approval locked) | Integration + Unit | None |
| Newsletter (Double Opt-in / Unsub / Erase) | Card + `/api/newsletter/*` | Implemented (dispatch disabled `503`) | Integration | Resend/SMTP + verified DNS (P1) |
| Account Center & Preferences | Auth modal / Library | Implemented (Google X509 JWT + Firestore) | Integration + Rules suite | Firebase Auth authorized domains |
| Media Kit | `/media-kit` | Implemented (unpriced packages until approved) | E2E + Integration | None |
| Advertiser Portal (Tenant-Isolated) | `/advertiser` | Implemented (10-stage lifecycle) | Integration + Rules suite | Review `firestore.rules` |
| Developer Portal & Data API v1 | `/developers`, `/api/v1/*` | Implemented (`metadata-attribution-only`) | Integration | Upstash Redis for distributed quotas |
| Membership Plans (4 Tiers) | `/developers`, `/api/membership/plans` | Implemented (`billingActive: false`, prices `null`) | Integration | Owner pricing & legal approval |
| Operations Suite (CRM, Finance, Agents) | `/admin` → Operations | Implemented (explicit field pick, actual/forecast/est.) | Integration + Unit | Durable Redis / Firestore review |
| Automation Engine & DLQ | `/api/ops/automation/*` | Implemented (backoff, DLQ retry, `pause-all`) | Integration + Unit | Auto-publish locked OFF |
| Integration Hub (21 Providers) | `/admin` → Operations → Integrations | Implemented (`P0/P1/P2`, zero secret leaks) | Integration + Unit | Owner credentials session |
| One-Time Owner Setup Wizard (21) | `/admin` → Operations → Setup Wizard | Implemented (search, status counts, live test) | Unit + Typecheck | Owner setup session |
| Optional PayOS Vietnam Adapter | `/api/ops/payments/payos/*` | Implemented (HMAC-SHA256, amount check, idempotency, redirect reject, audit trail) | Unit + Integration + HTTP `400` | `VISTA_ENABLE_BILLING=false` (locked OFF) |
| AdSense & `ads.txt` (`ca-pub-3643806559525282`) | `/ads.txt`, 8 placements | Implemented (consent-gated, Preview-blocked) | Integration + E2E + HTTP `200` | Google approval, real Slot IDs, CMP |
| SEO Endpoints & PWA | `/robots.txt`, `/sitemap*.xml`, `/rss.xml`, SW | Implemented (`NetworkOnly` API bypass) | E2E + HTTP `200` | GSC sitemap submission |
