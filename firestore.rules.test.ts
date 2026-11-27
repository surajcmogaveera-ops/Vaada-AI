// Phase 0 Security Verification Specification for VAADA Firestore Rules
// Documents the Dirty Dozen negative test cases enforced by firestore.rules.

export const DIRTY_DOZEN_CASES = [
  {
    name: 'Reject unauthenticated agreement write',
    path: '/agreements/ag-unauth',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject unverified email profile creation',
    path: '/users/u1/private/profile',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject cross-user PII profile read',
    path: '/users/u1/private/profile',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject spoofed ownerUid on create',
    path: '/agreements/ag-spoof',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject path variable poisoning (>128 chars or non-alnum)',
    path: '/agreements/invalid..id',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject shadow/ghost fields via strict hasOnly check',
    path: '/agreements/ag-shadow',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject forged client createdAt timestamp',
    path: '/agreements/ag-time',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject negative or zero wageAmount',
    path: '/agreements/ag-neg',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject updating a cancelled agreement (terminal state lock)',
    path: '/agreements/ag-cancelled',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject mutating ownerUid on update',
    path: '/agreements/ag-owner',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject oversized workDescription (>500 chars)',
    path: '/agreements/ag-overflow',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Reject unfiltered list query across agreements',
    path: '/agreements',
    expected: 'PERMISSION_DENIED',
  },
] as const;
