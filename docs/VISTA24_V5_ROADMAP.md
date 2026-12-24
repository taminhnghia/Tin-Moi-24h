# VISTA24 V5 Roadmap

**Current Verified Baseline**: `4.8.0` (2026-12-24)  
**Next Milestone**: `4.9.0` (Live Commercial Activation on Vercel) → `5.0.0` (AI Intelligence & Media Platform)

## V4.9 — Live Production Activation Gates
1. **Cross-Instance Persistence**: Provision Upstash Redis REST (`UPSTASH_REDIS_REST_*`) and optional IAM Firestore credentials on Vercel.
2. **Email Delivery**: Configure Resend/SMTP + SPF/DKIM DNS verification (`NEWSLETTER_SENDER_VERIFIED=true`) and verify live double opt-in & bounce handling.
3. **AdSense & CMP**: Verify `ads.txt`, Search Console sitemaps, Funding Choices TCF v2.2 consent withdrawal, real Slot IDs, and read-only OAuth earnings on `https://vista24.asia/`.
4. **Core Web Vitals**: Measure real CrUX field `LCP`/`CLS`/`INP` and split `firebase-vendor` (`1.7M` raw) further if needed.

## V5.0 — Intelligence & Commercial Scale
- **Paid Subscriptions & Checkout**: Enable Stripe/VNPay/MoMo only after legal, tax, e-invoicing, and webhook signature verification.
- **Multi-Model AI Intelligence**: Cost-budgeted Gemini/Groq/OpenRouter routing with citation verification, sector briefings, and executive digests.
- **Advertiser Self-Service Analytics**: Durable campaign pacing, viewability reports, automated invoice PDFs, and verified agency commissions.
- **Continuous CI/CD**: Automated GitHub Actions running `bun install --frozen-lockfile`, `tsc`, `eslint firestore.rules`, unit/integration/E2E tests, and Vercel Preview promotion gates.
