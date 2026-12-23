# VISTA24 V4.0 — Data Model

## Unified Entities (`server/vistaInfoEngine.ts`, `src/lib/vistaEntities.ts`)
- **Source:** Publisher registry entry (`id`, `name`, `domain`, `category`, `accessType: "public_rss"`, `attributionRequired: true`, `paywallBypass: false`).
- **Article:** Canonicalized news item (`id`, `titleVi`, `titleEn`, `summaryVi`, `summaryEn`, `category`, `sourceName`, `sourceUrl`, `publishedAt`, `imageUrl`).
- **Event (`ClusteredEvent`):** Multi-source story cluster (`id`, `title`, `category`, `sourceCount`, `articleCount`, `firstSeenAt`, `latestAt`, `permissionMode`, `sources`, `citations`, `entities`, `edges`).
- **Entity (`InfoEntityRef`):** Extracted `organization`, `location`, `person`, or `topic` with mention counts.
- **Edge (`InfoEventEdge`):** Relationship (`covered_by`, `mentions`, `occurs_in`, `related_event`) strictly carrying `evidence: InfoCitation[]`.
- **Citation (`InfoCitation`):** Publisher name, canonical URL, headline, and ISO timestamp.
- **CorrectionRecord:** Correction, retraction, clarification, or complaint intake record (`open` / `reviewing` / `resolved`).
- **Research Workspace (`tm24_vista_workspace_v1`):** Local-first folders, notes with provenance tags (`source`, `ai_summary`, `editorial`, `demo`), watched companies, and watched industries.

## Backward-Compatible Local Storage Keys
- `tm24_lang`, `tm24_theme`, `tm24_vista_workspace_v1`, `tm24_audit_log_v1`, `tm24_followed_events_v1`, `tm24_event_notes_v1`, `tm24_consent_analytics`.
