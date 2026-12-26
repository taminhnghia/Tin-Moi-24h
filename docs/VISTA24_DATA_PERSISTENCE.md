# VISTA24 Data Persistence Architecture — `6.0.0-rc.3`

## Storage Tiers
1. **Authoritative business data:** Client-authenticated Firebase Firestore (`gen-lang-client-0963983235`, named DB `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`), enforced by `firestore.rules`.
2. **Distributed server operational state:** Upstash Redis REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) for `SET NX EX` locks, rate limits, webhook idempotency, settled order ledger (`payos:settled:<orderCode>`), audit snapshots (`payos:audit_log`), and non-financial domain snapshots.
3. **Fail-closed production guard:** `assertDurableStateWriteAllowed()` blocks critical production writes (`finance_records`, `advertising_campaigns`, `api_key_metadata`, `audit_records`) with HTTP `503` when durable storage is absent. PayOS live webhooks also return `503` in production if Redis is unconfigured or errors.
4. **Firebase Admin IAM adapter:** Strictly opt-in (`not_configured_opt_in`); recommended least-privilege role is `roles/datastore.user` only after owner confirms upgraded project ownership.

## RC3 Probe Integrity Fix
- **Previous bug:** `verifyColdStartRoundTrip(domain)` wrote probe JSON directly into `vista24:state:domain:<domain>`, overwriting real domain snapshots.
- **RC3 fix:** Now acquires lock `diag:probe:<domain>:<probeId>`, writes to `vista24:state:diag:probe:<domain>:<probeId>`, reads back and verifies `probeId` + `domain` + `ts`, then deletes the temporary key via `deleteDurableJson()` and releases the lock inside `finally`. Covered by unit regression test proving pre-existing `domain:finance_records` stays untouched.

## Honest Runtime Disclosure
- Without `UPSTASH_REDIS_REST_*` or IAM credentials configured in a deployment, operational caches/logs/in-memory commercial maps reset on serverless cold starts. Client-side Firestore remains durable.
