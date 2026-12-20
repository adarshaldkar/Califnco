# Califnco — Pre-Submission Verification & Recording Checklist

> **Credential Rule:** Never store passwords, API keys, service account JSONs, or private tokens inside this file or any public Git document. Share reviewer demo credentials only via the official submission channel if requested.

---

## 1. Live External Gates Before Recording
- [x] **55 Real Matching Product Images:** Generated via Cloudflare Workers AI (`flux-1-schnell`), uploaded 55/55 to Cloudinary (`dbcgomz4l`), and verified live HTTP `200` + MIME with `npx tsx scripts/validate-catalog.ts --check-urls`.
- [x] **Firebase Spark Project (`spark-d2dc0`):** Seeded Admin (`admin@aquapure-demo.local`) + 55 products + `wholesalePrices`, deployed `firestore.rules` + `firestore.indexes.json` (`Deploy complete!`), placed `mobile/android/app/google-services.json`, and wired `com.google.gms.google-services`.
- [x] **Vercel Production Admin:** Deployed live to https://aquapure-admin-nine.vercel.app with all 20 config/secret runtime env vars (`production` & `preview`), verified public `/login` (`HTTP 200`) and auth-enforced API JSON responses.
- [ ] **Installable Release APK:** Built `mobile/build/app/outputs/flutter-apk/app-release.apk` (`55.5 MB`, pointed at `https://aquapure-admin-nine.vercel.app`); next install on physical Android phone and verify Customer login, Dealer login, FCM FID registration, OpenStreetMap picker, and Razorpay Test Mode checkout.
- [ ] **Live Notifications:** Confirmed physical Android FCM push + EmailJS email + TextBee SMS arrival on a real test order.
- [x] **Daily AI Automation:** Docker Desktop + `automation/docker-compose.yml` running (`TZ=Asia/Kolkata`), `LPOzZTmgr8L6IwXP` published active (`0 9 * * *`), genuine `15:59 IST` scheduled execution logged (`marketingRuns/2026-12-20-IST` `state: PUBLISHED`, `AQP-DSP-001`), and live Instagram feed post verified at https://www.instagram.com/p/DhKsOb1jNUX/.

---

## 2. Mandatory Screen Recording Storyboard (`Target 2:40 | Hard Max 3:00`)

Prepare desktop with **3 windows side by side**:
1. Physical Android phone (`scrcpy` / Device Mirroring)
2. Live Vercel Admin Panel (`/orders` open)
3. Firebase Firestore Console (`orders` collection open)

Pre-seed 1 **Customer**, 1 **pending Dealer**, and 55 products (do **not** pre-create the live sync order).

| Time | Segment | Action |
| :--- | :--- | :--- |
| `0:00 – 0:09` | **Overview** | Show Android phone, Vercel Admin Panel, and Firestore Console side by side. |
| `0:09 – 0:29` | **Customer + UI** | Log in as Customer -> browse/filter catalog -> toggle Dark Mode -> open product detail -> pinch-to-zoom lightbox. |
| `0:29 – 0:46` | **Maps / Address** | Add to cart -> pick delivery address pin on OpenStreetMap -> confirm. |
| `0:46 – 1:05` | **Razorpay Test Checkout** | Pay with Razorpay test card -> show Payment Verified screen with exact `orderId`. |
| `1:05 – 1:25` | **Uninterrupted Live Sync** | **NO CUTS OR SPEED-UP:** Show the exact `orderId` appearing automatically in Vercel Admin without refresh (`~5s`), then matching doc in Firestore Console (`~5s`). |
| `1:25 – 1:40` | **Notifications** | Show arrived FCM push on phone, EmailJS confirmation email, and TextBee SMS. |
| `1:40 – 2:10` | **Dealer Flow** | Approve pending Dealer in Admin -> log in as Dealer on phone -> verify lower wholesale prices -> place bulk order (`>= 5` units) -> view Dealer Order History. |
| `2:10 – 2:40` | **AI Automation** | Show `n8n` published `Schedule Trigger` + past scheduled execution -> show live Instagram post (AI image + caption + hashtags). |
| `2:40 – 3:00` | **Reserve / Bonus** | Optional WAHA WhatsApp Status proof if completed, or quick Service Desk check. |

---

## 3. Public Access & Submission Checks
- [ ] Run secret scan across Git working tree & history (`no .env`, `no google-services.json`, `no service-account JSON`).
- [ ] Upload final MP4 recording + Release APK to Google Drive and set sharing to **"Anyone with the link can view"**.
- [ ] Test **all** submission URLs (GitHub repo, Vercel Admin, Google Drive MP4, Google Drive APK, Instagram post) in a **logged-out incognito browser window**.
- [ ] Submit through the official Round 1 Submission Form (from invitation email) with brief ₹0 substitution notes (`Cloudflare Workers AI` replacing HF Inference, `Vercel` Node API routes replacing Firebase Blaze Functions, `Cloudinary` replacing Firebase Storage, `Upload-Post` Instagram Login replacing `developers.facebook.com` personal-Facebook gate, local Docker `n8n` uptime scope).
