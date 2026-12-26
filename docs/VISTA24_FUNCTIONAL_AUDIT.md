# VISTA24 Functional Audit (`6.0.0-rc.2`)

Audit of all public, authenticated, and administrative routes, forms, workflows, and defects resolved in **`6.0.0-rc.2`**.

---

## 1. Audited Route & Workspace Inventory

- **Public reading routes:** `/`, `/chuyen-muc/:slug` (12 categories), `/tin/:slug--:id`, `/bai-viet/:slug`, `/original`, `/intelligence`, `/media-kit`, `/chinh-sach`, `/policies`.
- **Authenticated / business workspaces:** `/advertiser` (tenant-isolated), `/developers` (SHA-256 hashed API keys), `/admin` (CMS, Monetization, Operations Suite, Setup Wizard).
- **SEO & system routes:** `/api/health`, `/api/ready`, `/api/vista/master-data`, `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-categories.xml`, `/sitemap-articles.xml`, `/sitemap-original.xml`, `/sitemap-news.xml`, `/rss.xml`.
- **PayOS & persistence routes (new in `6.0.0-rc.2`):** `/api/ops/payments/payos/status`, `/api/ops/payments/payos/audit`, `/api/ops/payments/payos/webhook`, `/api/ops/payments/payos/sandbox-verify`, `/api/ops/persistence/report`.

---

## 2. Defects Fixed in `6.0.0-rc.2`

| Area | Issue Observed | Fix Applied |
|---|---|---|
| PayOS Webhook Readiness | Adapter lacked server-side amount check, idempotent replay dedup, redirect-proof rejection, and audit trail. | Expanded `server/vistaPayos.ts` with `reconcilePayosWebhook`, `rejectRedirectOnlyPaymentProof`, `listPayosTransactionAudit`, and wired routes into `server/apiApp.ts`. |
| API Security Headers | Missing `Permissions-Policy` and `X-Permitted-Cross-Domain-Policies` on API responses. | Added both headers in `server/apiApp.ts` (preserving iframe & auth popup compatibility). |
| Sandbox Key Hygiene | Initial draft used a literal fallback key string for sandbox verify. | Removed literal secret; `sandbox-verify` accepts caller-supplied ephemeral key or server `PAYOS_CHECKSUM_KEY`. |
| Audit Log Type Safety | New sandbox route used wrong property names on `appendServerAuditLog`. | Fixed to exact `ServerAuditEntry` shape (`event`, `outcome`, `actorUid`, `actorRole`, `route`, `method`, `ip`, `detail`). |
| Firestore Rules Coverage | `firestore.rules.test.ts` covered 12 vectors without commercial/tenant/anonymous/audit vectors. | Expanded to **18 vectors** and created executable `scripts/verify-firestore-rules.ts` (`npm run test:rules`) + CI step. |
| Setup Wizard Usability | 21-provider wizard lacked search, status counters, and explicit `lastSuccessAt` display. | Upgraded `src/components/OwnerSetupWizard.tsx` with search input, 6-status counters, and `lastSuccessAt` readout. |
| Durable Store Metadata | State coordinator lacked explicit opt-in Admin SDK readiness & cold-start round-trip verifier. | Added `getFirebaseAdminReadiness()` and `verifyColdStartRoundTrip()` to `server/vistaStateStore.ts`. |

---

## 3. Remaining Known Limitations (Honest Disclosure)

- **Live Java Firestore Emulator:** Java (`JDK`) is not installed in this container (`java: not found`). Static invariant verification (`npm run test:rules`) and `npx eslint firestore.rules` pass cleanly; run `npm run test:rules:emulator` on any machine/CI with Java.
- **Slow Upstream RSS Feeds on Cold Requests:** Measured `/rss.xml` (`13.08s`) and `/sitemap-news.xml` (`23.73s`) during uncached upstream fetches inside this container. Connecting Upstash Redis REST in production will stabilize response latency.
- **External Integrations Unverified:** Vercel Preview/Production deployment (no `.git` directory in container), Upstash Redis REST, server AI keys, Resend/SMTP DNS verification, AdSense domain approval/real Slot IDs/CMP, GA4, Sentry, social APIs, and licensed market data feeds.
- **Safety Locks Intentionally OFF:** `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_PUSH_BACKEND_VERIFIED=false`.
