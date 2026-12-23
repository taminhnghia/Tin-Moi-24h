# VISTA24 V4.7 — Data Architecture & Persistence Honesty

## Storage Layers
1. **Client-Authenticated Firestore (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`)** — Primary durable store for accounts, articles, comments, sources, payouts, monetization config/advertisers/campaigns/contracts/audit logs, newsletter consent records, original content, and owner-isolated reader preferences.
2. **Optional Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)** — Cross-instance event deduplication (`SET NX EX`), metric counters (`INCRBY`), and bounded JSON cache.
3. **Server Memory Fallback (`degraded_in_memory`)** — Used transparently when server-side IAM Firestore credentials and Upstash Redis REST are absent. Reported via `/api/vista/persistence/status` and surfaced in Admin Analytics.

## Retention & Privacy Controls
- Zero raw IPs stored in analytics counters (hashed daily visitor/session identifiers only).
- Retention policy metadata: 90 days daily analytics buckets, 30 min dedup keys, 30 days unconfirmed newsletter signups, 90 days deletion tombstones.
