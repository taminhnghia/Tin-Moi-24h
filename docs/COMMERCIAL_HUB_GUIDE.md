# VISTA Commercial Hub Guide (V4.8.0)

The **VISTA Commercial Hub** (`Admin CMS → Commercial Hub`) centralizes direct advertising sales, inventory booking, agency partnerships, advertiser verification, affiliates, and VAT draft invoicing alongside the existing Google AdSense **Monetization Center**.

## Modules
- **Overview**: Displays real financials strictly separated into *Contracted*, *Invoiced*, *Collected*, and *Draft Invoices* (default currency `VND`), live ecosystem counts, and **Persistence Health** (live Redis `PING` + Firestore REST probe + manual retention cleanup).
- **Packages**: Manage advertising formats and pricing models (`fixed_price`, `cpm`, `cpc`, `sponsorship`). Packages default to `priceApproved: false` and `priceVnd: null` ("Liên hệ báo giá") so unapproved rates are never displayed publicly.
- **Inventory & Bookings**: Covers 11 advertising placements (8 existing web slots + `newsletter_sponsorship`, `sponsored_article`, `native_card`) with live overlap/conflict checking against `maxConcurrentBookings`.
- **Advertisers**: Review and verify/reject advertiser business profiles submitted via `/advertiser`.
- **Agencies**: Maintain agency profiles, tax codes, contacts, and commission percentages.
- **Campaigns (10-Stage Lifecycle)**: Advance campaigns strictly along valid transitions: `draft → submitted → under_review → approved → awaiting_payment → scheduled → active → completed → reported → archived`. Transitioning to `approved`, `scheduled`, or `active` atomically reserves an inventory booking and rejects overlaps (`HTTP 409`).
- **Affiliates**: Track affiliate partners with explicit reader disclosure strings. Verified conversions and revenue start at `0` until backed by verified external reports.
- **Invoices**: Calculate VND/USD subtotals and configurable VAT automatically. In production without durable persistence, `assertFinancialWriteAllowed()` blocks silent RAM fallback (`HTTP 503`) unless explicitly saved as a `draft_pending_sync`. Automated online payments remain **disabled**.
- **Inquiries**: Review campaign quote requests submitted on `/media-kit`.
- **Settings**: Configure default currency (`VND` / `USD`), default VAT %, company legal name, and partner support email.

## Security & RBAC
- View endpoints require `analyst`, `support`, `commercial_manager`, `administrator`, or `super_admin`.
- Mutating endpoints require `commercial_manager`, `administrator`, or `super_admin`.
- Every settings update, campaign lifecycle transition, and cleanup action records an entry in the server audit log.
