# AquaPure Commerce — Firestore Schema, Indexes & Security Policy

> **Rules File:** [`firebase/firestore.rules`](../firebase/firestore.rules)  
> **Indexes File:** [`firebase/firestore.indexes.json`](../firebase/firestore.indexes.json)  
> **Emulator Suite:** [`firebase/tests/firestore.rules.test.mjs`](../firebase/tests/firestore.rules.test.mjs) (`7/7` passing)

---

## 1. Core Security Principles
1. **Deny by Default:** Unmatched paths return `false` for all reads and writes.
2. **Server-Mediated Privileged Writes:** Clients never write directly to `users`, `products`, `wholesalePrices`, `dealerApplications`, `checkoutSessions`, `paymentClaims`, `orders`, `serviceBookings`, `notificationJobs`, `marketingRuns`, `auditEvents`, or `deviceTokens`. All state transitions and payment commits execute via Vercel Node.js API routes using Firebase Admin SDK after verifying ID tokens, roles, ownership, and invariants.
3. **Wholesale Price Isolation:** `wholesalePrices/{sku}` is stored in a separate collection from `products/{sku}` so customers and `pending`/`rejected` dealers cannot read wholesale rates even via direct REST/SDK queries.
4. **Private Admin Service Notes Isolation:** Internal technician/admin notes live in `serviceBookings/{bookingId}/adminNotes/{noteId}` so customers can watch `serviceBookings/{bookingId}` live without exposing private internal remarks.

---

## 2. Collection Access Matrix

| Collection / Path | Client Read | Client Write | Purpose |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | Owner (`uid == auth.uid`) or active `admin` | Denied (`false`) | Profile, `role`, `status`, business details |
| `users/{uid}/addresses/{addressId}` | Owner or active `admin` | Owner with strict field allowlist, lat/lng bounds, and 6-digit Indian PIN regex | Map-picked saved delivery addresses |
| `users/{uid}/devices/{tokenHash}` | Denied (`false`) | Denied (`false`) | Registered Android FID / token target |
| `dealerApplications/{uid}` | Owner or active `admin` | Denied (`false`) | Dealer application state & decision reason |
| `products/{sku}` | Signed-in (`active == true` or active `admin`) | Denied (`false`) | 55-SKU catalog + retail prices (paise) |
| `wholesalePrices/{sku}` | Active approved `dealer` or active `admin` | Denied (`false`) | Protected dealer wholesale prices + `minOrderQty` |
| `checkoutSessions/{checkoutId}` | Owner (`buyerUid == auth.uid`) or active `admin` | Denied (`false`) | Authoritative checkout snapshot & Razorpay state |
| `orders/{orderId}` | Owner (`buyerUid == auth.uid`) or active `admin` | Denied (`false`) | Finalized orders (`totalPaise`, `paymentStatus`, `orderStatus`) |
| `serviceBookings/{bookingId}` | Owner (`buyerUid == auth.uid`) or active `admin` | Denied (`false`) | Service tickets & customer-visible status notes |
| `serviceBookings/{id}/adminNotes/{noteId}` | Active `admin` only | Denied (`false`) | Private internal service-desk notes |
| `idempotencyClaims`, `paymentClaims`, `notificationJobs`, `marketingRuns`, `auditEvents` | Active `admin` only | Denied (`false`) | Payment uniqueness, outbox, marketing checkpoints, audit trail |

---

## 3. Composite Indexes (`firebase/firestore.indexes.json`)
- `orders`: `(buyerUid ASC, createdAt DESC)` and `(orderStatus ASC, createdAt DESC)`
- `serviceBookings`: `(buyerUid ASC, createdAt DESC)` and `(state ASC, createdAt DESC)`
- `dealerApplications`: `(state ASC, createdAt DESC)`
- `notificationJobs`: `(status ASC, nextAttemptAt ASC)`

Deploy rules and indexes to your Firebase Spark project via:
```powershell
cd firebase
firebase deploy --only firestore:rules,firestore:indexes --project <YOUR_PROJECT_ID>
```
