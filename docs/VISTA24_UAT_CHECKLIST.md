# VISTA24 User Acceptance Testing (UAT) Checklist (`6.0.0-rc.2`)

Actionable manual UAT script for **TIM** on the **Vercel Preview** deployment before approving stable `6.0.0` Go-Live.

---

## A. Core Public Reading Experience
- [ ] Homepage (`/`) loads cleanly in Vietnamese (default) with breaking news, trending topics, featured stories, and clean navigation.
- [ ] Switch language to English (`EN`) and back to Vietnamese (`VI`); confirm no unintended mixed-language labels or layout breakage.
- [ ] Open a category (`/chuyen-muc/kinh-doanh`), an article detail page (`/tin/...`), `/original`, `/intelligence`, and `/media-kit`.
- [ ] Test Search / Command Palette (`Ctrl+K` → search → `Escape`).
- [ ] Toggle Dark Mode, test bookmarking, sharing, reading progress, and verify mobile viewport (`390px`) has zero horizontal overflow.
- [ ] Check PWA installability button/prompt (no API errors cached offline).

## B. Authentication & Authorized Business Workspaces
- [ ] Sign in with Google (`keita2610.vn@gmail.com`) and verify logout works cleanly.
- [ ] Open `/admin` → confirm CMS, Monetization Center, and **Operations Suite (`V6.0.0-rc.2`)** render.
- [ ] Open **Setup Wizard (21)** → filter by `P0`, search `redis`, click **Test Connection** on `firebase_auth` and `payos` (`DISABLED`).
- [ ] Open `/advertiser` as a separate non-admin account (verify tenant isolation — cannot view other advertisers' campaigns).
- [ ] Open `/developers` → verify Membership plans show billing disabled and API key creation/revocation works.
- [ ] Open Newsroom → verify all 11 bilingual templates load with citation minimums and human approval requirement.

## C. Commercial, AdSense & Safety Locks
- [ ] Confirm `/ads.txt` returns `200 text/plain` with `google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0`.
- [ ] Confirm Admin CMS ad previews send **zero** real ad requests.
- [ ] Confirm Membership & PayOS checkout remain disabled (`503`) while `VISTA_ENABLE_BILLING=false`.
- [ ] Run sandbox webhook check (`POST /api/ops/payments/payos/sandbox-verify`) as admin and verify redirect-only proof returns `400`.
- [ ] Verify unauthenticated requests to `/api/ops/integrations`, `/api/ops/persistence/report`, and `/api/ops/payments/payos/audit` return `401`.

## D. SEO & Readiness Endpoints
- [ ] Verify `/api/health` (`version: "6.0.0-rc.2"`), `/api/ready` (`200`), `/robots.txt`, `/sitemap.xml`, `/sitemap-categories.xml`, `/sitemap-news.xml`, and `/rss.xml`.
- [ ] Confirm `google-site-verification` meta tag is present in initial HTML source.

**Sign-off:** `[ ] Approved for Core Public Website Launch (Gate A)` · `[ ] Approved for Authenticated Business (Gate B)` · `[ ] Commercial/Ads/Billing Hold (Gates C–F)`
