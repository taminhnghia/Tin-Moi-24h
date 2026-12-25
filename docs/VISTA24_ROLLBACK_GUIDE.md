# VISTA24 — Rollback & Incident Recovery Guide (`5.6.0-rc.1`)

Use this guide if any deployment, automation, monetization, or security issue occurs after deploying `5.6.0-rc.1`.

---

## 1. Immediate Emergency Switches (Zero Redeploy Required)

| Incident | Action | Result |
| --- | --- | --- |
| Runaway ad rendering / policy warning | Admin CMS → Monetization → toggle **Global Emergency Ad Disable** | Immediately stops all ad script loads & placements |
| Runaway automation job / source storm | Admin CMS → Operations → Automation → click **Pause All Workflows** (`POST /api/ops/automation/pause-all`) | Immediately disables all 10 workflows |
| Unapproved social / webhook issue | Remove `SOCIVI_WEBHOOK_URL` or channel token in Vercel env | Calls return honest `503 NOT_CONFIGURED` |
| Compromised Data API key | Developer Portal → **Revoke** key (or Admin revoke) | Key immediately rejected with `401` |
| Suspicious traffic / AI cost spike | Lower `VISTA_AI_DAILY_QUOTA` in Vercel env (or remove AI key) | Immediately enforces lower cap / `no_provider` |

## 2. Vercel Deployment Rollback (Fastest — ~30 Seconds)
1. Open **Vercel Dashboard → Project → Deployments**.
2. Locate the previous healthy Production deployment (e.g., `5.0.0-rc.1` or `4.8.0`).
3. Click **⋯ → Promote to Production** (Instant Rollback).
4. Verify live health:
   - `https://vista24.asia/api/health` → `200`
   - `https://vista24.asia/api/ready` → `200`
   - `https://vista24.asia/ads.txt` → `200`
   - Homepage loads cleanly without console errors.

## 3. Firestore Rules Rollback
- Because `5.6.0-rc.1` preserves all existing Firestore collection schemas (`advertiserProfiles`, `commercialCampaigns`, `commercialInvoices`, `originalContent`, `adContracts`, `newsletterSubscribers`, `readerPreferences`), rolling back application code does **not** require destructive database migration.
- If a rules regression occurs, re-deploy the previous verified `firestore.rules` version from Firebase Console → Firestore → Rules → History (one-click restore to prior release).

## 4. Non-Destructive Backup Export & Recovery
- Export operational config/metadata snapshot regularly as Admin via:
  - UI: Admin CMS → Operations → **Export Backup (`vista24-ops-backup.json`)**
  - API: `GET /api/ops/export` (contains workflows, logs, source governance, commercial & finance summaries — **never** secrets or passwords).
- Note: Firestore document backups / Point-in-Time Recovery (PITR) should be enabled in Google Cloud Console for upgraded Blaze production projects.

## 5. Post-Incident Verification Checklist
1. Confirm exact root cause before re-enabling paused workflows or ads.
2. Check `/api/ops/security` audit logs for denied/error spikes.
3. Inspect Dead-Letter Queue (`GET /api/ops/automation/dead-letter`) and retry only safe idempotent jobs after root cause is fixed.
4. Record incident timeline and update `CHANGELOG.md` / `PRODUCTION_READINESS.md`.
