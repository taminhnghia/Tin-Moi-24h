# VISTA24 V3.0 — Feature Inventory

Status legend:
- **Fully functional** — Implemented and verified locally.
- **Partially functional** — Working core with documented limits (e.g., ephemeral serverless state or client-only persistence).
- **Requires external configuration** — Code ready behind env vars / secrets / external services.
- **Demo only** — UI/structure present without real commercial backend.

| Module | Feature | Status | Notes |
| --- | --- | --- | --- |
| Discover | Live Vietnamese RSS feed aggregator (216 cap, 12 categories) | Fully functional | SWR caching + canonical URL dedup + image dedup |
| Discover | Specialized feeds (Pháp luật, Giáo dục, Sức khỏe) | Fully functional | 9–10 sources per vertical |
| Discover | Executive Scan mode | Fully functional | Rapid headline/takeaway wire |
| Discover | Homepage silent auto-refresh | Fully functional | 5 min + visibility resume |
| Intelligence | Multi-source comparison modal | Fully functional | Uses `/api/ai/compare` |
| Intelligence | Event timeline modal | Fully functional | Existing component preserved |
| Intelligence | VISTA AI 3-Tier Brief (`Explain`, `Why it matters`, `Business impact`) | Fully functional | `POST /api/ai/intelligence`, prompt boundary defense |
| Intelligence | Auto AI Headline Badge | Fully functional | Visual provenance icon |
| Markets | Business Radar view (`/radar`) | Fully functional | Uses live `/api/utilities/daily` + live feed signals |
| Markets | Market indicators with source/unit/timestamp/delay labels | Fully functional | Delayed public feeds clearly labeled |
| Markets | Company & industry watchlists | Partially functional | Saved locally (`tm24_vista_workspace_v1`); cloud sync deferred |
| Monitor | Story Watch & Keyword Watchlist | Fully functional | Preserved existing components |
| Monitor | Scheduled Daily Digest | Partially functional | Triggers while tab is open; server push requires external backend |
| Media | 2-Host Podcast & Audio Queue | Fully functional | Preserved existing modals & `/api/ai/podcast-script` |
| Media | News Reels & TTS | Fully functional | `/api/ai/tts` optional via `GEMINI_API_KEY` |
| Learning | Bilingual VI/EN reading & Vocabulary Flashcards | Fully functional | Existing translation + flashcard flow |
| Learning | Reading Streak & Wrapped | Fully functional | Local persistence |
| Lifestyle | Cẩm nang, Mẹo vặt, Thư giãn, Cười, Đố vui | Fully functional | Secondary corner (`/api/news/lifestyle`) |
| Workspace | Research folders, cited notes, Markdown/JSON export | Partially functional | Guest-first localStorage; cross-device Firestore sync deferred |
| AI Assistant | VISTA Ask hub (`/assistant`) | Fully functional | Uses `/api/ai/ask-article` + `/api/ai/intelligence` |
| Control Center | Posts CMS, Editorial Quality & SEO A/B generator | Fully functional | Firestore RBAC enforced |
| Control Center | Auto-Editorial Synthesis | Requires external configuration | Disabled by default (`VISTA_FEATURE_AUTO_EDITORIAL=false`) |
| Control Center | 3h Auto-Approve toggle | Partially functional | Defaults **OFF**; opt-in local editor toggle |
| Control Center | System Health, AI Usage, Feature Flags, Source Registry | Fully functional | Backed by `/api/vista/status` & `/api/vista/sources` |
| Control Center | Audit Log | Partially functional | Local browser session log (`tm24_audit_log_v1`) |
| Commercial | 6-tier Entitlements Matrix (`Free`..`API`) | Demo only | Billing disabled (`VISTA_ENABLE_BILLING=false`) |
| Auth / Cloud | Google Sign-In & Firestore RBAC | Requires external configuration | Requires Firebase project & OAuth domain redirect setup |
| Installers | Windows / macOS / Android / iOS GitHub Actions | Requires external configuration | Needs signing certificates/keystores in GitHub Secrets |
