# Califnco — Audit-Aligned Phased Execution Plan (`H0–H72`)

> **Master Blueprint:** [`docs/project-details.md`](./project-details.md)  
> **Audit Reference:** [`docs/phase-plan-audit.md`](./phase-plan-audit.md) *(10 P0s, 20 P1s, 6 P2s incorporated)*  
> **Status:** Phase 0 started — verifying local toolchain and external account integrations.  
> **Engineering Target:** Level 3 production-minded modular monorepo (`mobile/`, `admin/`, `firebase/`, `automation/`, `data/`, `assets/`, `docs/`) with continuous unit, emulator-rule, and integration testing inside **every** phase.

---

## 1. Non-Negotiable Audit Guardrails & Invariants

1. **Zero Client Trust:** Never trust client prices, roles, statuses, stock, or payment success flags. `wholesalePrices/{sku}` lives in a separate collection from `products/{sku}` and is readable only by verified active `dealer` or `admin` users.
2. **Checkout Idempotency & Binding (`P0-03`, `P0-04`, `P0-05`):**
   - `POST /api/checkout/create`: Verifies Firebase ID token + active buyer role + canonical cart/address fingerprint. Uses a deterministic UID-scoped claim (`CREATING` -> `PENDING`) inside a Firestore transaction; calls Razorpay **outside** the transaction; returns existing session on identical retry, `409` on payload mismatch, and `CREATE_NEEDS_RECONCILIATION` on ambiguous provider response.
   - `POST /api/checkout/verify`: Binds verified caller UID + server-stored `providerOrderId` + constant-time `HMAC_SHA256` + live Razorpay payment fetch (matching integer paise, `INR`, and `captured` status). Finalizes atomically (all reads before writes): `checkoutSessions` (`FINALIZED`), `paymentClaims/{providerPaymentId}`, `orders/{orderId}`, atomic stock recheck (`REQUIRES_REVIEW` if paid-but-unallocatable), and deterministic `notificationJobs/{eventId-channel}`.
   - Recovery: Read-only `GET /api/checkout/:id`, separate authenticated `POST /api/checkout/:id/reconcile`, and raw-body verified `POST /api/payments/webhook`.
3. **Mandatory Profile & RBAC (`P0-01`, `P0-06`):**
   - `POST /api/auth/profile` is **create-if-absent** and never resets an existing `dealer`/`admin` role or status.
   - Customer Profile screen (`view/edit allowlisted name & phone`, `saved addresses CRUD`, `theme/push settings`, `sign out`) is mandatory and delivered in Phase 3.
   - Firebase Admin SDK bypasses Firestore rules, so every Next.js API route enforces identity, active role, and ownership independently.
4. **Notification & Marketing Reliability (`P0-07`, `P0-08`, `P0-09`):**
   - `notificationJobs` uses `PENDING/PROCESSING/SENT/FAILED/UNKNOWN` with lease/fencing tokens, bounded retries, recipient allowlisting/rate limits, and a real `n8n` retry scheduler (`automation/workflows/notification-retry.json`).
   - `marketingRuns/{YYYY-MM-DD-IST}` uses lease tokens + stage checkpoints (`CLAIMED -> GENERATED -> HOSTED -> CONTAINER_CREATED -> PUBLISHING -> PUBLISHED`, or `NEEDS_RECONCILIATION`). `mediaId` is persisted immediately on publish (independent of permalink lookup). Persistent `n8n` (`Asia/Kolkata`) scheduling starts in **Phase 0–1**, not Phase 5.
5. **Credential Hygiene & Testing Discipline (`P0-10`, `P1-19`):**
   - No secrets, service accounts, or reviewer passwords in public docs, APK, `NEXT_PUBLIC_*`, or Git.
   - Admin seed/catalog scripts live in `admin/scripts/` (`admin/src/server/firebase-admin.ts`), isolated from client libs.
   - **Continuous testing:** Write and run unit tests, Firebase Emulator rules tests, and integration tests **inside every phase** — never defer testing to the end.

---

## 2. Elapsed Windows (`H0–H72`) & Critical Path

> **Time reality:** 72 hours is the **elapsed deadline window** (~40–48 focused work hours + sleep/rest/upload buffer). If behind schedule, drop optional admin inventory UI, referral system, or WAHA first — **never** drop Firestore security rules or server-side payment verification.

| Phase | Window | Core Deliverables | Continuous Testing & Exit Gate |
| :--- | :--- | :--- | :--- |
| **Phase 0** | `H0–H4` | Local toolchain + real provider operation smoke tests + persistent `n8n` schedule smoke | Toolchain outputs logged; real test ops for Firebase, Vercel, Razorpay, Cloudinary, Meta IG, Cloudflare FLUX, Groq/Gemini, EmailJS, TextBee, FCM in `docs/setup.md` |
| **Phase 1** | `H4–H13` | Monorepo scaffold (`mobile/`, `admin/`, `firebase/`), RBAC/profile bootstrap, 1-SKU vertical slice checkout, live Admin `onSnapshot`, early APK & Vercel preview | Emulator rules tests (owner/cross-owner/admin denial) + pricing/HMAC/idempotency unit tests + **1 live Razorpay test order syncing Phone → Admin (no refresh) → Firestore** |
| **Phase 2** | `H13–H23` | 55-SKU `data/catalog.json` + Cloudinary matched images + `image-manifest.json`, catalog/cart/OpenStreetMap pin picker/saved addresses/order history | `validate-catalog.ts` (55/55 MIME/image/price checks) + Flutter widget/state tests + address/cart/checkout tests |
| **Phase 3** | `H23–H32` | Dealer application & approval/rejection workflow, separated `wholesalePrices`, bulk min (`5`), Customer **Profile** screen & routes, Service Booking & Admin Service Desk | Rules tests (customer/pending/rejected dealer denied wholesale; non-admin denied approvals; private admin service notes hidden) + full 3-role flow verified |
| **Phase 4** | `H32–H40` | Physical FCM lifecycle (register/refresh/role-switch/logout), EmailJS & TextBee outbox + `n8n` retry drain workflow, payment recovery/webhook/stock race (`REQUIRES_REVIEW`) | Duplicate callback, wrong UID/signature/amount, last-stock race, outbox lease/retry tests + real push/email/SMS receipt on physical Android |
| **Phase 5** | `H40–H48` | Complete `daily-instagram-product.json` (scheduled claim, strict AI JSON + visual validation, Cloudflare FLUX JPEG normalization, Cloudinary, Meta publish/reconcile) | Duplicate-day trigger, stale lease, ambiguous publish (`NEEDS_RECONCILIATION`), genuine **scheduled** execution log + real IG post permalink |
| **Phase 6** | `H48–H56` | Light/dark theme, zoom lightbox, accessibility/contrast, production Vercel deploy, Release APK on physical Android | Full `flutter analyze`, `flutter test`, `npm run typecheck/lint/test`, emulator rules suite logged in `docs/testing.md` |
| **Phase 7** | `H56–H62` | P0 bug fixes first; bonus Referral attribution (`no fake cash`), subtle animations, and WAHA WhatsApp Status (secondary number) only if safe | Bonus features verified without regressing any mandatory flow |
| **Phase 8** | `H62–H68` | Clean demo data seed, side-by-side layout (`scrcpy` + Vercel Admin + Firestore Console), 2 rehearsals, final MP4 (`~2:40`, `<= 3:00`) | Uncut live sync (`~5s/view`), zero exposed secrets/PII, legible order IDs |
| **Phase 9** | `H68–H72` | Final `docs/` (`api-contracts.md`, `firestore-security.md`, `automation-workflow.md`, `submission-checklist.md`), secret scan, Drive `"Anyone with the link can view"`, submit | Every URL verified in incognito browser; official Round 1 Submission Form submitted |

---

## 3. Detailed Phase Breakdown & Continuous Testing Gates

### Phase 0 (`H0–H4`): Environment & Real-Operation Smoke Tests
- **Local Toolchain:** Verify `git`, `node`/`npm`, `java` (for Android & Firebase Emulators), `flutter doctor -v`, `adb devices`, `docker` + `docker compose`, `firebase` CLI, `vercel` CLI, and `scrcpy`.
- **Real External Smoke Tests (not just key presence):**
  1. **Firebase Spark:** Create/select demo project; enable Email/Password Auth, Firestore, FCM; verify FlutterFire + Admin SDK connection.
  2. **Vercel Hobby:** Deploy hello/preview build from `admin/` root; verify Node.js runtime env vars.
  3. **Razorpay Test Mode:** Confirm `rzp_test_` keys + real test order creation (and test card checkout as soon as Phase 1 vertical slice is up).
  4. **Meta Instagram Official API (`Highest Risk`):** Pick one official auth mode (Instagram Login vs Facebook Login + Page), verify permissions & tester/account eligibility, and perform **one real test image container + publish** on your owned Professional test account.
  5. **AI Providers:** Run 1 Groq/Gemini structured JSON caption test + 1 Cloudflare Workers AI (`FLUX.1 schnell`) image test and measure neuron usage against the 10k/day free limit.
  6. **Cloudinary:** Confirm signed upload + public HTTPS JPEG URL fetch.
  7. **Notifications:** Pair TextBee Android SIM device + test 1 consented SMS; test EmailJS REST send; test FCM push to physical Android.
  8. **Persistent `n8n` Host:** Start `automation/docker-compose.yml` (`TZ=Asia/Kolkata`, persistent volume) and prove a near-future scheduled trigger fires autonomously.
- **Output:** Record actual statuses in `docs/setup.md` using the Blocker Register (`owner | prerequisite | proof | status | fallback | next action`).

### Phase 1 (`H4–H13`): Monorepo Scaffold, RBAC & 1-Product Vertical Slice
- **Structure:** Initialize `mobile/`, `admin/`, `admin/scripts/`, `firebase/`, `data/`, `automation/`.
- **Backend Layers (`admin/src/server/`):** `config/`, `auth/`, `domain/` (`money.ts`, `pricing.ts`, `order-state.ts`), `schemas/` (`zod`), `repositories/`, `services/`, `providers/`.
- **Core Implementation:**
  - `POST /api/auth/profile` (create-if-absent `customer`/`pending dealer` — never overwrites existing role/status).
  - `admin/scripts/seed-admin.ts` + 1 seeded test purifier SKU (`products/{sku}` + `wholesalePrices/{sku}`).
  - `firestore.rules` (deny-by-default) + `firestore.indexes.json` deployed early.
  - `POST /api/checkout/create`, `razorpay_flutter` test checkout, `POST /api/checkout/verify` (strict binding + atomic transaction + `paymentClaims`), `GET /api/checkout/:id`.
  - Admin `/orders` live `onSnapshot` query + early Vercel preview + early installable Android APK pointed at preview URL.
- **Phase 1 Tests (Must Pass Before Phase 2):**
  - Firebase Emulator Rules tests: owner read/write allowed, cross-user read denied, client write to `orders`/`paymentClaims`/`wholesalePrices`/own `role` denied.
  - Vitest unit tests: integer paise calculation, `HMAC_SHA256` verification, duplicate/mismatched idempotency key (`409`), duplicate payment claim rejection.
  - Live E2E check: 1 real test checkout on Android appears automatically in Vercel Admin and Firestore.

### Phase 2 (`H13–H23`): 55-Product Catalog, Imagery, Cart & Maps
- **Data & Assets:** `data/catalog.json` (15 Purifiers, 10 Dispensers, 10 Pumps, 12 Filters, 8 Spares = 55 SKUs) + `data/catalog.schema.json` + `data/image-manifest.json` (provenance & physical match QA) + Cloudinary compressed uploads.
- **Scripts (`admin/scripts/`):** `validate-catalog.ts` (count, 5 categories, unique SKUs, `wholesale < retail`, HTTP `200` + real JPEG/WebP MIME check) and `seed-products.ts` (metadata upsert without destructively wiping demo stock unless explicit demo-reset flag is passed).
- **Mobile Features:** Catalog browse/search/filter/sort + skeletons/empty/retry states, Product Detail with `InteractiveViewer`/lightbox zoom, UID-keyed local Cart (`shared_preferences`), OpenStreetMap `flutter_map` pin picker (`© OpenStreetMap contributors`, custom User-Agent, typed fallback, PIN/coordinate bounds validation, saved addresses under `users/{uid}/addresses`), and Customer Order History.
- **Phase 2 Tests:** `validate-catalog.ts` 55/55 pass; Flutter unit/widget tests for cart persistence, price formatting, and address/PIN validation; live map checkout test.

### Phase 3 (`H23–H32`): Dealer Workflow, Customer Profile, Service Desk & Admin
- **Customer Profile (`P0-01`):** Profile tab/screen + `PATCH /api/profile` (allowlisted `name`, `phone`), saved addresses CRUD, theme/notification preferences, sign-out.
- **Dealer Flow:** Separate Dealer login/registration (`POST /api/dealers/apply` -> `dealerApplications/{uid}` `PENDING`), Pending/Rejected live status screen, `wholesalePrices/{sku}` unlocked only for `active` approved dealers, bulk minimum (`5` units/line) enforced on UI & server, shared checkout pipeline (`buyerRole: dealer`), Dealer Order History.
- **Service Booking:** Customer booking (`POST /api/service/book`) + history; Admin Service Desk (`PATCH /api/admin/services/:id/status`) keeping private admin notes separate from customer-readable status updates (`P1-12`).
- **Admin Dashboard & Ops:** Auth-gated `(dashboard)`, real bounded counts, Orders lifecycle (`PATCH /api/admin/orders/:id/status`), Dealer Approve/Reject (`POST /api/admin/dealers/:uid/decision` + `auditEvents`).
- **Phase 3 Tests:** Emulator rules & API integration tests for self-role-escalation denial, customer/pending-dealer wholesale denial, non-admin approval/status denial, profile allowlist enforcement, and private admin note isolation.

### Phase 4 (`H32–H40`): Notifications, Recovery & Transaction Integrity
- **FCM Lifecycle:** `POST /api/devices/register` & `/unregister` (handle token refresh, single-device UID switching between Customer & Dealer, Android permission denial graceful fallback, foreground/background/tap handling).
- **Outbox & Retry Scheduler (`P0-07`):** Deterministic `notificationJobs/{eventId-channel}` (`fcm`, `email`, `sms`), immediate post-commit bounded attempt, plus `automation/workflows/notification-retry.json` calling `POST /api/internal/notifications/drain` with leased claims and recipient allowlist/rate limits.
- **Payment & Stock Recovery (`P0-05`):** Signed raw-body `POST /api/payments/webhook` (or documented scheduled reconciliation if webhook unavailable), `POST /api/checkout/:id/reconcile`, and stock race handling (`REQUIRES_REVIEW` when captured payment cannot be allocated).
- **Phase 4 Tests:** Duplicate payment callback, competing verify threads, last-stock race, out-of-order webhook, outbox lease contention, and **real delivery check** on physical Android (FCM + EmailJS + TextBee).

### Phase 5 (`H40–H48`): Daily AI Instagram Automation (`n8n` + Docker)
- **Scoped Marketing API:** `POST /api/internal/marketing/claim` (IST `YYYY-MM-DD-IST` key, atomic lease token, least-recently-posted active SKU) and `PATCH /api/internal/marketing/:date` (lease-verified stage checkpoints, immediate `mediaId` save on publish, `NEEDS_RECONCILIATION` on uncertain publish).
- **n8n Workflow (`automation/workflows/daily-instagram-product.json`):** `Schedule Trigger` (`09:00 Asia/Kolkata`) -> claim -> Groq/Gemini strict JSON (`prompts/` + `schemas/`) -> content/anti-hallucination validator -> Cloudflare FLUX.1 schnell -> JPEG byte validation -> Cloudinary upload -> checkpoint -> Meta `/media` -> poll status -> `/media_publish` -> fetch permalink -> record `PUBLISHED` (plus optional Google Sheet mirror).
- **Phase 5 Tests:** Duplicate same-day trigger skipped, stale lease rejected, invalid AI JSON retried/halted, ambiguous publish reconciled without double-posting, and **real scheduled run** (near-future cron trigger test, then restored to `09:00 Asia/Kolkata`).

### Phase 6 (`H48–H56`): UI Polish, Full Regression Suite, Release APK & Production Deploy
- Light/dark theme contrast, `>= 44px` tap targets, image zoom lightbox, non-fake admin metrics.
- Run and log actual results into `docs/testing.md`: `flutter analyze`, `flutter test`, `npm run typecheck`, `npm run lint`, `npm test` (`vitest`), and `firebase emulators:exec` rules tests.
- Deploy production `admin/` to Vercel (verify env vars & `firestore.indexes.json`) and build release/demo Android APK (`flutter build apk --release`), verifying physical-device install, login, FCM, and Razorpay Test Mode against the live Vercel URL.

### Phase 7 (`H56–H62`): Bonus Features (`+15 Points`, Only If Mandatory Gates Green)
- **App Polish (`+5`):** Refined micro-animations + server-issued `referrals` attribution (one claim per new UID, no self-referral, no fake cash wallet).
- **WhatsApp Status (`+10`):** Add `WAHA` Core to `docker-compose.yml` using a secondary owned number, verify terms/engine, wire isolated optional post-publish branch (`automation/workflows/whatsapp-status.json`), and confirm Status appears on the secondary phone (skip immediately if risky or unstable).

### Phase 8 (`H62–H68`): Demo Rehearsal & Mandatory Recording
- Seed clean demo state (55 products, Customer, **pending** Dealer, Admin — do **not** pre-create the sync order).
- Side-by-side desktop: `scrcpy` physical Android + live Vercel Admin + Firestore Console.
- Rehearse twice and record `2:40` (hard max `3:00`) MP4 covering all 8 PDF storyboard segments with **zero cuts or speed-ups** during live sync (`~5s` per view) and zero exposed keys/PII.

### Phase 9 (`H68–H72`): Final Docs, Sanitization & Submission
- Complete `docs/api-contracts.md`, `docs/firestore-security.md`, `docs/automation-workflow.md`, `docs/testing.md`, and `docs/submission-checklist.md` (with zero embedded passwords/secrets).
- Run secret scan across Git history, APK config, and workflow exports.
- Upload Recording MP4 & Release APK to Google Drive -> set `"Anyone with the link can view"` -> verify **every** link in a logged-out incognito browser -> submit official Round 1 Submission Form.
