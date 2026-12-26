# VISTA24 Go-Live Checklist (`6.0.0-rc.2`)

Release gates are intentionally **decoupled (Gates A–F)** so optional commercial services never unnecessarily block a safe core public website launch.

---

## Gate A — Core Public Website Launch (`READY FOR PREVIEW`)
- [x] Version synced to **`6.0.0-rc.2`** across code, tests, UI, and docs.
- [x] `vite build` **PASS** · `tsc --noEmit` **0 errors** · `bun audit` **0 critical / 0 high / 3 moderate** (build/dev tooling only).
- [x] Automated verification: **63/63 runtime tests PASS** (`24` unit + `34` integration + `5` Playwright Chromium E2E), **25/25 Firestore rules invariants PASS** (18 vectors), `npx eslint firestore.rules` **0 errors**, **16/16 live HTTP probes PASS**.
- [x] Security headers verified live (`X-Request-Id`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`).
- [ ] Push repo to GitHub and deploy **Vercel Preview** (`bun install --frozen-lockfile`).
- [ ] Complete UAT Gate A checks and point `vista24.asia` to Production.

## Gate B — Authenticated Business Functionality
- [ ] **Review `firestore.rules`** thoroughly before broad public rollout.
- [ ] Add Preview & `vista24.asia` to Firebase Auth Authorized Domains.
- [ ] Configure **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) and pass **Test Connection** (`PING`).
- [ ] Confirm `GET /api/ops/persistence/report` reports Redis active.
- [ ] Optional: configure `GEMINI_API_KEY` and `SENTRY_DSN`.
- [ ] Run `npm run test:rules:emulator` on a machine/CI runner with Java JDK 11+.

## Gate C — Advertising Activation (Keep OFF on Preview)
- [ ] Confirm `https://vista24.asia/ads.txt` returns `200 text/plain` (`pub-3643806559525282`).
- [ ] Receive Google AdSense domain approval & configure certified CMP for EEA/UK users if applicable.
- [ ] Enter **real** Ad Unit Slot IDs in Admin CMS → Monetization (never fake IDs).

## Gate D — Newsletter & Social Activation
- [ ] Configure Resend/SMTP, verify SPF/DKIM/DMARC DNS, then flip `NEWSLETTER_SENDER_VERIFIED=true`.
- [ ] Configure optional social/SOCIVI tokens on Production only (human approval remains required).

## Gate E — Payment & Subscription Activation (LOCKED OFF)
- [ ] Register business/tax invoicing compliance, approve real VND plan pricing (`priceApproved: true`).
- [ ] Configure PayOS (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) or other gateway credentials.
- [ ] Pass sandbox webhook test (signature + amount check + idempotent replay + redirect rejection) before flipping `VISTA_ENABLE_BILLING=true`.

## Gate F — Automated Publishing Activation (LOCKED OFF)
- [ ] Keep `VISTA_ENABLE_AUTO_PUBLISH=false` and `VISTA_FEATURE_AUTO_APPROVE=false` until formal editorial/legal sign-off.
