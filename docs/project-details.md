# Califnco — Round 1 Technical Assignment
## Project requirements, architecture and implementation blueprint

**Status:** Planning only — no application code, accounts, integrations or deployment completed.  
**Prepared:** 18 December 2026 (IST)  
**Source:** Califnco_Software_Developer_Round_1.pdf, pages 1–3. All three pages were visually inspected.  
**Deadline:** 72 hours from receipt of invitation; exact receipt timestamp is not supplied. Confirm it before scheduling.  
**Target:** Complete all 100 mandatory evaluation points; pursue up to 15 bonus points only after the mandatory demo is stable.

---

## 1. What the assignment actually expects

Build one integrated, demonstrable commerce system for water purification equipment, plus a scheduled AI marketing automation. It is not sufficient to ship a UI prototype, a web-only storefront, a set of screenshots or a manually triggered social-media workflow.

| Deliverable | Explicit requirement | Evidence |
|---|---|---|
| Android mobile app | Cross-platform framework; Firebase; working Customer and Dealer experiences | Installable APK and live use on Android |
| Customer | At least 50 catalog products across purifiers, dispensers, pumps, filters and spares; realistic matching images; cart, checkout, history, service booking, profile, push notifications | Login, filter/browse, buy, track order, book service, receive push |
| Dealer | Separate login/role; lower prices for the same products; bulk orders and history | Pending application, admin approval, dealer login, wholesale price and bulk checkout |
| Admin | View/manage orders, approve/reject dealers, service desk; deployed live on Vercel | Publicly reachable authenticated admin URL; live order listener; approvals and service updates |
| Payments | Razorpay test mode | Test card checkout and verified payment result, no actual charge |
| Maps/address | Free location integration | Pin a delivery location on the map and persist address coordinates |
| Notifications | FCM + email + SMS | Receive actual alerts for the demo order |
| AI automation | Automatically publish one product daily on Instagram with an AI-generated image, caption and hashtags | Published scheduled n8n workflow, scheduled execution history, real Instagram feed post |
| Recording | App action, admin update without refresh, Firestore record, all three synchronized live | Target 2:40; hard maximum 3:00; uninterrupted sync with about 5 s per view |
| Submission | Official linked form + accessible links | Repository, live admin, APK/recording and automation evidence; Drive permissions viewable by anyone with link |

The company permits mock/AI-generated catalog data and flexible zero-cost tools, but not fake integrations. The stronger submission demonstrates a believable product, backend correctness, external integrations and the ability to explain the implementation.

Role context: onsite Saidapet, Chennai; fresher software developer; ₹8,000/month for three-month probation, ₹20,000/month afterward if successfully completed. The project spans web/mobile, backend, Firebase, payments and AI automation.

## 2. Evaluation and build priority

| Requirement | Points | Implementation and acceptance gate |
|---|---:|---|
| Mobile core: all three roles | 30 | Customer purchase/history/profile/service; dealer approval + pricing + bulk order; admin operations |
| UI and imagery | 15 | Original consistent design; 55 clean and individually matched product images; responsive states |
| Architecture/code quality | 10 | Separated feature modules, documented contracts, typed validation, tests |
| Firebase Auth, Firestore, FCM | 8 | Real accounts and security, live database snapshot and true push |
| Razorpay test checkout | 5 | Server-owned order/amount/signature verification; actual test-mode transaction |
| Maps/address | 4 | Pin selection, editable address and saved coordinates |
| Email/SMS | 3 | Actual delivery from test order |
| Scheduled automation | 10 | One daily product, logged scheduled execution, no manual publish |
| AI image | 8 | New generated product-focused image uploaded and published |
| AI caption + hashtags | 7 | Model-generated, validated text visible in published post |
| **Mandatory total** | **100** | **75 app + 25 automation** |
| WhatsApp Status (bonus) | +10 | WAHA secondary number, genuine successful Status post |
| Polish (bonus) | +5 | Functional animations, zoom, referral feature and dark mode |
| Maximum including bonus | 115 | Not a predicted score; depends on evaluator verification |

**Strategy:** First build a skinny vertical slice: login → one seeded product → secure payment → Firestore → real-time admin + order history. Simultaneously start Instagram access and the scheduled workflow early because credentials, permissions and evidence of a scheduled run are critical-path risks. Expand coverage and polish next. Do not spend the first day on decorative screens.

## 3. Product concept and scope

Working name (editable): **AquaPure Commerce**. Original generic brand for the assignment, not an official Califnco business or a real purifier manufacturer. Prices, SKUs, inventory and specifications are clearly demo data. Do not claim actual RO performance, certifications or health benefits without evidence.

### Catalog: 55 distinct products

| Category | Count | Examples of subtypes |
|---|---:|---|
| Water purifiers | 15 | RO, UV, UF, countertop and wall-mount variants |
| Water dispensers | 10 | Hot/cold, floor-standing, tabletop variants |
| Pumps | 10 | Booster, diaphragm and transfer pump variants |
| Filters | 12 | Sediment, carbon, membrane, inline filter and housing variants |
| Spares | 8 | Connectors, tubing, valves, faucet, sensors and related spare parts |
| Total | 55 | Unique SKU, model/name, matching image, price, description and stock |

Use consistent front three-quarter studio/product photos, neutral backgrounds, sharp silhouettes and accurate category-specific physical traits. Use own AI-generated generic images or properly licensed assets; keep provenance. Check physical match manually, especially pump vs filter vs spare. No stock-photo duplicates representing different products, blurry screenshots or copied brand markings. Do not upload 55 full-resolution originals unnecessarily; size-normalize and compress, use thumbnails on cards and larger images in detail/lightbox. Seed idempotently by stable SKU. Add `catalog.json`/seed manifest and validation: count ≥ 50, unique IDs/SKUs, five categories, positive prices, valid image URLs and wholesale < retail.

### Customer app

- Entry: splash, role selection, sign up/login, reset password; real email/password Firebase Auth.
- Home: product catalog, category chips, search, sort, clear prices/availability, skeleton/error/empty states.
- Product detail: realistic imagery and pinch-to-zoom/lightbox, specs, price, stock and quantity + add to cart.
- Cart: update quantity, remove items, totals and checkout. Persist local cart keyed by UID; never trust local prices at payment.
- Checkout: structured recipient/contact and delivery address, map pin, test payment, transaction pending/error/success.
- Orders: user-only history and order details with order ID, line items, order/payment status and delivery location.
- Service: booking for installation, maintenance/repair; issue, address, preferred date, status, history.
- Profile: basic contact details, saved addresses, sign out, theme, notifications.

### Dealer app

- Explicit dealer login/registration pathway in same APK, backed by actual role checks; never a UI-only switch.
- New dealer application includes contact and business name; status pending → approved/rejected. Pending/rejected users see status and no wholesale checkout.
- Admin approves a pending application; on active profile snapshot the dealer can use the dealer route (reauth/refresh if needed).
- Same product IDs/catalog; wholesale pricing and quantity stepper; configurable bulk minimum (proposed 5 units per line, apply consistently and disclose). Dealer sees total and minimum clearly.
- Bulk order uses same secure checkout and order pipeline, distinguished by buyer role. Own history only. Wholesale price never available to unapproved users through the SDK or API.

### Admin (web)

- Admin sign-in and authorization before data loads. Seed first admin through privileged script, not public signup.
- Dashboard: today's orders, open service requests, pending dealers; use real counts, not decorative fake metrics.
- Orders: realtime list, search/filter, details/line items, payment status, buyer role and address, valid order-state transitions. Keep payment state separate.
- Dealers: application detail, approve/reject with reason, audit timestamp and actor, approval updates app access.
- Service desk: live requests, assign/status update, optional admin notes, customer sees progress.
- Optional: product inventory edits only if mandatory flows stable.
- Do not expose passwords, token strings or sensitive location data in public views. Demo uses synthetic customer addresses/contact identities.

## 4. Selected stack and rationale

Chosen for Adarsh's existing Flutter (NoiseSense) and React/Next.js/TypeScript experience. Lock exact compatible stable package versions only after the first build smoke test; do not blindly pin stale versions.

| Layer | Proposed technology | Reason |
|---|---|---|
| Android | Flutter/Dart; Material 3, Riverpod for state, go_router | Real APK, straightforward native integrations and responsive state separation |
| Firebase mobile | firebase_core, firebase_auth, cloud_firestore, firebase_messaging | Official FlutterFire ecosystem; auth, snapshots, device push |
| Checkout | razorpay_flutter (official standard SDK) | Native Android test-mode checkout |
| Maps | flutter_map + latlong2; optional geolocator | OSM-derived maps; pin picker and optional device location |
| App local storage | shared_preferences for benign cart/theme | Per-user persistence; no secrets or sensitive tokens in plain preferences |
| Images | cached_network_image; photo_view or Flutter InteractiveViewer | Efficient thumbnail loads and zoom |
| Admin | Next.js App Router, TypeScript, Tailwind, shadcn/ui; Zod | Familiar stack, deploy UI and lightweight server APIs together on Vercel |
| Real-time web | Firebase JS SDK onSnapshot | Browser listener receives committed Firestore updates directly |
| Trusted backend | Next.js Node.js route handlers on Vercel + Firebase Admin SDK + Razorpay SDK / HTTPS | Privileged work isolated from client; no Firebase Functions/Blaze needed |
| Database/auth | Firebase Firestore + email/password Auth, Spark | One shared source of truth, free quota, authentication and data rules |
| Media hosting | Cloudinary free | Public HTTPS image URLs and transformations; private upload credentials |
| Notifications | FCM via Admin SDK; EmailJS server REST; TextBee Android gateway | Real push/email/SMS, independent provider delivery attempts |
| AI caption | Groq free plan; Gemini text model fallback after entitlement check | Existing experience with both; small structured text payload |
| AI image | Cloudflare Workers AI FLUX.1 schnell (primary, subject to actual free access); local licensed image model if practical | HF hosted inference pricing no longer reliably free; generate a new image each daily run |
| Automation | Self-hosted n8n Docker with persistent named volume; Google Sheets as optional editorial mirror | Visual scheduled workflow, execution proof, stable local demo |
| Social | Meta Instagram official content publishing API | Actual authorized feed publication, no browser automation |
| Optional | WAHA Core container + secondary WhatsApp number | Bonus status workflow; eligibility, consent and policy gating |
| Quality | flutter_test, integration_test, Vitest, Firebase Emulator Suite, Playwright if time | Unit, security, integration and browser regression tests |

**Alternative:** If Flutter environment/native SDK setup cannot be stabilized in the first 2–3 hours, switch to React Native with native Android development build (not Expo Go for remote notifications). Do not maintain two apps.

## 5. Architecture and end-to-end data flow

```mermaid
flowchart LR
    M[Flutter Android app] --> A[Firebase Auth]
    W[Next.js Admin on Vercel] --> A
    M <-->|Authorized reads and snapshots| F[(Firestore Spark)]
    W <-->|Admin realtime snapshots| F
    M -->|Firebase ID token / cart IDs| B[Next.js Node API on Vercel]
    W -->|Firebase ID token / admin changes| B
    B -->|Verify auth and enforce role| A
    B <-->|Trusted transactions| F
    B <-->|Create test order / verify payment| R[Razorpay Test]
    B --> N[FCM + EmailJS + TextBee]
    N --> U[Customer test devices]
    M --> I[Cloudinary product images]
    S[n8n Daily Schedule] -->|Scoped automation endpoint| B
    S --> T[Groq or Gemini caption]
    S --> G[Image generation]
    G --> I
    I --> P[Meta Instagram content publishing]
    S -->|Record run outcome| B
    S -. optional .-> H[WAHA Status]
```

Key decision: Firestore is the source of truth; no second fake database. The app and admin must use the same Firebase project ID. Admin listens to Firestore via a bounded query with live updates, not polling or refreshing. Vercel server API authenticates requests, computes prices, commits finalized orders and sends notifications. Spark does not require a billing-enabled Firebase cloud function: external server-side route handlers perform privileged jobs.

### Live order sequence

1. Customer authenticates and selects product(s), address and quantity.
2. App requests a checkout session by product IDs and quantities only, with idempotency key.
3. API validates token and active buyer role; fetches authoritative product/price and stock; calculates integer paise totals; retains immutable checkout snapshot; creates Razorpay test order.
4. Native SDK opens checkout for that exact order. Test payment callback returns provider IDs and signature.
5. App forwards callback to API; server recomputes HMAC using stored provider order ID, fetches provider payment/order, checks order match, amount, currency and required captured status; do not trust client-reported success.
6. Server transaction finalizes exactly one app order ID, marks checkout consumed, then creates notification outbox entries. A re-delivered callback returns the existing order result.
7. Admin subscription receives new order; app order history receives the same ID; Firebase console displays the record. No manual sync or page refresh.
8. Each notification independently attempts email/SMS/push after commit; failures do not roll back a valid paid order. Show per-channel result. Admin status update propagates to customer.

### Design constraints

Firestore SDK security rules apply to client reads/writes; Admin SDK bypasses rules, so every server handler must enforce authorization itself. Never write roles, wholesale price, stock, payment flags or orders directly from an untrusted client. Secret manager via Vercel environment configuration and n8n credentials. Never ship service account JSON/Meta/Razorpay secrets in APK, browser JS or Git.

## 6. Firestore schema and invariants

These are planned collections, not created yet. Store timestamps as server timestamps; money in integer paise. Use stable document IDs and role-specific query constraints.

| Collection / path | Sample fields / invariant |
|---|---|
| users/{uid} | role: customer/dealer/admin; status: active/pending/rejected/disabled; name, email, phone, createdAt; role/status server-only |
| users/{uid}/addresses/{addressId} | label, recipient, phone, line1, city, state, PIN, latitude, longitude |
| users/{uid}/devices/{tokenId} | fcmToken, platform, lastSeenAt; owner register/delete only; tokens not public |
| dealerApplications/{uid} | businessName, contact, state, decisionReason, reviewedBy, reviewedAt |
| products/{sku} | name, category, description, imageUrl, imageAlt, specifications, retailPricePaise, availableStock, active, updatedAt, automationEnabled |
| wholesalePrices/{sku} | wholesalePricePaise, minOrderQty; read only approved dealers/admin |
| checkoutSessions/{checkoutId} | buyerUid, buyerRole, itemsSnapshot, addressSnapshot, totals, razorpayOrderId, status, expiry, idempotencyKey |
| orders/{orderId} | buyerUid, buyerRole, itemSnapshots, totalPaise, currency INR, addressSnapshot, orderStatus, paymentStatus, provider IDs, timestamps |
| paymentClaims/{providerPaymentId} | orderId/checkoutId; uniqueness guarantee for provider payment |
| serviceBookings/{bookingId} | buyerUid, type, product/relatedOrder optional, issue, scheduledDate, addressSnapshot, state, timestamps, adminNote |
| notificationJobs/{eventId-channel} | orderId, channel, status, attempts, nextAttemptAt, safe errorCode, providerMessageId |
| marketingRuns/{YYYY-MM-DD-IST} | sku, state, imageUrl, caption, hashtags, leaseExpiresAt, attempts, providerContainerId, mediaId, permalink, startedAt, finishedAt |
| auditEvents/{eventId} | actorUid, targetId, action, oldState, newState, createdAt |

Indexes: orders buyerUid + createdAt (descending), admin orderStatus + createdAt as needed, service buyerUid + createdAt/state, pending dealer applicants + createdAt. Commit `firestore.indexes.json`; only create indexes that actual queries require.

Order states: PLACED → PROCESSING → SHIPPED → DELIVERED; valid cancellation policy clearly defined. Payment states separate: PENDING, VERIFIED_CAPTURED, FAILED, REQUIRES_REVIEW. Service: REQUESTED → CONFIRMED → IN_PROGRESS → COMPLETED (or CANCELLED). Dealer status: PENDING → APPROVED/REJECTED; admin can revoke explicitly if implemented. Backend validates every transition.

**Stock integrity:** At session creation validate quantity and stock, reserve logical stock atomically if implementing reservations; on completion transaction consume reservation and decrement stock once. Expired unpaid reservations must be released through a trusted cleanup task (n8n or lazy server cleanup); do not use paid Firestore TTL. If time precludes reservation, finalization must recheck stock and mark a captured-but-unfulfillable payment as REQUIRES_REVIEW (visible to admin, no fake successful allocation). Prefer reservations; document chosen behavior and test both races and expiry.

**Security model:** deny by default. Public or authenticated active catalog reads depending on chosen login flow; no public wholesale prices. Customers/dealers query only own orders or bookings; admins read relevant collections; server-only writes for sensitive collections. Self-profile updates field allowlist; no role escalation or editing another user. Rules tests for cross-user queries, pending dealer, normal user reading wholesale and normal user attempting admin writes.

## 7. Backend API contract

All browser/mobile privileged routes accept Firebase ID token in Authorization bearer header, verify it server-side and consult current role/status. Automation endpoints use separate least-privilege server-only token. Validate JSON with schema; consistent errors; idempotent retries; no raw stack traces.

| Method/path | Purpose | Auth / invariants |
|---|---|---|
| POST /api/auth/profile | Initialize profile | Verified UID; server assigns customer/pending dealer safely |
| POST /api/dealers/apply | Submit dealer application | User, no self-approval, one application |
| POST /api/admin/dealers/:uid/decision | Approve/reject | Admin only; transaction updates application + user profile |
| POST /api/checkout/create | Create Razorpay test order | Active customer/approved dealer; price/min/stock from DB; key per cart attempt |
| POST /api/checkout/verify | Validate provider callback and finalize | Session owner; HMAC + provider fetch; unique payment claim |
| GET /api/checkout/:id | Recover from timeout/missed response | Session owner; return stored or safely reconcile payment |
| POST /api/payments/webhook (recommended) | Reconcile captured payment if client disconnects | Raw body signature check with webhook secret, idempotent event ID |
| PATCH /api/admin/orders/:id/status | Update order lifecycle | Admin only; valid transition, audit and push event |
| POST /api/service/book | Create service request | Active customer/dealer; validate date/contact & product/order ownership |
| PATCH /api/admin/services/:id/status | Manage service ticket | Admin only, valid state change |
| POST /api/devices/register | Register or refresh FCM token | Verified owner; length/format validation |
| POST /api/internal/notifications/drain | Retry due jobs | Scoped internal auth; bounded batches and leased attempts |
| POST /api/internal/marketing/claim | Atomically choose daily product and claim run | Dedicated automation credential, date key server-derived, no arbitrary writes |
| PATCH /api/internal/marketing/:date | Checkpoint run, store media ID and result | Scoped automation credential; valid transitions; redact secrets |

Signature for standard Razorpay order: HMAC_SHA256 of stored Razorpay order ID + "|" + payment ID using Razorpay key secret; constant-time comparison. Follow provider documentation for current field names. Set test keys only; do not handle real card details (provider UI handles test card). Ensure captured payment before marking verified; if authorized-only, show pending and reconcile. Idempotency through unique payment claim, checkout state and deterministic request key. Return 400/401/403/404/409/429/5xx appropriately, validate lengths and quantities; cap payload size and rate limit expensive checkout calls.

## 8. Maps, notifications and UI implementation detail

### Map picker

- Show Chennai demo viewport or user's current position only with permission; no location permission required to manually pick pin.
- Pan/zoom; tap or drag marker; address fields remain editable, confirm selected coordinates.
- Use correct OSM attribution and user-agent/app identity per tile provider policy, cache appropriately, no bulk/offline download or abusive requests. A free alternative like Geoapify/MapTiler is acceptable only with confirmed entitlement.
- Keep typed address + coordinates in order, not just a map screenshot. Optional reverse geocoding if time; do not rely on service autocomplete to work. Validate latitude/longitude ranges and Indian PIN format, not a claim of address validity.
- No live agent tracking/routing needed for this assignment.

### Notification pipeline

After first successful order commit, write per-channel jobs with stable IDs and send via backend/worker. Use actual test recipient selected by owner, not arbitrary numbers; send order ID and generic status, not full address or payment details. Store sent/failed/retry state (not private message contents). FCM: install on physical Android with Google Play Services, request Android notification permission, handle foreground presentation and background receipt, register token on refresh, clear invalid token and association on logout. EmailJS: configured template and sender; server REST credentials as supported by free plan or use authorized free transactional provider. TextBee: existing Android device + SIM, paired gateway, allow SMS permission, network and power, send to consented test number. Software free tier is not equivalent to zero carrier cost; confirm existing SMS allowance. Use per-channel retries with exponential backoff, bounded max attempts, no duplicate notifications on repeated verify; record reality of ambiguous sends. If a provider fails, show explicit failure and do not claim delivery.

### UI system (proposal)

Original aqua/teal accent, deep slate typography, near-white background, clean water-themed visual language. Card grid with large image, sparse specs, price and primary action. Use bottom navigation Home, Orders, Service, Profile and cart access; dealer shows wholesale label and bulk quantity. Admin desktop dashboard with left navigation and dense but readable tables. Design tokens for color, spacing, type, radius; dark mode with contrast. Handle skeletons, empty results, offline/error/retry; avoid fake analytics. Tap targets ≥ 44 logical px, accessible labels, readable price/status. Lightbox zoom and theme switch prioritized. Referral bonus (optional) is unique code per UID, referral attribution on signup and user-visible history; no fake cash reward.

## 9. AI automation — independent mandatory subsystem

### Goal and source of truth

Publish exactly one product feed post per day (proposed 09:00 IST; configurable). n8n's Schedule Trigger must be saved/published; set workflow timezone Asia/Kolkata and instance timezone explicitly. Do not depend on clicking Execute Workflow. Firestore active products act as the editorial queue; optional Google Sheet is a convenient controlled mirror containing SKU, name, category, prompt notes, lastPosted, imageURL, permalink/status. Avoid syncing price/stock in two directions. Use deterministic daily choice from eligible products least recently posted, tie-break SKU. Exclude unavailable or disabled products and repeat only when pool exhausted (configurable policy). Document queue exhaustion.

### Required accounts and setup

- Docker/n8n with persistent volume, encryption key and credentials; run on computer that remains powered, connected and awake. This is an explicit runtime constraint, not guaranteed 24/7 hosted service.
- Dedicated Instagram Business or Creator/professional test account; obtain proper Meta app, token, permissions for the chosen login flow and app mode. For Instagram Login, confirm scopes (e.g. instagram_business_basic and instagram_business_content_publish); Facebook Login uses different permissions and may require connected Page. Follow current docs; do not mix login modes/hosts/scopes. Test with account owned/administered by user and accepted role/tester if permitted; external-account access may require review. Do not bypass Meta restrictions.
- Public Cloudinary HTTPS hosting; Meta must fetch the image without authentication. Store JPEG with supported dimensions/aspect ratio, alt text if supported.
- Groq free key (Gemini fallback), Cloudflare Workers AI free account/token, scoped automation key and server URL.

### n8n node-by-node blueprint

| # | Node / action | Input → Output / safeguards |
|---:|---|---|
| 1 | Schedule Trigger | Daily 09:00 Asia/Kolkata; published, persistent; no manual trigger in final proof |
| 2 | Date / workflow variables | IST dateKey and correlation ID; configurable |
| 3 | HTTP: claim run / select product | Atomic lease; if already PUBLISHED exit safely; load product facts, visual description |
| 4 | AI caption (Groq / Gemini) | Product-only facts to model; structured JSON caption, hashtags, imagePrompt, altText |
| 5 | Validate output | Require nonempty caption, relevant 5–10 tags, length within provider limit, no invented health/certification claims or private info; one retry on invalid |
| 6 | Image generation | Generate fresh product render described by catalog visual traits; Cloudflare FLUX.1 schnell after smoke test; use licensed reference-capable local/API alternative only if proven free |
| 7 | Validate/normalize | Decode binary/Base64, verify real JPEG and supported geometry, size cap; validate primary depicted product/visual description, fail rather than publishing mismatched obvious output |
| 8 | Cloudinary upload | Signed server request; deterministic public ID per date/SKU and public secure JPEG URL; check HTTP accessibility and image |
| 9 | Checkpoint | Persist caption, hash, image URL; resume without unnecessary regen on transient publish failure |
| 10 | Meta create media | POST professional account /media with image_url, caption and appropriate access token; save creation/container ID |
| 11 | Wait/poll container | Respect API retry/rate limits; proceed only on provider-ready status; cap attempts and wait time |
| 12 | Meta publish | POST /media_publish with creation_id; persist returned Instagram media ID immediately |
| 13 | Read published media | Obtain permalink and verify it represents the newly created media, not merely container success |
| 14 | Update run/queue | Set PUBLISHED, timestamp, SKU, media ID/permalink; update optional Google Sheet; logs and sanitized execution evidence |
| 15 | Optional WAHA branch | Secondary-number Status image + caption (only with policy/account consent/working API); independent result |
| 16 | Error handling | Write stage/retry/failure; bounded retry on 429/5xx; invalid credentials or permissions trigger configuration alert; do not mark success on mock |

### AI prompts (planned, not hardcoded output)

Caption: “You are writing an Instagram feed post for a demo water-equipment store. Use only these supplied facts: {name}, {category}, {specifications}, {demo retail price if enabled}. Write a natural, concise caption, a modest CTA, 5–10 category-relevant hashtags, an accurate image-generation prompt, and accessible alt text. Do not invent prices, discounts, ratings, certifications, water safety or health claims. Return JSON only.”

Image: “Clean premium studio product photograph of {product visual description}, accurate shape/material/components, single centered item, realistic reflections, neutral aqua/white background, no words or logos, no misleading features, square format, high quality.” For each SKU store visual cues such as filter cartridge shape, pump inlet/outlet or purifier cabinet; differentiate product categories. Fresh generation during each run is mandatory; reusing the original catalog photo alone does not prove image generation. Text overlay is optional and must not introduce false claims. Detect category mismatch as best possible with metadata/vision checks if supported; sample actual outputs manually during tests, not as required manual step in scheduled operation.

### Reliability and scheduling evidence

Daily run state: CLAIMED → GENERATED → HOSTED → CONTAINER_CREATED → PUBLISHED; FAILED / NEEDS_RECONCILIATION are separate. Atomic claim + expiry avoids simultaneous execution. Store container/media IDs ASAP to avoid duplicate feed posts. If a publish response is lost, reconcile via provider media listing/container state before attempting publish again; uncertain outcome should alert/stop rather than blindly duplicate. Skip same date after confirmed publish. Never store credentials in workflow export; log sanitized inputs/outputs, timestamp, model ID, date key and permalink. Run test with a near-future scheduled trigger during first day, then restore actual daily schedule before recording; evidence must show a genuine scheduled execution, not a disguised manual run. Keep n8n running long enough for actual future scheduled execution; do not claim unattended availability when machine asleep.

### WhatsApp bonus

Only after mandatory Instagram flow and Android demo stable. WAHA is unofficial WhatsApp automation, so evaluate current service terms, account risks and supported engine/Status endpoint; use a secondary owned number and consenting contacts, not bulk messages. If eligible, connect via QR, require API auth, store session volume, call image Status endpoint with generated image + caption and confirm Status on device. Current WAHA document indicates prior Plus features merged into Core, but verify selected image/version/engine with small test. A failure or policy concern means skip +10, not risk mandatory submission.

## 10. Zero-cost feasibility and alternatives (checked 18 Dec 2026)

These are public documentation findings, not account entitlement tests. Pricing, permissions and limits can change. Stay on explicitly free plans; never add paid billing, auto-upgrade or real payment for this assignment.

| Tool | Plan / risk | Decision |
|---|---|---|
| Firebase | Spark no payment method; Firestore one free DB, 1 GiB, 50k reads/day, 20k writes/day, 20k deletes/day documented. Functions require Blaze; phone auth and Storage unsuitable for strictly free Spark setup | Email/password, Firestore, FCM; images externally hosted; privileged server on Vercel |
| Vercel | Hobby free for personal non-commercial projects, limits apply | Assignment-only personal demo on own account, not a production store; confirm usage eligibility and deploy early |
| Razorpay | Standard test checkout documented; actual dashboard onboarding/keys must be checked | Real test-mode keys, no real transactions; do not assume account approval. If blocked, report rather than fake |
| Cloudinary | Public documentation lists free plan, 25 monthly credits and no card | Use compressed thumbnails/55 catalog images, signed upload, monitor storage/bandwidth |
| Maps | OSM data free; public tile service policy/availability applies | Use low-volume compliant map integration, attribution, typed address fallback |
| FCM | Free product; requires credentials/device/configuration | Firebase Admin SDK from Vercel; real physical-device notification |
| EmailJS | Public free pricing lists 200 monthly requests | Test server-side send/auth settings early; use alternative existing free provider with sender verification if unavailable |
| TextBee | Free tier documented at 300/month, 50/day, one Android gateway; carrier plan still applies | Use existing device/SIM allowance only and verify actual delivery |
| Groq / Gemini | Free access model-dependent, quotas may change | Use existing Groq/Gemini keys, check dashboard/model eligibility; model IDs environment-based |
| Hugging Face inference | Current pricing page says free users must buy credits; some older docs list tiny credits | Do not rely on it. Primary alternative Cloudflare Workers AI free plan, same genuine image generation |
| Cloudflare Workers AI | Free allocation documented 10,000 neurons/day; FLUX.1 schnell listed. Some models require payment | Confirm model access and per-image consumption with one actual inference; stay free and budget generation. No guarantee of 55 catalog images in one day; source/generate within verified quota and use licensed images when needed |
| Local model | No paid API, but requires sufficient existing hardware, time and suitable model license | Optional fallback after real benchmark; do not claim CPU/GPU support/speed without testing |
| Meta Instagram | Auth, professional account and publishing access are prerequisites | First-hour smoke test real publication; use test account owned by applicant and authorized app mode |
| n8n + Docker | Local self-hosted workflow, power/network required | Persistent local schedule, actual scheduled proof; honest always-on limitation |
| WAHA | Current docs state multimedia features in Core; unofficial platform integration | Bonus only, test version and account risk; secondary number |

Official documentation checked / implementation references:
- Firebase pricing: https://firebase.google.com/pricing
- Firestore limits: https://firebase.google.com/docs/firestore/quotas
- Functions quotas and Blaze requirement: https://firebase.google.com/docs/functions/quotas
- Firebase message sending: https://firebase.google.com/docs/cloud-messaging/send-message
- Razorpay Flutter standard: https://razorpay.com/docs/payments/payment-gateway/flutter-integration/standard/integration-steps/
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Cloudinary: https://cloudinary.com/pricing
- OSM Tile policy: https://operations.osmfoundation.org/policies/tiles/
- EmailJS pricing and REST: https://www.emailjs.com/pricing/ ; https://www.emailjs.com/docs/rest-api/send/
- TextBee: https://textbee.dev/free-sms-api
- Groq limits: https://console.groq.com/docs/rate-limits
- Hugging Face pricing: https://huggingface.co/docs/inference-providers/main/pricing
- Cloudflare Workers AI pricing/model: https://developers.cloudflare.com/workers-ai/platform/pricing/ ; https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/
- Meta publishing: https://developers.facebook.com/documentation/instagram-platform/content-publishing
- n8n schedule: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/
- WAHA Status/Core: https://waha.devlike.pro/docs/how-to/status/ ; https://waha.devlike.pro/docs/how-to/waha-plus/

## 11. Proposed repository structure

Only docs/project-details.md exists at planning stage. Other files below are target structure, not completed deliverables. All future Markdown files live under docs/ (including setup instructions; a minimal root README may be needed only for GitHub navigation, subject to user preference).

```
Califnco/
├── docs/
│   ├── project-details.md          # this blueprint
│   ├── phases.md                   # future executable task breakdown
│   ├── setup.md                    # future local and hosted setup
│   ├── api-contracts.md             # future exact request/response specs
│   ├── firestore-security.md       # future schema, rule examples and test design
│   ├── automation-workflow.md      # future workflow, auth and schedule runbook
│   ├── testing.md                 # future acceptance/test results
│   └── submission-checklist.md     # future submission links and demo script
├── mobile/                         # Flutter project
│   ├── lib/
│   │   ├── app/                    # entry, router, theme
│   │   ├── core/                   # HTTP, errors, config, Firebase
│   │   ├── shared/                 # reusable widgets, models
│   │   └── features/
│   │       ├── auth/
│   │       ├── catalog/
│   │       ├── cart/
│   │       ├── checkout/
│   │       ├── orders/
│   │       ├── dealer/
│   │       ├── service/
│   │       ├── profile/
│   │       └── notifications/
│   ├── test/
│   ├── integration_test/
│   └── android/
├── admin/                          # Next.js App Router + API
│   ├── src/app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   └── api/                   # backend routes
│   ├── src/features/              # orders, dealers, services
│   ├── src/components/
│   ├── src/lib/                   # firebase client, server-only admin, validators
│   ├── src/server/                # auth, services, repos, providers
│   └── tests/
├── firebase/
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   ├── firebase.json
│   └── tests/
├── data/
│   └── catalog.json
├── scripts/
│   ├── seed-products.ts
│   ├── seed-admin.ts
│   └── validate-catalog.ts
├── automation/
│   ├── docker-compose.yml
│   ├── workflows/
│   │   └── daily-instagram-product.json
│   └── prompts/
├── assets/                         # only approved/source-documented demo imagery
├── .env.example                    # placeholders only
└── .gitignore
```

Store test credentials separately and share limited demo-specific accounts securely, not in public Git. Firebase client config is not the same as server credentials; still restrict access through rules and environment-specific project setup. Never record private tokens or personal contact details. Use project-scoped seed/reset scripts with explicit environment guard.

## 12. 72-hour implementation plan

Hours are relative to assignment receipt; reserve water/food/rest and buffer. Parallelize only independent work if workable for one person; do not assume 72 uninterrupted labor hours.

| Window | Deliverables | Gate / outcome |
|---|---|---|
| H0–H4 | Confirm exact deadline, Android SDK/device, Flutter build, Firebase Spark, Vercel demo eligibility, Meta professional account/token and sample publish, Cloudflare generation, Razorpay test keys, TextBee gateway, email sender | Highest-risk external services tested early; if blocked, document and resolve or choose permitted alternatives |
| H4–H13 | Scaffold app/admin, auth, roles and rules, one product, create checkout, provider verification, live order listener, deploy preview | One real checkout appears in Firestore/admin without refresh; core vertical slice |
| H13–H23 | Product seed + realistic images, product screens, cart, map/address, order history, app navigation | 55 valid products and reliable customer flow |
| H23–H32 | Dealer applications/approval and wholesale/bulk checkout; service booking/desk; account/profile | Three complete role routes; role and security tests |
| H32–H40 | FCM email SMS real receipt; idempotency/recovery; status updates and UI error handling | Actual messages; no duplicates on repeated callback |
| H40–H48 | Complete AI caption/image/publish and checkpoint flow if not already done; activation; run via near-future schedule; restore daily timezone/schedule | Real scheduled execution and real post; screenshot/export evidence only supplementary |
| H48–H56 | UI polish, accessibility, dark mode/zoom, testing, build installable release/demo APK and deploy production demo | Stable Android install; live admin; full acceptance list |
| H56–H62 | Bonus WAHA and referral if all mandatory gates green; otherwise fix P0s | Bonus never blocks submission |
| H62–H68 | Rehearse recording on actual phone/admin/Firestore; fresh accounts and safe synthetic data; run full smoke tests | ≤ 3:00, live no-refresh sync with exact order ID |
| H68–H72 | Record, upload, permission verification incognito, check URLs and official form, submit before deadline | Buffer for upload/build failure; submission confirmation |

Start Meta access and n8n schedule on day one, including test scheduled run. This is not a precise project estimate: credential approval, slow image generation and unfamiliar SDK installation can dominate. Reduce non-mandatory scope instead of sacrificing core.

## 13. Test & acceptance matrix

| Area | Positive | Negative / edge cases |
|---|---|---|
| Auth/RBAC | Customer, approved dealer, admin each can enter correct route | Invalid credentials, expired token, pending/rejected dealer, self-role changes, cross-user data access |
| Catalog | 55 unique products, 5 categories, realistic imagery, search/category | Broken URL/retry, duplicate SKU, inactive/out-of-stock, malformed seed |
| Cart & pricing | Retail and wholesale totals computed correctly in paise | Zero/negative/huge qty, minimum not satisfied, changed item price/stock, tampered client amount |
| Checkout | Official test card, verified captured payment, order saved once | Cancelled/failed payment, bad signature, different user's session, duplicate callback, capture delayed, network timeout, concurrent stock request |
| Live sync | Phone → admin live → corresponding Firestore document | No refresh, stale listener reconnect, unauthorized Firestore query |
| Admin | Approve/reject, update order lifecycle, service request updates | Invalid transitions, non-admin API, same approval retried |
| Maps | Pin+typed address persists in exact order | Location denied, tiles unavailable, invalid PIN/coordinates, manual fallback |
| Notifications | Physical-device FCM received, email and consented SMS delivered | Permission denied, dead token, provider 429/fail, bounded retry, duplicate payment callback |
| Automation | Published schedule executes once, fresh image/caption/hashtags, actual permalink | Duplicate run, empty catalog, invalid AI JSON, quota exceeded, upload fail, expired token, container not ready, ambiguous publish response |
| Bonus | Zoom/dark mode/animation/referral; Status confirmed if attempted | Contrast, theme persists; no secondary-number leak, unauthorized messaging |
| Release | APK installs and launches on real Android, Vercel URL opens | Cold start/network drop, deployment missing env or wrong project, Drive access denied |

Testing levels: unit (price calculator, transition state machine, signature, prompt parsing), emulator rule tests, API integration mocks, web browser UI tests, real service smoke tests. Mocks are legitimate for regression tests but may not be substituted for live external proof. Record actual test command/results in future docs/testing.md after implementation. Do not claim passing tests before running.

### Mandatory go/no-go

- [ ] 55 clean matching catalog items, all five categories.
- [ ] Customer auth, cart, map/checkout/history, profile, service and actual FCM.
- [ ] Dealer login, approval/rejection and lower wholesale bulk purchase/history.
- [ ] Live Vercel admin with order and service views, real-time changes.
- [ ] Razorpay test transaction verified server-side.
- [ ] Actual email and SMS plus FCM for demo order; disclose unavailable channel if not achieved.
- [ ] n8n scheduled run and real Instagram image/caption/hashtags.
- [ ] Security rules and server auth tested.
- [ ] Installable APK and accessible submission links.
- [ ] Continuous live sync demo and recording ≤ 3:00.

## 14. Recording storyboard (target 2:40; max 3:00)

Prepare Android display (emulator or physical screen mirrored; use physical device for push/SMS proof), deployed admin and correct Firebase console side by side. Seed demo accounts/products and pending dealer before recording, not fake order data. Keep notification device/inbox handy. Show order ID in success screen/admin/Firestore. Rehearse twice and do not cut or speed up sync segment.

| Time | Screen / narration |
|---|---|
| 0:00–0:09 | Overview: Android, live admin and Firestore side by side; explain shared project |
| 0:09–0:29 | Customer login, scroll multiple categories, product zoom/dark mode |
| 0:29–0:46 | Add item to cart, choose address/map pin, confirm |
| 0:46–1:05 | Razorpay test card payment, confirmed success with ID |
| 1:05–1:25 | Continuous sync: admin shows new order without refresh and Firestore same document ID, hold around 5 seconds each; no edit or speed-up |
| 1:25–1:40 | Show received genuine FCM/email/SMS (synthetic test data), quickly show service request or profile/history if feasible |
| 1:40–2:10 | Admin approves pending dealer; dealer login, lower wholesale price, bulk checkout/order history; show service desk state if feasible |
| 2:10–2:40 | n8n published Schedule Trigger, actual past scheduled execution, AI image URL/caption and Instagram live post with hashtags/permalink |
| 2:40–3:00 | Reserve for slower network; optional bonus Status only if time remains |

Compression outside sync only if assignment allows; prefer uninterrupted recording with clear navigation. No screenshots or slides replacing actual interaction. Never expose secret keys, OTP, real addresses or card details; use provider's test card. Upload clear MP4, open in incognito and ensure viewable, not locked.

## 15. Submission package (planned)

- Repository link with clean commit history and docs/ instructions; no secret files, key JSON, auth tokens, node_modules, local build outputs or n8n credentials.
- Link to release/demo APK (and checksum/version if convenient) and installation steps.
- Live Vercel admin URL, time-limited demo credentials provided via intended submission channel.
- Instagram public/test-account proof link and real scheduled execution evidence; sanitized exported n8n JSON and run instructions.
- Screen recording link with “Anyone with the link can view” for Drive. Verify links from logged-out/incognito session. Never make private Firestore console credentials public.
- Short note describing ₹0 alternatives and limitations (HF replacement, local n8n always-on, test-only payments, carrier allowance).
- Official Round 1 Submission Form from invitation email. No assumed URL, no submitting without proper invitation.

## 16. Blockers and preflight decisions

| Risk | Impact | Mitigation |
|---|---|---|
| Meta review/token/business account unavailable | Entire 25-point subsystem affected | Validate immediately; use owned authorized professional test account as permitted; no unofficial Instagram posting tricks |
| HF free allowance unavailable | AI image not generated | Cloudflare free FLUX first, measure quota; local licensed model only if practical |
| Missing Razorpay credentials/capture | Checkout proof fails | Test account/key generation and test payment on first day; reconcile actual status |
| Spark Functions/Storage not available | Unexpected paywall | External Vercel route handlers and Cloudinary; no Blaze upgrade |
| Vercel Hobby use restrictions | Deployment availability | Personal assessment demo only and confirm policy; don't turn into commercial production |
| Android SDK or FCM configuration | APK/push delayed | Smoke build on chosen device first; verify debug/release config |
| TextBee Android/SIM/sender carrier restrictions | SMS fails | Use existing test number/allowance; test before demo; report truthfully |
| n8n host sleeps | Scheduled run fails | Keep host awake/connected and volume persisted, record actual scheduler run; acknowledge uptime limit |
| Product imagery inaccurate | 15 UI points affected | 55-item validation and human match check before submission |
| Payment duplicate/fake success | Major integrity failure | Server HMAC + provider capture check + idempotent transaction |
| Recording upload/deadline | Submission invalid | Confirm receipt, rehearse early, reserve final buffer, incognito proof |

## 17. Implementation choices not specified by Califnco

Flutter, Next.js, the working brand, 55 items, integer-money schema, minimum wholesale quantity, 09:00 IST schedule, local n8n, shared APK for two mobile roles, Cloudflare image provider and exact API/collection names are recommendations; change them if needed. PDF permits different cross-platform/free tools. No live account has been authenticated in this planning step. No score, deployment, payment, notification or Instagram post is claimed.

**Next step after approval:** implement the first vertical slice and write executable docs/phases.md with checkpoints, chosen package versions and actual setup results. Do not start bonus work before mandatory gates are reliable.

