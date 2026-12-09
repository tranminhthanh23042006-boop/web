/**
 * Payload-First Security TDD specification for Pepsi Vietnam Firestore rules.
 * Verifies the 12 adversarial "Dirty Dozen" payloads against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; email: string; emailVerified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Customer Create',
    operation: 'create',
    path: '/customers/bob',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { uid: 'bob', fullName: 'Bob', email: 'bob@example.com', role: 'customer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Customer Create',
    operation: 'create',
    path: '/customers/alice',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { uid: 'alice', fullName: 'Alice', email: 'alice@example.com', role: 'customer', isVip: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Assigned Admin Privilege Escalation',
    operation: 'create',
    path: '/customers/alice',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { uid: 'alice', fullName: 'Alice', email: 'alice@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User PII Blanket Read',
    operation: 'get',
    path: '/customers/alice',
    actor: { uid: 'bob', email: 'bob@example.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unscoped Customer List Scraping',
    operation: 'list',
    path: '/customers',
    actor: { uid: 'bob', email: 'bob@example.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unverified Admin Email Spoofing',
    operation: 'list',
    path: '/customers',
    actor: { uid: 'attacker', email: 'tranminhthanh23042006@gmail.com', emailVerified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering on Profile Update',
    operation: 'update',
    path: '/customers/alice',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { email: 'hacked@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value Poisoning on Whitelisted Field',
    operation: 'update',
    path: '/customers/alice',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { fullName: 'X'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Forged Client Timestamp',
    operation: 'create',
    path: '/customers/alice',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { uid: 'alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Order Without Parent Customer',
    operation: 'create',
    path: '/customers/alice/orders/ord_1',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { orderId: 'ord_1', customerId: 'alice', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized Items Array & Malformed ID',
    operation: 'create',
    path: '/customers/alice/orders/bad$id',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { orderId: 'bad$id', items: Array.from({ length: 25 }, () => ({ productId: 'pepsi-classic' })) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Terminal Order State Mutation',
    operation: 'update',
    path: '/customers/alice/orders/ord_delivered',
    actor: { uid: 'alice', email: 'alice@example.com', emailVerified: true },
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
];
