# MapSaarthi Firestore Security Specification

## 1. Data Invariants
1. **User Isolation**: `/users/{userId}` can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`. Listing `/users` is forbidden.
2. **Business Ownership**: `/businesses/{businessId}` can only be read, updated, or deleted by its `ownerId == request.auth.uid`. Queries (`list`) must filter by `ownerId == request.auth.uid`. `ownerId` and `createdAt` are immutable.
3. **Master Gate on Subcollections**: Every document in `/businesses/{businessId}/scores/{scoreId}`, `/tasks/{taskId}`, and `/personas/{personaId}` must belong to an existing parent business whose `ownerId == request.auth.uid`, and its own `ownerId` and `businessId` must match.
4. **Golden Rule Terminal State Locking on Tasks**: New tasks must be created in `status == 'draft'`. Once a task transitions to `'approved'` or `'rejected'`, its status and content are locked and cannot be silently altered.
5. **Strict Key Allowlists & Size Bounds**: No shadow fields (`hasOnly`), every string has a bounded `.size()`, every spoke score is a number in `0..100`, and timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Business Create**: Creating a business with `ownerId: "victim-uid"` while signed in as `"attacker-uid"`. -> `PERMISSION_DENIED`
2. **Shadow Field Injection on User Profile**: Writing `/users/{uid}` with an extra field `isAdmin: true`. -> `PERMISSION_DENIED`
3. **Unverified Email Write**: Creating a business with `email_verified: false`. -> `PERMISSION_DENIED`
4. **Cross-User Business Read (PII Protection)**: Reading another owner's `/businesses/{bizId}` containing `whatsappNumber`. -> `PERMISSION_DENIED`
5. **Blanket Collection Scrape**: Listing `/businesses` without `where('ownerId', '==', uid)`. -> `PERMISSION_DENIED`
6. **ID Poisoning**: Creating `/businesses/invalid$id!with/junk` or >128-char ID. -> `PERMISSION_DENIED`
7. **Out-of-Range Spoke Score**: Writing a score snapshot with `spokes.gbp: 999` or `"high"`. -> `PERMISSION_DENIED`
8. **Orphaned Subcollection Record**: Creating `/businesses/nonexistent/tasks/task1` where parent business does not exist. -> `PERMISSION_DENIED`
9. **Golden Rule Bypass on Task Create**: Creating a task directly with `status: "approved"` instead of `"draft"`. -> `PERMISSION_DENIED`
10. **Terminal State Violation on Task Update**: Updating an already `'approved'` task back to `'draft'` or modifying its `content`. -> `PERMISSION_DENIED`
11. **Timestamp Forgery**: Creating a task or business with client-forged `createdAt` not matching `request.time`. -> `PERMISSION_DENIED`
12. **Resource Exhaustion (1MB String)**: Updating `content` on a draft task with a 10,000-character string (>2000 limit). -> `PERMISSION_DENIED`
