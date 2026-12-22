# Changelog

All notable changes to VISTA24 are documented in this file.

## [3.0.0] — 2026-12-21

### Added
- `server/vistaCore.ts`: Centralized serverless-compatible rate limiting, AI usage & daily quota telemetry, prompt-injection boundary defense, URL canonicalization, SSRF validation, source health tracking, env-driven feature flags, commercial entitlements matrix (`Free`..`API`), and SWR header helpers.
- New API routes: `GET /api/vista/status`, `GET /api/vista/sources`, `POST /api/ai/intelligence`.
- `src/lib/vistaPlatform.ts`: Unified 9-module platform registry, provenance metadata (`source`, `ai_summary`, `editorial`, `demo`), guest-first Research Workspace store (`tm24_vista_workspace_v1`), local Audit Log store (`tm24_audit_log_v1`), and privacy JSON export/clear helpers.
- `src/components/VistaModulesNav.tsx`: Unified 9-module workspace navigator.
- `src/components/BusinessRadarView.tsx`: Business Radar with delayed market snapshot disclosures, company/industry watchlists, risk/opportunity/policy signal lenses, and Markdown brief export.
- `src/components/ResearchWorkspaceView.tsx`: Topic folders, source-cited notes, provenance tags, and Markdown/JSON report exports.
- `src/components/VistaAssistantView.tsx`: VISTA Ask hub for source-grounded Q&A and 3-tier AI intelligence briefs.
- `src/components/VistaIntelligenceBriefCard.tsx`: Inline on-demand 3-tier AI brief card inside `ArticleReader`.
- `src/components/VistaControlCenterPanel.tsx`: System health, AI usage, feature flags, entitlements matrix, source registry, and local audit log tab inside `AdminCMS`.
- `tests/vista.test.ts` + `npm test` script (12 passing unit tests).
- V3 deliverable docs: `docs/SYSTEM_AUDIT.md`, `docs/FEATURE_INVENTORY.md`, `docs/ARCHITECTURE.md`, `docs/VISTA24_V3_ROADMAP.md`, `docs/VERCEL_DEPLOYMENT.md`, `docs/SECURITY_REVIEW.md`, `docs/LEGAL_READINESS.md`, `docs/PRODUCTION_READINESS.md`, `docs/TEST_REPORT.md`.

### Changed
- Rebranded public-facing identity from `TinMới24` to `VISTA24` (`https://vista24.asia/`) while preserving `tm24_*` storage keys and `metadata.json`.
- Updated `index.html` Schema.org JSON-LD from `NewsMediaOrganization` to `Organization` + `WebApplication` and added FAQ clarifying VISTA24 is not a licensed press organization.
- Hardened `vite.config.ts` PWA Workbox with `cleanupOutdatedCaches: true` and explicit `NetworkOnly` rules for private/mutable API and Firestore routes.
- Hardened `api/index.ts` `?__route=` rewriting via `sanitizeInternalRoutePath()`.
- Changed `AdminCMS` 3-hour auto-approve default (`tm24_auto_approve_3h`) from enabled to **disabled (`false`)**.
- Added Privacy & Data Controls (export JSON, clear local data, transparent tab-open alert disclosure) to `LibraryView`.
- Updated `scripts/sync-installer-meta.mjs` defaults to version `3.0.0` and `https://vista24.asia`.
- Expanded `.env.example` with documented V3 placeholders (no secrets).

### Fixed
- Fixed `POST /api/ai/ask-article` payload shape in `VistaAssistantView.tsx` to pass `{ title, content, question, lang }`.
- Wrapped untrusted RSS excerpts inside `<UNTRUSTED_*>` delimiters in `/api/cms/auto-editorial` and `/api/ai/intelligence`.
