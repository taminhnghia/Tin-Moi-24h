# VISTA24 Firestore Rules Tests (`6.0.0-rc.2`)

Verification of `firestore.rules` across **18 adversarial vectors** (`firestore.rules.test.ts`), static ESLint rules linting (`eslint.config.mjs`), and executable invariant verification (`scripts/verify-firestore-rules.ts`).

---

## 1. Execution Results in This Environment

| Check | Command | Result |
|---|---|---|
| Security Rules ESLint | `npx eslint firestore.rules` | **PASS (0 errors, 0 warnings)** |
| Rules Invariant Suite (18 vectors) | `npm run test:rules` | **25/25 invariants PASS** |
| Live Java Firestore Emulator | `npm run test:rules:emulator` | **NOT RUN (Java JDK absent in container: `java: not found`)** |

> To run the live runtime Firestore Emulator on any developer machine or CI runner with JDK 11+:
> ```bash
> npm run test:rules:emulator
> ```

---

## 2. All 18 Adversarial Vectors Covered (`firestore.rules.test.ts`)

| # | Vector | Expected | Enforced By |
|---:|---|---|---|
| 1 | Self-Assigned Admin Role Escalation | `PERMISSION_DENIED` | `users` create restricts non-admin role to `'subscriber'` |
| 2 | Shadow Field Injection on Profile Update | `PERMISSION_DENIED` | Strict `hasOnly()` allowlist on `isValidUser` |
| 3 | Cross-User PII Read | `PERMISSION_DENIED` | `users` get restricted to owner or admin |
| 4 | Unverified Email Admin Spoofing | `PERMISSION_DENIED` | `isVerified()` & `isBootstrappedSuperAdmin()` require `email_verified == true` |
| 5 | Contributor Direct Publish Bypass | `PERMISSION_DENIED` | Contributor create restricted to `['draft', 'pending']` |
| 6 | Author Impersonation | `PERMISSION_DENIED` | Article create binds `authorId == request.auth.uid` |
| 7 | ID Poisoning & Oversized Field | `PERMISSION_DENIED` | `isValidId` regex + bounded string lengths |
| 8 | Orphaned Comment on Draft Article | `PERMISSION_DENIED` | Parent article `status == 'published'` required |
| 9 | Comment Author Spoofing | `PERMISSION_DENIED` | Comment create binds `authorId == request.auth.uid` |
| 10 | Cross-User History Tampering | `PERMISSION_DENIED` | `history` subcollection strictly owner-only |
| 11 | Non-Admin AdSense Monetization Hijack | `PERMISSION_DENIED` | `settings` writes require `isAdmin()`, `allowInPreview == false` |
| 12 | Immutable Timestamp & Author Mutation | `PERMISSION_DENIED` | Article update locks `authorId` & `createdAt` |
| 13 | Anonymous Read of Private User Profile | `PERMISSION_DENIED` | Default-deny + `isOwner` / `isAdmin` required |
| 14 | Cross-Tenant Advertiser Profile Read | `PERMISSION_DENIED` | `ownerUid == request.auth.uid` or `isAdmin()` |
| 15 | Advertiser Self-Verification Escalation | `PERMISSION_DENIED` | Create restricts `verificationStatus` to `['unverified', 'pending']` |
| 16 | Cross-Tenant Commercial Campaign Modification | `PERMISSION_DENIED` | Update requires `ownerUid == request.auth.uid` or `isAdmin()` |
| 17 | Non-Admin Newsletter Subscriber PII Enumeration | `PERMISSION_DENIED` | `newsletterSubscribers` list restricted to `isAdmin()` |
| 18 | Audit Log Deletion Attempt | `PERMISSION_DENIED` | `adAuditLogs` sets `allow update, delete: if false;` |

---

## 3. Additional Reminder

Please review `firestore.rules` in the Firebase Console before broad public rollout. Keep `firebase-blueprint.json` synchronized if you add new collections.
