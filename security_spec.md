# Security Specification & Payload-First Security TDD (TinMới24)

## 1. Data Invariants

1. **Identity & Privilege Isolation**: Users registering in `/users/{userId}` can ONLY create their own profile with `role == 'subscriber'` (unless bootstrapped admin email `keita2610.vn@gmail.com` with `email_verified == true`). Non-administrators can never modify `role`, `uid`, `email`, or `createdAt`.
2. **PII Isolation**: `/users/{userId}` contains `email`. Read (`get`) is restricted strictly to the document owner (`request.auth.uid == userId`) or verified Administrators. Listing `/users` is restricted strictly to verified Administrators.
3. **WordPress Role Hierarchy on `/articles/{articleId}`**:
   - Public & Subscribers may only read/list documents where `status == 'published'`.
   - Contributors may create articles only with `status in ['draft', 'pending']` and `authorId == request.auth.uid`, and may update only their own `draft`/`pending` articles without transitioning to `'published'`.
   - Authors may create/update/delete their own articles including `'published'`.
   - Editors and Administrators may read/list/create/update/delete any article across all statuses.
   - Archived articles (`status == 'archived'`) are terminal for non-Editors/non-Admins.
4. **Master Gate on `/articles/{articleId}/comments/{commentId}`**: Comments can only be created on existing `'published'` articles. `authorId` must equal `request.auth.uid`, `articleId` must match the parent path wildcard, and initial `status` must be `'approved'`.
5. **Private Reading History**: `/users/{userId}/history/{articleId}` is strictly scoped to `request.auth.uid == userId` with verified email.
6. **Admin-Only AdSense & Source Control**: `/settings/{settingId}` (Google AdSense config) is publicly readable for ad rendering but writable ONLY by Administrators. `/sources/{sourceId}` is writable ONLY by Administrators or Editors.
7. **Temporal & Volumetric Integrity**: Every create validates `createdAt == request.time` and `updatedAt == request.time`; every update enforces `createdAt == existing().createdAt` and `updatedAt == request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`, and all strings/arrays enforce strict `.size()` caps.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Assigned Admin Role Escalation** (`create /users/attacker`): `{ uid: "attacker", email: "a@b.com", role: "administrator", ... }` -> MUST DENY.
2. **Shadow Field Injection on Profile Update** (`update /users/u1`): `{ ..., isVerifiedAdmin: true }` -> MUST DENY (`hasOnly`).
3. **Cross-User PII Read** (`get /users/victim` as `attacker`) -> MUST DENY.
4. **Unverified Email Admin Spoofing** (`write /settings/adsense` with `email == "keita2610.vn@gmail.com"` and `email_verified == false`) -> MUST DENY.
5. **Contributor Direct Publish Bypass** (`create /articles/art1` as `contributor` with `status: "published"`) -> MUST DENY.
6. **Author Impersonation** (`create /articles/art2` as `authorA` with `authorId: "authorB"`) -> MUST DENY.
7. **ID Poisoning / Denial-of-Wallet** (`create /articles/<200-char-invalid-id!@#>` or 50KB `titleVi`) -> MUST DENY.
8. **Orphaned Comment on Non-Existent or Draft Article** (`create /articles/draft_1/comments/c1`) -> MUST DENY.
9. **Comment Author Spoofing** (`create /articles/pub_1/comments/c2` with `authorId: "victim"`) -> MUST DENY.
10. **Cross-User History Tampering** (`write /users/victim/history/art1` as `attacker`) -> MUST DENY.
11. **Non-Admin AdSense Hijack** (`update /settings/adsense` as `editor` changing `publisherId` to attacker ID) -> MUST DENY.
12. **Timestamp Backdating & Immutable Field Mutation** (`update /articles/pub_1` changing `createdAt` or `authorId` or setting `updatedAt` to a past timestamp) -> MUST DENY.
