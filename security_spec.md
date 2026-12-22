# Security Specification — Oficina MTB

## 1. Data Invariants
1. Every document in `bikes`, `components`, `activities_log`, and `maintenance_history` belongs strictly to a single authenticated and email-verified user (`ownerId == request.auth.uid`).
2. `users/{userId}` stores PII (`email`) and is readable/writable strictly by `userId == request.auth.uid` with no collection `list`.
3. A `component`, `activity_log`, or `maintenance_history` record cannot be created unless its parent `bikeId` exists and is owned by `request.auth.uid`.
4. `ownerId`, `bikeId`, and `createdAt` are immutable on updates.
5. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. Document IDs must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
7. Numeric fields (`odometerKm`, `totalElevationM`, `currentKm`, `intervalKm`, `distanceKm`, `movingTimeSec`, `elevationGainM`, `previousKm`, `costBrl`) enforce sane non-negative bounds (`intervalKm > 0`).
8. Strict `hasAll` + `hasOnly` key allowlists on create and `affectedKeys().hasOnly(...)` action branches on update prevent shadow fields.

## 2. Dirty Dozen Malicious Payloads
1. **Identity Spoofing on Bike Create**: `{ ownerId: "victim_uid", name: "Fake", ... }` -> DENIED (`ownerId != request.auth.uid`).
2. **Unverified Email Write**: Valid bike payload from user with `email_verified: false` -> DENIED.
3. **Shadow Field Injection**: Bike create payload containing `isAdmin: true` -> DENIED (`hasOnly`).
4. **Orphan Component Create**: Component pointing to nonexistent `bikeId: "ghost_bike"` -> DENIED (`exists` parent check).
5. **Cross-Tenant Component Create**: Component pointing to another user's `bikeId` -> DENIED (`get` parent `ownerId`).
6. **ID Poisoning**: Creating bike with 200-char ID or `/` / spaces -> DENIED (`isValidId`).
7. **Timestamp Forgery**: Creating activity with client `createdAt: 2020-01-01` -> DENIED (`createdAt == request.time`).
8. **Negative Mileage Poisoning**: Updating component with `currentKm: -500` or `intervalKm: 0` -> DENIED.
9. **Immutable Owner Rewrite**: Updating bike to change `ownerId` -> DENIED (`affectedKeys` + immutability).
10. **PII Blanket Read**: Non-owner calling `get /users/victim_uid` or `list /users` -> DENIED.
11. **Unscoped List Scraping**: Authenticated user calling `list /bikes` without `where('ownerId', '==', uid)` -> DENIED (`resource.data.ownerId == request.auth.uid`).
12. **History Tampering**: Calling `update` on `activities_log/{id}` or `maintenance_history/{id}` -> DENIED (immutable log).
