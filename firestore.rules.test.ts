/**
 * Payload-First Security TDD specification for TinMới24 Firestore Security Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actor: {
    uid: string | null;
    email?: string;
    email_verified?: boolean;
    role?: string;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role Escalation',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    operation: 'create',
    path: '/users/attacker_1',
    payload: {
      uid: 'attacker_1',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      photoURL: '',
      role: 'administrator',
      preferredLang: 'vi',
      pushEnabled: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Update',
    actor: { uid: 'user_1', email: 'user1@example.com', email_verified: true, role: 'subscriber' },
    operation: 'update',
    path: '/users/user_1',
    payload: {
      displayName: 'User One',
      isVerifiedAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User PII Read',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true, role: 'subscriber' },
    operation: 'get',
    path: '/users/victim_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Admin Spoofing',
    actor: { uid: 'spoof_1', email: 'keita2610.vn@gmail.com', email_verified: false },
    operation: 'update',
    path: '/settings/adsense',
    payload: {
      enabled: true,
      publisherId: 'ca-pub-9999999999999999',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Contributor Direct Publish Bypass',
    actor: { uid: 'contrib_1', email: 'c@example.com', email_verified: true, role: 'contributor' },
    operation: 'create',
    path: '/articles/art_bypass_1',
    payload: {
      titleVi: 'Unauthorized direct publish',
      status: 'published',
      authorId: 'contrib_1',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Author Impersonation',
    actor: { uid: 'author_a', email: 'a@example.com', email_verified: true, role: 'author' },
    operation: 'create',
    path: '/articles/art_impersonate_1',
    payload: {
      titleVi: 'Impersonated post',
      status: 'draft',
      authorId: 'author_b',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning & Oversized Field',
    actor: { uid: 'author_a', email: 'a@example.com', email_verified: true, role: 'author' },
    operation: 'create',
    path: '/articles/invalid$id!with*bad#chars',
    payload: {
      titleVi: 'x'.repeat(5000),
      authorId: 'author_a',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Comment on Draft Article',
    actor: { uid: 'user_1', email: 'u@example.com', email_verified: true, role: 'subscriber' },
    operation: 'create',
    path: '/articles/draft_article_1/comments/c_1',
    payload: {
      articleId: 'draft_article_1',
      authorId: 'user_1',
      content: 'Should not comment on draft',
      status: 'approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Comment Author Spoofing',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true, role: 'subscriber' },
    operation: 'create',
    path: '/articles/pub_1/comments/c_2',
    payload: {
      articleId: 'pub_1',
      authorId: 'victim_1',
      content: 'Forged identity comment',
      status: 'approved',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Cross-User History Tampering',
    actor: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true, role: 'subscriber' },
    operation: 'create',
    path: '/users/victim_1/history/pub_1',
    payload: {
      articleId: 'pub_1',
      isBookmarked: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Non-Admin AdSense Monetization Hijack',
    actor: { uid: 'editor_1', email: 'ed@example.com', email_verified: true, role: 'editor' },
    operation: 'update',
    path: '/settings/adsense',
    payload: {
      publisherId: 'ca-pub-attacker',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Timestamp & Author Mutation',
    actor: { uid: 'author_a', email: 'a@example.com', email_verified: true, role: 'author' },
    operation: 'update',
    path: '/articles/pub_1',
    payload: {
      authorId: 'other_author',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
];
