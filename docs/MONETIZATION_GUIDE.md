# VISTA24 Monetization & Compliance Guide (V1.1 / Platform V4.6.0)

## 1. Google AdSense Configuration
- **Publisher ID**: `ca-pub-3643806559525282` (`cert: f08c47fec0942fa0`).
- **Authorized sellers file**: Served at `GET /ads.txt` (`HTTP 200`, `text/plain`). Always verify on `https://vista24.asia/ads.txt` after deploy.
- **Script Loading Rules**:
  - Removed unconditional inline script from `index.html`.
  - `loadAdSenseScriptOnce()` injects `adsbygoogle.js` **at most once**, only on production hosts (`vista24.asia`, `www.vista24.asia`), never on `/admin`, `/cms`, `/policies`, or error paths, never when `globalEnabled === false`, and **never while `consent === 'unset'` or `'rejected'`**.
- **8 Independent Placements**: `homepage_top`, `homepage_infeed`, `desktop_sidebar`, `category_infeed`, `article_incontent`, `article_bottom`, `footer_banner`, `mobile_responsive`. Leave Slot ID blank until you create real Ad Units in Google AdSense — **never use fake Slot IDs**.
- **Emergency Kill Switch**: Available in **Admin → Monetization → Overview**. Immediately sets `globalEnabled = false` in Firestore `settings/monetization` and mirrors to the server.

## 2. Consent & CMP Transparency
- Centralized reactive store: `src/lib/consent.ts` (`tm24_consent_ads_v1`, `tm24_consent_analytics`).
- Readers can reopen preferences anytime via **Cookie Preferences / Cài đặt Cookie** in the footer or **Policies → Cookie & CMP**, and can withdraw all consent with one click.
- **Important Legal Notice**: The built-in VISTA24 consent banner is local preference storage only and is **NOT a Google-certified TCF v2.2 CMP**. If serving readers in EEA/UK/Switzerland, configure your Google Funding Choices URL (`https://fundingchoicesmessages.google.com/...`) inside **Monetization → AdSense & CMP**.

## 3. AdSense Management API (Real Earnings Only)
- Uses strict ownership verification in `server/vistaAdSenseApi.ts`: **never falls back to `accounts[0]`**. If the authenticated account does not match `ADSENSE_ACCOUNT_ID` or `ca-pub-3643806559525282`, the server returns `403 account_mismatch`.
- Handles 9 explicit states: `connected`, `not_connected`, `unauthorized`, `forbidden`, `quota_exceeded`, `account_mismatch`, `pending_approval`, `zero_revenue`, `unavailable`.
- Optional Vercel server-side env vars (keep secrets out of `VITE_*`):
  - `ADSENSE_OAUTH_CLIENT_ID`
  - `ADSENSE_OAUTH_CLIENT_SECRET`
  - `ADSENSE_OAUTH_REFRESH_TOKEN`
  - `ADSENSE_ACCOUNT_ID`

## 4. Direct Advertising, Contracts & Viewable Tracking
- Revenue ledger separates **Estimated (AdSense API)**, **Contracted**, **Invoiced**, and **Collected** cash.
- Direct impressions use `IntersectionObserver` (`threshold: 0.5`, ≥1000ms continuous visibility).
- `POST /api/monetization/track` applies rate limiting, bot User-Agent filtering (`filtered_bot`), and bounded TTL deduplication (`deduplicated`).
- All direct banners and sponsored articles enforce `isSafeExternalUrl()` (`http`/`https` only), clear **"Tài trợ / Sponsored"** disclosure labels, and `rel="noopener noreferrer sponsored nofollow"`.
