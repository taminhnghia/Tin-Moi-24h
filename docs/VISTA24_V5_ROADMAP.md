# VISTA24 — V5.0 Public Beta Roadmap

## Why V4.5.0 Instead of V5.0.0-beta Today
V5.0 Public Beta requires **executed** end-to-end browser verification and durable production operational controls. Inside this build container, Playwright/Chromium is not installed and persistent Redis/Firestore server-side cache adapters are not yet configured. Following strict honesty standards, this release ships as **`4.5.0`** rather than claiming `5.0.0-beta`.

## Acceptance Gates for `5.0.0-beta`
1. **Executed Playwright E2E Suite** — Run `.github/workflows/ci.yml` `e2e` job on GitHub Actions with Chromium installed covering public reading, VI/EN switching, My Day 2.0, Event Graph 2.0, Business Radar 2.0, and ArticleReader AI error states.
2. **Durable Server-Side State** — Enable `FirestoreCacheAdapter` or `RedisCacheAdapter` (`REDIS_URL`) for cross-instance RSS snapshots, circuit breakers, AI quota counters (`quotaScope: 'global'`), corrections intake, and audit logs.
3. **IAM & Token Revocation** — Optional Firebase Admin SDK service account for server-side token revocation checks and automated Auth account deletion.
4. **External Verification** — Run real Lighthouse / Core Web Vitals checks against deployed `https://vista24.asia/` and confirm `public/ads.txt` if enabling Google AdSense.
5. **Legal & Compliance Review** — Complete publisher attribution review, privacy policy localization audit, and keep commercial billing/auto-publish disabled until sign-off.

## Non-Goals Before Beta Approval
- Enabling automated unattended publishing (`VISTA_ENABLE_AUTO_PUBLISH` stays `false`).
- Enabling live payments (`VISTA_ENABLE_BILLING` stays `false`).
- Bypassing publisher paywalls.
