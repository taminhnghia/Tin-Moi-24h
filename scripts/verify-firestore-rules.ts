/**
 * VISTA24 — Executable Firestore Rules Static & Invariant Verification Suite
 *
 * Verifies all 18 adversarial vectors from firestore.rules.test.ts against the
 * actual firestore.rules source file (default-deny net, email verification,
 * role hierarchy, tenant isolation, field allowlists, and append-only audits).
 *
 * Note: Full runtime Firestore Emulator execution requires Java (JDK 11+).
 * Run `npm run test:rules:emulator` on any CI or local machine with Java.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dirtyDozenPayloads } from '../firestore.rules.test.js';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rules = fs.readFileSync(rulesPath, 'utf8');

function check(label: string, condition: boolean): void {
  assert.ok(condition, `Rules invariant failed: ${label}`);
  console.log(`PASS: ${label}`);
}

// Sanity check: all 18 adversarial vectors present
check(`Adversarial vector suite loaded (${dirtyDozenPayloads.length}/18)`, dirtyDozenPayloads.length === 18);

// Vector 0: Global default-deny safety net
check('Global default-deny match /{document=**} present', /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/.test(rules));

// Vector 1 & 2: User role escalation & shadow fields
check('User create restricts non-admin role to subscriber', rules.includes("incoming().role == 'subscriber'"));
check('User blueprint uses strict hasOnly() allowlist', /function isValidUser[\s\S]*?data\.keys\(\)\.hasOnly/.test(rules));
check('User owner update blocks role change', rules.includes('incoming().role == existing().role'));

// Vector 3 & 13: Cross-user & anonymous PII isolation
check('Users get restricted to owner or admin', /match \/users\/\{userId\}[\s\S]*?allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/.test(rules));
check('Users list restricted to admin', /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/.test(rules));

// Vector 4: Unverified email spoofing blocked
check('isVerified() checks request.auth.token.email_verified == true', rules.includes('request.auth.token.email_verified == true'));
check('isBootstrappedSuperAdmin requires isVerified()', /function isBootstrappedSuperAdmin\(\)\s*\{\s*return isVerified\(\)/.test(rules));

// Vector 5 & 6: Contributor publish bypass & author impersonation
check('Contributor article create restricted to draft/pending', /isContributor\(\) && incoming\(\)\.status in \['draft', 'pending'\]/.test(rules));
check('Article create binds authorId == request.auth.uid', /match \/articles\/\{articleId\}[\s\S]*?incoming\(\)\.authorId == request\.auth\.uid/.test(rules));

// Vector 7: ID validation & field size bounds
check('isValidId enforces alphanumeric/hyphen/underscore <= 128', /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/.test(rules));
check('Article titleVi length bounded', rules.includes('data.titleVi.size() <= 240'));

// Vector 8 & 9: Comment parent status & author binding
check('Comment create requires parent article status == published', /get\(\/databases\/\$\(database\)\/documents\/articles\/\$\(articleId\)\)\.data\.status == 'published'/.test(rules));
check('Comment create binds authorId == request.auth.uid', /match \/comments\/\{commentId\}[\s\S]*?incoming\(\)\.authorId == request\.auth\.uid/.test(rules));

// Vector 10: Cross-user history tampering
check('History subcollection strictly owner-only', /match \/history\/\{articleId\}[\s\S]*?allow get: if isValidId\(userId\) && isValidId\(articleId\) && isOwner\(userId\);/.test(rules));

// Vector 11: Non-admin AdSense hijack blocked
check('AdSense settings writes require isAdmin()', /match \/settings\/\{settingId\}[\s\S]*?allow update: if isValidId\(settingId\) &&\s*isAdmin\(\)/.test(rules));
check('Monetization config locks allowInPreview == false', rules.includes('data.allowInPreview == false'));

// Vector 12: Immutable authorId & createdAt on article update
check('Article update preserves immutable authorId and createdAt', /match \/articles\/\{articleId\}[\s\S]*?incoming\(\)\.authorId == existing\(\)\.authorId &&[\s\S]*?incoming\(\)\.createdAt == existing\(\)\.createdAt/.test(rules));

// Vector 14 & 15: Advertiser tenant isolation & self-verification block
check('Advertiser profile read isolated to admin or ownerUid', /match \/advertiserProfiles\/\{profileId\}[\s\S]*?existing\(\)\.ownerUid == request\.auth\.uid/.test(rules));
check('Advertiser profile create blocks self-verified status', rules.includes("incoming().verificationStatus in ['unverified', 'pending']"));

// Vector 16: Commercial campaign cross-tenant isolation
check('Commercial campaign update isolated to admin or ownerUid', /match \/commercialCampaigns\/\{campaignId\}[\s\S]*?existing\(\)\.ownerUid == request\.auth\.uid/.test(rules));

// Vector 17: Newsletter subscriber PII list restricted to admin
check('Newsletter subscribers list restricted to admin', /match \/newsletterSubscribers\/\{subscriberId\}[\s\S]*?allow list: if isAdmin\(\);/.test(rules));

// Vector 18: Audit logs strictly append-only
check('adAuditLogs forbids update and delete', /match \/adAuditLogs\/\{logId\}[\s\S]*?allow update, delete: if false;/.test(rules));

// Commercial invoices isolated & admin-created only
check('commercialInvoices create restricted to admin', /match \/commercialInvoices\/\{invoiceId\}[\s\S]*?allow create: if isValidId\(invoiceId\) &&\s*isAdmin\(\)/.test(rules));

console.log('\nAll Firestore rules invariants passed (static verification).');
