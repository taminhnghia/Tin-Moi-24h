# VISTA24 Test Results (`6.0.0-rc.2`)

Exact commands executed and verified results from this container (`bun 1.4.5`, Node `22.24`, Chromium headless shell rev `1247`).

---

## Summary Table

| Suite | Command | Result | Duration / Detail |
|---|---|---|---|
| Production Build | `vite build` | **PASS** | Main shell `89 KB` gzip, CSS `21 KB` gzip |
| TypeScript Check | `tsc --noEmit` | **PASS** | `0` errors |
| Firestore Rules ESLint | `npx eslint firestore.rules` | **PASS** | `0` errors, `0` warnings |
| Firestore Rules Invariants | `npm run test:rules` | **PASS** | **25/25 invariants** (18 adversarial vectors) |
| Live Firestore Emulator | `npm run test:rules:emulator` | **NOT RUN** | Java JDK absent in container (`java: not found`) |
| Unit Tests | `npm test` | **PASS** | **24/24 PASS** (`2.50 s`) |
| Integration Tests | `npm run test:integration` | **PASS** | **34/34 PASS** (8 suites, `8.15 s`) |
| Playwright Chromium E2E | `npx playwright test` (rev `1247`) | **PASS** | **5/5 PASS** (`35.0 s`, incl. `390px` mobile check) |
| Security Dependency Audit | `bun audit` | **PASS (no high/crit)** | `0` critical, `0` high, `3` moderate (dev/build only) |
| Live HTTP Probes | `curl` against `127.0.0.1:3000` | **PASS** | **16/16 PASS** |

**Totals:** **63/63 runtime automated tests PASS** + **25/25 static Firestore rules invariants PASS** + **16/16 live HTTP probes PASS**.

---

## Live HTTP Probe Breakdown (`http://127.0.0.1:3000`)

| Endpoint | HTTP | Content-Type | Measured Latency |
|---|---:|---|---:|
| `GET /api/health` | `200` | `application/json` | `27.1 ms` |
| `GET /api/ready` | `200` | `application/json` | `6.1 ms` |
| `GET /api/vista/master-data` | `200` | `application/json` | `6.6 ms` |
| `GET /api/does-not-exist-v56` | `404` | `application/json` | `7.5 ms` |
| `GET /ads.txt` | `200` | `text/plain` | `3.1 ms` |
| `GET /robots.txt` | `200` | `text/plain` | `11.7 ms` |
| `GET /sitemap.xml` | `200` | `application/xml` | `3.1 ms` |
| `GET /sitemap-categories.xml` | `200` | `application/xml` | `4.1 ms` |
| `GET /sitemap-news.xml` | `200` | `application/xml` | `6.39 s` *(cold RSS)* / `23.73 s` *(re-fetch)* |
| `GET /rss.xml` | `200` | `application/rss+xml` | `2.48 s` *(cold RSS)* / `13.08 s` *(re-fetch)* |
| `GET /api/ops/newsroom/templates` (noauth) | `401` | `application/json` | `3.1 ms` |
| `GET /api/ops/persistence/report` (noauth) | `401` | `application/json` | `4.8 ms` |
| `GET /api/ops/payments/payos/status` (noauth) | `401` | `application/json` | `2.1 ms` |
| `GET /api/ops/payments/payos/audit` (noauth) | `401` | `application/json` | `1.9 ms` |
| `GET /api/ops/integrations` (noauth) | `401` | `application/json` | `2.8 ms` |
| `POST /api/ops/payments/payos/webhook` (`redirectOnly:true`) | `400` | `application/json` | verified |
