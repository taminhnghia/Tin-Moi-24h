# VISTA24 V4.0 — Legal, Attribution & Policy Readiness

## Platform Positioning
- **Brand**: VISTA24 (`https://vista24.asia/`)
- **Positioning**: AI Information & Intelligence Platform (*"Hiểu thế giới. Nắm cơ hội."* / *"Understand the World. Seize the Opportunity."*)
- **Non-Press Disclosure**: VISTA24 is **not** a licensed press agency or news publisher. Public metadata, UI notices, and Schema.org structured data identify VISTA24 as an `Organization` + `WebApplication`, never a `NewsMediaOrganization`.

## In-App Transparency & User Controls (`VistaPoliciesView`)
Users can access the dedicated **Policies & Privacy** view from the application footer with six tabs:
1. **Privacy**: Explains local storage usage (`tm24_*`), optional account sync, and provides a local consent toggle.
2. **Terms**: Clarifies informational-only usage, non-investment/non-legal advice scope, and third-party publisher ownership.
3. **Attribution**: Distinguishes original publisher sources, AI-generated summaries, editorial curation, and demonstration data; never bypasses publisher paywalls.
4. **AI Disclosure**: States how AI briefs, Q&A, and comparisons are generated, including uncertainty labeling via Trust Lens (`verifiedFacts`, `reportedClaims`, `insufficientEvidence`).
5. **Complaints & Corrections**: Real intake form wired to `POST /api/vista/corrections` (validated server-side and manageable by editors/administrators via `PATCH /api/vista/corrections/:id`).
6. **Your Data & Deletion**: Offers one-click JSON export of local data, local browser data wipe, and an authenticated deletion request flow (`POST /api/account/delete-request`).

## Honest Operational Notes
- **Account Deletion Automation**: `POST /api/account/delete-request` records a deletion request for authenticated users. Automatic deletion inside Firebase Authentication requires server IAM permissions on an upgraded project and manual/admin follow-up when IAM is not configured.
- **Commercial Readiness**: Billing (`VISTA_ENABLE_BILLING=false`), automated editorial publishing (`VISTA_ENABLE_AUTO_PUBLISH=false`), and scheduled push notifications (`VISTA_PUSH_BACKEND_VERIFIED=false`) remain disabled by default.
- **Legal Review Required**: The in-app Terms, Privacy, and Attribution texts are operational disclosures and should be reviewed by qualified legal counsel before enabling commercial subscriptions or processing regulated personal data at scale.
