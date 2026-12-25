# VISTA24 Production Readiness (V5.0.0-rc.1 + V5.3–V5.5 Operations Suite)

**Status:** **Release Candidate Ready for Vercel Preview — Do NOT Promote to Stable GA Until External Gates Pass**

## Verified Passing Gates
- `vite build`: **PASS**
- `tsc --noEmit`: **PASS (0 errors)**
- Unit tests (`npm test`): **21 / 21 PASS**
- Integration tests (`npm run test:integration`): **34 / 34 PASS (8 suites)**
- Playwright Chromium E2E (`e2e/vista.spec.ts`): **5 / 5 PASS**
- **Total Automated Verification: 60 / 60 PASS**
- Live smoke checks on port 3000: `/api/health` (`200`), `/ads.txt` (`200`), unauthenticated `/api/ops/executive` (`401`), `/api/ops/integrations` (`401`), `/api/ops/export` (`401`).
- `firestore.rules` linted and deployed to `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`.

## Remaining External Owner Actions Before Stable GA
1. **Vercel Preview → Production:** Set separate Preview vs Production env vars, verify Firebase Auth proxy (`/__/auth/*`), and confirm `vista24.asia`.
2. **Durable Persistence:** Configure `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and server-side Firebase Admin IAM persistence so API keys, automation logs, CRM, newsroom assignments, and finance entries survive serverless cold starts.
3. **Email & Social Providers:** Verify `NEWSLETTER_FROM_EMAIL` + `RESEND_API_KEY` (or SMTP) and optional Facebook/LinkedIn/Threads/Telegram/SOCIVI tokens before enabling dispatch.
4. **Licensed Market Feeds & Payments:** Connect licensed market data APIs and verified payment processors before activating live quotes or billing (`VISTA_ENABLE_BILLING=false` remains enforced).
5. **AdSense & Compliance:** Confirm real Slot IDs, Google-certified CMP, and legal pages on `vista24.asia`.
6. **Owner Security Review:** Review deployed `firestore.rules` before broad public traffic ramp-up.
7. **CI Lockfile:** Repo uses `bun.lock` (no `package-lock.json`); run `bun install --frozen-lockfile`.
