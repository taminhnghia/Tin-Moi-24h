# Advertiser Self-Service Portal Guide (V4.8.0)

The **Advertiser Self-Service Portal** (`/advertiser`) lets brands, SMEs, and agencies manage company verification, plan direct campaigns, check real inventory availability, monitor lifecycle progress, and view invoices.

## Workflow
1. **Sign In**: Authenticate with Firebase Auth. Unauthenticated requests receive `HTTP 401`.
2. **Company Profile & Verification**: Submit company legal name, business type, tax code, website, and contact information. Staff verify profiles inside `Admin CMS → Commercial Hub → Advertisers`.
3. **Create Campaign Request**: Pick an inventory placement, dates, pricing model, budget (`VND`), headline/creative URL (safe `https://` validated), target URL, and mandatory sponsorship disclosure label. Live availability checks flag full slots before submission.
4. **Submit for Approval**: Move campaigns from `draft` to `submitted`. Advertisers cannot self-approve, schedule, or activate campaigns (`HTTP 403`).
5. **Monitor & Export**: Track all 10 lifecycle stages and download formula-safe CSV reports.
6. **Invoices & Payments**: Inspect issued draft invoices and VAT breakdowns. Online card/VNPay/MoMo checkout remains disabled until verified payment credentials are configured.

## Tenant Isolation
- Every `/api/advertiser/*` endpoint scopes queries strictly by `ownerUid === authenticatedUser.uid`.
- Cross-tenant reads or mutations return `HTTP 403`.
- Firestore security rules enforce matching owner isolation on `advertiserProfiles`, `commercialCampaigns`, and `commercialInvoices`.
