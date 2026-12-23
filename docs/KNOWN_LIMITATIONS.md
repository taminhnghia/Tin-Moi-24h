# VISTA24 v4.5.0 — Known Limitations

1. **Per-Instance Serverless State**
   - In-memory LRU cache (`MemoryLruCacheStore`), RSS circuit breakers, AI daily quota counters (`quotaScope: 'per-instance'`), corrections intake queue, and the bounded server audit log reset on serverless cold starts.
   - `FirestoreCacheAdapter` and `RedisCacheAdapter` exist as guarded interfaces and remain `NOT_CONFIGURED` until external credentials are provisioned.

2. **Playwright E2E Not Executed in This Container**
   - `playwright.config.ts`, `e2e/vista.spec.ts`, and `package.json`'s `test:e2e` script are provided along with a GitHub Actions `e2e` job, but `@playwright/test` and Chromium binaries are not installed in this build container. Do not treat E2E as passing until executed in CI or locally.

3. **Zero-IAM Firebase Token Verification**
   - `server/vistaAuth.ts` verifies RS256 signatures, issuer, audience, `iat`, `exp`, `nbf`, and X.509 certificate validity windows against Google's public certs with `kid`-rotation refetch.
   - It does **not** perform real-time Firebase token revocation checks (`revocationCheckActive: false`) or automated Firebase Auth account deletion because no service account key is required/configured.

4. **AI Features Require Server-Side Keys**
   - Without `GEMINI_API_KEY` (or optional `GROQ_API_KEY` / `OPENROUTER_API_KEY`), endpoints such as `POST /api/ai/intelligence` and `POST /api/vista/impact` honestly return `503` with `errorCode: "NO_PROVIDER"`. No AI text or citations are fabricated.

5. **Market Indicators & Alerts**
   - Market snapshot figures come from delayed public feeds and include explicit source/delay notices. They are not real-time trading quotes.
   - Browser/tab notifications work while open; background Web Push remains `DISABLED` (`VISTA_PUSH_BACKEND_VERIFIED=false`).

6. **Build-Time Transitive Audit Advisories**
   - Earlier `bun audit` reported 3 moderate transitive advisories in `glob`/`minimatch` under build/lint dependencies (`vite-plugin-pwa`, `eslint`, `@firebase/eslint-plugin-security-rules`). Zero runtime app-code advisories were reported.

7. **Google AdSense**
   - Existing UI slot (`AdSenseSlot.tsx`) and Admin CMS configuration (`settings/adsense`) are present, but `public/ads.txt` is not yet committed.

8. **Local-Only Personalization Data**
   - `My Day 2.0` layout (`tm24_myday_layout_v1`), `Business Radar 2.0` archived reports (`tm24_radar_reports_v1`), Event Graph follows/notes, and guest Research Workspace notes persist in browser `localStorage` unless backed by a signed-in Firestore sync path.
