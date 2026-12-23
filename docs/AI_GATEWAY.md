# VISTA24 V4.0 — Unified AI Gateway

Module: `server/vistaAiGateway.ts`

## Purpose
The Unified AI Gateway centralizes server-side LLM calls across VISTA24 V4.0 (`/api/ai/intelligence`, `/api/ai/compare`, `/api/ai/ask-article`) so every AI feature shares one provider fallback chain, strict input/output caps, prompt-injection boundaries, caching, request deduplication, quota enforcement, and honest unconfigured reporting.

## Provider Fallback Chain
1. **Google Gemini (`@google/genai` Interactions API)** — `gemini-3.5-flash-lite` (default) / `gemini-helium` via `ai.interactions.create({ store: false })` with `User-Agent: aistudio-build`. Activated when `GEMINI_API_KEY` is configured.
2. **Groq** — Activated when `GROQ_API_KEY` is configured and Gemini fails or is unavailable.
3. **OpenRouter** — Activated when `OPENROUTER_API_KEY` is configured and prior providers fail or are unavailable.
4. **Honest Fallback (`NO_PROVIDER`)** — If no provider credentials are present or all providers fail, the gateway returns an explicit `NO_PROVIDER` error status instead of fabricating summaries, scores, citations, or facts.

## Safety & Cost Controls
- **Untrusted Content Wrapping**: External RSS titles, excerpts, and article bodies are wrapped inside `<UNTRUSTED_*>` delimiters via `wrapUntrustedContent()` before inclusion in prompts.
- **Input & Output Caps**: Request payloads and generated JSON responses are strictly bounded to avoid runaway token spend.
- **Caching & In-Flight Deduplication**: Identical requests share results through `vistaMemoryCache` and deduplicate concurrent in-flight calls within the same server instance.
- **Atomic Quota Reservation**: Per-user and global daily quotas are reserved atomically before calling external providers and surfaced with `quotaScope: 'per-instance'`.
- **Trust Lens Output Contract**: Multi-source comparison and intelligence routes separate `verifiedFacts`, `reportedClaims`, and `insufficientEvidence` to prevent presenting unverified assertions as established facts.
- **Secret Redaction**: Upstream provider error messages pass through `redactSecrets()` before logging or returning to clients.

## Inspection Endpoint
- `GET /api/vista/ai-usage` — Reports active provider availability, daily request counts, and `quotaScope: 'per-instance'`.
- Displayed live in **Admin CMS → VISTA Control Center**.

## Known Limitations
- In-memory caches and quotas reset on cold starts and are scoped **per serverless instance** (`quotaScope: 'per-instance'`). Cross-instance enforcement requires wiring an optional shared store (e.g., Redis or Firestore counter with IAM enabled).
