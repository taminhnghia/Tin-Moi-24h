# VISTA24 Data Persistence Architecture (`6.0.0-rc.2`)

Authoritative persistence strategy separating durable business records (Firestore) from distributed operational coordination (Upstash Redis REST).

---

## 1. Ten Durable Operational Domains (`server/vistaStateStore.ts`)

| Domain | Durable Store | Critical Fail-Closed (Prod) |
|---|---|:---:|
| `editorial_drafts` | `firestore_originalContent` | No |
| `advertising_campaigns` | `firestore_commercialCampaigns` | **Yes (`503`)** |
| `finance_records` | `firestore_commercialInvoices_adContracts` | **Yes (`503`)** |
| `api_key_metadata` | `upstash_redis_rest_hashed` (bounded memory in dev) | **Yes (`503`)** |
| `user_preferences` | `firestore_readerPreferences` | No |
| `audit_records` | `firestore_adAuditLogs_plus_stdout_json` | **Yes (`503`)** |
| `automation_workflows` | `upstash_redis_rest` (bounded memory in dev) | No |
| `automation_logs` | `upstash_redis_rest` (bounded memory in dev) | No |
| `dead_letter_jobs` | `upstash_redis_rest` (bounded memory in dev) | No |
| `crm_records` | `upstash_redis_rest_plus_firestore` | No |

- **Named Firestore database:** `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` (project `gen-lang-client-0963983235`).
- **No silent memory fallback:** In `NODE_ENV=production`, `assertDurableStateWriteAllowed()` blocks writes to critical domains with HTTP `503` when durable server storage is absent unless explicitly marked `draft_pending_sync`.

---

## 2. Firebase Admin SDK Readiness (Opt-In Only)

Reported live by `GET /api/ops/persistence/report` (`adminSdkAdapter`):
- **Current status:** `not_configured_opt_in` (client Firestore SDK + Google X509 JWT verification handle all active operations safely).
- **Required env (only if owner confirms upgraded GCP project):** `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_PROJECT_ID` (server-only, never `VITE_*`).
- **Least-privilege IAM role:** `roles/datastore.user` (never `roles/owner` or `roles/editor`).
- **Transaction strategy:** `firestore_client_transactions_plus_redis_locks`.
- **Idempotency strategy:** `redis_set_nx_ex_plus_deterministic_doc_ids`.

---

## 3. Concurrency, Cold-Start Verification & Backup/Restore

- **Distributed locking:** `acquireRedisLock` / `releaseRedisLock` (ownership-verified release) prevents overlapping serverless jobs.
- **Cold-start round-trip verifier:** `verifyColdStartRoundTrip(domain, ownerToken)` performs a lock-protected snapshot write + read-back check (`syncDomainSnapshot` / `restoreDomainSnapshot`) against Upstash Redis REST. Returns `{ verified: false, reason: 'redis_unconfigured' }` honestly when Redis env vars are absent.
- **Non-destructive export:** `GET /api/ops/export` produces schema `vista24-ops-v6.0` (zero secrets).
- **Firestore recovery:** Enable scheduled Firestore exports / Point-in-Time Recovery (PITR) upon upgrading to the Blaze plan for commercial production.
