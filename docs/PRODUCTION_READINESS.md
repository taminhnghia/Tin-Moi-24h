# VISTA24 Production Readiness (V5.0.0-rc.1)

**Overall Status:** **Release Candidate Ready for Vercel Preview — Not Yet GA for Automated Billing/Email/Push**

---

## Verified Passed Gates (Evidence)

| Gate | Result |
|---|---|
| Production build (`vite build`) | PASS (lazy route chunks; `DeveloperPortalView` 18K) |
| TypeScript check (`tsc --noEmit`) | PASS (0 errors) |
| Unit tests (`npm test`) | PASS (**19/19**) |
| Integration tests (`npm run test:integration`) | PASS (**33/33** across 8 suites) |
| Playwright Chromium E2E (`e2e/vista.spec.ts`) | PASS (**5/5**, incl. `/developers` & mobile 390px) |
| Live API verification | `/api/health` (`5.0.0-rc.1`, 216 cached articles), `/api/vista/master-data`, `/api/market-intelligence/catalog`, `/api/v1/meta` (`X-Vista-License` + `X-Request-Id`) |
| `ads.txt` & sitemaps | `200 OK` (`/ads.txt`, `/sitemap.xml`, `/sitemap-news.xml`, `/sitemap-categories.xml`, `/rss.xml`) |
| `firestore.rules` | Linted & deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f` |

---

## Remaining External Gates Before V5.0 GA

1. **Vercel Production Environment & Verification:** Confirm env vars, Firebase Auth proxy (`/__/auth/*`), and custom domain (`vista24.asia`) in Vercel Preview → Production.
2. **Distributed Persistence:** Provision Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) and server-side Firebase Admin credentials so API keys, rate limits, dedup, analytics, and financial records survive cold starts and multi-instance scaling.
3. **Email Provider & Sender Verification:** Configure `RESEND_API_KEY` (or SMTP) and a verified `vista24.asia` sender domain before enabling newsletter sending.
4. **Licensed Market Feeds:** Connect licensed APIs for gold, FX, coffee, energy, and VN-Index before populating `MARKET_INTELLIGENCE_CATALOG` values.
5. **AdSense & Compliance Sign-off:** Verify real Slot IDs, Google-certified CMP where required, and legal pages on `vista24.asia`.
6. **Owner Review of `firestore.rules`:** Review deployed rules before broad public traffic ramp-up.
7. **Package Manager Note:** Repository uses `bun.lock` (no `package-lock.json`); CI should use `bun install --frozen-lockfile` rather than `npm ci`.
