# VISTA24 — Environment Variables Master Data (`5.6.0-rc.1`)

Never commit secret values to Git. Client-side (`VITE_*`) variables are bundled into browser JavaScript — place **only** public non-secret identifiers there.

| Variable | Scope | Requirement | Default / Safe Value | Purpose |
| --- | --- | --- | --- | --- |
| `SITE_URL` | Server | Required (Prod) | `https://vista24.asia` | Canonical URLs, sitemaps, SSR meta |
| `FIREBASE_PROJECT_ID` | Server | Required | `gen-lang-client-0963983235` | Google X509 JWT token verification |
| `VITE_FIREBASE_API_KEY` | Client | Required | *(from Firebase Console)* | Firebase client SDK config (public identifier) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | Required | `vista24.asia` or `.firebaseapp.com` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Client | Required | `gen-lang-client-0963983235` | Firebase client project |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | Required | *(from Firebase Console)* | Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | Required | *(from Firebase Console)* | Sender ID |
| `VITE_FIREBASE_APP_ID` | Client | Required | *(from Firebase Console)* | App ID |
| `VITE_FIREBASE_DATABASE_ID` | Client | Required | `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` | Firestore named database ID |
| `UPSTASH_REDIS_REST_URL` | Server | Recommended | *(empty)* | Upstash Redis REST URL (`https://...`) |
| `UPSTASH_REDIS_REST_TOKEN` | Server | Recommended | *(empty)* | Upstash Redis REST Bearer token |
| `FIREBASE_CLIENT_EMAIL` | Server | Optional | *(empty)* | Only if owner upgrades to server-side Admin IAM |
| `FIREBASE_PRIVATE_KEY` | Server | Optional | *(empty)* | Only if owner upgrades to server-side Admin IAM |
| `GEMINI_API_KEY` | Server | Recommended | *(empty)* | Primary AI gateway key |
| `GROQ_API_KEY` | Server | Optional | *(empty)* | Secondary AI fallback key |
| `OPENROUTER_API_KEY` | Server | Optional | *(empty)* | Tertiary AI fallback key |
| `VISTA_AI_DAILY_QUOTA` | Server | Optional | `800` | Daily server AI request cap |
| `RESEND_API_KEY` | Server | Recommended | *(empty)* | Transactional email & newsletter provider |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | Server | Optional | *(empty)* | Alternative SMTP transport |
| `NEWSLETTER_FROM_EMAIL` | Server | Recommended | *(empty)* | Verified sender email address |
| `NEWSLETTER_SENDER_VERIFIED` | Server | Required for send | `false` | Set `true` only after SPF/DKIM verified |
| `GSC_VERIFICATION` | Server | Required | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Initial HTML GSC meta verification |
| `VITE_GSC_VERIFICATION` | Client | Required | `zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws` | Client GSC meta sync |
| `VITE_GA4_MEASUREMENT_ID` | Client | Recommended | *(empty)* | GA4 property ID (Consent Mode v2 gated) |
| `ADSENSE_PUBLISHER_ID` | Server | Required (Ads) | `ca-pub-3643806559525282` | Serves `/ads.txt` & AdSense config |
| `VISTA_ENABLE_AUTO_PUBLISH` | Server | Safety Lock | `false` | Keep `false` until editorial approval |
| `VISTA_ENABLE_BILLING` | Server | Safety Lock | `false` | Keep `false` until payment & legal approval |
| `VISTA_PUSH_BACKEND_VERIFIED` | Server | Safety Lock | `false` | Keep `false` until push worker verified |
| `STRIPE_SECRET_KEY` / `VNPAY_HASH_SECRET` / `MOMO_SECRET_KEY` | Server | Optional | *(empty)* | Commercial payment gateways (disabled) |
| `FACEBOOK_PAGE_ID` / `FACEBOOK_PAGE_ACCESS_TOKEN` | Server | Optional | *(empty)* | Official Facebook Page publishing |
| `LINKEDIN_ORG_URN` / `LINKEDIN_ACCESS_TOKEN` | Server | Optional | *(empty)* | Official LinkedIn publishing |
| `THREADS_USER_ID` / `THREADS_ACCESS_TOKEN` | Server | Optional | *(empty)* | Official Meta Threads publishing |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHANNEL_ID` | Server | Optional | *(empty)* | Official Telegram Channel publishing |
| `SOCIVI_WEBHOOK_URL` / `SOCIVI_WEBHOOK_SECRET` | Server | Optional | *(empty)* | Outbound signed webhook for SOCIVI scheduler |
| `SENTRY_DSN` | Server | Recommended | *(empty)* | Error alerting & monitoring |

## Note on Existing Browser LocalStorage Keys
- Preserve all `tm24_*` keys in user browsers for backward compatibility with saved preferences, bookmarks, and consent records.
