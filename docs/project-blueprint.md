# Califnco — Round 1 Technical Assignment: Project Blueprint & Build Guide

> **Source Document:** `Califnco_Software_Developer_Round_1.pdf`  
> **Goal:** Build a ₹0-cost **E-Commerce Water Purifier Android App + Live Vercel Admin Panel + Daily AI Instagram Automation** (plus optional WhatsApp Status & App Polish bonuses) within **72 hours**.

---

## 1. Assignment Understanding & Evaluation Breakdown

### 1.1 Core Deliverables
1. **Mobile App (Mandatory — Android, 75 pts)**
   - Cross-platform Android app backed by **Firebase Auth & Firestore** (Free Spark plan).
   - **3 User Roles:**
     - **Customer:** Browse 50+ realistic water purifier products (purifiers, dispensers, pumps, filters, spares), cart, Razorpay test checkout, map-based address picker, order history, service booking, profile, push notifications (FCM), email & SMS notifications.
     - **Dealer:** Separate login/role (`role: "Dealer"`), requires Admin approval before accessing wholesale catalog/pricing, places bulk orders, views dealer order history.
     - **Admin Panel (Web, deployed live on Vercel):** Real-time order monitoring (must update **without page refresh** via Firestore `onSnapshot`), approve/reject dealers, manage service desk tickets.
2. **AI Automation (Mandatory, 25 pts)**
   - Daily automated workflow (no manual trigger) that picks 1 product, generates an AI product image + AI caption with hashtags, hosts the image publicly, and publishes to Instagram via Meta Graph API.
3. **Bonus (+15 pts)**
   - **WhatsApp Status (+10 pts):** Post the daily product to WhatsApp Status via **WAHA** (Docker, using a secondary number).
   - **App Polish (+5 pts):** Animations, image lightbox/zoom, referral system, dark mode.

### 1.2 Scoring Matrix (100 Base + 15 Bonus = 115 Max)

| Category | Criteria | Points |
| :--- | :--- | :---: |
| **Mobile App (75)** | Core functionality (Customer, Dealer, Admin working) | 30 |
| | UI polish & realistic, relevant product imagery (50+ items) | 15 |
| | Code structure, cleanliness & architecture | 10 |
| | Firebase integration (Auth, Firestore, FCM alerts) | 8 |
| | Razorpay checkout flow (Test Mode) | 5 |
| | Maps / Address integration (free alternative) | 4 |
| | Email & SMS notifications working | 3 |
| **AI Automation (25)** | Scheduled daily workflow (runs without manual input) | 10 |
| | AI-generated product image in post | 8 |
| | AI-generated caption with hashtags | 7 |
| **Bonus (+15)** | WhatsApp Status via WAHA (Docker) | +10 |
| | App Polish (animations, zoom/lightbox, referral system, dark mode) | +5 |

> **Key Principle from PDF:** *"Quality over Quantity: A few polished, working features score higher than an app trying to do everything with bugs or broken flows."*

---

## 2. Recommended ₹0 Architecture & Tech Stack

### 2.1 Why Each Tool is Chosen (₹0 Cost, Zero Credit Card)

| Layer | Chosen Tool | Why / ₹0 Constraint Handling |
| :--- | :--- | :--- |
| **Mobile App** | **Flutter** *(or React Native Expo Dev Build)* | **Flutter** is recommended because Razorpay (`razorpay_flutter`), Firebase (`firebase_auth`, `cloud_firestore`, `firebase_messaging`), and OpenStreetMap (`flutter_map`) compile directly to a standalone Android `.apk` with zero Expo Go limitations. *(Alternative: React Native Expo with EAS/local Android Development Build if TypeScript sharing with Next.js is preferred.)* |
| **Admin Panel** | **Next.js (App Router) + Tailwind CSS** | Fast to build, clean dashboard UI, native **Vercel** deployment (₹0 Hobby tier), real-time Firestore `onSnapshot` listeners, plus **Serverless API routes** for secure FCM/Email/SMS dispatch. |
| **Database & Auth** | **Firebase Auth + Cloud Firestore (Spark Plan)** | ₹0 free tier; real-time sync between Android app, Admin web panel, and Firebase Console. |
| **Push Notifications** | **Firebase Cloud Messaging (FCM) + Vercel API Route** | **Important:** Firebase Cloud Functions require the paid Blaze plan. Instead, host a Next.js API route (`/api/notify/push`) on Vercel using `firebase-admin` (with Service Account credentials in Vercel env vars) to trigger FCM at **₹0**. |
| **Product Images** | **Cloudinary** (Free Tier) | Firebase Storage requires Blaze/billing setup in many setups. Cloudinary provides free CDN URLs and on-the-fly transformations (`w_600,q_auto,f_auto`). |
| **Payments** | **Razorpay Test Mode (`rzp_test_...`)** | Zero KYC/documents needed; supports test cards, UPI, and netbanking simulation. |
| **Maps & Geocoding** | **OpenStreetMap (`flutter_map`) + Geoapify / Nominatim** | No credit card required (unlike Google Maps). Supports interactive pin-drop + reverse geocoding into full delivery address. |
| **Email & SMS** | **EmailJS** (Email) + **TextBee** (SMS) | EmailJS gives 200 free emails/month; TextBee turns an Android phone into a free SMS gateway via REST API. |
| **AI Automation** | **n8n (Docker)** + **Google Sheets** + **Groq / Gemini** + **Hugging Face** + **Cloudinary** + **Meta Graph API** | Self-hosted via Docker at ₹0. If Hugging Face Inference API rate-limits or changes free-tier model availability, fallback to **Pollinations.ai** or **Cloudflare Workers AI** (free tier) and document the reason. |
| **Bonus Status** | **WAHA (Docker)** | Open-source WhatsApp HTTP API running alongside n8n in Docker Compose using a secondary WhatsApp number. |

### 2.2 High-Level System Architecture

```text
+-----------------------+         Real-time Sync          +-----------------------+
|  Android Mobile App   | <-----------------------------> |    Firebase Auth &    |
|  (Customer & Dealer)  |      Firestore SDK / FCM        |    Cloud Firestore    |
+-----------+-----------+                                 +-----------+-----------+
            |                                                         ^
            | Checkout (Razorpay Test)                                | Real-time
            | + Order/Service API call                                | onSnapshot()
            v                                                         v
+-----------------------+      Serverless Triggers        +-----------------------+
|   Vercel API Routes   | ------------------------------> |   Admin Web Panel     |
|  (/api/notify/*)      |   1. FCM Push (firebase-admin)  |   (Next.js on Vercel) |
|                       |   2. TextBee SMS API            +-----------------------+
|                       |   3. EmailJS REST API
+-----------------------+

+---------------------------------------------------------------------------------+
|                        Local Docker Stack (AI Automation)                       |
|                                                                                 |
|  [n8n Cron (Daily)] -> [Google Sheets (Next Unposted Product)]                  |
|         |                                                                       |
|         +-> [Groq / Gemini API]  (Caption + Hashtags)                           |
|         +-> [Hugging Face API]   (AI Product Image) -> [Cloudinary Public URL]  |
|         |                                                                       |
|         +-> [Meta Graph API]     (Instagram Post: Container -> Publish)         |
|         +-> [WAHA Container]     (Bonus: WhatsApp Status Post)                  |
|         +-> [Google Sheets]      (Mark product row as POSTED + timestamp)       |
+---------------------------------------------------------------------------------+
```

---

## 3. Repository & Folder Structure

Organize everything cleanly in a single monorepo so code structure & cleanliness (10 pts) is immediately obvious:

```text
Califnco/
├── docs/                          # All documentation, architecture, setup & demo scripts
│   └── project-blueprint.md
├── mobile-app/                    # Android App (Flutter or React Native Expo Dev Build)
│   ├── lib/ (or src/)
│   │   ├── core/                  # Theme (Light/Dark), constants, formatters, animations
│   │   ├── models/                # Product, User, Order, ServiceBooking
│   │   ├── services/              # Auth, Firestore, Razorpay, Maps, Notification API client
│   │   ├── providers/             # State management (Cart, Auth/Role, Theme)
│   │   └── screens/
│   │       ├── auth/              # Login, Register (Customer / Dealer toggle), Pending Approval
│   │       ├── customer/          # Catalog (50+), Product Detail (Zoom/Lightbox), Cart, Map Checkout, Orders, Service Booking, Profile/Referral
│   │       └── dealer/            # Wholesale Catalog, Bulk Order Cart, Dealer Order History
├── admin-panel/                   # Next.js (App Router) + Tailwind CSS -> Deployed on Vercel
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/notify/        # Push (FCM), Email (EmailJS), SMS (TextBee) routes
│   │   │   ├── orders/            # Live Orders table + status transitions
│   │   │   ├── dealers/           # Approve / Reject Dealer requests
│   │   │   ├── service-desk/      # Manage customer service bookings
│   │   │   └── products/          # Quick inventory / catalog view
│   │   └── lib/                   # firebase-client.ts, firebase-admin.ts
├── automation/                    # Docker Compose for n8n + WAHA + workflow JSON exports
│   ├── docker-compose.yml
│   ├── n8n-instagram-workflow.json
│   └── README.md
└── scripts/                       # Product catalog generator & Firestore/Google Sheets seeders
    ├── products_55.json           # 55 realistic water purifier catalog items
    ├── upload_cloudinary.mjs      # Upload product images & capture URLs
    └── seed_firestore.mjs         # Seed 55 products into Firestore
```

---

## 4. Firestore Database Schema

Designing clean collections ensures the **Mobile App**, **Admin Panel**, and **Firestore Console** stay in 1:1 sync during the live demo.

### 4.1 `users/{uid}`
```json
{
  "uid": "firebase_auth_uid",
  "name": "Arun Kumar",
  "email": "arun@example.com",
  "phone": "+919876543210",
  "role": "Customer",            // "Customer" | "Dealer" | "Admin"
  "dealerStatus": "approved",    // For Dealer: "pending" | "approved" | "rejected" (null for Customer)
  "businessName": "AquaCare Distributors",
  "gstNumber": "33AABCU9603R1ZM",
  "fcmToken": "fcm_device_token_string",
  "referralCode": "CALIF-ARUN24",
  "referredBy": "CALIF-PRIYA10",
  "walletCredits": 250,
  "savedAddress": {
    "label": "Home",
    "addressText": "14, Anna Salai, Saidapet, Chennai",
    "lat": 13.0213,
    "lng": 80.2231
  },
  "createdAt": "Timestamp"
}
```

### 4.2 `products/{productId}` (50+ Items)
Categories: `Purifiers`, `Dispensers`, `Pumps`, `Filters`, `Spares` (10–12 items per category = 55 items).
```json
{
  "id": "prod_001",
  "name": "Califnco AquaPure RO+UV+UF 12L Wall-Mount Purifier",
  "category": "Purifiers",
  "brand": "Califnco",
  "sku": "CAL-PUR-001",
  "description": "8-stage RO+UV+UF+TDS controller with copper mineralizer and smart LED tank indicator.",
  "specs": {
    "capacity": "12 Liters",
    "stages": "8 Stages",
    "warranty": "1 Year Onsite"
  },
  "retailPrice": 14999,
  "wholesalePrice": 10499,
  "minBulkQty": 5,
  "stock": 45,
  "imageUrl": "https://res.cloudinary.com/.../aquapure-12l.jpg",
  "rating": 4.7,
  "isFeatured": true,
  "createdAt": "Timestamp"
}
```

### 4.3 `orders/{orderId}`
```json
{
  "orderId": "ORD-20261218-1042",
  "userId": "uid_123",
  "customerName": "Arun Kumar",
  "customerEmail": "arun@example.com",
  "customerPhone": "+919876543210",
  "orderType": "Retail",          // "Retail" | "Bulk"
  "items": [
    {
      "productId": "prod_001",
      "name": "Califnco AquaPure RO+UV+UF 12L Wall-Mount Purifier",
      "qty": 1,
      "unitPrice": 14999,
      "imageUrl": "https://..."
    }
  ],
  "totalAmount": 14999,
  "paymentMethod": "Razorpay Test",
  "razorpayPaymentId": "pay_Test123456789",
  "paymentStatus": "Paid",
  "orderStatus": "Placed",        // "Placed" | "Confirmed" | "Shipped" | "Delivered" | "Cancelled"
  "deliveryAddress": {
    "addressText": "14, Anna Salai, Saidapet, Chennai",
    "lat": 13.0213,
    "lng": 80.2231
  },
  "createdAt": "Timestamp"
}
```

### 4.4 `service_bookings/{bookingId}`
```json
{
  "bookingId": "SRV-20261218-009",
  "userId": "uid_123",
  "customerName": "Arun Kumar",
  "phone": "+919876543210",
  "serviceType": "RO Filter Replacement", // "Installation" | "RO Filter Replacement" | "Annual Maintenance" | "Repair"
  "productName": "Califnco AquaPure 12L",
  "preferredDate": "2026-12-20",
  "preferredSlot": "10:00 AM - 1:00 PM",
  "addressText": "14, Anna Salai, Saidapet, Chennai",
  "issueNotes": "Low water flow from RO tap",
  "status": "Requested",          // "Requested" | "Technician Assigned" | "Completed"
  "assignedTechnician": "",
  "createdAt": "Timestamp"
}
```

---

## 5. Step-by-Step Build Plan (72-Hour Execution Roadmap)

### Phase 1: Foundation & Accounts Setup (Hours 0–6)
1. **Create Free Accounts & Keys:**
   - **Firebase Project** (Spark Plan): Enable Email/Password Auth, Cloud Firestore, Cloud Messaging (FCM), download `google-services.json` (Android) + Service Account JSON (for Vercel Admin API).
   - **Cloudinary**: Free account -> grab `cloud_name`, `upload_preset` (unsigned or API key/secret).
   - **Razorpay**: Sign up -> switch to **Test Mode** -> generate `rzp_test_...` Key ID.
   - **Geoapify** (optional for forward address search) + OpenStreetMap tiles (no key needed).
   - **EmailJS**: Connect Gmail -> create Order Confirmation template -> get `service_id`, `template_id`, `public_key`.
   - **TextBee**: Install TextBee Android app on test phone -> register device -> get `apiKey` & `deviceId`.
   - **Meta Developer / Instagram Business Account**: Link Instagram Professional account to a Facebook Page -> generate Page/IG User ID & Long-Lived Access Token.
   - **Groq / Google AI Studio (Gemini)** + **Hugging Face** free API tokens.

2. **Prepare 55+ Realistic Product Catalog:**
   - Build `scripts/products_55.json` covering:
     - 12 Water Purifiers (RO+UV, Copper, Alkaline, Commercial 50LPH)
     - 10 Water Dispensers (Hot & Cold, Table-top, Bottom-loading)
     - 10 Booster & RO Pumps (75 GPD, 100 GPD, 300 GPD, Pressure switches)
     - 12 Filters & Membranes (Sediment, Pre-carbon, Post-carbon, RO Membrane, UF, Mineralizer)
     - 11 Spares & Accessories (TDS meter, Faucets, Solenoid Valves, RO Pipes, SMPS Adapters, Tanks)
   - Source/generate clean, realistic product images matching each product name -> upload to Cloudinary -> run `seed_firestore.mjs` + export CSV to Google Sheets for n8n.

---

### Phase 2: Admin Panel on Vercel (Hours 6–16)
Build `admin-panel/` first (or in parallel) so real-time sync and API routes are ready before testing the mobile app.
1. **Dashboard & Real-time Sync (`onSnapshot`):**
   - **Orders Page:** Real-time listener on `orders` ordered by `createdAt desc`. New mobile orders pop in **instantly without page refresh** (shows Order ID, Customer/Dealer badge, Items, Razorpay Payment ID, Map location link, Status dropdown).
   - **Dealer Approvals Page:** Real-time listener on `users` where `role == "Dealer"`. Admin clicks **Approve** or **Reject** -> updates `dealerStatus` immediately and triggers an FCM push + Email to the dealer.
   - **Service Desk Page:** Real-time listener on `service_bookings`. Admin assigns technician & updates status (`Requested` -> `Technician Assigned` -> `Completed`).
2. **Notification Dispatcher API Routes (`/api/notify/order` & `/api/notify/status`):**
   - Called automatically right after Razorpay success in the mobile app (and when admin updates order/dealer status):
     - Sends **FCM Push Notification** via `firebase-admin`.
     - Sends **Email** via EmailJS REST API (`https://api.emailjs.com/api/v1.0/email/send`).
     - Sends **SMS** via TextBee REST API (`https://api.textbee.dev/api/v1/gateway/devices/{DEVICE_ID}/send-sms`).
3. **Deploy to Vercel:**
   - Set all Firebase client/admin, EmailJS, and TextBee env vars in Vercel and verify live URL works cleanly.

---

### Phase 3: Android Mobile App (Hours 16–42)
Build `mobile-app/` with clean feature-based architecture:
1. **Auth & Role Routing:**
   - Sign Up / Login screen with role selector (`Customer` or `Dealer`).
   - If `Dealer` & `dealerStatus == "pending"`: show a clean "Account Pending Admin Approval" screen with a live Firestore listener that unlocks automatically the moment Admin clicks **Approve**!
   - If `Dealer` & `dealerStatus == "approved"`: show **Dealer Wholesale Portal** (wholesale prices + savings badge + `minBulkQty` controls + Bulk Order checkout).
2. **Catalog & UI Polish (+5 Bonus):**
   - 50+ items with category filter chips (`All`, `Purifiers`, `Dispensers`, `Pumps`, `Filters`, `Spares`), search bar, and smooth hero/staggered animations.
   - **Dark Mode toggle** persisted locally (`SharedPreferences` / `AsyncStorage`).
   - **Product Detail screen** with **interactive image lightbox / pinch-to-zoom** (`PhotoView` / gesture zoom), full specs, retail vs wholesale price display.
   - **Referral System** in Profile screen: unique code (`CALIF-XXXX`), share button, apply referral code on signup for ₹250 wallet discount.
3. **Maps & Address Picker:**
   - Interactive **OpenStreetMap** screen where the user pans/taps to place a delivery pin, searches via Geoapify/Nominatim, and saves the exact `addressText`, `lat`, `lng`.
4. **Razorpay Test Checkout & Sync:**
   - On Checkout -> open Razorpay Test Checkout (`rzp_test_...`).
   - On payment success -> write order document to Firestore `orders/{orderId}` (using custom readable ID like `ORD-...` so it's easy to spot side-by-side in Admin Panel and Firestore Console!) -> call Vercel `/api/notify/order` -> navigate to animated Order Success screen.
5. **Service Booking & Order History:**
   - Dedicated tab/screen for booking RO installation/filter change/repair into `service_bookings`.
   - Real-time Order History list showing live status updates from Admin.

---

### Phase 4: AI Automation + Bonus WhatsApp Status (Hours 42–56)
1. **Docker Setup (`automation/docker-compose.yml`):**
   - Spin up **n8n** (`n8nio/n8n`) and **WAHA** (`devlikeapro/waha`) locally.
2. **n8n Daily Workflow (`n8n-instagram-workflow.json`):**
   - **Node 1 — Schedule Trigger:** Cron set to run daily (e.g., `09:00 AM IST`).
   - **Node 2 — Google Sheets (Read):** Fetch rows where `status != "POSTED"`, limit to 1 item.
   - **Node 3 — Groq / Gemini API (HTTP Request):** Prompt to generate an engaging product caption, key purifier benefits, call-to-action, and 10–15 targeted hashtags.
   - **Node 4 — Hugging Face Inference API (HTTP Request):** Generate a clean studio/lifestyle promotional product image (`FLUX.1-schnell` or `SDXL` — if unavailable/rate-limited on free tier, fallback to Pollinations.ai or Gemini image gen and document in `automation/README.md`).
   - **Node 5 — Cloudinary Upload (HTTP Request):** Upload the generated binary image to Cloudinary to obtain a public `https://` `secure_url`.
   - **Node 6 — Meta Graph API (2 HTTP Requests):**
     1. `POST /{ig-user-id}/media` with `image_url` + `caption` -> returns `creation_id`.
     2. Wait 10–15s -> `POST /{ig-user-id}/media_publish` with `creation_id` -> publishes live to Instagram.
   - **Node 7 — Bonus WAHA WhatsApp Status (HTTP Request):**
     - `POST http://waha:3000/api/{session}/status/image` using the secondary WhatsApp number, Cloudinary image URL, and generated caption.
   - **Node 8 — Google Sheets (Update):** Mark row `status = "POSTED"`, save `posted_at` and `ig_post_id`.

---

### Phase 5: Testing, Rehearsal & Screen Recording (Hours 56–72)

#### 5.1 Mandatory Screen Recording Shot-List (Target ~2:40, Max 3:00)
> **Rule:** Live only — **do not cut or speed up the sync segment**. Arrange your desktop with **Phone Mirror (scrcpy/Emulator)**, **Live Vercel Admin Panel**, and **Firebase Firestore Console** visible side by side.

| Time | Segment | Exact Action to Show |
| :--- | :--- | :--- |
| `0:00 – 0:15` | **Overview** | Show Phone screen, Vercel Admin Panel, and Firestore Console side by side. |
| `0:15 – 0:40` | **Customer + UI** | Customer login -> scroll 50+ catalog -> toggle Dark Mode -> open a product -> demonstrate image zoom/lightbox. |
| `0:40 – 1:00` | **Maps / Address** | Add product to cart -> open Map address picker -> select pin on OpenStreetMap -> confirm address. |
| `1:00 – 1:20` | **Razorpay Payment** | Checkout -> pay with Razorpay Test Card -> show Payment Success screen with Order ID. |
| `1:20 – 1:45` | **Live Sync (Hold ~5s/view)** | **No cuts!** Point to the new Order ID appearing automatically in the Vercel Admin Panel without refreshing, then click/show the exact same Order ID document in Firestore Console. |
| `1:45 – 2:00` | **Notifications** | Show the FCM Push notification on the phone, the EmailJS confirmation email, and the TextBee SMS alert that just arrived. |
| `2:00 – 2:30` | **Dealer Flow** | In Admin Panel, approve a pending Dealer -> switch to phone, log in as that Dealer -> show lower wholesale prices -> place a bulk order -> show Dealer Order History. |
| `2:30 – 2:55` | **AI Automation (+Bonus)** | Show n8n workflow with Schedule Trigger & past scheduled execution log -> open Instagram showing the AI-generated product image + AI caption/hashtags *(and briefly show WhatsApp Status if WAHA bonus is active)*. |

#### 5.2 Final Submission Checklist
- [ ] Android APK built & tested on a real Android device (for FCM + TextBee + smooth recording).
- [ ] Admin Panel deployed live on **Vercel** with zero console/runtime errors.
- [ ] Firestore Rules configured cleanly (authenticated users read products, users read/write own orders, Admin updates any order/dealer).
- [ ] All GitHub repos / APK / Google Drive screen recording links set to **"Anyone with the link can view"**.
- [ ] Submit via official Round 1 Submission Form within the 72-hour deadline.
