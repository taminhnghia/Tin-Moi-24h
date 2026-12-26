# VISTA24 Production Readiness Report (`6.0.0-rc.2`)

- **Baseline commit cited:** `fb177c98f551ed8509800b82f88a3fa5ab0445bb` (`6.0.0-rc.1`)
- **Current release candidate:** **`6.0.0-rc.2`** (do **not** promote to stable `6.0.0` until Vercel Preview UAT & P0 external gates pass)
- **Production domain:** `https://vista24.asia/`
- **Deployment status:** Local preview server verified on port `3000`. **Vercel Preview not yet deployed** (container has no `.git` directory).

---

## Readiness by Gate

| Gate | Scope | Status | Blocker / Next Action |
|---|---|---|---|
| **A. Core Public Website** | `/`, categories, articles, Search, Pulse, Original, Media Kit, SEO, PWA | **READY FOR PREVIEW** | Push to GitHub → deploy Vercel Preview (`bun install --frozen-lockfile`) |
| **B. Authenticated Business** | Auth, Admin CMS, Operations Suite, Advertiser Portal, Developer Portal | **CODE READY — PENDING EXTERNAL SETUP** | Review `firestore.rules`, add Authorized Domains, configure Upstash Redis REST |
| **C. Advertising Activation** | AdSense (`ca-pub-3643806559525282`), `/ads.txt`, 8 placements | **PENDING GOOGLE APPROVAL** | Domain approval, real Slot IDs, certified CMP if applicable |
| **D. Newsletter & Social** | Double opt-in, unsubscribe, 5 social/webhook adapters | **DISABLED PENDING SETUP** | Resend/SMTP SPF/DKIM/DMARC DNS verification |
| **E. Payments & Subscriptions** | PayOS adapter + Stripe/VNPay/MoMo + 4 plans | **LOCKED OFF (`503`)** | Owner pricing, legal/tax approval, sandbox webhook verification |
| **F. Automated Publishing** | Auto-editorial / auto-approve / auto-publish | **LOCKED OFF (`false`)** | Formal editorial/legal sign-off |

---

## Key Verified Safeguards
- **63/63 runtime automated tests PASS** (`24` unit, `34` integration, `5` Playwright Chromium E2E).
- **25/25 Firestore rules invariants PASS** (18 adversarial vectors) + `npx eslint firestore.rules` **0 errors**.
- **16/16 live HTTP probes PASS** + live security headers (`X-Request-Id`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`).
- **`bun audit`:** **0 critical / 0 high / 3 moderate** transitive dev/build-tooling advisories.
