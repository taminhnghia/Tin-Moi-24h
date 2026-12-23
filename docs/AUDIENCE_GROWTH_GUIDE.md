# VISTA24 V4.7 — Audience Growth Guide

## Personalization & Reading Experience
- Readers customize categories, sources, and keywords via **My Feed**, **My Day**, and **Research Workspace** (stored in backward-compatible `tm24_*` keys and optionally synced via owner-isolated `/readerPreferences/{userId}` Firestore rules).

## Newsletter V2 (5 Editions)
- `daily_morning` — Daily Morning Brief (07:00)
- `evening_digest` — Evening Digest (19:00)
- `weekly_business_radar` — Weekly Business Radar
- `weekly_tech_review` — Weekly Technology Review
- `topic_specific` — Topic-Specific Alerts

Explicit consent is mandatory. Subscriptions enter `pending_confirmation` state. Unsubscribe (`/api/vista/newsletter/unsubscribe`) and data erasure (`/api/vista/newsletter/deletion-request`) add hashed email entries to the suppression list.

## Operational Status
- **Email Delivery Provider**: Disabled until `RESEND_API_KEY` or `SMTP_HOST` + `SMTP_USER` are configured.
- **Background Web Push**: Disabled (`VISTA_PUSH_BACKEND_VERIFIED=false`).
