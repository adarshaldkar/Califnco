# Califnco — Phased Execution Plan

**Status: Planning only.** No SDK setup, source code, API account, deployment or integration is asserted complete.
**Read with:** [project-details.md](project-details.md) for requirements and scoring; [project-structure.md](project-structure.md) for the complete file/folder plan and detailed technical boundaries.
**Time limit:** 72 hours from receipt; confirm exact timestamp and timezone. The blocks below are elapsed windows, not 72 continuous hours of labor. Allow normal sleep, meals, breaks and unforeseen integration delays. Re-estimate at each checkpoint. Roughly 40–48 focused implementation/test hours plus rest and contingency is more realistic than attempting all proposed files independently.

## 1. Critical path and scope lock

```text
Preflight (SDK + accounts + actual provider capability)
  ├─ App path: Auth -> role rules -> one product -> secure payment
  │    -> live admin/Firestore -> full catalog/map -> dealer/service
  │    -> notifications -> Android release + hosted admin
  └─ Marketing path: Meta permitted test publish + image test
       -> n8n published schedule -> AI + image hosting + real post
       -> evidence + duplicate prevention

Both paths GREEN -> combined acceptance rehearsal -> optional bonus -> submit
```

Use a modular monorepo (Flutter + Next.js + Firestore + n8n) rather than microservices. Core carries 100 mandatory points, optional adds up to 15. Aim for complete functionality and secure evidence, not a target file count or score prediction.

### P0 quality gates

- Do not call a UI-only screen complete without persistent correct data and access checks.
- Real provider checks early: Meta permissions, Razorpay test keys, FCM device, image provider free entitlement, SMS carrier allowance and email sender.
- Need one genuinely scheduled run before recording. Start scheduling experiments on Day 1.
- Never bypass provider restrictions, secretly upgrade to paid plan or fake integration/demo results.
- If a critical provider fails, choose a permitted free alternative where assignment allows; describe account-side limitation accurately if impossible.
- All Markdown files go under docs/.
- Use project-specific test accounts and synthetic data; do not expose real secrets or private addresses.

## 2. Target elapsed windows

| Phase | Window | Exit gate |
|---|---|---|
| 0 | H0–H4 | Tools, accounts and biggest external integration risks smoke-tested |
| 1 | H4–H13 | First verified test order appears in live admin and same Firestore doc |
| 2 | H13–H23 | 55 validated products + real customer catalog/cart/address/order experience |
| 3 | H23–H32 | Dealer approval/wholesale bulk order + service and profile flows |
| 4 | H32–H40 | Actual FCM/email/SMS; security/transaction regressions |
| 5 | H40–H48 | Saved/published n8n schedule + real scheduled Instagram post; do initial work in Phase 0 |
| 6 | H48–H56 | Polished complete app, installable APK, live Vercel URL, tests |
| 7 | H56–H62 | Fix mandatory gaps first; optional polish/WAHA only if core stable |
| 8 | H62–H68 | Full release rehearsal / record uninterrupted live sync |
| 9 | H68–H72 | Upload, permission check, official form, buffer |

If schedule is slipping, drop optional admin product editor, referral system and WAHA first (while retaining core and documented requirements), not Firestore rules or payment verification. The schedule is ambitious and contingent on credentials, test hardware and available developer time.

## Phase 0 — Environment and external access (H0–H4)

**Objective:** determine whether the free stack can actually work before writing hundreds of files.

### Tasks
- [ ] Confirm invitation receipt date/time, hard deadline and official form availability.
- [ ] Confirm Windows dev machine access, Git, Flutter/Dart and Android Studio/device/ADB; run Flutter doctor and a fresh Android smoke build.
- [ ] Confirm Node/npm compatible LTS for chosen Next.js setup; create small Next.js build; verify Docker daemon runs.
- [ ] Create/select dedicated Firebase Spark demo project; enable email/password, Firestore database, configure web and Android client apps via FlutterFire; test login and authorized demo read.
- [ ] Validate that admin can deploy a personal assessment demo to Vercel without payment; configure correct root admin/.
- [ ] Obtain Razorpay test keys through normal account flow, verify test mode/card flow and server order API; don't use real money.
- [ ] Set up owned Instagram professional account, Meta app/test access and appropriate content permissions. Attempt a real test publication on owned account via official API with valid public image (separate smoke run).
- [ ] Confirm Cloudflare Workers AI free image model access; generate one real product image, check quota and response. Decide catalog image sourcing plan (55 distinct matches) and Cloudinary upload.
- [ ] Confirm Groq existing key works for structured caption JSON and check free alternative Gemini availability.
- [ ] Connect TextBee existing Android device/SIM and send one consented test SMS with existing allowance; confirm EmailJS actual sender/template flow.
- [ ] Configure FCM device permission/token on real Android and test authenticated push.
- [ ] Start local n8n persistent volume, configure IST timezone, publish a simple near-future scheduled test to prove scheduler. Restore actual schedule later.
- [ ] Create .gitignore, environment templates and docs/setup.md with actual setup/limitations.

**File groups:** docs/setup.md, root gitignore, generated mobile/native config, admin scaffold, firebase configs, automation/docker-compose.yml.

**Exit gate:** working minimal Android launch + Firebase reads, Vercel build path, available test gateway, credible authorized Meta publication, verified AI image gen; messaging account dependencies understood. If any service unavailable, record explicit blocker and reasoned zero-cost fallback before proceeding. No pretend success.

**Suggested verification commands** (examples, adapt to installed tools and actual working directory):
- Flutter: flutter doctor -v; flutter pub get; flutter analyze; flutter run.
- Node: node --version; npm ci (after lockfile exists), npm run build.
- Docker: docker compose config; docker compose up -d; docker compose ps.
- Firebase: select explicit demo project and use emulator for tests; verify config/project.

## Phase 1 — First vertical slice (H4–H13)

**Objective:** prove the core acceptance flow with one seeded product before catalog polish.

### Work package A: repo, app and roles
- [ ] Scaffold mobile/ and admin/ using current supported CLI; use tested versions and save lockfiles.
- [ ] Initialize Firebase separately for Flutter and Next.js client/server; validate env, confirm all target same demo project.
- [ ] Start auth, role selection, default profile initialization, pending dealer route and admin login/guard.
- [ ] Create deny-by-default Firestore rules for initial users/products/checkout/orders, write owner/admin rule tests.
- [ ] Admin seed script uses server credential, no public admin signup or hardcoded password in repo.

### Work package B: one product + trusted checkout
- [ ] Seed one product and separate wholesale price doc via stable SKU.
- [ ] One mobile product card/detail, simple cart with quantity and typed address.
- [ ] Backend price computation integer paise, body validation, active role/current stock, idempotency key.
- [ ] Create provider test order, store session/provider order ID, native SDK test checkout.
- [ ] Verify callback signature using stored order ID, actual provider payment/order match and captured status.
- [ ] Transaction finalize unique payment claim + order + stock/review branch; write receipt/order ownership.
- [ ] Add recovery GET route; signed webhook if feasible (recommended for app disconnect); no client success claim.

### Work package C: real-time admin
- [ ] Admin uses authorized onSnapshot ordered query; no reload required.
- [ ] App own order history/detail query, exact displayed order ID.
- [ ] Deploy admin/backend preview and wire hosted API on phone.
- [ ] Place one *actual test* payment and visually confirm matching order ID on Android, admin and Firestore.

**Files:** mobile/lib/app, core, auth, catalog, cart, checkout, orders; admin src/app/api/auth/profile and checkout routes, payment webhook, Firebase setup, domain pricing/money, checkout/order repos/services/providers, auth UI and use-orders; firebase rules/indexes and rules tests; data and seed script.

**Exit gate:** real test checkout reaches verified capture, exactly one order and same ID in all three views. Admin non-admin denial, forged amount/signature and repeated verification covered (mock/emulator or provider smoke as appropriate). If gate fails, fix before broad UI.

## Phase 2 — Full customer commerce (H13–H23)

- [ ] Create canonical 55-item catalog across 15 purifiers, 10 dispensers, 10 pumps, 12 filters, 8 spares.
- [ ] For every SKU prepare correct own AI-generated or properly licensed/compliant image; log source/generation and realistic product category. Compress and host via Cloudinary. Avoid wrong shape/logo/stretch.
- [ ] Validate unique SKUs, categories, retail/wholesale price, availability and image URLs; idempotent seed complete catalog including protected wholesale docs.
- [ ] Catalog category filter/search/sort, skeletons and empty/error states, card navigation and product detail.
- [ ] Cart persisted by UID, quantity constraints, summary and price/stock revalidation on checkout.
- [ ] Map picker with attribution, pan/tap/drag pin, structured address and coordinate persistence, permission denied fallback. No need for route navigation.
- [ ] Connect payment result states and order history/detail. Only clear cart after confirmed capture/finalized order.
- [ ] Add lightbox/zoom for recording, base theme and accessible contrast; do not postpone core visual usability.
- [ ] Run catalog validator and test actual cache/image loading, no duplicate/dead product URL, order address and coordinates.

**Files:** data/catalog.json/schema/image-manifest, admin/scripts/validate-catalog, seed-products; mobile catalog, cart, checkout address UI, orders, core image/money; profile saved address endpoints as needed.

**Exit gate:** 55 valid items across five categories, clean relevant imagery, customer can search → select → map address → actual checkout → history. Location denial and network error do not crash. Confirm catalog generation and hosting within free limits.

## Phase 3 — Dealer, service desk and profile (H23–H32)

- [ ] Dealer application route and screen separate from customer login; default customer profile cannot assign own role.
- [ ] Dealer application pending, approval/rejection admin and audit note; atomically update profile/app state.
- [ ] Approved dealer only read wholesalePrices or server returns verified tier; lower price on same SKU and configure bulk min (proposal 5 units per line).
- [ ] Share catalog/cart/checkout; server validates buyerRole and lower price, never trust UI or dual duplicate code.
- [ ] Dealer own history and role labels; pending/rejected accounts show state and cannot buy wholesale.
- [ ] Service types installation/maintenance/repair, desired date and issue/address, owner history.
- [ ] Admin service desk results/detail, valid status progression, owner live view.
- [ ] Profile edit allowed fields, saved addresses, sign-out state clearing.
- [ ] Tests: self role escalation, customer wholesale read forbidden, rejected dealer denied, approved dealer bulk quantity checks, customer ordering still intact, non-admin cannot approve, other-user order/service reads denied.

**Files:** mobile dealer, service, profile modules; admin dealer/services pages, hooks and dialogs; backend dealer/service/profile schemas, services, repositories and route handlers; authz and firestore rules/indexes.

**Exit gate:** all three roles genuinely work; approve a pending dealer, log into dealer path, same item lower price, place secure bulk order and view history; real service created, appears in admin, status updates in app.

## Phase 4 — Notifications, recovery and integrity (H32–H40)

- [ ] Atomic order commit creates deterministic per-channel outbox jobs; actual notification dispatch independent of finalized order status.
- [ ] FCM on physical Android: permission, token register, refresh and logout unregister; true order push in foreground/background. Verify received.
- [ ] EmailJS server template with actual order and verified sender; show inbox delivered.
- [ ] TextBee paired Android gateway with existing SMS allowance, consented test number; show SMS actual arrival.
- [ ] Per-provider timeout, normalized error, safe job status, independent retry and bounded attempts. n8n drain endpoint scoped secret and persistent schedule if needed.
- [ ] Payment reconciliation: duplicate provider events/callback, wrong session/owner/amount, no blind retry after ambiguous creation, stock finalization race, provider authorized-only/pending, signed webhook.
- [ ] State transition checks for order/dealer/service, audit events and user status visibility.
- [ ] Audit rules and routes. No permissive test mode in deployed Firestore. Test query filters and protected wholesale records. Ensure logs redact sensitive info.
- [ ] Confirm env/secret handling, Git ignore and server-only imports.

**Files:** notification/device repository and services/provider adapters, device APIs, drain endpoints, mobile push services and settings, checkout recovery, tests/unit/integration and Firebase rules tests; optional notification-retry workflow.

**Exit gate:** actual notifications delivered and visible; payment verified/finalized order isn't rolled back when one channel fails; meaningful automated integrity tests pass. If a particular provider delivery is unavailable, report true result and seek free permitted alternative.

## Phase 5 — AI scheduled publishing (H40–H48, started in Phase 0)

- [ ] Confirm authorized Meta professional account tested earlier and credentials stored in n8n, not exported.
- [ ] Decide verified free Groq/Gemini and image provider/model, config-based, no paid auto-upgrade. Cloudinary public URL works.
- [ ] Backend atomically claims one eligible product per IST date, stable lease and selection, one date key for published success.
- [ ] Exportable n8n pipeline: Schedule → claim → structured AI caption + hashtags/visual prompt → validate → fresh AI image → normalize/upload → checkpoint → Meta media create/status/publish → verify permalink → record result.
- [ ] Validate product-specific caption and no invented product claims; actual image depiction relevant to chosen SKU. Store IDs, schedule timestamps and provider state. Never claim generated if fixture.
- [ ] Test failures: no eligible product, invalid JSON, provider quota/expired token, broken image, failed container, duplicate scheduled execution, uncertain publication response. Stop/reconcile rather than retry blind.
- [ ] Publish workflow with actual timezone and use temporary near-future scheduled time while recording execution history; restore final daily 09:00 IST or chosen time. Keep machine online and awake.
- [ ] Confirm genuine new Instagram feed post containing actual generated image and caption/hashtags and permalink. Provide sanitized workflow export.
- [ ] Document free-tier alternatives and uptime limits in docs/automation-workflow.md.

**Files:** automation/docker-compose.yml, workflows/daily-instagram-product.json, prompts/templates, schema; server marketing repo/service/schema/claim and status routes; marketing claim tests.

**Exit gate:** latest successful *scheduled* execution timestamp, real public accessible image, actual new Instagram media ID/permalink, caption/hashtags; duplicate same date does not create second post. Manual node test alone fails gate. No need for a separate marketing dashboard.

## Phase 6 — UI quality, integration and release (H48–H56)

- [ ] Consistent original branding, real product imagery, purposeful buttons, normal layout on Android sizes, clear error/success states.
- [ ] Complete lightbox, persistent theme/dark mode, small animations with restraint. Verify accessible text and contrast.
- [ ] Order/Dealer/Service dashboards are not static; real bounded counts, readable tables and no fake statistics.
- [ ] Execute flutter analyze/test; npm typecheck/lint/test as defined package scripts; Firebase Emulator rules tests; next build. Capture actual results, not aspirational pass counts.
- [ ] Android release or suitable installable demo APK with correct package, hosted base URL and Firebase project; test install on fresh real device, login/FCM and Razorpay SDK. Test app restart, network reconnect and logout.
- [ ] Deploy Vercel production assessment URL; verify actual backend env, secure auth, provider routes and no project mismatch. Check production-looking but clearly test payment labels.
- [ ] Test signed/unsigned behavior, app route protection, API denial; check package/build artifacts for secrets and sample output.
- [ ] Use synthetic test/demo accounts and stable seeded data.

**Exit gate:** all mandatory acceptance list green unless clearly disclosed blockers. Real app, admin and automation can be demonstrated end-to-end. Actual test logs go into docs/testing.md, not generated claims.

## Phase 7 — Bonus and final P0 bug fixes (H56–H62)

Decision gate: if any mandatory functionality, integration or recording blocker exists, use this time to fix it first.

- [ ] Polish extras: working theme switch/zoom, sensible animations, referral code attribution (no fake monetary reward), self-referral prevention and one claim per UID.
- [ ] WAHA if eligible and free: check current service terms and risk of unofficial integration; use owned secondary number, consented test contacts, secured local setup. Same daily product and caption → actual Status post confirmation, not just REST accepted. If unavailable/risks unacceptable, skip rather than violate restrictions.
- [ ] Optional admin product edit, supplemental tests only if stable and time remains.
- [ ] Freeze scope and record chosen limitations.

**Exit gate:** bonus work is stable and does not regress mandatory demo. No promise of 115 marks.

## Phase 8 — Rehearse and record (H62–H68)

Set up actual phone screen mirrored, Vercel admin and same Firestore console. Hide credentials/private data. Pre-seed pending dealer, synthetic addresses and permitted recipients. Do not pre-create the order used for live sync.

| Time target | Show |
|---|---|
| 0:00–0:09 | Phone/admin/Firestore overview |
| 0:09–0:29 | Customer login, catalog/zoom/dark mode |
| 0:29–0:46 | Add to cart, map pin / address |
| 0:46–1:05 | Actual Razorpay test checkout success |
| 1:05–1:25 | Continuous no-refresh demo: same new order ID on admin and Firestore, hold around 5 sec each |
| 1:25–1:40 | Actual FCM/email/SMS received; brief history/service if possible |
| 1:40–2:10 | Admin approve dealer, dealer lower price, bulk order/history |
| 2:10–2:40 | n8n active schedule, past scheduled run, fresh image/caption/hashtags, actual Instagram post |
| 2:40–3:00 | Contingency (max duration 3 min) |

Rehearse twice, capture final uninterrupted live sync segment, no cuts/speed-up in sync, no screenshots as replacement. Check recording legibility/audio and viewable permission before submission.

## Phase 9 — Submission (H68–H72)

- [ ] Clean repository and lockfiles; docs/setup, actual testing, limitations, workflow export without credentials.
- [ ] Installable APK link and version/install steps, safe demo access if official submission asks.
- [ ] Working Vercel admin URL, Instagram post/permalink and scheduled run evidence, appropriate demo credentials shared only to intended reviewers.
- [ ] Upload clear MP4 under 3:00 target ~2:40; Drive links set Anyone with link can view; verify logged-out/incognito playback.
- [ ] Open official Round 1 Submission Form from invitation email; fill actual requested fields, no invented URL.
- [ ] Record confirmation/links locally as permitted. Submit before deadline, keep buffer for slow upload.

## Final Definition of Done

| Gate | Must demonstrate |
|---|---|
| Customer | 55 distinct matching items, cart/checkout/address/history/profile/service, true FCM |
| Dealer | Separate entry, real approve/reject, protected wholesale price and bulk order/history |
| Admin | Vercel live, secure orders/dealers/services, new order appears without refresh |
| Payment | Razorpay test mode, server signature + provider captured payment, single order, recovery/error handling |
| Location | Free map service attribution + delivery pin/address in order |
| Notification | Actual FCM/email/SMS arrival (truthful limits otherwise) |
| Automation | Genuine published n8n schedule, new AI image, generated caption/hashtags and real IG post |
| Security | Deny-by-default rules, role ownership, no public private keys, meaningful tests |
| Submission | APK/admin URLs active, recording <=3:00 continuous sync, accessible links, official form |
| Bonus | Only claim verified additional features |

If all mandatory gates pass, project meets specified functionality. This is not a guarantee of marks or a company acceptance outcome. All phase statuses remain unchecked until actual work and verification. Architecture and time windows are planning proposals; account entitlement, SDK compatibility and exact package versions remain unverified.

