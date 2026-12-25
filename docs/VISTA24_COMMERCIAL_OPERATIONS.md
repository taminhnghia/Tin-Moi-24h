# VISTA24 Commercial Operations (`6.0.0-rc.1`)

Blueprint for sustainable, transparent, policy-compliant revenue operations without fabricated metrics or premature live billing.

> **Current billing state:** `VISTA_ENABLE_BILLING=false` across all environments. Paid membership prices are `null` (`priceApproved: false`) and online checkout endpoints return `503` until formal owner/legal/tax approval.

---

## 1. Seven Revenue Channels

1. **Programmatic Display Advertising (Google AdSense):** Consent-gated across 8 placements (`ca-pub-3643806559525282`). Revenue reports stay unavailable until real OAuth credentials or manual actual ledger entries are provided.
2. **Direct Display Sponsorships:** Fixed-price, CPM, or sponsorship bookings managed through the Commercial Hub and Advertiser Portal.
3. **Branded / Sponsored Content (`sponsored_article`, `native_card`):** Editorial-reviewed stories with mandatory transparent disclosure labels.
4. **Newsletter Sponsorships (`newsletter_sponsorship`):** Exclusive sponsorships across the 5 VISTA Daily editions (live only after verified Resend/SMTP domain setup).
5. **Membership Plans (4 Tiers):** `free` (`0 VND`), `plus`, `pro`, `business` (pricing `null` until approved).
6. **B2B Data API v1:** Metadata-attribution-only licensed feeds with scoped API keys and quotas.
7. **Affiliate / Partner Campaigns:** Tracked partner records inside Commercial Hub with clear disclosure requirements.

---

## 2. Advertising Inventory (11 Slots) & AdSense Placements (8)

Defined in `src/lib/commercial.ts` (`INVENTORY_CATALOG`) and `src/lib/monetization.ts` (`DEFAULT_AD_PLACEMENTS`):

| Slot ID | Format | AdSense Placement? | Sponsor Label Required |
|---|---|:---:|:---:|
| `homepage_top` | 728×90 / Responsive | Yes (enabled) | Yes |
| `homepage_infeed` | Fluid Native Card | Yes (enabled) | Yes |
| `desktop_sidebar` | 300×250 / 300×600 | Yes (enabled) | Yes |
| `category_infeed` | Fluid Native | Yes (enabled) | Yes |
| `article_incontent` | Fluid In-Article | Yes (enabled) | Yes |
| `article_bottom` | Responsive Horizontal | Yes (enabled) | Yes |
| `footer_banner` | 728×90 / Responsive | Yes (enabled) | Yes |
| `mobile_responsive` | 320×100 / Responsive | Yes (default off) | Yes |
| `newsletter_sponsorship` | Newsletter edition block | No (direct) | Yes |
| `sponsored_article` | Branded feature | No (direct) | Yes |
| `native_card` | Native feed card | No (direct) | Yes |

**AdSense safeguards:**
- Publisher ID preserved: `ca-pub-3643806559525282` (`ads.txt`: `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`).
- Script loads **only once** and **only after consent** on approved production hosts (`vista24.asia`, `www.vista24.asia`).
- Admin CMS previews **never** trigger real ad requests.
- Real Ad Unit Slot IDs are configured independently (no fake Slot IDs).

---

## 3. Campaign Lifecycle & Advertiser Portal

Self-service advertisers (`role: advertiser`) access only their own tenant-isolated records. Staff (`commercial_manager`, `administrator`, `super_admin`) manage reviews, inventory conflict checks (`datesOverlap`), and invoicing.

**10-Stage Lifecycle (`CAMPAIGN_LIFECYCLE`):**  
`draft` → `submitted` → `under_review` → `approved` → `awaiting_payment` → `scheduled` → `active` → `completed` → `reported` → `archived`.

**Starter Packages (Unpriced until approved):**
- `pkg-brand-banner` — Brand Display Package (`homepage_top`, `desktop_sidebar`, `footer_banner`)
- `pkg-sponsored-story` — Sponsored Article Package (`sponsored_article`, `native_card`)
- `pkg-newsletter-sponsor` — VISTA Daily Newsletter Sponsorship (`newsletter_sponsorship`)

---

## 4. Finance Ledger Separation (Actual vs Forecast vs Estimated)

`server/vistaOperations.ts` strictly separates every ledger entry into:
- `actual` — verified collected revenue or paid expenses
- `forecast` — projected pipeline or planned spend
- `estimated` — unverified estimates

In production (`NODE_ENV=production`), critical financial writes fail closed (`503`) if durable server storage is absent unless explicitly flagged as `draft_pending_sync` awaiting authoritative client Firestore sync.

---

## 5. Optional Vietnam PayOS Adapter (`server/vistaPayos.ts`)

- Zero-dependency VietQR / bank-transfer adapter ready for future Vietnamese commercial activation.
- Uses canonical sorted-key HMAC-SHA256 signing and `crypto.timingSafeEqual` webhook verification.
- Checkout guard returns `503` while `VISTA_ENABLE_BILLING !== 'true'`.
- Status endpoint `GET /api/ops/payments/payos/status` exposes only non-secret readiness flags.
- Before activating live billing, complete business entity registration, Vietnamese e-invoicing/VAT compliance (`defaultTaxRatePct: 8`), refund terms, and owner approval.
