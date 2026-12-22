# VISTA24 V3.0 — Production Readiness Checklist

| Area | Status | Notes |
| --- | --- | --- |
| Build & TypeScript check | Ready | Verified via `compile_applet` & `lint_applet` |
| Unit tests | Ready | 12/12 passing via `npm test` |
| Vercel deployment config | Ready | `api/index.ts`, `vercel.json`, SWR headers, Auth rewrites |
| Custom domain SEO & sitemap | Ready | Canonical `https://vista24.asia/`, `robots.txt`, dynamic `/sitemap.xml` & `/rss.xml` |
| Automated publishing gate | Safe default | Disabled by default (`false`) |
| Billing & paid plans | Safe default | Entitlements configured; billing disabled (`false`) |
| Background push notifications | Transparent | Not claimed active; tab-open digest only until push backend exists |
| Privacy controls (local data) | Ready | Export JSON + Clear Local Data in `LibraryView` |
| Cloud account deletion | Deferred | Requires server-side Firebase Admin user/data deletion endpoint |
| Shared cache / rate limit store | Deferred | In-memory per instance today; add Upstash Redis/Firestore for scale |
| Backup & recovery | Partial | Firestore automated backups recommended in GCP console; workspace JSON export available |
| Load testing | Deferred | Execute k6/Artillery load test against staging Vercel preview prior to launch |
| Native desktop/mobile signing | Deferred | Requires Apple/Windows/Android signing secrets in GitHub Actions |
