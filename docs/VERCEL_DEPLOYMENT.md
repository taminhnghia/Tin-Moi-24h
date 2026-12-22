# VISTA24 V3.0 — Vercel Deployment Guide

## Serverless Entry Point
- `vercel.json` routes `/api/:path*`, `/sitemap.xml`, and `/rss.xml` through `api/index.ts` (`maxDuration: 60`).
- `api/index.ts` sanitizes `?__route=` using `sanitizeInternalRoutePath()` before delegating to `createApiApp({ isServerless: true })`.
- No `setInterval` timers are registered in serverless mode. All read-heavy public routes emit `Cache-Control: public, s-maxage=..., stale-while-revalidate=...` headers for Vercel Edge caching.
- Firebase Authentication rewrites (`/__/auth/*`, `/__/firebase/*`) are preserved in `vercel.json`.

## Recommended Environment Variables (Vercel Dashboard)
Configure via Project Settings → Environment Variables (never commit secrets):
- `VISTA_SITE_URL` = `https://vista24.asia`
- `APP_URL` = `https://vista24.asia`
- `GEMINI_API_KEY` = optional Gemini API key (free tier supported)
- `GROQ_API_KEY` = optional Groq fallback key
- `OPENROUTER_API_KEY` = optional OpenRouter fallback key
- `VISTA_AI_DAILY_QUOTA` = `500` (per instance)
- `VISTA_RATE_LIMIT_PER_MIN` = `180` (per IP)
- `VISTA_FEATURE_AUTO_EDITORIAL` = `false`
- `VISTA_FEATURE_AUTO_APPROVE` = `false`
- `VISTA_ENABLE_AUTO_PUBLISH` = `false`
- `VISTA_ENABLE_BILLING` = `false`
- `VISTA_PUSH_BACKEND_VERIFIED` = `false`
- `FIREBASE_SERVICE_ACCOUNT_JSON` = optional single-line JSON for strict server auth (not yet wired into middleware)

## Verification Endpoints After Deploy
1. `GET /api/health` — confirms `ok: true`, `brand: "VISTA24"`, `version: "3.0.0"`, `runtimeMode: "vercel-serverless"`.
2. `GET /api/vista/status` — confirms feature flags are `false` by default and entitlements matrix loads.
3. `GET /api/vista/sources` — confirms source registry and feed health.
4. `GET /sitemap.xml` & `GET /rss.xml` — confirms canonical URLs use `https://vista24.asia`.
