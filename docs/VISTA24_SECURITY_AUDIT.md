# VISTA24 Security Audit — `6.0.0-rc.4`

## Plain-Language Security Summary
- **Server-side identity & role enforcement:** Protected API routes verify signed Firebase ID tokens against Google's public certificates and enforce an explicit 11-role newsroom hierarchy (`reader` through `editor_in_chief`, `administrator`, and `super_admin`). Unauthenticated requests to demo tools, payment audit trails, coupons, and refund endpoints are rejected with HTTP `401`.
- **Safe demo/production separation:** Synthetic demo fixtures and demo reset actions are strictly blocked (`403`) in production and whenever `VISTA_DEMO_MODE` is not `true`. When demo mode is intentionally enabled in non-production, both HTTP headers (`X-Robots-Tag: noindex, nofollow`) and HTML meta tags prevent search engines from indexing demo pages.
- **Payment & financial safety:** Automated online billing stays disabled (`VISTA_ENABLE_BILLING=false`). Live PayOS webhook handling requires valid signatures, exact integer VND amounts, matching `VND` currency, status code `00`, authoritative server-side invoice lookup, and durable duplicate protection (fails closed with HTTP `503` in production if Redis is missing). Browser redirect parameters are never accepted as proof of payment.
- **Editorial AI oversight:** Drafts assisted by AI without citations, sponsored content, and sensitive topics (health, law, finance, tax, security, disasters) are automatically flagged `high` risk and require human review. Automated flags are clearly documented as warnings, never proof of factual accuracy.
- **Outbound network & webhook protection:** External RSS, image, and ecosystem webhook URLs (including SOCIVI and TIM Tech Hub) pass strict URL validation and DNS-level private-network blocking before any request is sent.
- **Firestore rules & indexes:** 25/25 static rule checks pass, ESLint reports 0 errors and 0 warnings, and composite indexes (`firestore.indexes.json`) match actual app queries. The runtime Java emulator test suite is ready to run in GitHub Actions.
- **HTTP security headers verified live:** `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Permitted-Cross-Domain-Policies: none`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Request-Id`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.

## Dependency Security (`bun audit`)
- **Critical:** 0
- **High:** 0
- **Moderate:** 3 (`glob` and `minimatch` inside dev/build tooling: `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`). None are runtime browser or API dependencies; forced major overrides were avoided to prevent breaking toolchains.

## Owner Actions Before Going Live
- Provision Upstash Redis REST in Vercel Production before turning on any live payment webhook.
- Keep `VISTA_DEMO_MODE=false`, `VISTA_ENABLE_BILLING=false`, `VISTA_ENABLE_AUTO_PUBLISH=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` until formal legal/editorial approval.
- Run the runtime Firestore rules emulator job in GitHub Actions after pushing `6.0.0-rc.4`, and deploy `firestore.indexes.json` when convenient.
- Do not add broad service-account private keys unless project ownership and least-privilege access are confirmed.
