# VISTA24 Operations Manual (V5.3–V5.5)

## 1. Unified Workspaces (Single Authentication)

- **Readers & Members:** `/` (News, Reader, Audio, My Day, Event Graph, Research), `/intelligence` (V5 Intelligence), `/original` (VISTA Original), `/developers` (Membership & B2B Data API v1).
- **Advertisers & Partners:** `/media-kit` (public rates/inquiries), `/advertiser` (self-service tenant-isolated portal).
- **Editorial & Admin Staff:** `/cms` (Admin CMS → Articles, Original Content Studio, Commercial Hub, Monetization Center, Analytics, SEO Diagnostics, **Operations V5.3–V5.5**, System & V5).

## 2. Daily Editorial & Operational Checklist

1. Check **Executive** & **Sources** tabs for degraded feeds and availability %.
2. Review **Newsroom 360** assignments and ensure every article marked `approved`/`done` has sources verified, fact-check completed, and human sign-off.
3. Approve pending **Social / SOCIVI** drafts before dispatch; verify provider status shows `PROVIDER_CONFIRMED` (never assume sent if status is `NOT_CONFIGURED` or `FAILED`).
4. Monitor **Cost Control** AI utilization (`alertTriggered` fires at 80% daily cap).
5. Review **Security & DR** recent denied/error audit events and export periodic config backups (`GET /api/ops/export`).

## 3. Release Gate Reminder

Keep `VISTA_ENABLE_AUTO_PUBLISH=false`, `VISTA_ENABLE_BILLING=false`, and `VISTA_PUSH_BACKEND_VERIFIED=false` until owner sign-off and external provider verification on Vercel Preview → Production.
