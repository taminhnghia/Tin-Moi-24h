# VISTA24 V4.6.0 Production Checklist

## Pre-Deploy (Code & Rules)
- [x] `package.json` renamed to `vista24` and version bumped to `4.6.0`
- [x] `src/lib/version.ts` and `server/vistaCore.ts` synced to `4.6.0`
- [x] `firestore.rules` linted (`npx eslint firestore.rules`, exit 0) and deployed
- [x] `npm run lint` (`tsc --noEmit`) passed with 0 errors
- [x] `vite build` (`compile_applet`) succeeded
- [x] Unit tests `14/14` and integration tests `26/26` passed
- [x] `VISTA_ENABLE_BILLING=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_PUSH_BACKEND_VERIFIED=false` preserved
- [ ] Run Playwright E2E (`npx playwright test`) in GitHub Actions CI or local machine with Chromium installed

## Required Vercel Environment Variables
Set in Vercel Dashboard → Settings → Environment Variables (never commit secrets):
- `FIREBASE_PROJECT_ID=gen-lang-client-0963983235`
- `VITE_FIREBASE_PROJECT_ID=gen-lang-client-0963983235`
- `APP_URL=https://vista24.asia`
- `ADSENSE_CLIENT_ID=ca-pub-3643806559525282`
- `VITE_ADSENSE_CLIENT_ID=ca-pub-3643806559525282`
- Optional: `ADSENSE_OAUTH_CLIENT_ID`, `ADSENSE_OAUTH_CLIENT_SECRET`, `ADSENSE_OAUTH_REFRESH_TOKEN`, `ADSENSE_ACCOUNT_ID`
- Optional: `VITE_GA4_MEASUREMENT_ID` (Consent Mode v2 defaults to `denied`)
- Optional: `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`
- Optional: `REDIS_URL`

## Post-Deploy Verification on `https://vista24.asia/`
- [ ] `curl -i https://vista24.asia/ads.txt` returns `HTTP 200`, `text/plain`, and contains `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`
- [ ] `curl -i https://vista24.asia/sitemap.xml` returns `HTTP 200` with `/chuyen-muc/phap-luat`
- [ ] `curl -i https://vista24.asia/tin/khong-ton-tai` returns `HTTP 404`
- [ ] Verify in DevTools Network that `adsbygoogle.js` does **NOT** fire while consent is unset/rejected
- [ ] Review deployed `firestore.rules` before opening to large public traffic
- [ ] Confirm AdSense approval status directly in Google AdSense Console (do not assume approval)
- [ ] Configure Google Funding Choices TCF v2.2 CMP URL if serving EEA/UK/CH visitors
- [ ] Obtain legal counsel review for Vietnam Decree 13/2023/ND-CP before enabling commercial billing or personalized ads
