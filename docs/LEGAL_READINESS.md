# VISTA24 V3.0 — Legal & Licensing Readiness

## Platform Positioning
- **VISTA24 is NOT a licensed press organization.**
- VISTA24 operates as an AI-assisted information aggregation, analysis, and research workspace tool that attributes every item to its original publisher and links directly to the source article.
- `index.html` JSON-LD uses `@type: "Organization"` and `@type: "WebApplication"` (removed legacy `NewsMediaOrganization` designation).

## Content Sourcing & Attribution
- All live news items come from public RSS feeds on allowlisted domains (`ALLOWED_RSS_HOSTS`) with headline and excerpt display only — no paywall bypasses.
- Source Registry (`/api/vista/sources`) records `accessType: "public_rss"`, `attributionRequired: true`, and `paywallBypass: false`.
- AI-generated analyses are explicitly labeled as AI summaries/analyses (`provenance: "ai_summary"`) with evidence level and uncertainty disclosures.

## Automated Publishing & Commercial Controls
- Automated editorial generation (`VISTA_FEATURE_AUTO_EDITORIAL`), auto-approve (`VISTA_FEATURE_AUTO_APPROVE`), and auto-publish (`VISTA_ENABLE_AUTO_PUBLISH`) default to **`false`**.
- Client-side 3-hour auto-approve toggle in `AdminCMS` defaults to **`false`**.
- Billing and paid subscriptions (`VISTA_ENABLE_BILLING`) remain disabled until commercial terms, tax invoicing, and payment compliance are complete.

## Required Legal Actions Before Commercial Launch
1. Execute written syndication/licensing agreements with target publishers prior to republishing full-text or commercializing RSS feeds.
2. Publish Terms of Service, Privacy Policy, and Copyright Takedown (DMCA-style) contact process on `https://vista24.asia/`.
3. Review Vietnam Decree 13/2023/ND-CP personal data protection obligations (consent banners, account deletion workflow, data residency/transfer notice).
4. Complete legal review before enabling automated editorial publishing or paid subscriptions.
