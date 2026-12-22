/**
 * Security rules verification checklist for Oficina MTB (`firestore.rules`).
 * Run against the Firebase Emulator Suite (`@firebase/rules-unit-testing`) in CI.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Identity spoofing on bike create', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field (isAdmin: true) rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan component create rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-tenant component create rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized / malformed document ID rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Negative currentKm or zero intervalKm rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Immutable ownerId modification rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user profile read rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Unscoped bikes list query rejected', expected: 'PERMISSION_DENIED' },
  { name: 'Update on immutable activities_log / maintenance_history rejected', expected: 'PERMISSION_DENIED' },
] as const;
