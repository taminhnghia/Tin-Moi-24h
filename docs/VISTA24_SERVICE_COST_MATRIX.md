# VISTA24 Service Cost Matrix (`6.0.0-rc.2`)

Free-tier-first cost structure ensuring **`$0/month` fixed cost** during Preview & early testing, with predictable upgrades only when real traffic or revenue requires them. No paid subscriptions are enabled automatically.

| Provider | Tier | Preview / Starter Cost | Commercial Scale Cost (Est.) | Commercial Restriction / Trigger |
|---|---|---:|---:|---|
| **Vercel** | P0 | `$0` (Hobby) | `~$20/mo` (Pro) | Hobby is non-commercial; upgrade to Pro for commercial launch. |
| **Firebase Firestore & Auth** | P0 | `$0` (Spark free tier) | Metered on Blaze (`~$1–$25/mo` early) | Upgrade to Blaze for PITR backups or quota growth. |
| **Firebase Admin IAM** | P0 (Opt-in) | `$0` | `$0` (no extra fee) | Requires owner-confirmed upgraded GCP project. |
| **Upstash Redis REST** | P0 | `$0` (Free tier) | `~$1–$10/mo` | Upgrade if daily commands exceed free tier. |
| **Google Gemini API** | P0 | `$0` (Free tier w/ RPM caps) | Token-metered (set budget alerts) | Use strict caps (`VISTA_AI_DAILY_QUOTA=800`). |
| **Google Search Console** | P0 | `$0` | `$0` | Free. |
| **Google Analytics 4** | P1 | `$0` | `$0` | Consent Mode v2 required before tracking. |
| **Google AdSense & CMP** | P1 | `$0` cost | Revenue share | Requires Google domain approval & CMP if applicable. |
| **Resend (Email)** | P1 | `$0` (Starter free tier) | `~$20/mo` | Upgrade when exceeding free monthly email sends. |
| **SMTP Relay** | P1 (Opt.) | `$0`–`$15/mo` | Provider dependent | Strict daily send caps on standard mail servers. |
| **Sentry** | P1 | `$0` (Developer tier) | Paid team plan if needed | Upgrade for longer retention / team alerts. |
| **Groq / OpenRouter** | P2 (Opt.) | `$0` (Unset / free caps) | Prepaid / pay-as-you-go | Enable only if secondary AI fallback needed. |
| **Social / Telegram / SOCIVI** | P2 (Opt.) | `$0` on VISTA24 side | Scheduler pricing if used | Human approval required. |
| **PayOS / Stripe / VNPay / MoMo** | P2 (Disabled) | `$0` while `DISABLED` | Per-transaction gateway fees | Activate only after legal/tax approval & `VISTA_ENABLE_BILLING=true`. |

**Total Estimated Monthly External Cost:** **`$0/month`** (Preview/RC) → **`~$21–$75/month`** (early commercial production, excluding metered AI tokens and payment gateway fees).
