# VISTA24 V4.0 — Feature Inventory

| Feature | Status | Notes |
| --- | --- | --- |
| Live Multi-Source Vietnamese RSS Feed | Fully functional | Circuit breakers, retry backoff, SWR, last-known-good recovery |
| Canonical URL Normalization & Deduplication | Fully functional | Strips tracking params, normalizes schemes/hosts |
| Firebase Client Auth & Firestore Rules | Fully functional | Starter Tier compatible |
| Server ID Token Verification & 8-Role RBAC | Fully functional | Google x509 RS256 verification, zero IAM needed; fail-closed on protected endpoints |
| Token Revocation Check | Requires external configuration | Needs IAM-enabled Admin Auth |
| Server Security Audit Log | Fully functional | Redacted, bounded 250-entry per-instance store (`GET /api/vista/audit-logs`) |
| Bounded LRU Memory Cache & Circuit Breakers | Fully functional | `server/vistaCache.ts` |
| Firestore / Redis Cache Adapters | Requires external configuration | Clean interfaces present; inactive by default |
| Unified AI Gateway (`gemini` / `groq` / `openrouter`) | Fully functional | Requires at least one server API key; honest `NO_PROVIDER` otherwise |
| Global Distributed AI Quotas | Requires external configuration | Current quotas are explicitly labeled `per-instance` |
| VISTA My Day (1/3/5/10m, morning/midday/evening) | Fully functional | Live weather/AQI/FX/VN-Index/gold context with freshness labels |
| VISTA Event Graph & Entity Extraction | Fully functional | SVG map + accessible list alternative + citation-backed edges + MD export |
| VISTA Ask & Trust Lens | Fully functional | Separates facts, reported claims, and insufficient evidence |
| Multi-Source Trust Lens Comparison | Fully functional | No arbitrary truth scores; shows provenance & gaps |
| Business Radar (10 Editable Industry Templates) | Fully functional | Coffee/Agri, FMCG, E-commerce, ERP/SaaS, Real Estate, Tourism, Office, Tech, Finance, Logistics |
| Research Studio (MD / JSON / CSV / Print) | Fully functional | Formula-safe CSV export; org sharing locked until tenant auth enabled |
| Command Palette (`Cmd/Ctrl+K`) | Fully functional | Quick jump & live headline search |
| VISTA Listen (Podcast + Audio Queue + TTS) | Fully functional | Browser TTS fallback supported |
| VISTA Knowledge (Flashcards + Bilingual VI/EN) | Fully functional | Local progress tracking |
| Lifestyle Corner (Guides, Relax, Humor, Quiz) | Fully functional | Kept outside main news menu |
| Policies, Privacy, AI Disclosure & Complaints | Fully functional | Intake wired to `POST /api/vista/corrections` |
| Automated Account Deletion (Auth Record) | Partially functional | Verified request endpoint works; Auth record deletion needs IAM Admin Auth |
| Commercial Billing / Subscriptions | Disabled | `VISTA_ENABLE_BILLING=false` |
| Automated Editorial Publishing | Disabled | `VISTA_ENABLE_AUTO_PUBLISH=false` |
| Scheduled Background Push | Disabled | `VISTA_PUSH_BACKEND_VERIFIED=false` |
| Playwright E2E Suite | Requires external configuration | Specs authored; browser binaries not installed in sandbox |
