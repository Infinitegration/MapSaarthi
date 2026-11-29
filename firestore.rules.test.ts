/**
 * Security Rules Specification Verification Harness (Dirty Dozen Payloads)
 * Documents the 12 adversarial test cases expected to fail with PERMISSION_DENIED
 * against firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Business Create',
    operation: 'create',
    path: '/businesses/biz_spoof',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: {
      ownerId: 'victim_uid',
      name: 'Fake Clinic',
      category: 'clinic',
      locality: 'Gomti Nagar',
      city: 'Lucknow',
      revenueBand: 'under_50L',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on User Profile',
    operation: 'create',
    path: '/users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: {
      uid: 'attacker_uid',
      displayName: 'Attacker',
      language: 'en',
      demoMode: false,
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/businesses/biz_unverified',
    auth: { uid: 'user_unverified', email_verified: false },
    payload: {
      ownerId: 'user_unverified',
      name: 'Unverified Shop',
      category: 'shop',
      locality: 'Hazratganj',
      city: 'Lucknow',
      revenueBand: 'under_50L',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User Business Read (PII Protection)',
    operation: 'get',
    path: '/businesses/victim_biz',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Blanket Business Collection List Scrape',
    operation: 'list',
    path: '/businesses',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/businesses/bad$id!poison',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: {
      ownerId: 'attacker_uid',
      name: 'Poison Clinic',
      category: 'clinic',
      locality: 'Aliganj',
      city: 'Lucknow',
      revenueBand: 'under_50L',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Out-of-Range Spoke Score Value Poisoning',
    operation: 'create',
    path: '/businesses/biz_1/scores/score_bad',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      ownerId: 'owner_uid',
      businessId: 'biz_1',
      periodLabel: 'Nov 2026',
      isLatest: true,
      rathaScore: 999,
      foundScore: 100,
      chosenScore: 100,
      contactedScore: 100,
      spokes: { gbp: 999, seo: 50, aeo: 50, reviews: 50, website: 50, content: 50, whatsapp: 50, social: 50 },
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Subcollection Task Without Parent Business',
    operation: 'create',
    path: '/businesses/nonexistent_biz/tasks/task_orphan',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      ownerId: 'owner_uid',
      businessId: 'nonexistent_biz',
      status: 'draft',
      agentName: 'Vaani',
      agentRole: 'Review Helper',
      spokeKey: 'reviews',
      wheelKey: 'chosen',
      title: 'Reply to review',
      reason: 'Fast replies build local trust.',
      content: 'Thank you for visiting us!',
      language: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Golden Rule Bypass on Task Create (Pre-Approved)',
    operation: 'create',
    path: '/businesses/biz_1/tasks/task_bypass',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      ownerId: 'owner_uid',
      businessId: 'biz_1',
      status: 'approved',
      agentName: 'Setu',
      agentRole: 'WhatsApp Helper',
      spokeKey: 'whatsapp',
      wheelKey: 'contacted',
      title: 'Send broadcast',
      reason: 'Re-engage patients',
      content: 'Visit us this week!',
      language: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Violation on Already-Approved Task',
    operation: 'update',
    path: '/businesses/biz_1/tasks/task_approved',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      status: 'draft',
      content: 'Tampered content after approval',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/businesses/biz_forged_time',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      ownerId: 'owner_uid',
      name: 'Backdated Clinic',
      category: 'clinic',
      locality: 'Indira Nagar',
      city: 'Lucknow',
      revenueBand: 'under_50L',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Resource Exhaustion Oversized Task Content (>2000 chars)',
    operation: 'update',
    path: '/businesses/biz_1/tasks/task_draft',
    auth: { uid: 'owner_uid', email_verified: true },
    payload: {
      content: 'A'.repeat(5000),
    },
    expected: 'PERMISSION_DENIED',
  },
];
