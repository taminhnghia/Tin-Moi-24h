# VISTA24 Live Integration Status Matrix (V4.8.0)

**Checked At**: 2026-12-24 (local runtime verification against `http://127.0.0.1:3000`)  
Live endpoint for Admins: `GET /api/vista/integrations` (also shown in **Admin CMS → System & V4.8**).

| Integration | Status | Verified Runtime Detail |
| :--- | :--- | :--- |
| **Firebase Auth (JWT Verification)** | `CONNECTED` | Strict server-side JWT verification active; client Google Auth configured for `gen-lang-client-0963983235`. |
| **Firestore (Client SDK)** | `CONNECTED` | Database `ai-studio-89b79170-d4b8-4924-aa4c-007456a2849f`; rules linted & deployed (`V4.8.0`). |
| **Firestore (Server IAM REST)** | `NOT_CONFIGURED` | Optional server-side IAM credentials unset; financial writes block silent RAM fallback in prod. |
| **Redis (Upstash REST)** | `NOT_CONFIGURED` | `UPSTASH_REDIS_REST_URL` / `TOKEN` unset; bounded per-instance memory active. `SET NX` error vs duplicate semantics fixed & unit-tested. |
| **RSS News Data Engine** | `DEGRADED` (60/63 healthy) | **60 healthy**, **3 degraded**, **0 open circuits**, **216 live articles** cached after fixing raw gzip decompression (`0x1f 0x8b`). |
| **AI Providers (Gemini/Groq/OpenRouter)** | `NOT_CONFIGURED` | Keys unset in this runtime; endpoints honestly return `503 NO_PROVIDER` with zero fabricated text. |
| **Google AdSense Management API** | `NOT_CONFIGURED` | Publisher `ca-pub-3643806559525282` preserved & `/ads.txt` returns `200`; OAuth secrets unset on this runtime. |
| **Email / Newsletter Delivery** | `NOT_CONFIGURED` | No `RESEND_API_KEY` or SMTP credentials; double opt-in/unsubscribe/bounce APIs work, email dispatch stays disabled (`sent: false`). |
| **Automated Payments / Billing** | `NOT_CONFIGURED` | Intentionally disabled (`VISTA_ENABLE_BILLING=false`, no Stripe/VNPay/MoMo keys). |
| **Google Search Console Verification** | `CONNECTED` | `<meta name="google-site-verification" content="zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws" />` verified in initial HTML response. |
