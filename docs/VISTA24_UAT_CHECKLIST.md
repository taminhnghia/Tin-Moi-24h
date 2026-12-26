# VISTA24 UAT Checklist — `6.0.0-rc.3`

- [x] Homepage renders with `VISTA24`, GSC meta tag, and `/api/health` returning `6.0.0-rc.3`
- [x] `/ads.txt` returns HTTP `200 text/plain` with `pub-3643806559525282`
- [x] `/sitemap.xml`, `/sitemap-categories.xml`, `/sitemap-articles.xml`, `/sitemap-original.xml`, `/sitemap-news.xml`, `/rss.xml` return HTTP `200` non-blocking (`<5ms` warm)
- [x] Invalid category/article routes return HTTP `404` SSR metadata; invalid `/api/*` returns JSON `404`
- [x] Public routes `/media-kit`, `/intelligence`, `/original`, `/developers` render cleanly
- [x] Command Palette (`Ctrl+K` / `Esc`) opens and closes cleanly
- [x] Mobile viewport (`390×844`) renders without horizontal overflow
- [x] Security headers (`Permissions-Policy`, `X-Permitted-Cross-Domain-Policies`, `X-Request-Id`) present on API responses
- [x] PayOS redirect-only proof returns `400`; unconfigured live webhook returns `503`
- [x] `/api/ops/demo-mode` requires admin auth (`401` unauth) and stays disabled in production
- [ ] **Owner UAT (post-push):** Verify GitHub Actions `verify`, `firestore-rules-emulator`, and `e2e` jobs all pass on `main`
- [ ] **Owner UAT (post-deploy):** Test live Google SSO sign-in on `https://vista24.asia/` and verify Preview vs Production env separation
