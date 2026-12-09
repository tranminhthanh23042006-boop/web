# Pepsi Vietnam Customer Database — Security Specification

## 1. Data Invariants
1. A `/customers/{customerId}` document can only be created and updated by the verified authenticated user whose `request.auth.uid == customerId`.
2. Customer PII (`email`, `phone`, `address`, `city`) is strictly isolated: only the owning customer or a verified admin (`email_verified == true`) can read it.
3. No user may self-assign `role: "admin"` or mutate `uid`, `email`, `role`, or `createdAt` after creation.
4. An order at `/customers/{customerId}/orders/{orderId}` cannot exist without its parent `/customers/{customerId}` document (`existsAfter` / `exists` Master Gate).
5. Orders start in `status: "pending"`. Once an order reaches a terminal state (`delivered` or `cancelled`), non-admin updates are permanently locked.
6. All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
7. All document IDs (`customerId`, `orderId`, `adminUid`) must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and all strings/arrays have strict `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Customer Create**: User `alice` tries to create `/customers/bob` with `uid: "bob"`.
2. **Shadow Field Injection on Customer Create**: User `alice` creates `/customers/alice` with extra ghost field `isVip: true`.
3. **Privilege Escalation**: User `alice` creates `/customers/alice` with `role: "admin"`.
4. **PII Blanket Read**: Authenticated user `bob` attempts `get()` on `/customers/alice`.
5. **Unscoped List Scraping**: Non-admin user `bob` attempts `list()` on `/customers` without scoping to `uid == "bob"`.
6. **Email Spoofing**: Unverified user (`email_verified: false`) with admin email attempts to list `/customers`.
7. **Immutable Field Tampering**: User `alice` updates `/customers/alice` attempting to change `createdAt` or `email` or `role`.
8. **Value Poisoning on Update**: User `alice` updates `fullName` with a 500-character string or a boolean.
9. **Client Timestamp Forgery**: User `alice` creates `/customers/alice` with a backdated `createdAt` not equal to `request.time`.
10. **Orphaned Order Write**: User `alice` creates `/customers/alice/orders/ord1` when `/customers/alice` does not exist.
11. **Oversized Array / Denial of Wallet**: User `alice` creates an order with 25 items (`items.size() > 10`) or an invalid `orderId` containing `../` characters.
12. **Terminal State Bypass**: User `alice` attempts to update an order whose `status` is already `"delivered"` or `"cancelled"` back to `"pending"`.
