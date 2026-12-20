# Califnco — Complete Automated Test Inventory & Verification Log

> **Policy:** Only actually executed commands, observed exit codes, and observed pass counts are recorded here.

---

## 1. Explanation of Earlier Test Count Progression
In our build session, Phase 4 (`15` Vitest + `7` Flutter + `7` Rules = `29`) ran **before** the Phase 2 regression audit (`+4` Vitest + `+1` Flutter = `34`), which ran **before** Phase 5 (`+4` Vitest = `38`) and the Firebase Messaging 17.x FID compatibility fix (`+1` Vitest = `39`). **Zero test files were deleted or excluded.**

---

## 2. Current Unified Test Inventory (**43/43 Automated Tests Passing**)

### A. Next.js Admin & Backend (`admin/` — `npm test` / `vitest run`): **27/27 Passed**
1. `tests/pricing-and-razorpay.test.ts` (**9 tests**):
   - Integer paise formatting & bounds
   - Duplicate SKU merging before stock/min checks
   - Customer retail quote calculation
   - Pending dealer denial, bulk minimum (`>= 5`) enforcement, active dealer wholesale quote
   - Inactive product & insufficient stock rejection
   - Canonical checkout payload fingerprint conflict detection
   - Razorpay checkout HMAC-SHA256 verification (valid, short/tampered, mismatched order ID)
   - Razorpay raw-body webhook HMAC verification
   - Order lifecycle state transitions
2. `tests/phase2-regression.test.ts` (**4 tests**):
   - Multi-category cart quote calculation & duplicate SKU merge
   - Blocking entire multi-item checkout if any single item is inactive or exceeds stock
   - Rejecting zero, negative, fractional, and oversized quantities
   - Blocking pending/rejected/disabled dealers and out-of-bounds coordinates
3. `tests/phase3-state-and-validation.test.ts` (**3 tests**):
   - Allowlisted `PATCH /api/profile` validation
   - Dealer apply & approve/reject schema validation
   - Service booking schema & state transitions (`REQUESTED -> CONFIRMED`, terminal `COMPLETED`)
4. `tests/phase4-notifications.test.ts` (**4 tests**):
   - EmailJS & TextBee recipient allowlisting (`ALLOWED_TEST_*_RECIPIENTS`)
   - Bounded exponential backoff (`computeBackoffMs`)
   - Deterministic device token/FID hashing & constant-time internal secret verification
   - `firebase_messaging 17.x` FID vs legacy FCM token partitioning (`partitionDeviceTargets`)
5. `tests/phase5-marketing.test.ts` (**5 tests**):
   - AI output schema + **3–5** hashtag deduplication + rejection of `< 3` or `> 5` hashtags
   - Anti-hallucination claim filter (rejecting unverified discounts, certifications, health claims)
   - Prompt injection string sanitization
   - Marketing run state transitions (`HOSTED -> PUBLISHING`, immutable terminal `PUBLISHED`)
   - UTC-midnight `YYYY-MM-DD-IST` date key calculation
6. `tests/phase7-referral.test.ts` (**2 tests**):
   - Deterministic non-PII `AQUA-XXXXXX` referral code generation & normalization
   - Referral claim schema validation, self-referral denial (`SELF_REFERRAL_FORBIDDEN`), and single-claim-per-UID enforcement (`REFERRAL_ALREADY_CLAIMED`)

### B. Flutter Android App (`mobile/` — `flutter test`): **9/9 Passed**
1. `test/money_formatter_test.dart` (**2 tests**): INR paise formatting; `Product.fromMap` parsing.
2. `test/phase2_catalog_cart_address_test.dart` (**3 tests**): Category/search/sort filtering; Indian PIN/phone/coordinate validation; `CartController` add/merge/min-qty/clear.
3. `test/phase2_regression_isolation_test.dart` (**1 test**): UID-scoped cart reload persistence & Customer vs Dealer isolation on same device.
4. `test/phase3_roles_and_profile_test.dart` (**1 test**): `UserProfile` classification across `customer`, `pending`, `rejected`, and `active` dealer.
5. `test/phase7_referral_and_theme_test.dart` (**1 test**): `UserProfile` parsing of referral code, attributed referrer code, and referral count.
6. `test/widget_test.dart` (**1 test**): `AuthScreen` login/register & Dealer toggle widget test.

### C. Firestore Security Rules (`firebase/` — `firebase emulators:exec`): **7/7 Passed**
1. `tests/firestore.rules.test.mjs` (**7 tests**):
   - Unauthenticated read/write denial
   - Customer own profile, active `products`, bounded own `orders` reads; cross-user & unrestricted list denial
   - Self-role escalation & direct client write denial (`users`, `orders`, `paymentClaims`, `wholesalePrices`)
   - `wholesalePrices` isolated from customers and `pending`/`rejected` dealers; readable by active approved dealers
   - Owner `addresses` schema/coordinate/PIN validation & cross-owner denial
   - Private `serviceBookings/{id}/adminNotes` isolated from customers; readable by active admin
   - `dealerApplications`, `auditEvents`, `users/{uid}/devices`, `deviceTokens`, `notificationJobs`, `marketingRuns` isolation

---

## 3. Additional Build, Security & Phase 6/7 Checks (Latest Run — 19 Dec 2026)
- `admin/`: `npm run validate:catalog` (**55/55 SKUs**), `tsc --noEmit` (**0 errors**), `vitest run` (**27/27 passed across 6 files**), `eslint` (**0 errors**).
- `automation/`: `docker compose --profile bonus config --quiet` (**exit 0**, `n8nio/n8n:3.6.8` patched image, `127.0.0.1:5678:5678`, optional WAHA `devlikeapro/waha:latest` under `bonus` profile), workflow JSONs parsed (`20` Upload-Post IG nodes, `2` retry nodes, `4` WAHA bonus nodes).
- `mobile/`: `flutter analyze --no-pub` (**No issues found!**), `flutter test --no-pub` (**9/9 passed**), `AppConfig.apiBaseUrl` defaults to `https://aquapure-admin-nine.vercel.app`, `minSdk` configured to `maxOf(flutter.minSdkVersion, 23)`.
- `firebase/`: `firebase emulators:exec --non-interactive --project aquapure-rules-test --only firestore "npm --prefix tests test"` (**7/7 passed**).
- **Secret Scan (`Select-String` across `305` non-ignored project files):** **0 hits**.
- **Android Release APK Build (`mobile/`):** `flutter build apk --release --dart-define=API_BASE_URL=https://aquapure-admin-nine.vercel.app` exited `0` (`Built build\app\outputs\flutter-apk\app-release.apk`, `55.54 MB`) after bumping Kotlin Gradle plugin to `2.4.21` (`compilerOptions` DSL).
- **Demo Account Seed (`admin/scripts/seed-demo-users.ts`):** Seeded Customer (`studywithmeadarsh@gmail.com`) + saved Chennai address + referral code `AQUA-E5755C` and Pending Dealer (`dealer@aquapure-demo.local`) into `spark-d2dc0`.
- **Git Repo Initialization:** Initialized `main` branch (`GIT_LEAKS=0` across `338` untracked files; `.env*`, `google-services.json`, `*.apk`, `.vercel/` ignored).
- **Live Cloud & Provider Smoke Checks (Verified 18 Dec 2026):**
  - `upload-catalog-cloudinary.ts`: Uploaded **55/55** studio product images (`AQP-PUR-001`..`AQP-SPR-008`) to Cloudinary (`dbcgomz4l`).
  - `npx tsx scripts/validate-catalog.ts --check-urls`: Verified HTTP 200 + image MIME for all **55/55** live Cloudinary URLs.
  - `seed-admin.ts` & `seed-products.ts`: Seeded admin Auth + Firestore profile (`admin@aquapure-demo.local`) and **55/55** products + `wholesalePrices` into live Firebase project `spark-d2dc0`.
  - `emailjs.provider.ts` smoke call: `sendOrderEmailViaEmailJs` returned `{"outcome":"SENT","providerMessageId":"emailjs:AQP-SMOKE-001"}` to allowlisted `studywithmeadarsh@gmail.com`.
  - `textbee.provider.ts` smoke call: `sendSmsViaTextBee` returned `{"outcome":"SENT","providerMessageId":"6b253bf9fe15937dc1ec6524"}` via device `6b252f8dfe15937dc1df70ce` to `+917010664806`.
  - `razorpay.provider.ts` smoke call: `createRazorpayTestOrder` created live Test Mode order `order_UDXIg4reXZ1n6i` (`1299900` paise / `INR`, `status: "created"`).
  - `Upload-Post` API smoke call: `GET /api/uploadposts/users` returned HTTP `200` confirming profile `aquapure` connected to Instagram `@adarshaldkar_14` (`reauth_required: false`).

  - **Vercel Production Deploy (`aquapure-admin`):** Deployed live to [`https://aquapure-admin-nine.vercel.app`](https://aquapure-admin-nine.vercel.app) (`status: ok`, `readyState: READY`) with all 20 config/secret runtime env vars (`production` & `preview`, plus `jwks-rsa -> jose@^5.10.0` CJS override in [package.json](file:///c:/Users/shrut/Desktop/Califnco/admin/package.json)). Public `GET /login` returned `HTTP 200`; unauthenticated API probes returned structured JSON (`403 FORBIDDEN` on `/api/internal/marketing/claim`, `401 UNAUTHORIZED` on `/api/checkout/create`).

  - **Docker `aquapure-n8n` (`n8nio/n8n:3.6.8`):** Container running on `127.0.0.1:5678`, `/healthz` `HTTP 200`, all `3` workflows imported (`LPOzZTmgr8L6IwXP`, `BfpkeCahXn0lyuvD`, `4fbnoUW5GFq9eVNQ`), and `AquaPure Notification Outbox Retry Drain` (`BfpkeCahXn0lyuvD`) published active.

  - **Firebase Rules & Indexes Deploy (`spark-d2dc0`):** `firebase deploy --only firestore:rules,firestore:indexes --project spark-d2dc0` compiled and released `firestore.rules` & `firestore.indexes.json` cleanly (`Deploy complete!`).

  - **Scheduled `n8n` → Instagram Live Run (Verified 20 Dec 2026, `15:59 IST`):**
    - `LPOzZTmgr8L6IwXP` (`aquapure-n8n`, `TZ=Asia/Kolkata`) fired automatically on schedule without manual Execute, claimed `AQP-DSP-001` (`marketingRuns/2026-12-20-IST`), generated Groq caption + 5 hashtags + Cloudflare FLUX image (`153,078` bytes), uploaded to Cloudinary (`https://res.cloudinary.com/dbcgomz4l/image/upload/v1797762564/aquapure/daily-posts/2026-12-20-IST-aqp-dsp-001.jpg`), and published live via Upload-Post (`status: "completed"`, `platform_post_id: "18062230691572642"`, `post_url: https://www.instagram.com/p/DhKsOb1jNUX/`). Restored cron to `0 9 * * *` and republished `LPOzZTmgr8L6IwXP`.
    - Also fixed Firestore transaction read-before-write ordering in `admin/src/server/services/marketing.service.ts` during lease resume, removed disallowed `format=jpg` on unsigned Cloudinary uploads, and updated `Evaluate Upload-Post Status` to support array `results`.

  - **Physical Phone Live Checkout (`AQP-20261220-C75F1B`, Verified 20 Dec 2026):**
    - Real Android Razorpay Test Mode capture succeeded (`₹429`, `pay_UEHTPZd2g55QhD`, `VERIFIED_CAPTURED`), appeared automatically in live Vercel Admin `/orders` without refreshing, and delivered **EmailJS** (`SENT`, `emailjs:AQP-20261220-C75F1B`) and **TextBee SMS** (`SENT`, `6b27b8cc2e8be500535a2cc7`).
    - Caught FCM `NO_REGISTERED_DEVICES` (`onRegistered` FID stream silent on device) -> added `getToken()` + `onTokenRefresh` fallback in `mobile/lib/features/notifications/services/fcm_service.dart`, re-ran `flutter analyze --no-pub` (`0 issues`) + `flutter test --no-pub` (`9/9 passed`), and rebuilt `app-release.apk` (`55.5MB`).

---

## 4. Outstanding Live External Gates (Explicitly Pending)
1. **FCM Live Push Verification + Dealer Recording Flow:** Install updated `app-release.apk` (`FcmService` `getToken()` fallback) on physical Android phone and verify `fcm` notification job transitions to `SENT` alongside EmailJS & TextBee, plus approve `dealer@aquapure-demo.local` and verify bulk wholesale order during recording.
2. **Phase 8 Screen Recordings & Phase 9 Submission:** Record App (`Customer + Dealer + Admin + live sync`) and AI Automation (`n8n scheduled run + Instagram post`), upload final MP4s + APK to Google Drive (*"Anyone with the link can view"*), and submit the Round 1 Google Form.
