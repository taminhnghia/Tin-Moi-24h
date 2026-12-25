# VISTA24 Commercial Master Data (V5.5)

**Single Source of Truth:** `server/vistaMasterData.ts`, `src/lib/commercial.ts`, `server/vistaCommercial.ts`, `server/vistaOperations.ts`

## 1. Advertising Inventory (11 Slots / Formats)
Managed in Commercial Hub & Advertiser Portal with live date-overlap conflict prevention (`409` on overlapping confirmed bookings):
- Banner placements (8 AdSense/Direct slots preserving `ca-pub-3643806559525282`)
- Sponsored articles (mandatory disclosure label)
- Newsletter sponsorships
- Category & Homepage sponsorships
- Native & custom commercial packages

## 2. Membership Tiers (4 Configurable Plans — `billingActive: false`)

| Plan | Price Status | Daily AI Quota | API Requests / Day |
|---|---|---|---|
| VISTA Free | `0₫` (approved) | 10 | 0 |
| VISTA Plus | Contact for Quote (`null`) | 60 | 0 |
| VISTA Pro | Contact for Quote (`null`) | 250 | 500 |
| VISTA Business | Contact for Quote (`null`) | 1,000 | 5,000 |

## 3. 16 Business Radar Industries & 5 Regions
`fmcg`, `retail`, `ecommerce`, `banking`, `finance`, `real_estate`, `technology`, `ai`, `logistics`, `manufacturing`, `agriculture`, `coffee`, `education`, `healthcare`, `tourism`, `energy` across `vietnam_north`, `vietnam_central`, `vietnam_south`, `asia_pacific`, and `americas_eu`.

## 4. Finance Ledger Categories (Actual / Forecast / Estimated)
- **Revenue:** `direct_ads`, `adsense`, `membership`, `sponsored_content`, `b2b_data`
- **Expenses:** `hosting`, `ai_provider`, `email`, `data_licensing`, `operations`
- All records explicitly carry `certainty: 'actual' | 'forecast' | 'estimated'`.
