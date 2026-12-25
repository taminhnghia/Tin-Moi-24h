# VISTA24 Cost Control & Free-Tier Strategy (`6.0.0-rc.1`)

Free-tier-first architecture designed to keep fixed infrastructure costs at **$0/month during Preview & early launch**, scaling predictably only when real traffic and revenue justify upgrades.

> **No auto-paid subscriptions:** VISTA24 does not automatically enable paid API tiers, cloud upgrades, or live billing. Owner approval is required before upgrading any provider.

---

## 1. Monthly External Cost Estimate Matrix

| Service | Role | Starter / Preview Cost | Scale / Commercial Cost (Est.) | Upgrade Trigger |
|---|---|---:|---:|---|
| **Vercel** | Hosting, CDN & Serverless API | `$0` (Hobby, non-commercial) | `~$20/mo` (Pro) | Commercial launch / team seats / higher function limits |
| **Firebase Firestore & Auth** | Durable DB & Unified Login | `$0` (Spark free tier) | Metered on Blaze (typically `$1–$25/mo` early growth) | PITR backups or read/write quota expansion |
| **Upstash Redis REST** | Cache, dedup, locks & state | `$0` (Free tier) | `~$1–$10/mo` (pay-as-you-go) | Exceeding daily free command quota |
| **Google Gemini API** | Primary AI summarization | `$0` (Free tier w/ RPM limits) | Token-metered (set budget alerts) | Commercial SLA or higher daily volume |
| **Google Search Console** | SEO indexing & sitemaps | `$0` | `$0` | Always free |
| **Google Analytics 4** | Consent-gated analytics | `$0` | `$0` | Always free (standard property) |
| **Google AdSense** | Display monetization | `$0` cost | Revenue share | Requires Google domain approval & CMP |
| **Resend (Email)** | Double opt-in & newsletter | `$0` (Free starter tier) | `~$20/mo` | Exceeding free monthly send limit |
| **Sentry** | External error monitoring | `$0` (Developer tier) | Paid team plan if needed | Higher monthly error event volume |
| **Groq / OpenRouter** | Optional AI fallbacks | `$0` (disabled / free limits) | Prepaid / pay-as-you-go | Only if redundancy needed |
| **Social / Telegram APIs** | Distribution (human-approved) | `$0` | `$0` (API limits apply) | Only if official apps approved |
| **PayOS / Stripe / VNPay / MoMo** | Payments (`DISABLED`) | `$0` while OFF | Per-transaction fees | Only after legal/tax approval & `VISTA_ENABLE_BILLING=true` |

**Estimated total:** **`$0/month`** in Preview/RC testing; **`~$21–$75/month`** when moving into commercial Pro/Blaze/Email/Redis production scale (excluding metered AI tokens and transaction fees).

---

## 2. Built-In Technical Cost Controls

- **Hard AI Quota Caps:** `VISTA_AI_DAILY_QUOTA=800` (per instance) and `VISTA_AI_USER_DAILY_QUOTA=120` (per user) prevent runaway token bills. Lower both on Preview deployments.
- **API Rate Limiting:** `VISTA_RATE_LIMIT_PER_MIN=180` protects serverless functions and upstream feeds from abusive traffic bursts.
- **SWR & Distributed Caching:** RSS snapshots and public endpoints cache responses to minimize redundant upstream fetches and serverless compute duration.
- **Safe Retry Backoff & Dead-Letter Bounding:** Automation jobs (`server/vistaAutomation.ts`) apply exponential backoff and route persistent failures to a bounded dead-letter queue instead of infinite retry loops.
- **Admin Emergency Switches:** Instant **Pause All Workflows** (`POST /api/ops/automation/pause-all`) and AdSense placement toggles prevent unwanted spend or broken inventory behavior.
- **Optional Providers Stay Disabled:** `firebase_admin`, `groq`, `openrouter`, social channels, and payment gateways incur `$0` while left unconfigured/disabled.
