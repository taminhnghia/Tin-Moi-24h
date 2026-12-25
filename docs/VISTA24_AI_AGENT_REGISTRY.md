# VISTA24 AI Agent Registry (V5.4)

**Module:** `server/vistaOperations.ts` (`GET /api/ops/agents`, `POST /api/ops/agents/:id/run`)

Every agent operates with explicit allowed tools, daily run caps, timeout limits, cancellation support, execution logs, and honest `no_provider` status when no server AI key is configured.

| Agent ID | Name | Allowed Tools | Human Approval Required | Daily Cap |
|---|---|---|---|---|
| `news_monitoring` | News Monitoring Agent | `rss_snapshot`, `source_health` | No (read-only) | 48 |
| `research` | Research Agent | `semantic_search`, `trust_compare` | No (read-only) | 30 |
| `editorial_assistant` | Editorial Assistant | `content_studio_draft`, `seo_check` | **Yes** | 24 |
| `fact_checking` | Fact-Checking Assistant | `trust_compare`, `source_registry` | **Yes** | 24 |
| `business_intelligence` | Business Intelligence Agent | `radar_report`, `master_data` | No (read-only) | 24 |
| `newsletter_assistant` | Newsletter Assistant | `newsletter_draft`, `analytics_summary` | **Yes** | 10 |
| `social_content` | Social Content Assistant | `social_draft` | **Yes** | 20 |
| `commercial_reporting` | Commercial Reporting Assistant | `commercial_overview`, `finance_overview` | **Yes** | 12 |
| `system_monitoring` | System Monitoring Assistant | `persistence_health`, `source_health`, `audit_logs` | No (read-only) | 48 |
