# VISTA24 V4.0 — Security Review

## Controls Implemented
- **Server Auth & RBAC (`server/vistaAuth.ts`):** Verifies RS256 Firebase ID tokens against Google's public x509 certs (`iss`, `aud`, `exp`, `iat`, `auth_time`, `sub`). Enforces 8 roles (`guest`, `user`, `workspace_member`, `contributor`, `workspace_admin`, `editor`, `administrator`, `super_admin`). Protected endpoints fail closed (`401`/`403`/`503`).
- **CORS Allowlist:** Explicit allowlist (`https://vista24.asia`, `https://www.vista24.asia`, configured `VISTA_ALLOWED_ORIGINS`, local dev/preview hosts). Untrusted origins receive HTTP `403`.
- **Trusted Proxy & Request Size Limits:** `app.set('trust proxy', 1)` and `express.json({ limit: '1mb' })`.
- **SSRF Defense:** Both allowlist hostname validation AND DNS resolution validation (`assertSafeResolvedHost`) blocking loopback, RFC1918, CGNAT, link-local/cloud metadata, multicast, and IPv6 unique-local addresses across initial requests and redirect hops.
- **Image Proxy Hardening:** Strict CDN suffix allowlist, SVG blocked (`415`), 6MB cap, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'`.
- **Prompt-Injection Defense:** External article content wrapped inside untrusted boundary markers via `wrapUntrustedContent`.
- **Secret Redaction & Audit Log:** `redactSecrets()` scrubs API keys, bearer tokens, JWTs, and password fields from error responses and server audit logs.
- **CSV Export Safety:** `escapeCsvCell()` neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).

## Known Limitations (Honest Disclosure)
- Token revocation checking (`checkRevoked: true`) requires IAM-backed Firebase Admin Auth and is currently inactive (`revocationCheckActive: false`).
- Rate limits, server audit logs, and AI Gateway quotas are per-instance in-memory stores.
- Multi-tenant organization workspace sharing remains disabled until server-side tenant authorization is backed by persistent storage.
