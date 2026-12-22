# VISTA24 V3.0 Roadmap

## Completed in V3.0.0
- Full codebase, API, rule, PWA, and installer audit.
- Centralized server core (`server/vistaCore.ts`): rate limiting, AI quota/token telemetry, prompt-injection defense, canonical URL normalization, SSRF guards, source health registry, feature flags, entitlements matrix.
- Public rebrand to `VISTA24` (`https://vista24.asia/`) while retaining `tm24_*` keys.
- Unified 9-module workspace navigator (`VistaModulesNav`).
- New views: `BusinessRadarView`, `ResearchWorkspaceView`, `VistaAssistantView`, `VistaIntelligenceBriefCard`, and `VistaControlCenterPanel`.
- Safety defaults: automated publishing, auto-approve, and billing default to **OFF**.
- Privacy controls: local data JSON export, local data clear, and notification transparency note.
- PWA Workbox hardening (`NetworkOnly` for private/mutable routes + outdated cache cleanup).
- Automated unit test suite (`npm test`, 12 passing tests).

## Next Milestones (V3.1 — V3.3)
- **V3.1 (Durability & Auth):** Add optional Firebase Admin SDK middleware for server-verified CMS/editorial API calls; migrate ephemeral in-memory caches/counters to Firestore or Upstash Redis.
- **V3.2 (Cross-Device Workspace):** Add optional Firestore sync rules for `researchFolders`, `researchNotes`, and `auditLogs` so authenticated users sync Business Radar watchlists across devices.
- **V3.3 (Commercial & Push Readiness):** Integrate legal-approved publisher licensing records, real VAPID/FCM background push delivery worker, and opt-in payment gateway once billing is enabled.
- **V3.4 (Native Packaging Sync):** Update desktop/mobile bundle IDs, icons, and signed release pipelines for `VISTA24`.
