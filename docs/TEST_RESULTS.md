# VISTA24 Test Results (`6.0.0-rc.5`)

**Release candidate:** `6.0.0-rc.5`  
**Verification date:** `2026-12-29`

| Check | Command / Target | Result | Details |
| :--- | :--- | :--- | :--- |
| Frozen lockfile check | `bun install --frozen-lockfile --dry-run` | **PASS** | Lockfile consistent |
| Production build | `vite build` (`compile_applet`) | **PASS** | Zero bundle errors |
| TypeScript check | `tsc --noEmit` (`lint_applet`) | **PASS** | 0 errors |
| Unit tests | `npm test` (`tests/vista.test.ts`) | **28/28 PASS** | `3.26s` (includes RC.5 Go-Live P0–P3, `$0` budget cap & HMAC webhook tests) |
| Integration tests | `npm run test:integration` (`tests/vista.integration.test.ts`) | **34/34 PASS** | `5.69s` (includes `/api/ops/go-live`, `/api/ops/ecosystem/*`, fail-closed `503` webhook) |
| Static Firestore rules check | `npm run test:rules` (`scripts/verify-firestore-rules.ts`) | **25/25 PASS** | 18 adversarial vectors verified statically |
| Firestore rules ESLint | `npx eslint firestore.rules` | **PASS** | 0 errors, 0 warnings |
| Live HTTP probes | `curl` against `http://127.0.0.1:3000` | **16/16 PASS** | `2.0ms`–`1.27s`; security headers, `6.0.0-rc.5`, `401`/`503` guards, SEO/RSS `200`, missing API `404` |
| Playwright Chromium E2E | `e2e/vista.spec.ts` (executablePath rev `1247`) | **5/5 PASS** | `14.2s` (desktop, mobile `390×844`, tablet `768×1024`) |
| Dependency audit | `bun audit --audit-level=moderate` | **0 crit / 0 high / 3 mod** | Build/lint tooling only (`glob@11.1.0`, `minimatch@11.0.13, 5.1.9, 10.2.6`) |
| Live Firestore Emulator | `npm run test:rules:emulator` (`tests/firestore.emulator.test.ts`) | **NOT RUN LOCALLY** | No Java JDK in container; configured for JDK 21 in GitHub Actions `firestore-rules-emulator` job |
| Live Vercel Preview E2E | `VISTA_E2E_BASE_URL=<preview>` | **NOT RUN LOCALLY** | No `.git` / Vercel Preview URL accessible from container |
