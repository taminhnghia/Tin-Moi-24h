import { after, before, beforeEach, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-vista24';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let testEnv: RulesTestEnvironment;

function makeUserDoc(uid: string, email: string, role: string) {
  return {
    uid,
    email,
    displayName: `Test ${uid}`,
    photoURL: '',
    role,
    preferredLang: 'vi',
    pushEnabled: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function makeArticleDoc(authorId: string, status: string) {
  return {
    titleVi: 'Bài kiểm thử phân quyền bảo mật',
    titleEn: 'Security rules test article',
    summaryVi: 'Tóm tắt kiểm thử quyền truy cập dữ liệu Firestore.',
    summaryEn: 'Summary for Firestore access control test.',
    contentVi: 'Nội dung chi tiết phục vụ kiểm thử runtime Firestore Emulator.',
    contentEn: 'Detailed content for runtime Firestore Emulator verification.',
    category: 'thoi-su',
    sourceName: 'VISTA24',
    sourceUrl: 'https://vista24.asia/',
    imageUrl: '',
    tags: ['test'],
    status,
    isBreaking: false,
    isFeatured: false,
    aiClassified: false,
    authorId,
    authorName: authorId,
    viewsCount: 0,
    publishedAt: Timestamp.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();
    await setDoc(doc(db, 'users', 'reader_1'), {
      uid: 'reader_1', email: 'reader1@example.com', displayName: 'Reader 1',
      photoURL: '', role: 'subscriber', preferredLang: 'vi', pushEnabled: false,
      createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'contrib_1'), {
      uid: 'contrib_1', email: 'contrib1@example.com', displayName: 'Contrib 1',
      photoURL: '', role: 'contributor', preferredLang: 'vi', pushEnabled: false,
      createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'editor_1'), {
      uid: 'editor_1', email: 'editor1@example.com', displayName: 'Editor 1',
      photoURL: '', role: 'editor', preferredLang: 'vi', pushEnabled: false,
      createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'admin_1'), {
      uid: 'admin_1', email: 'admin1@example.com', displayName: 'Admin 1',
      photoURL: '', role: 'administrator', preferredLang: 'vi', pushEnabled: false,
      createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'users', 'victim_1'), {
      uid: 'victim_1', email: 'victim1@example.com', displayName: 'Victim 1',
      photoURL: '', role: 'subscriber', preferredLang: 'vi', pushEnabled: false,
      createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'articles', 'pub_1'), {
      ...makeArticleDoc('editor_1', 'published'),
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'articles', 'draft_1'), {
      ...makeArticleDoc('contrib_1', 'draft'),
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'advertiserProfiles', 'adv_victim'), {
      id: 'adv_victim', ownerUid: 'victim_1', companyName: 'Victim Co',
      businessType: 'sme', contactEmail: 'victim@example.com',
      verificationStatus: 'pending', createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'commercialCampaigns', 'camp_victim'), {
      id: 'camp_victim', ownerUid: 'victim_1', title: 'Victim Campaign',
      lifecycleStage: 'draft', placementId: 'homepage_top', pricingModel: 'fixed_price',
      startDate: '2026-01-01', endDate: '2026-01-31', budgetVnd: 1000000,
      sponsorLabel: 'Tài trợ', createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'commercialInvoices', 'inv_1'), {
      id: 'inv_1', ownerUid: 'victim_1', invoiceNumber: 'V24-2026-0001',
      subtotalVnd: 1000000, taxRatePct: 10, taxAmountVnd: 100000, totalVnd: 1100000,
      status: 'issued', createdAt: now, updatedAt: now,
    });
    await setDoc(doc(db, 'newsletterSubscribers', 'sub_1'), {
      email: 'private@example.com', lang: 'vi', consentGiven: true,
      source: 'footer', status: 'confirmed', subscribedAt: now,
    });
    await setDoc(doc(db, 'adAuditLogs', 'log_1'), {
      id: 'log_1', actor: 'admin_1', action: 'test.init', detail: 'seed', timestamp: now,
    });
  });
});

after(async () => {
  await testEnv.cleanup();
});

test('anon can read published article but cannot read draft or user PII', async () => {
  const anon = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anon, 'articles', 'pub_1')));
  await assertFails(getDoc(doc(anon, 'articles', 'draft_1')));
  await assertFails(getDoc(doc(anon, 'users', 'victim_1')));
});

test('reader cannot escalate role or read another user profile', async () => {
  const attacker = testEnv.authenticatedContext('attacker_1', {
    email: 'attacker@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(attacker, 'users', 'attacker_1'), makeUserDoc('attacker_1', 'attacker@example.com', 'administrator')));
  await assertSucceeds(setDoc(doc(attacker, 'users', 'attacker_1'), makeUserDoc('attacker_1', 'attacker@example.com', 'subscriber')));
  await assertFails(getDoc(doc(attacker, 'users', 'victim_1')));
});

test('unverified email spoofing admin cannot edit settings', async () => {
  const spoof = testEnv.authenticatedContext('spoof_1', {
    email: 'keita2610.vn@gmail.com',
    email_verified: false,
  }).firestore();

  await assertFails(
    setDoc(doc(spoof, 'settings', 'adsense'), {
      enabled: true, publisherId: 'ca-pub-9999999999999999', testMode: false,
      topBannerSlot: '', inFeedSlot: '', sidebarSlot: '', inArticleSlot: '',
      inFeedFrequency: 4, updatedBy: 'spoof_1', updatedAt: serverTimestamp(),
    }),
  );
});

test('contributor can create draft but cannot publish directly; editor can publish', async () => {
  const contrib = testEnv.authenticatedContext('contrib_1', {
    email: 'contrib1@example.com',
    email_verified: true,
  }).firestore();
  const editor = testEnv.authenticatedContext('editor_1', {
    email: 'editor1@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(contrib, 'articles', 'art_pub_bypass'), makeArticleDoc('contrib_1', 'published')));
  await assertSucceeds(setDoc(doc(contrib, 'articles', 'art_draft_ok'), makeArticleDoc('contrib_1', 'draft')));
  await assertSucceeds(updateDoc(doc(editor, 'articles', 'draft_1'), { status: 'published', updatedAt: serverTimestamp() }));
});

test('comments allowed on published articles and denied on draft or spoofed author', async () => {
  const reader = testEnv.authenticatedContext('reader_1', {
    email: 'reader1@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(setDoc(doc(reader, 'articles', 'draft_1', 'comments', 'c1'), {
    articleId: 'draft_1', authorId: 'reader_1', authorName: 'R1', authorPhoto: '',
    content: 'blocked', status: 'approved', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(reader, 'articles', 'pub_1', 'comments', 'c2'), {
    articleId: 'pub_1', authorId: 'victim_1', authorName: 'Spoof', authorPhoto: '',
    content: 'spoofed', status: 'approved', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(setDoc(doc(reader, 'articles', 'pub_1', 'comments', 'c3'), {
    articleId: 'pub_1', authorId: 'reader_1', authorName: 'Reader 1', authorPhoto: '',
    content: 'ok', status: 'approved', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
});

test('advertiser tenant isolation, self-verification block, and invoice protection', async () => {
  const adv = testEnv.authenticatedContext('adv_attacker', {
    email: 'adv2@example.com',
    email_verified: true,
  }).firestore();
  const victim = testEnv.authenticatedContext('victim_1', {
    email: 'victim1@example.com',
    email_verified: true,
  }).firestore();
  const admin = testEnv.authenticatedContext('admin_1', {
    email: 'admin1@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(getDoc(doc(adv, 'advertiserProfiles', 'adv_victim')));
  await assertFails(updateDoc(doc(adv, 'commercialCampaigns', 'camp_victim'), { lifecycleStage: 'active', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(adv, 'advertiserProfiles', 'adv_attacker'), {
    id: 'adv_attacker', ownerUid: 'adv_attacker', companyName: 'Bad Co',
    businessType: 'sme', contactEmail: 'adv2@example.com',
    verificationStatus: 'verified', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(getDoc(doc(victim, 'commercialInvoices', 'inv_1')));
  await assertFails(updateDoc(doc(victim, 'commercialInvoices', 'inv_1'), { status: 'paid', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(admin, 'commercialInvoices', 'inv_1'), { status: 'paid', updatedAt: serverTimestamp() }));
});

test('newsletter subscriber PII cannot be enumerated by non-admin; admin allowed', async () => {
  const reader = testEnv.authenticatedContext('reader_1', {
    email: 'reader1@example.com',
    email_verified: true,
  }).firestore();
  const admin = testEnv.authenticatedContext('admin_1', {
    email: 'admin1@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(getDocs(collection(reader, 'newsletterSubscribers')));
  await assertSucceeds(getDocs(collection(admin, 'newsletterSubscribers')));
});

test('adAuditLogs are append-only even for administrators', async () => {
  const admin = testEnv.authenticatedContext('admin_1', {
    email: 'admin1@example.com',
    email_verified: true,
  }).firestore();

  await assertFails(updateDoc(doc(admin, 'adAuditLogs', 'log_1'), { detail: 'tampered' }));
  await assertFails(deleteDoc(doc(admin, 'adAuditLogs', 'log_1')));
  await assertSucceeds(setDoc(doc(admin, 'adAuditLogs', 'log_2'), {
    id: 'log_2', actor: 'admin_1', action: 'test.append', detail: 'ok', timestamp: serverTimestamp(),
  }));
});
