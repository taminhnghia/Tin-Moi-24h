# VISTA24 Data Governance (V5.0.0-rc.1)

## 1. Data Honesty & Attribution

- External RSS articles retain original publisher name, canonical URL, and publication timestamp.
- Synthetic/placeholder values are prohibited:
  - Debate counters start at `0 / 0`.
  - Unconnected market indicators return `value: null`.
  - Unapproved membership pricing returns `monthlyPriceVnd: null`.
  - Unverified audience metrics are labeled `PENDING_GA4_VERIFICATION` / `PER_INSTANCE_PRELIMINARY`.

## 2. Subscriber Privacy & Consent

- Newsletter subscriptions require explicit opt-in consent.
- Double opt-in confirmation, unsubscribe suppression, bounce suppression, and deletion-request workflows are enforced server-side.
- Cookie/ad consent defaults to blocked when unset or rejected; Google AdSense loads only after explicit consent where required.
- Subscriber lists and analytics summaries are protected by admin role checks.

## 3. Retention & Tenant Isolation

- Periodic retention cleanup removes expired temporary/analytics entries (`POST /api/vista/persistence/cleanup` and 6-hour scheduled sweep).
- Advertiser profiles, campaigns, invoices, and developer API keys enforce strict `ownerUid` tenant isolation.
- Raw B2B API keys are returned **once** at creation and stored exclusively as SHA-256 hashes.

## 4. Database Governance

- Firestore database ID: `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`.
- `firestore.rules` is linted and deployed, covering tenant-isolated commercial collections. **Owner review is recommended before broad production traffic.**
