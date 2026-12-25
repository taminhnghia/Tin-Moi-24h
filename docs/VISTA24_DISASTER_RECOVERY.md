# VISTA24 Disaster Recovery & Rollback Runbook (V5.5)

## 1. Non-Destructive Backup & Export
- **Config & operational snapshot:** `GET /api/ops/export` (Admin/Super Admin only) downloads `vista24-ops-backup.json` containing workflows, logs, source governance, commercial overview, CRM/inquiry counts, and finance summary — **zero passwords, API keys, or tokens included**.
- **Firestore database:** `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` — enable automated scheduled exports in Google Cloud / Firebase Console before broad production launch. Never overwrite or delete production collections without explicit owner authorization.

## 2. Deployment Rollback (Vercel)
1. Open Vercel Dashboard → **Deployments**.
2. Locate the last verified healthy deployment (e.g., `5.0.0-rc.1` baseline).
3. Select **Promote to Production** / **Instant Rollback**.
4. Verify `/api/health`, `/api/ready`, `/ads.txt`, and `/sitemap.xml`.

## 3. Emergency Safety Switches (Zero-Deploy)
- `VISTA_ENABLE_AUTO_PUBLISH=false` (halt automated editorial publishing)
- `VISTA_ENABLE_BILLING=false` (halt online payment collection)
- AdSense Emergency Disable Switch inside Admin CMS → **Monetization Center**

## 4. Incident Response Steps
1. Capture `X-Request-Id` from failing HTTP response.
2. Inspect structured JSON logs (`>=500` or `>=4000ms`) and Admin CMS → **Security & DR** audit log.
3. Suspend malfunctioning RSS sources via `PUT /api/ops/sources/:id/governance` (`suspended: true`).
4. Verify `npm test`, `npm run test:integration`, and `tsc --noEmit` before re-promoting.
