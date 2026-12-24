# VISTA24 Security Review (V5.0.0-rc.1)

## 1. Summary of Verified Protections

- **Authentication & Role Access:** Firebase ID tokens verified server-side for protected routes. Administrative, commercial, and integration endpoints reject missing credentials (`401`) and insufficient roles (`403`).
- **Tenant Isolation:** Advertisers can only read/submit their own campaigns and invoices; developers can only list/revoke their own API keys (`403` on cross-tenant access).
- **API Key Hashing & One-Time Display:** B2B Data API keys (`v24_*`) are shown once at creation, stored only as SHA-256 hashes, enforce per-key scopes (`403`), daily quotas (`429`), and immediate revocation (`401`).
- **Input & Network Safety:** URL validation blocks private/loopback/metadata hosts and unsafe schemes (`javascript:`, `data:`). RSS parsing safely handles compressed feeds and strips BOMs. Untrusted text passed to AI models is wrapped inside strict boundary delimiters. CSV exports neutralize spreadsheet formula prefixes.
- **Indexing & Headers:** `X-Content-Type-Options: nosniff` and `X-Request-Id` set on API responses; `X-Robots-Tag: noindex, nofollow` applied to `/admin`, `/cms`, `/advertiser`, `/developers`, and `/api`; `public/robots.txt` disallows crawling private portals.
- **Zero Secret Leakage:** No API secrets or service credentials are exposed in frontend bundles; structured server logs omit credentials and personal data.

## 2. Known Operational Caveats (Pre-GA)

- **In-memory API Key Store:** Hashed developer API keys live in bounded server memory until persistent Redis/Firestore storage is connected on Vercel. Keys will reset across serverless cold starts.
- **Dependency Advisories:** Previous audit noted 3 moderate transitive advisories inside build/lint tooling (`glob` / `minimatch` via `vite-plugin-pwa` / `eslint`), not in runtime request handling.
- **Owner Review:** Review deployed `firestore.rules` and configure Upstash Redis + verified email sender + Firebase Admin credentials on Vercel before enabling commercial billing or public developer signups.
