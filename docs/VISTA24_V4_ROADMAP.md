# VISTA24 V4.0 Roadmap

## Completed in V4.0
- Cryptographic server-side Firebase ID token verification & 8-role RBAC (zero IAM required for verification).
- Truthful `serverAuthStrictMode`, CORS allowlist, DNS-resolving SSRF guard, secret redaction, server audit logs.
- Storage abstraction (`MemoryLruCacheStore`, optional Firestore/Redis adapters), per-source circuit breakers, exponential backoff retries, last-known-good RSS recovery.
- Unified AI Gateway with Gemini/Groq/OpenRouter fallback, response caching, dedup, `per-instance` quota caps, and honest `NO_PROVIDER` status.
- Information Engine (`GET /api/vista/events`) with deterministic entity extraction and citation-backed graph edges.
- `VISTA My Day`, `VISTA Event Graph`, `Business Radar` (10 editable industry templates), `Research Studio` (CSV/MD/JSON/Print), `Trust Lens`, `Policies & Privacy Center`, `Command Palette (Cmd/Ctrl+K)`.
- Integration tests, Playwright E2E config/specs, GitHub Actions CI workflow.

## Next Production Activation Milestones (Optional / External Setup)
1. Attach upgraded Google Cloud project IAM if server-side Firestore cache, token revocation checks, or automatic Firebase Auth user deletion are desired.
2. Add managed Redis (`REDIS_URL`) and client driver for multi-instance distributed rate limiting, caching, and global AI quotas.
3. Configure verified VAPID/FCM backend delivery worker before enabling `VISTA_PUSH_BACKEND_VERIFIED=true`.
4. Complete formal Vietnamese legal review (Decree 13/2023/ND-CP, Press Law & Copyright) before activating commercial billing or automated publishing.
5. Install Playwright browser binaries in CI to execute `e2e/vista.spec.ts` automatically.
