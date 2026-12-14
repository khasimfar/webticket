# Anam Networks Service Portal - Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Role Integrity**: No user may self-assign `role: 'admin'` or `role: 'technician'` on `users/{userId}` creation or update unless verified by an existing Admin or matching an Admin-created `staffInvites` document for their verified email.
2. **Customer Data Isolation (PII)**: `customerProfiles`, `addresses`, `subscriptions`, `connectionRequests`, `cctvRequests`, `tickets`, `carts`, `orders`, `invoices`, `payments`, and `notifications` contain PII or financial records. Only the owning `userId` or an `admin` may read/list them (or the `assignedTechnicianId` for assigned tickets/jobs/appointments).
3. **Technician Scope Containment**: A technician may read/list `technicianJobs`, `appointments`, and `tickets` ONLY where `resource.data.technicianId == request.auth.uid` (or `assignedTechnicianId == request.auth.uid`). Technicians cannot browse unrelated customer profiles, orders, or invoices.
4. **Temporal & Immutable Fields**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update; `userId` / `customerId` ownership fields are immutable after creation.
5. **Terminal State Locking**: Once a `technicianJob` reaches `completed` or `cancelled`, or a `payment` reaches `verified` or `rejected`, or an `invoice` reaches `paid` or `void`, non-admin users cannot mutate it.
6. **Public Catalog Containment**: `products`, `productCategories`, `internetPlans`, `serviceAreas`, and `settings/company` are readable publicly, but strictly writable by Admins only.
7. **Verified Email Gate**: All authenticated write operations require `request.auth.token.email_verified == true`.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Self-Privilege Escalation on Signup**: Customer creates `/users/{uid}` with `role: "admin"` -> Denied (`isCustomerRegistration` enforces `role == 'customer'`).
2. **Role Mutation on Profile Update**: Customer updates `/users/{uid}` changing `role` from `"customer"` to `"technician"` -> Denied (`affectedKeys().hasOnly(['displayName', 'phone', 'fcmTokens', 'updatedAt', 'updatedBy'])`).
3. **Shadow Field Injection**: Customer creates `/tickets/{id}` with extra ghost field `isPriorityVip: true` -> Denied (`keys().hasOnly(...)`).
4. **Spoofed Owner ID**: User A creates `/orders/{id}` with `userId: "userB"` -> Denied (`incoming().userId == request.auth.uid`).
5. **Blanket List Scraping on PII**: Authenticated User A lists `/orders` or `/customerProfiles` without `where('userId', '==', uid)` -> Denied (`allow list` requires `resource.data.userId == request.auth.uid || isAdmin()`).
6. **Technician Cross-Job Snooping**: Technician A reads `/technicianJobs/{jobB}` assigned to Technician B -> Denied (`resource.data.technicianId == request.auth.uid || isAdmin()`).
7. **Unverified Admin Email Spoof**: User with `email: "admin@anamnetworks.com"` and `email_verified: false` attempts admin write -> Denied (`email_verified == true` required).
8. **Fake Timestamp Backdating**: Customer creates `/payments/{id}` with `createdAt` set to past client timestamp instead of `request.time` -> Denied (`incoming().createdAt == request.time`).
9. **Self-Verifying Manual Payment**: Customer updates `/payments/{id}` changing `status: "verified"` -> Denied (customer cannot transition payment to `verified`; only Admin can verify).
10. **Terminal Job Tampering**: Technician updates `/technicianJobs/{id}` after `status == "completed"` -> Denied (terminal state lock for non-admins).
11. **Oversized ID Poisoning**: Attacker targets `/products/` + 500-char document ID -> Denied (`isValidId(productId)` rejects `size() > 128`).
12. **Catalog Price Manipulation**: Customer updates `/products/{id}` setting `priceInr: 1` -> Denied (only `isAdmin()` can write `products`).
