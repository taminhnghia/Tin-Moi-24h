# VISTA24 Data Governance & Editorial Integrity (`6.0.0-rc.1`)

Policies enforcing truthful sourcing, user privacy, transparent labeling, and safe retention across all VISTA24 workspaces.

---

## 1. Attribution & Content Integrity Rules

- **Attribution-only RSS aggregation:** VISTA24 stores and presents concise excerpts with explicit links back to original publishers rather than scraping or republishing full copyrighted articles.
- **Minimum citation requirements:** All 11 bilingual Newsroom content templates (`server/vistaNewsroomTemplates.ts`) enforce `minVerifiedCitations` (1–4 independent sources depending on format) and `requiresHumanApproval: true`.
- **Clear separation of claims:**
  - Facts (attributed to named primary sources or press)
  - Estimates & forecasts (explicitly labeled as `forecast` / `estimated` in Finance and Newsroom reports)
  - Opinion / Editorial analysis (labeled separately from straight news reporting)
  - AI-assisted drafts (always require human review; autonomous publishing disabled via `VISTA_ENABLE_AUTO_PUBLISH=false`)
- **B2B Data API v1:** Operates in `metadata-attribution-only` mode so downstream partners always receive source attribution links.

---

## 2. Honest Metrics & Unavailable Data Policy

- VISTA24 **never** generates fake news articles, citations, live prices, impressions, clicks, revenue, or subscriber counts.
- Unconnected market indicators (`gold_vn_world`, `fx_usd_vnd`, `energy_oil_power`, `stocks_vnindex`) explicitly return `value: null`, `currency: null`, `updatedAt: null`, and `status: "NOT_CONNECTED"`.
- Cross-system registered user totals return `"NOT AVAILABLE"` until IAM-backed Firebase Admin `listUsers` is intentionally enabled.
- Advertising revenue reports show actual manual/API values only; never simulated earnings.

---

## 3. Privacy, Consent & Reader Rights

- **Analytics & AdSense consent gating:** GA4 (Consent Mode v2) and Google AdSense scripts remain blocked until explicit reader consent is recorded.
- **Newsletter compliance:** Requires explicit consent (`consentGiven`), supports double opt-in, one-click unsubscribe (`status: 'unsubscribed'`), suppression lists (`status: 'suppressed'`), and deletion requests.
- **Account data export:** Non-destructive export endpoint `GET /api/ops/export` (schema `vista24-ops-v6.0`) supports backup and governance reviews.
- **Browser preferences:** Preserves existing `tm24_*` `localStorage` keys for seamless reader continuity.

---

## 4. Storage Architecture & Retention Policy

10 operational domains mapped in `server/vistaStateStore.ts`:

| Domain | Authoritative / Durable Store | Critical Fail-Closed (Prod) |
|---|---|:---:|
| `editorial_drafts` | `firestore_originalContent` | No |
| `advertising_campaigns` | `firestore_commercialCampaigns` | Yes |
| `finance_records` | `firestore_commercialInvoices_adContracts` | Yes |
| `api_key_metadata` | `upstash_redis_rest_hashed` (bounded memory in dev) | Yes |
| `user_preferences` | `firestore_readerPreferences` | No |
| `audit_records` | `firestore_adAuditLogs_plus_stdout_json` | Yes |
| `automation_workflows` | `upstash_redis_rest` (bounded memory in dev) | No |
| `automation_logs` | `upstash_redis_rest` (bounded memory in dev) | No |
| `dead_letter_jobs` | `upstash_redis_rest` (bounded memory in dev) | No |
| `crm_records` | `upstash_redis_rest_plus_firestore` | No |

- Redis operational snapshots default to a 30-day TTL (`30 * 86400` seconds) with ownership-verified distributed locking (`acquireRedisLock` / `releaseRedisLock`).
- Dead-letter queues and automation logs are strictly bounded to prevent unbounded memory growth.
- Financial and audit records are retained per applicable Vietnamese accounting and compliance rules once commercial operations begin.
