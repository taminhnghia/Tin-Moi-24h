# VISTA24 V4.0 — API Reference

## Public Reading & Diagnostics
- `GET /api/health` — Full service health (`rss`, `cache`, `auth`, `aiGateway`, `storage`, `stale`, `lastGoodSnapshotAt`).
- `GET /api/vista/status` — Platform version, auth status, circuit breakers, AI Gateway status, feature flags, entitlements.
- `GET /api/vista/sources` — Source registry, licensing metadata, and live feed health.
- `GET /api/vista/events` — Live clustered Event Graph with entities and citation-backed edges.
- `GET /api/vista/ai-usage` — AI Gateway usage & provider configuration (`quotaScope: "per-instance"`).
- `GET /api/vista/corrections` — Public corrections/retractions runtime log.
- `POST /api/vista/corrections` — Submit a correction/complaint intake record.
- `GET /api/news/live` — Live aggregated Vietnamese RSS feed (SWR + circuit-breaker recovery).
- `GET /api/news/lifestyle` — Guides, relaxation, and humor feeds (outside main news menu).
- `GET /api/utilities/daily` — Live weather/AQI/FX/VN-Index/gold snapshot.
- `GET /api/news/image-proxy` — Allowlisted, DNS-verified newspaper image proxy.
- `POST /api/news/extract` — Allowlisted, DNS-verified article text extractor.
- `GET /sitemap.xml` · `GET /rss.xml` — Dynamic SEO & syndication feeds.

## AI Endpoints (Unified AI Gateway)
- `POST /api/ai/intelligence` — 3-layer story brief (`explainStory`, `whyItMatters`, `businessImpact`, `evidenceLevel`, `uncertaintyNote`).
- `POST /api/ai/ask-article` — Trust Lens Q&A (`answer`, `keyPoints`, `verifiedFacts`, `reportedClaims`, `insufficientEvidence`).
- `POST /api/ai/compare` — Multi-source Trust Lens comparison (`commonFacts`, `differences`, `missingContext`, `unverifiedClaims`, `timelineDifferences`, `sourceProvenance`).
- `POST /api/ai/podcast-script` — 2-host briefing script (VISTA24).

## Protected Endpoints (Bearer Firebase ID Token + Role Check)
- `POST /api/news/sync-sources` — Roles: `editor`, `administrator`, `super_admin`.
- `POST /api/cms/auto-editorial` — Roles: `editor`, `administrator`, `super_admin`.
- `POST /api/cms/seo-titles` — Roles: `contributor`, `editor`, `administrator`, `super_admin`.
- `POST /api/editorial-pins/:articleId` — Roles: `editor`, `administrator`, `super_admin`.
- `DELETE /api/editorial-pins/:articleId/:pinId` — Roles: `editor`, `administrator`, `super_admin`.
- `GET /api/vista/audit-logs` — Roles: `administrator`, `super_admin`.
- `PATCH /api/vista/corrections/:id` — Roles: `editor`, `administrator`, `super_admin`.
- `POST /api/account/delete-request` — Any authenticated user (`confirm: "DELETE"`).
