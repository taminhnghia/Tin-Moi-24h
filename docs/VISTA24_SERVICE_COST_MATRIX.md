# VISTA24 Service & Cost Matrix (`6.0.0-rc.5`)

Free-first activation order (**P0 → P1 → P2 → P3**) for all **24** providers tracked in the **Go-Live Control Center** (`/api/ops/go-live`). VISTA24 never auto-enables paid subscriptions and defaults to **`VISTA_AI_MONTHLY_BUDGET_USD=0`**.

> Pricing notes below are rough public starter-tier references for planning only; verify current provider terms and pricing before enabling any paid tier.

| Priority | Provider ID | Service | Role | Required / Optional | Starter / Free-Tier Note | Default Status in RC.5 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P0** | `vercel` | Vercel Hosting | Serverless API, CDN & `vista24.asia` routing | Required | Hobby free (non-commercial) / Pro when commercial | `NOT CONFIGURED` (local runtime) |
| **P0** | `firebase_firestore` | Firebase Firestore | Durable database (`ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`) | Required | Spark free tier; Blaze for PITR backups | `VERIFIED` (auth + config) |
| **P0** | `firebase_auth` | Firebase Authentication | Google/Email login & X509 JWT verification | Required | Free MAU quota for Google/Email | `VERIFIED` |
| **P0** | `firebase_admin` | Firebase Admin SDK (IAM) | Optional server privileged writes & revocation checks | Optional | No extra fee beyond Firestore | `NOT CONFIGURED` |
| **P0** | `redis` | Upstash Redis REST | Distributed cache, rate limits, locks & dedup | Recommended | Free starter tier; pay-as-you-go above cap | `NOT CONFIGURED` |
| **P0** | `sentry` | Sentry Error Monitoring | Exception alerting & stack traces | Recommended | Developer free tier | `NOT CONFIGURED` |
| **P1** | `gemini` | Google Gemini API | Primary summarization, impact & brief generation | Recommended | Free tier rate caps; `$0` default budget cap | `NOT CONFIGURED` |
| **P1** | `resend` | Resend Email API | Primary transactional & newsletter delivery | Recommended | Starter free tier; SPF/DKIM required | `NOT CONFIGURED` |
| **P1** | `smtp` | Verified SMTP Relay | Alternative mail transport | Optional | Provider-dependent | `NOT CONFIGURED` |
| **P1** | `gsc` | Google Search Console | Domain verification & sitemaps | Required | Free | `VERIFIED` |
| **P1** | `ga4` | Google Analytics 4 | Consent Mode v2 gated analytics | Recommended | Free | `NOT CONFIGURED` |
| **P1** | `adsense` | Google AdSense & CMP | Consent-gated display ads (`ca-pub-3643806559525282`) | Recommended | Revenue-share; requires approval + CMP | `CONFIGURED` (`/ads.txt` live) |
| **P2** | `payos` | PayOS (Vietnam VietQR) | Bank-transfer/VietQR webhook adapter | Optional | `$0` while disabled (`VISTA_ENABLE_BILLING=false`) | `DISABLED` |
| **P2** | `socivi` | SOCIVI Scheduler Webhook | Signed social scheduling & incident contract | Optional | Dry-run mode until URL & HMAC secret set | `NOT CONFIGURED` |
| **P2** | `tim_tech_hub` | TIM Tech Hub Bridge | Signed cross-ecosystem tech brief & incident bridge | Optional | Dry-run mode until URL & HMAC secret set | `NOT CONFIGURED` |
| **P2** | `facebook` | Facebook Page API | Official Meta Graph publishing | Optional | Free within Meta rate limits | `NOT CONFIGURED` |
| **P2** | `linkedin` | LinkedIn Organization API | Company Page publishing | Optional | Free within LinkedIn quotas | `NOT CONFIGURED` |
| **P2** | `threads` | Meta Threads API | Short update publishing | Optional | Free within Meta quotas | `NOT CONFIGURED` |
| **P2** | `telegram` | Telegram Bot Channel | Breaking/daily brief broadcasts | Optional | Free | `NOT CONFIGURED` |
| **P3** | `payments_existing` | Stripe / VNPay / MoMo | Alternative card/wallet gateways | Optional | `$0` while disabled (`VISTA_ENABLE_BILLING=false`) | `DISABLED` |
| **P3** | `groq` | Groq Fallback API | Secondary fast AI fallback | Optional | Free tier RPM caps | `NOT CONFIGURED` |
| **P3** | `openrouter` | OpenRouter Fallback API | Tertiary multi-model AI fallback | Optional | Free models / prepaid credit | `NOT CONFIGURED` |
| **P3** | `youtube` | YouTube Data API | Video briefing metadata & channel sync | Optional | Free daily quota units | `NOT CONFIGURED` |
| **P3** | `tiktok` | TikTok Content Posting API | Short-video queue for approved updates | Optional | Free subject to app review | `NOT CONFIGURED` |

## Cost Guardrails Enforced in Code
- `VISTA_AI_MONTHLY_BUDGET_USD=0` (default): enforces free-tier-only guard (`freeTierOnlyEnforced: true`).
- `VISTA_AI_DAILY_QUOTA=800` and `VISTA_AI_MONTHLY_QUOTA=15000`: alert triggers at `80%` utilization.
- `autoSwitchToPaid: false` and `paidServicesAutoEnabled: false`: never silently switches to paid providers.
