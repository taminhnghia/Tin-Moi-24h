# VISTA24 Firestore Rules Tests — `6.0.0-rc.3`

## Dual-Layer Verification Strategy
1. **Static Invariant & Lint Checks (no Java required):**
   - `npm run test:rules` → runs `scripts/verify-firestore-rules.ts` against `firestore.rules` + 18 adversarial payloads in `firestore.rules.test.ts` (**25/25 PASS**).
   - `npx eslint firestore.rules` → **0 errors, 0 warnings**.
2. **Real Runtime Firestore Emulator Suite (`@firebase/rules-unit-testing`):**
   - File: `tests/firestore.emulator.test.ts`
   - Script: `npm run test:rules:emulator` → `firebase emulators:exec --project demo-vista24 --only firestore "tsx --test tests/firestore.emulator.test.ts"`
   - CI Job: `firestore-rules-emulator` in `.github/workflows/ci.yml` (runs on Ubuntu with `actions/setup-java@v4` Temurin JDK 21 and isolated `demo-vista24` project — never touches production Firestore).

## Runtime Test Scenarios Covered
1. Anonymous reader can `get` published article, denied `draft` article and `/users/{uid}` PII.
2. Authenticated reader cannot escalate `role` to `administrator` and cannot read another user's profile.
3. Unverified email spoofing bootstrapped admin email cannot mutate `/settings/adsense`.
4. Contributor can create `draft`, cannot publish directly; editor can transition draft → `published`.
5. Reader comments allowed on published articles; denied on draft articles or spoofed `authorId`.
6. Advertiser tenant isolation (`advertiserProfiles`, `commercialCampaigns`), self-verification block, owner read-only invoice access vs admin invoice status update.
7. Newsletter subscriber PII list denied to readers, allowed to admins.
8. `adAuditLogs` are strictly append-only (update and delete denied even for administrators).

## Execution Status in This Container
- Static invariants (`npm run test:rules`): **25/25 PASS**.
- ESLint (`npx eslint firestore.rules`): **PASS (0 errors, 0 warnings)**.
- Live Java Emulator (`npm run test:rules:emulator`): **NOT EXECUTED HERE** (container has no `java` JDK installed). Will execute automatically on GitHub Actions push/PR via `firestore-rules-emulator` job.
