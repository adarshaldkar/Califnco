# Califnco — Phase 0 Setup & Integration Readiness Ledger

> **Updated:** 18 December 2026 (IST)  
> **Scope:** Actual observed local toolchain status on this Windows machine + external provider verification tracker (`Phase 0: H0–H4`).  
> **Rule:** Only mark an item `Verified` after an actual end-to-end operation succeeds (never from key presence alone, per [`docs/phase-plan-audit.md`](./phase-plan-audit.md)).

---

## 1. Observed Local Toolchain Status

| Tool / Component | Observed Status | Details / Version | Action Needed |
| :--- | :---: | :--- | :--- |
| **Git** | Ready | `2.56.0.windows.2` | None |
| **Node.js / npm** | Ready | `Node v24.3.0`, `npm 11.4.2` | None |
| **Java (JDK)** | Ready | `Java 21.0.12 LTS` | Ready for Android Gradle & Firebase Emulators |
| **Flutter / Dart** | Ready | `Flutter 3.41.9` (`stable`), `Dart 3.11.5` at `C:\flutter_windows_3.41.9-stable\flutter` | None |
| **Android SDK & Emulator** | Ready (Build Tested) | SDK at `C:\Users\shrut\AppData\Local\Android\Sdk` (`36.0.0`, Platform `34` installed & licensed, Kotlin `2.4.21`); `app-release.apk` (`55.5 MB`) built cleanly | Connect physical Android phone via USB for device install & FCM test |
| **Physical Android Phone** | Pending | `adb devices` showed 0 devices attached | Connect physical Android phone via USB (USB Debugging ON) for FCM, TextBee & Razorpay release smoke |
| **FlutterFire CLI** | Missing | `flutterfire` command not found | Run `dart pub global activate flutterfire_cli` (and ensure `%LOCALAPPDATA%\Pub\Cache\bin` is in `PATH`) |
| **Docker / Compose** | Installed (Stopped) | `Docker 28.5.1`, `Compose v2.40.3` | Start **Docker Desktop** so the Linux engine pipe (`dockerDesktopLinuxEngine`) is running |
| **Firebase CLI** | Ready (Logged in) | `14.19.1` (authenticated as `studywithmeadarsh@gmail.com`) | Create/select dedicated Spark demo project |
| **Vercel CLI** | Ready (Logged in) | `69.5.1` (`adarshaldkar`) | Ready to deploy `admin/` |
| **scrcpy** | Not Installed | Not on `PATH` | Optional for Phase 8: install `scrcpy` (or use Android Studio Device Mirroring) to display physical Android beside Admin & Firestore |

---

## 2. Immediate Local Fix Commands (Windows PowerShell)

1. **Install Android `cmdline-tools` & accept licenses:**
   - Open **Android Studio → Settings → Languages & Frameworks → Android SDK → SDK Tools** → check **Android SDK Command-line Tools (latest)** → Apply.
   - Then run:
     ```powershell
     flutter doctor --android-licenses
     flutter doctor -v
     ```
2. **Install FlutterFire CLI & add Android `platform-tools` to user PATH (if desired):**
   ```powershell
   dart pub global activate flutterfire_cli
   ```
3. **Start Docker Desktop** from the Start menu and verify:
   ```powershell
   docker info --format '{{.ServerVersion}}'
   ```
4. **Authenticate Vercel CLI:**
   ```powershell
   vercel login
   ```
5. **Connect Physical Android Device** (with Developer Options → USB Debugging enabled) and verify:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
   ```

---

## 3. Phase 0 External Provider Blocker Register

> Track every ₹0 external integration with real operational proof (`P0-02`). Do **not** upgrade to paid plans or fake results.

| Provider / Task | Owner | Prerequisite | Required Real Proof | Status | Permitted ₹0 Fallback | Next Action |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **Firebase (Spark)** | Dev | Dedicated demo project (`spark-d2dc0`) | Auth email/password enabled, Firestore DB created, FCM enabled, `google-services.json` + Admin Service Account verified | `verified` | None (mandatory) | Auth + Firestore live, rules & indexes deployed (`firebase deploy` exit `0`), admin + 55 products + `wholesalePrices` seeded, `google-services` Gradle plugin wired |
| **Vercel (Hobby)** | Dev | Logged-in CLI (`adarshaldkar`) | Deploy minimal `admin/` preview URL with env vars working | `verified` | None (mandatory) | Deployed live production [`https://aquapure-admin-nine.vercel.app`](https://aquapure-admin-nine.vercel.app) with 20 runtime config/secret vars (`PUBLIC_STATUS: 200` on `/login`) |
| **Razorpay (Test Mode)** | Dev | Test account (`rzp_test_*`) | Create test order via API **and** complete 1 test card capture in Phase 1 vertical slice | `partial` | Report account blocker truthfully if KYC blocks keys | Live server order creation verified (`order_UDXIg4reXZ1n6i`, `status: created`); Android test-card capture pending live deploy |
| **Cloudinary** | Dev | Free account (`dbcgomz4l`) | Signed upload returns working public `https://` JPEG URL | `verified` | ImgBB (if Cloudinary unavailable) | 55/55 catalog studio images uploaded & verified HTTP 200; still need unsigned preset `aquapure_automation_unsigned` for n8n |
| **Instagram Publishing (`Upload-Post`)** | Dev | Professional IG (`@adarshaldkar_14`) via `aquapure` profile | Connect IG without Facebook & publish **1 real scheduled post** | `partial` | Zero-Facebook Instagram Login wrapper (`10` free calls/mo) | Verified `GET /api/uploadposts/users` HTTP `200` (`aquapure` connected to `@adarshaldkar_14`); live scheduled post pending `n8n` run |
| **Cloudflare Workers AI** | Dev | Free Cloudflare account (10k neurons/day) | Run **1 actual `FLUX.1 schnell` inference** & inspect neuron usage + JPEG output | `partial` | — | Generated 55 catalog images from prior IP `120.56.217.172`; current IP `117.196.144.162` returns `401` due to token IP filter — remove IP filter on Cloudflare dashboard |
| **Groq / Gemini (Captions)** | Dev | Free API key | Return valid JSON (`caption`, `hashtags`, `imagePrompt`, `altText`) | `verified` | Switch between Groq and Gemini | Verified `openai/gpt-oss-120b` structured JSON completion |
| **FCM (Physical Android)** | Dev | Android device + Google Play Services | Physical device registers token & receives 1 push sent via `firebase-admin` | `not-started` | None (mandatory for Android) | Build APK (`cmdline-tools` + `--android-licenses`) & test on physical Android |
| **EmailJS** | Dev | Free account (`service_xr63q7p`) + verified sender | 1 REST send arrives in test inbox | `verified` | Other verified free transactional email API (e.g., Resend/Brevo free) | Live server-side REST send returned `SENT` (`emailjs:AQP-SMOKE-001`) to `studywithmeadarsh@gmail.com` |
| **TextBee (SMS)** | Dev | Android phone + active SIM (`6b252f8dfe15937dc1df70ce`) | 1 REST SMS arrives on consented test number | `verified` | Disclose carrier/SIM limit truthfully if blocked | Live server-side REST send returned `SENT` (`providerMessageId: 6b253bf9fe15937dc1ec6524`) to `+917010664806` |
| **n8n Persistent Host** | Dev | Docker Desktop running (`28.5.1`) | Container up (`TZ=Asia/Kolkata`), persistent volume, 1 **near-future scheduled trigger** executes without manual click | `partial` | None (mandatory) | `aquapure-n8n` running at `127.0.0.1:5678`, all 3 workflows imported, `BfpkeCahXn0lyuvD` published; scheduled IG trigger awaits Cloudflare IP filter removal |
