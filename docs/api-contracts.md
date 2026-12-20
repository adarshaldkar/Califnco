# AquaPure Commerce — Backend API Contracts (`admin/src/app/api/`)

> **Authentication:** All user/admin routes require `Authorization: Bearer <Firebase_ID_Token>` verified server-side via Firebase Admin SDK (`verifyIdToken(..., true)`), followed by a live `users/{uid}` role/status lookup.  
> **Internal Workers:** `/api/internal/*` routes use separate constant-time Bearer secrets (`INTERNAL_NOTIFICATION_SECRET` and `INTERNAL_MARKETING_SECRET`).  
> **Money Representation:** All monetary amounts are **integer INR paise**.

---

## 1. Auth, Profile & Devices

| Method & Path | Auth | Request Body (Zod Validated) | Behavior & Invariants |
| :--- | :--- | :--- | :--- |
| `POST /api/auth/profile` | Valid Firebase ID token | `{ name, phone, intendedRole: "customer"\|"dealer", businessName?, gstNumber? }` | **Create-if-absent** (`201` created / `200` existing). Never resets an existing `dealer` or `admin` role/status. Dealers start with `status: "pending"` + `dealerApplications/{uid}`. |
| `PATCH /api/profile` | Authenticated user | `{ name, phone }` | Allowlisted self-profile update (`email`, `role`, `status` cannot be changed). |
| `POST /api/devices/register` | Authenticated user | `{ fid?, fcmToken?, targetType?: "fid"\|"token", platform }` | Globally hashes target (`sha256` 24-hex) and binds `deviceTokens/{hash}` + `users/{uid}/devices/{hash}`, atomically deleting any prior UID binding on account switch. |
| `POST /api/devices/unregister` | Authenticated user | `{ fid?, fcmToken? }` | Removes device target from `users/{uid}/devices/{hash}` and `deviceTokens/{hash}` before sign-out. |
| `POST /api/referrals/code` | Authenticated user | `{}` | Idempotently provisions/returns the user's non-PII `AQUA-XXXXXX` referral code (`referrals/{code}`), `referredByCode`, and `referralCount`. |
| `POST /api/referrals/claim` | Authenticated user | `{ code }` | Transactional one-time referral attribution (`referralClaims/{uid}`); blocks self-referral (`400`) and duplicate claims (`409`). No fake monetary payouts. |

---

## 2. Checkout, Verification & Recovery

| Method & Path | Auth | Request Body | Behavior & Invariants |
| :--- | :--- | :--- | :--- |
| `POST /api/checkout/create` | Active `customer` or `dealer` | `{ idempotencyKey, items: [{ sku, qty }], address }` | Merges duplicate SKUs, reads authoritative Firestore `products` & `wholesalePrices` (enforcing `minOrderQty` for dealers), hashes canonical cart/address fingerprint (`409` on mismatch), creates `idempotencyClaims` + `CREATING` session inside a transaction, invokes Razorpay Test Order API **outside** transaction, returns `checkoutId`, `providerOrderId`, `razorpayKeyId`, `amountPaise`. |
| `POST /api/checkout/verify` | Session owner (`buyerUid == uid`) | `{ checkoutId, razorpayOrderId, razorpayPaymentId, razorpaySignature }` | Verifies signature against **server-stored** `providerOrderId`, fetches live payment from Razorpay (`order_id`, `amount`, `INR`, `captured`), atomically writes `paymentClaims/{paymentId}`, `orders/{orderId}`, decrements stock (or marks `REQUIRES_REVIEW`), writes 3 deterministic `notificationJobs`, and triggers post-commit dispatch. |
| `GET /api/checkout/:id` | Session owner or `admin` | — | Read-only status recovery (`status`, `orderId`, `providerOrderId`, `totalPaise`). |
| `POST /api/checkout/:id/reconcile` | Session owner or `admin` | `{}` | Queries Razorpay `/orders/{id}/payments`, reconciles any captured payment idempotently, and triggers notifications if newly finalized. |
| `POST /api/payments/webhook` | Raw-body `x-razorpay-signature` | Razorpay event JSON | Verifies `RAZORPAY_WEBHOOK_SECRET` over raw bytes, deduplicates `webhookEvents/{eventId}`, and reconciles `payment.captured` + dispatches notifications. |

---

## 3. Dealer, Service & Admin Operations

| Method & Path | Auth | Request Body | Behavior & Invariants |
| :--- | :--- | :--- | :--- |
| `POST /api/dealers/apply` | Non-admin user (not active dealer) | `{ businessName, gstNumber?, phone? }` | Sets `users/{uid}` to `role: "dealer", status: "pending"` and creates/updates `dealerApplications/{uid}` (`state: "PENDING"`). |
| `POST /api/admin/dealers/:uid/decision` | Active `admin` | `{ decision: "APPROVED"\|"REJECTED", reason? }` | Transactional update of `dealerApplications/{uid}` + `users/{uid}` (`active` or `rejected`) + `auditEvents` + FCM `notificationJobs`. |
| `PATCH /api/admin/orders/:id/status` | Active `admin` | `{ orderStatus, note? }` | Enforces `PLACED -> PROCESSING -> SHIPPED -> DELIVERED` (or valid `CANCELLED`), writes `auditEvents` + FCM `notificationJobs`. |
| `POST /api/service/book` | Active `customer` or `dealer` | `{ serviceType, productName, preferredDate, preferredSlot, issueNotes, relatedOrderId?, address }` | Validates future IST date and `relatedOrderId` ownership; creates `serviceBookings/{bookingId}` (`state: "REQUESTED"`). |
| `PATCH /api/admin/services/:id/status` | Active `admin` | `{ state, customerNote?, adminPrivateNote? }` | Enforces valid service state transition; stores `adminPrivateNote` strictly inside `serviceBookings/{id}/adminNotes` (unreadable by customers). |

---

## 4. Scoped Internal Workers (`/api/internal/*`)

| Method & Path | Auth | Request Body | Behavior & Invariants |
| :--- | :--- | :--- | :--- |
| `POST /api/internal/notifications/drain` | `INTERNAL_NOTIFICATION_SECRET` | `{ limit? }` | Leases due `PENDING`/`FAILED` `notificationJobs` (max 5 attempts, exponential backoff) and dispatches FCM (`fids`/`tokens`), EmailJS, or TextBee independently. |
| `POST /api/internal/marketing/claim` | `INTERNAL_MARKETING_SECRET` | `{ allowReuseArtifacts? }` | Server-derives `YYYY-MM-DD-IST`; skips if `PUBLISHED` or `NEEDS_RECONCILIATION`; selects least-recently-posted `automationEnabled` SKU with a 5-min `leaseToken`. |
| `PATCH /api/internal/marketing/:date` | `INTERNAL_MARKETING_SECRET` | `{ leaseToken, state, ...artifacts }` | Validates lease token & state transitions (`GENERATED -> HOSTED -> CONTAINER_CREATED -> PUBLISHING -> PUBLISHED`); updates `products/{sku}.lastPostedAt` only on `PUBLISHED`. |
