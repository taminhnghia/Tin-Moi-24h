# VISTA24 Rollback & Incident Recovery Guide (`6.0.0-rc.5`)

Fast, non-destructive containment and rollback steps for Vercel Production, Firestore rules, automation, ecosystem bridges, AI, ads, and payments.

---

## 1. Emergency Containment Matrix

| Incident | Immediate Action | Location / Endpoint |
|---|---|---|
| Looping / failing automation workflow | Pause all workflows immediately | `POST /api/ops/automation/pause-all` (Admin+) |
| Failed transient job | Retry specific dead-letter queue item | `GET /api/ops/automation/dead-letter` → `POST /api/ops/automation/dead-letter/:id/retry` |
| Ecosystem webhook issue (SOCIVI / TIM Tech Hub) | Unset `SOCIVI_WEBHOOK_SECRET` / `TIM_TECH_HUB_WEBHOOK_SECRET` (fails closed `503`, outbound reverts to dry-run) | Vercel Env Vars → Redeploy |
| Bad ad placement / policy alert | Toggle off placement or global AdSense switch | Admin CMS → Monetization Center |
| Runaway AI cost / outage | Keep `VISTA_AI_MONTHLY_BUDGET_USD=0`, lower `VISTA_AI_DAILY_QUOTA`, or unset `GEMINI_API_KEY` | Vercel Env Vars → Redeploy |
| Payment webhook issue | Set `VISTA_ENABLE_BILLING=false` (locks all checkouts to `503`) | Vercel Env Vars → Redeploy |
| Accidental auto-publish risk | Confirm `VISTA_ENABLE_AUTO_PUBLISH=false` & `VISTA_FEATURE_AUTO_APPROVE=false` | Vercel Env Vars → Redeploy |
| Broken deployment / UI regression | Trigger **Vercel Instant Rollback** to previous known-good release | Vercel Dashboard → Deployments |

---

## 2. Database & Operational Backup / Restore

- **Operational export:** `GET /api/ops/export` (Admin+) returns schema `vista24-ops-v6.0` (contains zero secrets).
- **Authoritative Firestore DB:** Named database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. Enable PITR / scheduled backups when upgrading to Blaze.
- **Firestore rules rollback:** Restore prior revision from Firebase Console Rules History or Git history (`firestore.rules`).
- **Upstash Redis recovery:** Redis stores caches, locks, dedup keys, and operational JSON (`domain:*` with 30-day TTL); flushing Redis never deletes authoritative Firestore business documents.

---

## 3. Post-Rollback Verification

1. Check `GET /api/health` (`200`, expected version), `GET /api/ready` (`200`), and `GET /api/vista/master-data` (`200`).
2. Confirm unauthenticated `/api/ops/*` probes return `401`.
3. Verify `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-categories.xml`, `/sitemap-news.xml`, and `/rss.xml` return `200`.
4. Confirm `POST /api/ops/payments/payos/webhook` rejects redirect-only claims (`400`) and fails closed when unconfigured (`503`).
5. Inspect `GET /api/ops/payments/payos/audit` and `GET /api/ops/security` before re-enabling paused workflows.
