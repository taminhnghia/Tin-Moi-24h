# VISTA24 Final Feature Matrix (`6.0.0-rc.5`)

Status legend:
- **READY (Verified Locally):** Implemented and verified by automated tests, build, TypeScript, and local probes/E2E.
- **READY (Awaiting External Credentials):** Code, guards, and adapters complete; safely returns `503`/dry-run/`DISABLED` until owner provides credentials.
- **BLOCKED (Owner-Run Environment):** Cannot be executed inside this container (requires Git push, JDK 21 CI, or live Vercel Preview URL).

| Area | Feature / Module | Status | Notes |
| :--- | :--- | :--- | :--- |
| Core Reader | Bilingual VI/EN newsfeed, search, dark mode, bookmarks, reading history, daily utilities | **READY (Verified Locally)** | Real Open-Meteo, FX, VN-Index, Gold, Crypto feeds with timestamps |
| Auth & RBAC | Firebase Auth, X509 JWT verifier, 11-role newsroom hierarchy + aliases | **READY (Verified Locally)** | Strict RBAC enforced on API & Firestore rules |
| Content Studio | Draft/review/approve/publish workflow, AI risk assessment, citations | **READY (Verified Locally)** | Human approval required on sensitive/uncited AI drafts |
| Master Data | Consolidated registry (`GET /api/vista/master-data`) | **READY (Verified Locally)** | 12 categories, 16 industries, 5 regions, 10 social channels |
| Go-Live Control Center | Unified P0–P3 dashboard (`GET /api/ops/go-live`, `OwnerSetupWizard`) | **READY (Verified Locally)** | 24 providers, dependencies, safety locks, `$0`/mo budget cap, backup export, audit slice |
| Cost Controls | Daily/monthly AI request caps & `$0` default USD budget guard | **READY (Verified Locally)** | `autoSwitchToPaid: false`; alerts at `80%` |
| Bilingual Ops UI | Localized Vietnamese/English across Ops Suite & Go-Live Control Center | **READY (Verified Locally)** | Dynamic `24` provider count labels |
| Ecosystem Contracts | SOCIVI & TIM Tech Hub (`server/vistaEcosystem.ts`) | **READY (Awaiting External Credentials)** | HMAC-SHA256 timing-safe webhook (`503` unconfigured, `401` bad sig), dry-run outbound mode |
| Commercial & Billing | Packages, inquiries, coupons, manual refund ledger | **READY (Awaiting External Credentials)** | `VISTA_ENABLE_BILLING=false` by default; PayOS/Stripe/VNPay/MoMo disabled |
| Advertising | `public/ads.txt` (`ca-pub-3643806559525282`), consent-gated slots | **READY (Awaiting External Credentials)** | Real Ad Unit Slot IDs & CMP verification needed for live ads |
| Email / Newsletter | Double opt-in, unsubscribe, deletion, Resend/SMTP adapters | **READY (Awaiting External Credentials)** | `NEWSLETTER_SENDER_VERIFIED=false`; returns `503` until DNS verified |
| Persistence | Client Firestore durable DB + composite `firestore.indexes.json` + Upstash Redis REST adapter | **READY (Awaiting External Credentials)** | Set Upstash env vars for durable serverless rate limits/locks |
| Security Headers | API & Vercel static headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `X-Permitted-Cross-Domain-Policies`) | **READY (Verified Locally)** | Added missing static headers to `vercel.json` in RC.5 |
| Demo Mode Safety | Non-prod `X-Robots-Tag: noindex, nofollow`, admin-only fixtures/reset | **READY (Verified Locally)** | `VISTA_DEMO_MODE=false` by default; reset returns `403` in production |
| CI Emulator & Live Vercel | JDK 21 Firestore Emulator test (`tests/firestore.emulator.test.ts`), GitHub Actions, live Vercel Preview E2E | **BLOCKED (Owner-Run Environment)** | Cross-user `/users` isolation vector added in RC.5; push to GitHub to run |
