# VISTA24 Production Readiness — `6.0.0-rc.4`

- **Version:** `6.0.0-rc.4` (Final Release Hardening — NOT promoted to stable `6.0.0`)
- **Production Domain:** `https://vista24.asia/`
- **Repository:** `https://github.com/taminhnghia/Tin-Moi-24h.git`
- **Overall Classification:** **CODE-COMPLETE RELEASE CANDIDATE (External Services, GitHub CI & Vercel Deploy Pending Owner Action)**

## Verified RC4 Hardening Improvements
1. **Consolidated Master Data (`server/vistaMasterData.ts`):** Unified categories (12), industries (16), regions (5), reliability tiers (4), rights profiles (5), languages (2), roles (13), ad formats (6), payment statuses (7), 10-step editorial workflow, notification templates (6), and social/ecosystem channels (10) via `GET /api/vista/master-data`.
2. **11-Role Newsroom Hierarchy (`server/vistaAuth.ts`):** Server-enforced hierarchy spanning `reader` through `editor_in_chief`, `administrator`, and `super_admin` with backward compatibility for legacy role aliases.
3. **AI Editorial Risk Oversight (`server/vistaContentStudio.ts`):** Automatic sensitive-topic and uncited AI-draft risk flagging requiring human approval; never asserts AI risk scores prove factual accuracy.
4. **Commercial Coupons & Refund Ledger (`server/vistaCommercial.ts`):** RBAC-gated coupon validation and manual refund workflow respecting `VISTA_ENABLE_BILLING=false` and durable write guards.
5. **Social Ecosystem Parity (`server/vistaAutomation.ts`, `server/vistaOperations.ts`):** Added optional YouTube, TikTok, and TIM Tech Hub adapters (24 total providers in Owner Setup Wizard), returning honest `503 NOT_CONFIGURED` until owner credentials are supplied.
6. **Demo Isolation & Search Engine Guard (`server/vistaDemoMode.ts`, `server/apiApp.ts`, `server.ts`):** Demo mode emits `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow">`, and blocks `/api/ops/demo-mode/fixtures` and `/api/ops/demo-mode/reset` with HTTP `403` whenever `NODE_ENV=production` or `VISTA_DEMO_MODE !== 'true'`.
7. **Composite Firestore Indexes (`firestore.indexes.json`):** Created index definitions matching actual composite queries in `src/` (`articles`, `comments`, `payouts`).
8. **Bug Fixes Confirmed by Automated Tests:**
   - Removed erroneous `unref()` on awaited workflow retry backoff timer (`server/vistaAutomation.ts`) that caused premature event-loop exit on retry.
   - Added `flex-wrap` to footer rows (`src/App.tsx`), resolving a real `111px` horizontal overflow on tablet (`768×1024`) viewports verified by Playwright.

## Safety Locks (Verified OFF)
- `VISTA_DEMO_MODE=false`
- `VISTA_ENABLE_AUTO_PUBLISH=false`
- `VISTA_ENABLE_BILLING=false`
- `VISTA_PUSH_BACKEND_VERIFIED=false`

## Remaining Honest Blockers Before Stable `6.0.0`
- Container has no `.git` directory → push `6.0.0-rc.4` to GitHub to run CI (`verify`, `firestore-rules-emulator`, `e2e`) and deploy Vercel Preview/Production.
- Container has no Java JDK → runtime `@firebase/rules-unit-testing` suite runs in GitHub Actions `firestore-rules-emulator` job.
- External live credentials (Upstash Redis REST, Resend/SMTP + DNS verification, AdSense Unit Slot IDs, PayOS merchant keys if billing is approved, YouTube/TikTok/SOCIVI/TIM Tech Hub credentials, Sentry DSN) require one-time owner setup.
- 3 moderate build/dev-tooling advisories (`glob`, `minimatch`); 0 high / 0 critical.
