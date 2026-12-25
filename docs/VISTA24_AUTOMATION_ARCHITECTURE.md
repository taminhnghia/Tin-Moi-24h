# VISTA24 Automation Architecture (V5.3)

**Module:** `server/vistaAutomation.ts`  
**API Base:** `/api/ops/automation`, `/api/ops/newsroom`, `/api/ops/sources`, `/api/ops/social`  
**UI Surface:** Admin CMS → **Operations V5.3–V5.5** (`src/components/VistaOperationsSuite.tsx`)

---

## 1. Execution Principles

- **Server-side only:** Workflows execute strictly on server endpoints or hosting-compatible cron triggers — never inside browser sessions.
- **Idempotency:** Every run accepts or generates an `idempotencyKey`; duplicate executions are skipped with status `skipped` and recorded in `executionLogs`.
- **Timeouts & retries:** Each workflow enforces explicit `timeoutMs` (with `.unref()`'d timers) and `maxRetries`.
- **Human-in-the-loop gate:** Workflows that touch public publishing (`ai_summarize_queue`, `newsletter_draft`, `social_draft_queue`) strictly return `409 awaiting_approval` unless `humanApproved: true` is supplied by an authorized staff member.

---

## 2. Registered Workflows (10)

| Workflow ID | Trigger / Cron | Requires Approval | Default State |
|---|---|---|---|
| `rss_ingestion` | `*/15 * * * *` | No | ON |
| `source_health_check` | `*/30 * * * *` | No | ON |
| `dedup_classify` | `on:rss_ingestion` | No | ON |
| `ai_summarize_queue` | `on:dedup_classify` | **Yes** | OFF |
| `newsletter_draft` | `0 6,12,18 * * *` | **Yes** | OFF |
| `social_draft_queue` | `on:article_approved` | **Yes** | OFF |
| `intelligence_digest` | `0 7 * * *` | No | ON |
| `user_alerts_eval` | `*/30 * * * *` | No | OFF |
| `retention_cleanup` | `0 */6 * * *` | No | ON |
| `cost_budget_alert` | `0 * * * *` | No | ON |

---

## 3. Newsroom 360, Source Intelligence & Social Distribution

- **Newsroom 360:** Assignment workflow (`todo` → `in_progress` → `fact_check` → `review` → `approved` → `done`). Moving to `approved` or `done` is blocked (`400`) unless `sourcesVerified`, `factChecked`, and `humanApproved` are all `true`.
- **Source Intelligence:** Tracks licensing metadata, country/language, ownership, duplicate domains, suspension toggles, and latency-based reliability scores. Rejects private/loopback/unsafe URLs (`400`).
- **Social Distribution (incl. SOCIVI Webhook):** Supports draft/approve/dispatch for Facebook, LinkedIn, Threads, Telegram, and optional `SOCIVI_WEBHOOK_URL`. Never claims `published` without an HTTP 2xx provider response; returns `503 NOT_CONFIGURED` honestly when credentials are missing.
