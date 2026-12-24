# VISTA24 Commercial Architecture (V5.0.0-rc.1)

**Modules:** `server/vistaCommercial.ts`, `server/vistaMonetization.ts`, `server/vistaMasterData.ts`, `server/vistaDataApi.ts`  
**UI Surfaces:** `CommercialHubView.tsx` (Admin CMS), `MediaKitView.tsx` (`/media-kit`), `AdvertiserPortalView.tsx` (`/advertiser`), `DeveloperPortalView.tsx` (`/developers`)

---

## 1. Revenue Pillars (Status)

| Pillar | Status | Safety Control |
|---|---|---|
| Google AdSense (`ca-pub-3643806559525282`) | Active config, 8 placements, `/ads.txt` verified | Emergency kill switch, consent gating, admin preview sends zero ad requests |
| Direct Advertising & Sponsorships | Live workflow (10-stage lifecycle, overlap 409 check, VAT invoice drafts) | Mandatory sponsored-content disclosure; automated payment collection OFF |
| Media Kit & Inquiries | Live (`/media-kit`, `/api/media-kit/inquiries`) | Audience stats marked unverified until GA4/BigQuery is connected |
| VISTA Membership (4 Tiers: Free / Plus / Pro / Business) | Catalog live (`/developers`, `/api/membership/plans`) | `billingActive: false`; paid tiers show "Liên hệ báo giá" (`monthlyPriceVnd: null`) |
| B2B Data API v1 | Live (`/api/v1/*`, `/api/developer/keys`) | Scoped SHA-256 keys, daily quotas, `X-Vista-License: metadata-attribution-only` |

---

## 2. Licensing & Redistribution Guard

- B2B Data API v1 serves **metadata, sector classifications, and direct publisher URLs only**.
- Full copyrighted article bodies from external RSS publishers are **never** redistributed via `/api/v1/*`.
- All responses attach `X-Vista-License: metadata-attribution-only`.

---

## 3. Billing Gate

Online payment processing remains disabled by default (`VISTA_ENABLE_BILLING=false`). Production financial writes cannot silently fall back to server memory (`assertFinancialWriteAllowed()`).
