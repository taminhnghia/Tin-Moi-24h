# VISTA24 Release Roadmap

## V5.0.0-rc.1 (Current — Verified)
- Centralized Master Data (16 industries, 5 regions, 4 membership tiers, release flags).
- Intelligence Engine V5: Semantic Search, Trust & Compare, 16-Industry Radar Reports (48h / 7d / 30d), honest Market Intelligence catalog (`value: null`).
- B2B Data API v1 (`/api/v1/*`) & Developer Portal (`/developers`) with SHA-256 hashed copy-once keys, scopes, daily quotas, revocation, and metadata-only licensing headers.
- All 57 automated checks passing (19 unit, 33 integration, 5 Playwright E2E).

## V5.0.0 GA (Next — Owner / External Credentials)
- Configure Upstash Redis REST & server-side persistent store on Vercel so API keys, dedup, analytics, and financial records persist across instances.
- Verify custom domain `vista24.asia`, Firebase Auth proxy, real AdSense Slot IDs, and Google-certified CMP.
- Configure email provider + verified `vista24.asia` sender for newsletter delivery.
- Complete owner review of `firestore.rules`.

## V5.1 — Growth & Engagement Expansion
- Connect verified GA4 / Search Console reporting into Media Kit & Growth Dashboard.
- Expand topic/entity watchlists and personalized briefing digests backed by durable Firestore sync.
- Verify VAPID/FCM backend worker before enabling `VISTA_PUSH_BACKEND_VERIFIED=true`.

## V5.2 — Commercial & Licensed Data Expansion
- Connect licensed live market feeds (gold, FX, coffee futures, energy, VN-Index) to replace `value: null` placeholders.
- Move B2B API keys to durable Firestore/Redis with usage analytics and SLA tiers.
- Activate online billing (`VISTA_ENABLE_BILLING=true`) only after legal, tax, and payment-gateway sign-off.
