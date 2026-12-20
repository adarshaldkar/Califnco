# Califnco — Independent Audit of the Proposed 72-Hour Execution Plan

**Reviewed:** Pasted text(1).txt (299 lines, H0–H72), original Califnco Round 1 Technical Assignment PDF (pages 1–3), and existing docs/project-details.md, docs/project-structure.md, docs/phases.md.  
**Date:** 18 December 2026 (IST).  
**Scope:** Requirements traceability, implementation feasibility, architecture, data protection, test/payment correctness, automation reliability, free-tier risks, test coverage and submission proof. **This is a design review, not a code audit or executed test report.**  
**Verdict:** Strong foundation, but approve for implementation only after closing the P0 specification gaps. The previously saved architecture blueprint contains several protections that the submitted phase plan has shortened or omitted. Preserve them. The plan does not need a rewrite from scratch, enterprise infrastructure or new paid services.

## 1. Executive summary

The plan correctly interprets the two mandatory deliverables, 75/25 mark split, 15 optional points, shared Firestore source of truth, cross-platform Android app, Vercel admin, separate dealer role, 55-product catalog, real payment test mode, true notifications, daily AI publishing, and uninterrupted 3-way recording. It sensibly attempts a one-product vertical slice and postpones bonuses.

However, an execution plan is a contract for what will actually be built. Several omissions could cause an otherwise polished submission to miss functionality or fail under normal network retries. The most significant **explicit missing mandatory business feature is the Customer Profile** (the auth/profile bootstrap endpoint is not a full profile screen/edit/preferences workflow). The plan also leaves payment idempotency mechanics underspecified, delays role/rule tests and early integration proof, lacks an actual notification retry scheduler, and assumes external publishing is safer than verified.

Severity below means design priority, not proof of a real vulnerability. P0 is a mandatory feature/integrity/evidence blocker; P1 is important correctness/reliability change; P2 is polish, documentation or optional simplification. Fix P0 design before implementing affected module. Do not delay first tool/account checks while writing documentation.

## 2. Traceability against assignment

| Brief requirement | Plan coverage | Gap/evidence needed | Priority |
|---|---|---|---|
| Android cross-platform app | Phases 0, 1, 6 | Real physical-device release smoke, signed installable APK with hosted API and matching Firebase project | P0 |
| 50+ products in five categories, realistic matching images | Phase 2, 55 items | Validate per-SKU image content/provenance and actual URL loads, not only URL syntax | P1 |
| Customer catalog/cart/checkout/order history | Phases 1–2 | Secure capture and retry/stock handling; history ownership/live updates | P0 |
| Customer service booking | Phase 3 | Owner history and status visible; test legitimate request/invalid state; demonstrate briefly or supplementary evidence | P1 |
| **Customer profile** | Auth bootstrap, saved address and referral references only | **Missing explicit profile screen, safe edit, saved address access, logout/settings and validation** | **P0** |
| Actual push notifications | Phase 4 | Early physical-device FCM smoke, token lifecycle, latest identity, notification tap/foreground | P0/P1 |
| Separate dealer login, lower wholesale prices, bulk orders, history | Phase 3 | Clear application-vs-user statuses and fresh server-side role check; no duplicate role escalation | P0 |
| Admin orders/approval/service desk live Vercel | Phases 1, 3, 6 | Real policy checks on APIs and rules, direct doc/detail access, deploy indexes | P0 |
| Razorpay Test Mode | Phases 0, 1, 4 | Actual test checkout early, order/amount/capture binding, atomic idempotency and recovery | P0 |
| Free map/address | Phase 2 | OSM attribution/client identification/cache policy, coordinates and typed fallback | P1 |
| Email/SMS actually arrive | Phases 0, 4, 8 | Persistent retry execution + delivery evidence, consented/test-only verified recipients | P0 |
| Daily schedule without manual work | Phase 5 | Start real scheduler/proof earlier; host uptime, date lease and resume, no blind re-publish | P0 |
| Fresh AI image + caption/hashtags | Phase 5 | Actual JPEG bytes, image alignment/AI schema, model/provider quota | P1 |
| Bonus WAHA status + polish | Phase 7 | Account policy/secondary number, isolated optional failure; no fake rewards | P2 |
| Recording max 3:00 + uninterrupted sync | Phase 8 | 20-second reserve cannot be filled with long bonus; prove correct same order/view times and dealer actual order | P0 |
| Form + links accessible | Phase 9 | Do not publish passwords, define reviewer access separately, no last-minute unrestricted public database | P0 |

All ten scoring criteria are conceptually addressed, but not all sub-requirements are fully specified. No actual marks can be estimated from planning.

## 3. P0 findings — resolve before or during the relevant development gate

### P0-01 — Mandatory profile feature absent (Phase 1/3)
**Text reference:** lines 76–78 (bootstrap), 124–147 (dealer/service); prior architecture specifically called out profile.
**Problem:** creation of users/{uid} is not the same as a user-profile experience. Profile is mandatory on PDF page 1. Saved address selection and referral history do not replace it.
**Fix:** in Phase 3 add Profile tab, view name/email/phone, editable allowlisted name/phone, saved addresses list/create/update/delete, sign out, settings/theme/push permission indicator. Email read-only unless proper Firebase re-auth/email-change flow added; no client role/status edits. Add PATCH /api/profile plus address routes or narrowly allowed owner-only Firestore validated writes (choose one). Ensure profile token bootstrap create-if-absent (not overwriting an approved dealer/admin).
**Gate:** customer opens profile, changes name/phone, reloads and sees saved values, sees owned addresses, signs out; another UID or role/status update denied.

### P0-02 — Verify provider access, not just a key or read-only Meta check (Phase 0)
**Reference:** lines 38–48 and 199–202. Payment preflight only creates order; Meta minimal API check; FCM merely enabled.
**Risk:** creating a Razorpay order does not prove native checkout/capture; reading Instagram profile does not establish publishing permission; FCM config alone does not prove physical delivery. Work could reach H40 with a hard account blocker.
**Fix:** classify preflight for each service: credential validated / actual operation succeeded / blocked / fallback needed. Meta choose one official login mode, matching app permissions/account/tester roles/app mode, correct API host/version and token expiry; create image container, publish directly with authorized test account and verify new media ID/permalink. Razorpay create test order and complete actual test-mode card checkout at earliest vertical slice, check capture settings; FCM smoke real device. Email/SMS demonstrate arrival. Vercel deploy simple authenticated preview; n8n persistent host + near-future scheduled smoke in Phase 0–1. Do not promise Meta permissions or no KYC/account availability without actual account test. Confirm provider terms and zero incremental cost.
**Gate:** evidence per provider (sanitized timestamp + response/delivery) or accurately reported blocker and documented allowed alternative. Never bypass Meta permissions, spoof posts or silently upgrade plan.

### P0-03 — Payment order-creation idempotency not defined (Phase 1)
**Reference:** line 81 says a session with idempotencyKey and creates Razorpay order.
**Risk:** same UUID in two session docs does not enforce uniqueness. Concurrent double-taps or retry from network timeout may create multiple provider orders. Key reused with altered cart can return wrong session.
**Fix:** make a claim keyed deterministically by verified UID plus operation + idempotency key; persist canonical cart/address fingerprint. In a Firestore transaction create/check the claim and CREATING session once; identical retry returns prior in-progress/result, different fingerprint => 409. Store provider receipt/correlation, invoke Razorpay outside transaction, save result. If provider response is lost after creation, mark CREATE_NEEDS_RECONCILIATION; look up safely via documented provider capabilities or investigate in dashboard rather than automatically creating another order. No guarantee of exactly-once remote create without provider-supported idempotency. Native UI disables button loading but is secondary.
**Gate:** concurrent create same key returns one known session/provider order, changed payload conflict, timeout outcome explicitly recoverable. Don't call an external provider inside Firestore transaction, which can rerun on contention.

### P0-04 — Payment verification and finalization must bind all facts, not just HMAC (Phase 1)
**Reference:** line 83 is directionally right, but formula uses unspecified razorpay_order_id source, matching amount/currency and a transaction without exact invariants.
**Fix:** derive UID from verified token, session owner, use server-stored provider order ID (reject mismatched callback), validate payment ID and HMAC (actual constant-time digest comparison including length), fetch actual payment and match provider order, expected integer paise, INR, captured status. Server-recorded item/price/address snapshot authoritative. Capture pending/authorized state distinct; no order success yet. Transaction reads session, claim, relevant SKU stock before writes; one provider payment ID belongs to one session/order; one checkout maps to one finalized order. Update consumed session, claim, order, stock/reservation and deterministic notification jobs atomically. On repeated/competing verify return existing authorized result, not another order. No provider HTTP or notification delivery inside transaction callback. A unique payment claim alone does not prevent one checkout from finalizing twice via two distinct valid provider IDs.
**Gate:** wrong UID, bad signature, wrong provider order, wrong amount/currency, authorized-only, duplicate same payment ID, different payment ID for same session and concurrent verification all tested. Verified capture creates exactly one order ID in app, admin and Firestore.

### P0-05 — Recovery from captured but interrupted checkout / stock race arrives too late (Phases 1 & 4)
**Reference:** lines 166–168 say optional webhook and optional stock reservation or recheck. Initial demo could leave captured payments with no order; undefined late/expiry and cancellation policy.
**Fix:** choose implementable stock approach at Phase 1. Prefer atomic recheck at finalization and visible REQUIRES_REVIEW if paid item cannot be allocated (simpler than reservations), optionally design reservation + release of expired unpaid reservations later. Persist session state and provider order ID; GET checkout status read-only, separate authenticated POST reconcile if it needs writes; recovery by signed webhook and/or bounded reconciliation worker, not just app callback. Verify raw webhook bytes with distinct webhook signing secret before parsing, dedup event ID plus business payment/checkout IDs; events may be out of order. Recovery after app killed, timeout or late capture must not create second order or pretend refund. For paid cancel, keep payment state accurately captured/review; no fake refunds. If webhook access impossible, document and test confirmed provider reconciliation on reopen/scheduled worker.
**Gate:** payment succeeded, app lost network or killed before verify, reopen or worker recovers same order; last item race does not drive stock below zero; late captured session remains visible for manual review; signed valid event repeated/out-of-order safe.

### P0-06 — Role/rules security tests deferred and backend Admin SDK bypass not fully spelled out (Phases 1–3)
**Reference:** lines 74, 77, 130–134, 137 and 169–173.
**Risk:** relying on UI login selection or dashboard guard is not authorization. The server Admin SDK bypasses Firestore rules; every API must independently validate identity, ownership, active role and allowed fields. A second profile-init call that overwrites role can disable dealer/admin or self-reset state.
**Fix:** profile create-if-absent with server-derived UID/email; roles/status from current users doc, not body. Decide one vocabulary: users.role=customer/dealer/admin; users.status=active/pending/rejected/disabled; applications.state=PENDING/APPROVED/REJECTED. Dealer application endpoint only allows eligible non-admin user, creates pending state and application atomically; approved dealer uses active status. Approval validates PENDING transaction, reviewer actor, reason, timestamp and state transition. No active dealer requires client token refresh if role from current profile; if custom claims later used, handle refresh/revocation explicitly. Defend privileged routes even if direct curl invoked. Rules deny-by-default: own profile/addresses/orders/services, admin-only scoped reads, wholesale only active dealer/admin, client cannot write payment/order/role/stock/audit. Rules match query constraints; Firestore rules are not filters. Run emulator rule tests before client/preview deployment and expand per phase, not first in H32.
**Gate:** customer cannot read other UID doc/list or wholesale (including direct SDK/REST), pending/rejected/revoked dealer denied, cannot self-update role, customer cannot call admin API, existing profile init no rewrite, approve/reject retry safe. Tests cover allowed operations too.

### P0-07 — Notification retry route has no executor or safe claims (Phase 4)
**Reference:** lines 161–163 and 175–176.
**Risk:** an endpoint alone never runs on its own. Assuming a background Promise will complete after Vercel response is unsafe. Two workers can drain same job. Provider may deliver before response lost. “Zero duplicate notifications” is only controllable at job creation for our system; remote delivery cannot be universally guaranteed.
**Fix:** transaction creates deterministic event/channel jobs exactly once; post-commit bounded immediate attempt for recording; publish a second n8n scheduled drain workflow with distinct scoped credential (or a proven free reliable scheduler), keep local host running. Each drain atomically claims due job with lease/attempt/fencing token and validates completion from active claim; explicit PENDING/PROCESSING/SENT/FAILED/UNKNOWN states, attempts/timeouts/backoff/nextAttemptAt. Reconcile ambiguous sends where provider offers status; if not, mark UNKNOWN rather than blind repeated sends. Use approved recipient address/number from verified/consented demo account, server-side allowlist/rate limits to prevent users triggering arbitrary spam or exhausting quota. FCM payload generic, no private address/card payment data. Store channel accepted vs delivered evidence separately.
**Gate:** retry workflow actually runs, transient fail retries without new order, concurrent drains do not duplicate claims; arrived FCM/email/SMS shown on actual device/inbox, invalid recipient denied.

### P0-08 — Daily marketing run is not safe against ambiguous publish and stale leases (Phase 5)
**Reference:** lines 189–196. Lease expiry alone, final PATCH only after fetching permalink, and error branch does not guarantee resume.
**Risk:** if Meta publishes then request times out or PATCH fails, rerun could create duplicate same-day Instagram posts. Expired workers can overwrite newer run or publish after ownership lost. Published-but-permalink-fetch-failed is still published.
**Fix:** separate stage checkpoint with lease token/version and attempt, renew/recheck before effects; reject stale worker update and arbitrary date/status/field mutation. Store GENERATED/HOSTED data and provider container ID immediately when known; check media state with documented API. Mark PUBLISHING/attempt before request. Persist media ID immediately on successful publish response; permalink retrieval is independent. Ambiguous publish -> NEEDS_RECONCILIATION, inspect provider container/recent media and verify intended post (or manual resolution of uncertainty, no extra automatic publish); do not blindly create another media container. Terminal PUBLISHED immutable except safe evidence details. If product-selection metadata updated, only update lastPublished after confirmed publication. Retry uses stored artifacts, not re-generate unnecessarily. Keep distinct marketing token separate from notification drain. A daily date key ensures one local job, not guaranteed provider exactly-once.
**Gate:** two scheduler invocations same date, worker lease expiry/stale completion, media upload timeout, container processing failure, publish success with network error, saved media ID but permalink retrieval failed. No second post for known published day; uncertain outcome visible rather than fake success.

### P0-09 — Scheduling proof too late / daily uptime not established (Phase 0–5)
**Reference:** H40–H48 and line 199 (five minutes future, restore cron). Local n8n scheduled job cannot run while laptop asleep/offline; starting it late leaves little evidence time.
**Fix:** start actual persistent n8n host and basic published Schedule Trigger during Phase 0. Early build minimal claim → prompt → image → publish slice in Day 1/early Day 2. Establish workflow timezone and local host timezone Asia/Kolkata, pin container tested version, restart policy/persistent credentials. Configurable schedule and token expiry check. Test real near-future run on separate intended test date/run context; if same day already published, daily claim should skip (do not reset history to create another unintended post). Restore and publish actual cadence. Distinguish scheduled dry-run fixture from genuine published proof. Add recovery missed-run policy: next permitted daily trigger/controlled retry; no backlog spam. Local host uptime disclosure, reviewer can import and run sanitized workflow.
**Gate:** captured execution date/time and schedule trigger source, actual new image/caption/permalink, restored active daily schedule, persisted execution across restart (within actual setup), no manual trigger used as proof. Never promise 24/7 availability without always-on host.

### P0-10 — Credential exposure in public documentation / late release gating (Phases 0, 6, 9)
**Reference:** lines 51, 284, 288–292. “test credentials” inside submission-checklist while repository links intended accessible is a preventable risk; also admin key confused with Google client config.
**Fix:** public docs list access method only, not passwords/API keys/session tokens. If official submission form asks demo login, share dedicated limited demo credentials only via intended reviewer channel; use reset/expiry afterward. Keep Firebase Admin private key and webhook/payment/cloud/Meta secrets server-only, n8n stored encrypted credentials. Flutter Firebase client config isn't an Admin key; verify config sharing policy and restrict data using rules. Separate per-component .env.example and real ignored env; never bundle secrets in APK / NEXT_PUBLIC. Scrub Git history if secret committed (rotate key, not only delete file). Sanitize workflow export and recording/inboxes. Submit APK/recording links via Drive view permission, not global Firebase access. Deploy and install releasable APK early (first preview contains correct signing/config), then final build; verify physical phone uses hosted API and same Firebase project, not localhost. Form submit before deadline with real time buffer.
**Gate:** secret scan including Git history and generated APK/browser/workflow artifacts, independent logged-out link check for public links, authorized admin login with intended demo account, install fresh APK, no private keys/PII in recording.

## 4. P1 findings — important specification improvements

| ID | Location / issue | Improvement / test |
|---|---|---|
| P1-01 | Phase 0 assumes all integrations in four hours and entire 72 hours are implementation time | Mark actual focused work/rest, genuine deadline timestamp, blocker deadlines and fallback criteria. No automatic Flutter→React Native rewrite after arbitrary 2–3 hours; isolate SDK issue first and switch only if a verified RN build is faster and credentials integrations feasible. |
| P1-02 | Phase 1 script locations vs architecture (lines 63–66, 107) | Canonical admin/scripts for seed and validation (Node dependencies/tsx), admin/src/server/firebase-admin.ts rather than browser lib, docs only under docs; per-component env files; Firebase CLI paths relative to firebase/ with explicit --project; Vercel admin root independent of data seed path. |
| P1-03 | Spec says initial Firestore rules but no concrete indexes/deployment gate | Define indexes for owner + createdAt, admin filtered status + timestamp, service status/owner, pending applications, due outbox. Test query constraints and deployed rules/indexes before demo; index build may take time. Use bounded onSnapshot and cleanup subscriptions. |
| P1-04 | Phase 2 catalog validator checks URL syntax not product/asset integrity | Validate schema, exact expected 55 or ≥50 per brief, category distribution, normal SKU, min/stock integer and bounds, positive retail/wholesale relationship; CDN HTTPS domain, GET actual JPEG/WebP, MIME/dimensions, thumbnail rendering; per-SKU visual QA (55/55), image provenance/license/source and no fake logos/certs. Seed separates protected wholesale fields, never accidentally writes entire JSON to products. |
| P1-05 | Seed “idempotent upsert” may overwrite live stock or demo orders (Phase 2/8) | Upsert catalog metadata deliberately, guard initial stock reset behind explicit demo-only fixture reset, target project ID allowlist, dry-run preview and refuse destructive reset if not dedicated demo. Stable SKU, no wholesale leakage in public docs/data API. Avoid collecting real user info. |
| P1-06 | Pricing validation still missing explicit payload invariants | Canonical merge duplicate SKUs before validating bulk min/stock, integer qty 1..bounded max, max distinct SKU/count and payload size, active items, safe integer multiplication and totals, explicit INR paise, no negative/NaN/fractional/overflow. Price changed after cart -> fresh quote and confirmation, role may change before checkout; authoritative snapshot at session creation, define expiry behavior. Test tampered total and stale product. |
| P1-07 | Address save uses Firestore path without specifying authority | Decide server API or owner-only rules with field allowlist; validate selected saved-address ownership, lat [-90,90], lng [-180,180], Indian PIN format, clean bounded fields and phone format. Copy snapshot into order. No client ability to modify other user's address. |
| P1-08 | OpenStreetMap policy missing (Phase 2) | Visible © OpenStreetMap contributors, application-specific User-Agent, compliant tile caching/no bulk prefetch, typed fallback if tiles/GPS fail. Permission only when user requests location. Free alternative if public policy unsuitable. |
| P1-09 | Catalog search/filter/pagination semantics & data states | At 55 products, bounded full catalog cached or chunked fetch with truthful search coverage. Search/sort on loaded full corpus, stable filter, empty/error/loading. No repeated per-cell read/listener; thumbnails sized and cached; inactive/out-of-stock not purchasable. |
| P1-10 | Admin counts labeled live but query limits not specified | Use correct Firestore count/query semantics or explicitly “recent results” label if limited; date boundaries in IST, stable order and filters, clear role/status labels, unsubscribe on sign-out; no static fake stats or unbounded all-order read. |
| P1-11 | Dealer approval state decision ambiguity | Standardize user and application enums, include rejected and pending states, optional resubmission explicitly validated, admin cannot arbitrarily reset other roles; demonstrate rejection and retry tests even if recording shows approval. Dealer minimum five is chosen, not PDF rule; configure per SKU. |
| P1-12 | Service workflow lacks clear date/address and note privacy | Validate supported type, future preferred date, issue length, address ownership, optional order belongs to requester, timestamps. Separate user-facing status note from private admin notes (Firestore docs read whole); don't place private admin note in customer-readable doc. Test invalid transitions, owner isolation and live update. No complex appointment calendar needed. |
| P1-13 | FCM register and logout only | Token refresh register + freshness timestamp + invalid token removal, globally ensure a device token binds to current UID (same phone switches from customer to dealer), unregister old association before next login, Android permission denial not fatal, generic push content, foreground/tap UI and proper initialized entry handler. Test actual release APK plus role switch. |
| P1-14 | Vendor secrets and cost controls mentioned but no boundary details | Validate env per feature, distinct internal tokens, Node runtime for sensitive routes, safe responses and log redaction, request sizes/rate limits on costly operations, avoid arbitrary email/SMS/URL input. Server route timeout and provider retry limits. Configure mail sender, separate test-mode status, no auto upgrade. |
| P1-15 | Free plan quota asserted generally but not per workload | Account-specific ledger for Firestore reads/writes/listener re-reads, Cloudinary storage/transform/bandwidth, Workers AI image usage incl 55 assets vs daily post, Groq/Gemini model availability, TextBee daily/SIM allowance and EmailJS monthly. Confirm actual account limits/terms; sample generated image cost, leave margin for recording retries; alternative licensed assets for catalog allowed. |
| P1-16 | Meta publishing details incomplete | Document Instagram Login vs Facebook Login choice and correct permission names/host/version/account eligibility, token expiry/refresh or re-auth procedure, tester acceptance/app review if required, public JPEG accepted size/aspect, provider error handling/cap polling. Follow current official docs for exact parameters; do not mix host/scopes. |
| P1-17 | AI output validator length/hashtags only; validates JPEG but not actual product accuracy | JSON schema strict product name/caption/hashtags/alt text and image visual prompt, reject fabricated price/spec/health/certification/promotions, sanitize untrusted catalog facts/prompt injection, normalized actual image bytes (if provider Base64, decode/re-encode as valid JPEG), dimensions/API support, upload verification, category/visual description fidelity. Optional automated visual check if proven; human sample QA before unattended run, no required manual daily approval. |
| P1-18 | Workflow described as 16 nodes but node 15 not defined | Don't make node count a success metric. Explicit claim skip/error handling, generated checkpoint, hosted checkpoint, container ID persisted, publish attempt, published ID checkpoint, permalink enrichment, optional Sheet mirror independent, error handler. One main workflow + optional retry workflow. Sheets not mandatory; if used mirror only. |
| P1-19 | Release/build and test suite are late | Incremental typecheck/lint/flutter analyze, rules emulator in phase 1 and per feature, integration tests alongside checkout/automation, first release-compatible APK by day 1 or early day 2 if possible, deployment preview early. Verify build signing and FlutterFire project matches Vercel; Node lockfile/npm ci. Distinguish emulator tests from actual live provider checks and record actual results. |
| P1-20 | Recording itinerary ambitious, service/profile left to buffer | Rehearse exact flow before H62, prepared synthetic accounts/pending dealer and notification recipient, not pre-created sync order. Verify true dealer bulk checkout/order history, compact service/Profile if time, keep 20s buffer. Supplementary short validation evidence/README only if permitted; no screenshot substitutes for live sync. Display same ID in all three views, 5s holds, no edits/speed-up sync. |

### Specific advanced safeguards from earlier architecture that must not disappear

- Fresh role/profile checks, exact owner query and direct SDK denial rules, atomic state transitions.
- Provider order creation claim and fingerprint, captured-payment reconciliation, explicit stock review, duplicate payment/webhook protection.
- Transactional outbox with real drain and leased claim, provider timeout/failure status.
- Marketing lease fencing/checkpoints, publish uncertainty handling, proof and no duplicate daily post.
- Profile and saved addresses, accurate image manifest, release verification and credential hygiene.

Do not interpret every P1 as a new framework. Most are validation steps, state invariants, tests or small additions to existing modules.

## 5. P2 improvements — bonus or discretionary scope only

| ID | Recommendation |
|---|---|
| P2-01 | Dark mode and zoom already expected in demo; polish them early. Use subtle product transitions, cart feedback only when stable. Accessibility: legible text, adequate targets, contrast and labels. |
| P2-02 | Referral: unique code/UID created by server, one attributable claim per new UID, disallow self-referral/duplicate claims, show truthful history; no rewards/wallet or abuse-prone money system. |
| P2-03 | WAHA: secondary owned number, check WhatsApp terms/account risks and current supported engine/status API, secured local container/session and consented audience; independent failure isolation. Skip if risky/unavailable. Do not equate HTTP accepted with Status published. |
| P2-04 | Optional admin product editor/audit history; seed script sufficient if inventory management not requested. Do not let optional inventory UI delay core. |
| P2-05 | CI optional if existing time; typecheck/lint and critical tests locally are mandatory engineering gates. Avoid heavy CI/DevOps infrastructure or a new database. |
| P2-06 | Only if time left, optional richer error monitoring, automated browser regression, extra accessible states. Use lightweight logs already available; no paid monitoring or unnecessary analytics. |

## 6. Corrected transaction and status contract (proposed)

```text
POST /api/checkout/create
Verified UID + active buyer + normalized cart + owned address
  -> transaction creates UID-scoped idempotency claim + CREATING checkout
  -> Razorpay test order request outside txn
  -> store known providerOrderId + PENDING
  -> ambiguous provider response => CREATE_NEEDS_RECONCILIATION
  -> return stored known session on same-key retry

POST /api/checkout/verify or verified provider event/recovery
  -> verify owner (or verified provider event)
  -> validate signature when callback/webhook applies
  -> fetch actual matching provider payment/order
  -> exact amount + INR + stored order + captured?
  -> transaction checks same checkout not consumed + unique payment claim
     + available inventory (all reads before writes)
  -> atomic: order + claim + session FINALIZED + stock + jobs
  -> pending / failed / requires-review state otherwise
  -> after commit, immediate bounded delivery and scheduled outbox retry
  -> Flutter shows order ID and clears cart only on FINALIZED
  -> admin onSnapshot + Firestore doc + user order snapshot same ID
```

No exact-once provider guarantee: our local state can be idempotent and we can conservatively reconcile remote uncertainty.
Use separate states: checkout CREATING/PENDING/FINALIZED/EXPIRED/REQUIRES_REVIEW; payment PENDING/AUTHORIZED/VERIFIED_CAPTURED/FAILED/REQUIRES_REVIEW; order PLACED/PROCESSING/SHIPPED/DELIVERED (+ policy-specific cancellation). Captured payment requiring manual review is not failed payment, and cancellation is not refund. Record actual states. Do not add money movements beyond test mode.

## 7. Additional concrete edge cases / acceptance matrix

| Module | Regression cases to add (in addition to normal path) | Gate |
|---|---|---|
| Auth | Repeated profile init, expired token, denied login role, self-escalation, direct admin route by customer, 2 users/orders using same device | 1/3 |
| Rules | Owner read/query accepted, cross-owner forbidden, unrestricted query forbidden, wholesale denied to customer/pending/rejected/revoked; allow approved, server-only writes; admin reads allowed | 1/3 |
| Catalog | SKU duplicate; missing category/image; wrong MIME/URL; price invalid/wholesale ≥ retail; inactive product; negative/fractional stock; seed repeats without resetting stock | 2 |
| Pricing | duplicate SKU merge, min qty, huge/fraction qty, tampered amount/role, role changed, price changed, inactive stock, overflow limits | 1/2/3 |
| Payment | simultaneous create same key, same key diff payload, lost create response, cancel/fail, pending capture, bad/short signature, mismatched IDs/amount/currency, wrong UID, duplicate verify, multiple IDs same checkout, last-stock race, app killed, verified webhook retry/out-of-order | 1/4 |
| Live sync | same order ID appears without refresh, bounded listener, auth lost/logout, reconnection, query indexes | 1/6 |
| Profile/address/maps | save/reload, invalid fields, cross-owner address, permission denied, tiles down fallback, coordinate bounds, logout and saved address | 2/3 |
| Dealer | pending rejected/approved/resubmit policy, approve twice, unauthorized request, dealer price only protected docs, bulk min server enforced | 3 |
| Services | invalid dates/type/status, unauthorized user/order/address, admin private notes hidden, actual status update owner live | 3 |
| FCM | register/refresh/logout, one device switching UID, foreground/background/tap, permission denied, stale/invalid token | 4/6 |
| Email/SMS/outbox | actual arrival, provider fails one channel, lease race/fencing, duplicate order callback no duplicate jobs, ambiguous send, bounded retries, unauth recipient injection rejected | 4 |
| AI | invalid caption schema, prompt text injection, hallucinated claims, quota, actual generated image matching product, upload failure | 5 |
| IG/n8n | duplicate daily trigger, empty products, token expires, wrong media permission, container error, stale lease, lost publish response, permalink lookup failure, scheduler actual run/restart | 5 |
| Release | signed installable APK fresh device, no localhost, Firebase project match, live Vercel admin/admin-only, no secrets, test-mode label, notification in release | 6 |
| Demo | exact ID in 3 views, no refresh or cut, actual notifications, dealer bulk, scheduled run and public post, <=3:00, Drive incognito permissions | 8/9 |

Test priority = critical risk coverage over arbitrary count. Use unit tests for pure state/price, emulator rules tests for allow and deny, mocked provider integration tests for race/error scenarios, then genuine external smoke with physical Android/test credentials. No claim that any test passed until execution logs are collected.

## 8. Revised phase plan and decision gates

Keep the ten phases but shift risky tasks forward. This is a time-budget proposal, not a guaranteed effort estimate. H0 relative to actual invitation receipt. Account setup delays may dominate and can't be solved merely by coding faster. Include sleep, food, rest and buffer.

| Window | Revised work and required evidence |
|---|---|
| H0–H4 | Deadline, local builds, project/keys, actual Meta test publish, actual image generation, Razorpay order + checkout/capture smoke path, physical FCM, email/SMS actual arrival, n8n persistent schedule smoke. Track blocked vs verified. Use allowed free alternatives only. |
| H4–H13 | Skeleton, idempotent profile/authz + deny-by-default rules and early emulator tests, one SKU/checkout claim/verification/recovery and Vercel real-time order. Start minimal actual scheduled marketing sequence in available time. Build early installable test APK. |
| H13–H23 | 55 validated/provenance images, catalog/UI/cart/map/safe address, price/stock recheck, own history. Keep time budget for product QA. |
| H23–H32 | Dealer and admin approval/rejection integrity, protected pricing + actual bulk, service workflow, **Customer profile view/edit/saved addresses/logout**. Tests along each flow. |
| H32–H40 | Actual notification receipt, FCM lifecycle, distinct outbox jobs/leased drain and active scheduler; remaining transaction/reconciliation/rule tests. |
| H40–H48 | Finish already-started AI sequence and robust checkpoints, actual published scheduled run, restore daily cadence, proof, failure/duplicate checks. If blocked investigate official access, not bonus. |
| H48–H56 | Mandatory usability polish and release tests/build/deploy; fix all P0 regression, fresh device install. Rehearse order sync now. Docs/testing actual logs and deployment access. |
| H56–H62 | If core green: bonus referral, WAHA if allowed, animations. Otherwise fix mandatory failures. Freeze scope. |
| H62–H68 | Two rehearsals, actual recording no-refresh sync and 5-second holds; do not reset data destructively or expose keys. Upload ready recording if earlier. |
| H68–H72 | Verify actual artifacts, links, permissions, no secrets (audit throughout), submit official form early enough for upload issues. |

### Blocker register template

Each provider/task: owner | deadline | prerequisite | proof | current status (not-started/verified/blocked/replaced) | permitted fallback | next action. Keep deadline exact, revise effort after build/entitlement tests. Do not switch entire stack because one plugin temporarily fails without proving alternative build. No paid service activation without explicit decision; this assignment asks ₹0.

## 9. Concrete documentation/file changes

Do not create new microservices. Revise canonical docs/phases.md or retain this audit as supplement after approval. Suggested amendments to existing architecture:
- Add profile view/edit routes/screens to Phase 3 acceptance.
- Add checkout claim fingerprint and recovery states; optional reconciliation route, webhook inbox/events only if using webhook, transactional outbox.
- Add outbox scheduler workflow automation/workflows/notification-retry.json and fenced job claim implementation.
- Add marketing checkpoint token, safe publish reconciliation, provider proof and schedule setup early.
- Early emulator rule tests, environment/project check and integration checkpoints.
- data/image-manifest.json and seed validation per earlier structure.
- docs/setup.md per component config, docs/api-contracts.md exact validated contract, docs/firestore-security.md query/index/rules policy, docs/automation-workflow.md verified Meta/AI schedule/limits, docs/testing.md actual results, docs/submission-checklist.md public links only.
- Keep admin scripts at admin/scripts and server credentials in admin/src/server, so deployable root does not depend on non-deployed root paths.

## 10. What we should NOT build for this assignment

No second database, custom checkout UI capturing card data, actual money transfer/refunds, complex inventory reservation/warehouse system unless fully tested, Kafka/Redis/Kubernetes, real user onboarding for arbitrary third-party Instagram accounts, third-party automation evasion, advanced recommendation chatbot, native iOS build, full CRM/analytics, additional unrelated UI. Avoid treating 16 n8n nodes or number of files/tests as grading success. Judge working requirements and reliable evidence.

## 11. Documentation references checked on 18 Dec 2026

Public documentation supports the technical recommendations; no account-level entitlement or integration was tested during audit.
- Firebase transactions (retry and all reads before writes): https://firebase.google.com/docs/firestore/manage-data/transactions
- Firestore rules/query behavior and server bypass: https://firebase.google.com/docs/firestore/security/rules-query
- Firestore quota: https://firebase.google.com/docs/firestore/quotas
- FCM registration management: https://firebase.google.com/docs/cloud-messaging/manage-tokens
- Razorpay Flutter integration: https://razorpay.com/docs/payments/payment-gateway/flutter-integration/standard/integration-steps/
- Razorpay webhook validation, duplicates/order: https://razorpay.com/docs/webhooks/validate-test/
- Vercel bounded function lifecycle: https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package
- OSM policy: https://operations.osmfoundation.org/policies/tiles/
- Meta authorized content publishing: https://developers.facebook.com/documentation/instagram-platform/content-publishing
- n8n schedule: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/
- Cloudflare Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- TextBee free-tier/SIM prerequisites: https://textbee.dev/free-sms-api

## 12. Final audit verdict

**10 P0 issues, 20 P1 improvements and 6 P2 recommendations** identified in this planning review. Counts categorize design gaps, not exploitable bugs or failed tests. Most critical fixes restore protections already present in the master architecture rather than expanding scope. Explicit mandatory Profile is missing. Core gates should verify account access, real backend/payment correctness and real scheduled publication before polishing. No code, credentials, services, APK, deployment or tests have been inspected/executed as evidence of implementation. The attached candidate plan and existing docs have not been overwritten. Next action: update the phase plan according to these changes and begin legitimate Phase 0 checks.

