# VISTA24 Disaster Recovery & Incident Playbook (`6.0.0-rc.1`)

Operational recovery procedures for fast, safe containment and rollback without losing authoritative Firestore data.

---

## 1. Quick Emergency Containment Actions

| Scenario | Immediate Action | Endpoint / Location |
|---|---|---|
| Bad or looping automation job | Pause all active workflows immediately | `POST /api/ops/automation/pause-all` (Admin+) or Operations → Automation |
| Transient failed job | Inspect and retry bounded dead-letter queue item | `GET /api/ops/automation/dead-letter` → `POST /api/ops/automation/dead-letter/:id/retry` |
| Ad policy violation or layout regression | Disable affected placement or global AdSense toggle | Admin CMS → Monetization Center |
| Runaway AI cost / upstream outage | Lower `VISTA_AI_DAILY_QUOTA` or unset `GEMINI_API_KEY` (returns safe `503 NO_PROVIDER`) | Vercel Env Vars → Redeploy |
| Suspected bad payment/billing state | Confirm `VISTA_ENABLE_BILLING=false` (locks Stripe/VNPay/MoMo/PayOS to `503`) | Vercel Env Vars → Redeploy |
| Accidental auto-publish risk | Confirm `VISTA_ENABLE_AUTO_PUBLISH=false` & `VISTA_FEATURE_AUTO_APPROVE=false` | Vercel Env Vars → Redeploy |
| Bad frontend/API deployment | Trigger **Vercel Instant Rollback** to prior known-good deployment | Vercel Dashboard → Deployments |

---

## 2. Backup & Non-Destructive Export

- **Operational snapshot export:** Call `GET /api/ops/export` (Administrator+) to download a non-destructive JSON export using schema **`vista24-ops-v6.0`**. Contains zero secret values.
- **Firestore business data:** Authoritative collections live in named database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`. Enable Firestore scheduled exports / Point-in-Time Recovery (PITR) once upgraded to the Blaze plan for commercial production.
- **Firestore rules rollback:** Keep every deployed `firestore.rules` revision in Git and Firebase Console Rules History so any overly restrictive or faulty rule update can be rolled back in seconds.
- **Upstash Redis operational state:** Redis stores reconstructible caches, locks, dedup keys, and operational JSON snapshots (`domain:*` with default 30-day TTL). Flushing Redis never deletes authoritative Firestore business documents.

---

## 3. Recovery Verification Sequence

1. Verify runtime health: `GET /api/health` (`200`), `GET /api/ready` (`200`), and `GET /api/vista/master-data` (`200`).
2. Confirm persistence mode via `GET /api/ops/persistence/report` (Administrator+).
3. Re-test P0 integrations (`redis`, `firebase_auth`, `firebase_firestore`, `gemini`) inside **Admin CMS → Operations → Setup Wizard (21)**.
4. Verify `/ads.txt`, `/robots.txt`, `/sitemap.xml`, `/sitemap-news.xml`, and `/rss.xml` return expected HTTP `200` content types.
5. Confirm unauthenticated calls to `/api/ops/*` return `401` and no secrets appear in client network responses.
6. Document root cause, timeline, affected records, and preventive action in audit records before resuming paused workflows.
