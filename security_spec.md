# VAADA Firestore Security Specification

## 1. Data Invariants
1. User PII (`email`, `displayName`) lives strictly under `/users/{userId}/private/{docId}` and is readable/writable only by `request.auth.uid == userId` with `email_verified == true`.
2. Every `/agreements/{agreementId}` document has an immutable `ownerUid == request.auth.uid`, valid regex ID, bounded strings, positive `wageAmount` and `workingUnits`, and server-enforced `createdAt`/`updatedAt == request.time`.
3. Cancelled agreements (`status == 'cancelled'`) are terminally locked against subsequent edits.
4. Activity logs under `/activities/{activityId}` are strictly owned by `ownerUid == request.auth.uid`, immutable once created, and carry server timestamps.
5. `list` queries on `/agreements` and `/activities` enforce `resource.data.ownerUid == request.auth.uid` inside security rules.

## 2. The "Dirty Dozen" Payloads
1. Unauthenticated write to `/agreements/ag-1` -> PERMISSION_DENIED.
2. Unverified email user creating `/users/u1/private/profile` -> PERMISSION_DENIED.
3. Cross-user read (`uid=u2` reading `/users/u1/private/profile`) -> PERMISSION_DENIED.
4. Spoofed `ownerUid` on `/agreements/ag-2` (`ownerUid: "victim"`) -> PERMISSION_DENIED.
5. Oversized `agreementId` (> 128 chars or invalid characters `../`) -> PERMISSION_DENIED.
6. Shadow/ghost field injection (`isVerified: true` on `/agreements/ag-3`) -> PERMISSION_DENIED.
7. Client-forged `createdAt` timestamp not equal to `request.time` -> PERMISSION_DENIED.
8. Negative `wageAmount` (`-500`) on `/agreements/ag-4` -> PERMISSION_DENIED.
9. Re-opening a `cancelled` agreement via update -> PERMISSION_DENIED.
10. Changing `ownerUid` during agreement update -> PERMISSION_DENIED.
11. Unbounded string (> 500 chars) in `workDescription` -> PERMISSION_DENIED.
12. Cross-tenant `list` on `/agreements` without `ownerUid == request.auth.uid` filter -> PERMISSION_DENIED.
