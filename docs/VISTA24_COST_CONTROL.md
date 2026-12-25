# VISTA24 Cost Control Guide (V5.5)

**Live Monitor:** `GET /api/ops/cost-control` (Admin CMS → **Operations V5.3–V5.5 → Cost Control**)

## 1. Free/Low-Cost-First Controls
- **No automatic paid upgrades:** `paidServicesAutoEnabled: false`.
- **AI daily budget:** Configurable via `VISTA_AI_DAILY_QUOTA` (default `800`/day) and `VISTA_AI_USER_DAILY_QUOTA` (default `120`/day/user). Alert threshold triggers at **80% utilization**.
- **AI provider fallback chain:** `gemini` → `groq` → `openrouter` (returns honest `NO_PROVIDER` when unconfigured).
- **Edge & LRU Caching:** SWR `Cache-Control` headers keep RSS and Intelligence reads off origin servers.
- **Ingestion cadence:** Minimum recommended RSS interval is `15` minutes with circuit breakers protecting against failing feeds.
- **Firestore read optimization:** Static catalogs (`master-data`, `market-intelligence/catalog`, `membership/plans`) served from code/cache rather than per-request database reads.

## 2. Upgrade Triggers (Only With Owner Approval)
1. **Upstash Redis:** Add when multi-instance serverless rate limiting/dedup needs shared state beyond free tier.
2. **Transactional Email (Resend/SMTP):** Add when newsletter domain verification and subscriber growth justify sending.
3. **Licensed Market Feeds:** Add only when business revenue supports recurring licensing fees.
