# AquaPure Daily AI Instagram Automation — Runbook

> **Workflows:** [`automation/workflows/daily-instagram-product.json`](../automation/workflows/daily-instagram-product.json) & [`automation/workflows/notification-retry.json`](../automation/workflows/notification-retry.json)  
> **Compose Stack:** [`automation/docker-compose.yml`](../automation/docker-compose.yml)

---

## 1. Security & Zero-Cost Substitutions
- **Patched Local `n8n` Container (`n8nio/n8n:3.6.8`):** Upgraded from `1.80.3` (which fell inside the vulnerable range for `CVE-2025-68613`) to the current patched stable `3.6.8` tag, bound strictly to localhost (`127.0.0.1:5678:5678`) with persistent `n8n_data` volume, `N8N_ENCRYPTION_KEY`, and `TZ=Asia/Kolkata`.
  - *Operational Disclosure:* Because `n8n` runs locally via Docker, the host machine must stay powered on, awake, and connected at `09:00 IST` for scheduled execution.
- **AI Caption + 3–5 Hashtags (`Groq`, fallback `Gemini`):** Free-tier JSON completion using only supplied Firestore product specs (`caption-system.txt`), validated against unverified discounts, health/medical claims, duplicates, and **3–5 relevant hashtags** (`Instagram Dec 2025 hashtag limit`).
- **AI Image Generation (`Cloudflare Workers AI — @cf/black-forest-labs/flux-1-schnell`):**
  - *Why HF Inference was replaced:* Hugging Face's hosted inference providers now require purchased credits for free users. Cloudflare Workers AI provides 10,000 free neurons/day, keeping daily generation at **₹0**.
  - Binary output is validated for JPEG/PNG magic bytes and size bounds (`10 KB – 8 MB`) before Cloudinary upload.
- **Public Image Hosting (`Cloudinary`):** Upload-Post / Instagram publishing consumes a public HTTPS JPEG URL (`secure_url`, uploaded via unsigned preset `aquapure_automation_unsigned`).
- **Instagram Publishing (`Upload-Post` Free Tier — `https://api.upload-post.com/api/upload_photos`):**
  - *Why Upload-Post was used instead of Meta Developer Portal directly (Tool Flexibility rule):* `developers.facebook.com` requires creating a personal Facebook account before accessing Meta Developer Console. Upload-Post's free tier (**10 API uploads/month**, ₹0) connects directly to our Professional Instagram account (`@adarshaldkar_14` under profile `aquapure`) via **Instagram Login** with zero Facebook account required.

---

## 2. State Machine, Container Polling & Reconciliation

`marketingRuns/{YYYY-MM-DD-IST}` enforces single-run-per-day safety via lease tokens:
1. `POST /api/internal/marketing/claim`: Server derives today's `YYYY-MM-DD-IST` key, skips if `PUBLISHED` or `NEEDS_RECONCILIATION`, and grants a 5-minute `leaseToken` for the least-recently-posted `automationEnabled` product.
2. **Lease-Fenced Upload & Bounded Async Status Polling (`daily-instagram-product.json`):**
   - Verifies lease ownership (`PATCH` `HOSTED -> PUBLISHING`, failing on `409 STALE_LEASE` before sending any external publish request).
   - Submits `POST https://api.upload-post.com/api/upload_photos` (`platform[]=instagram`, `async_upload=true`) with the validated Cloudinary HTTPS JPEG URL and formatted caption+hashtags.
   - Polls `GET https://api.upload-post.com/api/uploadposts/status?request_id=...` (up to 8 × 10s checks):
     - `completed` (Instagram `success !== false`) → checkpoints `PUBLISHED` with returned `mediaId` (`container_id`) and live Instagram `permalink` (`url`).
     - `pending` / `queued` / `processing` / `in_progress` → waits 10s and rechecks (up to 8 attempts).
     - `failed` / timeout / ambiguous upload response → checkpoints `NEEDS_RECONCILIATION` (never double-publishes).
3. **Ambiguous Publish Safety:** If the publish call throws or times out, the error branch sets `NEEDS_RECONCILIATION` so subsequent runs do not create a duplicate feed post. On `PUBLISHED`, `products/{sku}.lastPostedAt` updates atomically.

---

## 3. Setup & Scheduled Execution Proof Steps
1. Start Docker Desktop, copy `automation/.env.example` to `automation/.env`, and fill all keys.
2. Run:
   ```powershell
   cd automation
   docker compose up -d
   ```
3. Open `http://127.0.0.1:5678`, import both `daily-instagram-product.json` and `notification-retry.json`.
4. **Publish/Activate** `daily-instagram-product.json`.
5. **Prove Genuine Scheduled Execution:** Temporarily set the `Schedule Trigger` cron to ~3–5 minutes in the future, wait for it to execute automatically **without clicking Execute Workflow**, verify the live Instagram feed post & execution history log, then restore the cron to `0 9 * * *` (`09:00 Asia/Kolkata`).

---

## 4. Optional Phase 7 Bonus — WhatsApp Status (`WAHA`)
- Isolated under Docker Compose profile `bonus` (`automation/docker-compose.yml` -> `devlikeapro/waha:latest` on `127.0.0.1:3001`) + workflow `automation/workflows/whatsapp-status.json`.
- **Policy Guard:** Never connect a primary personal WhatsApp account (unofficial automation carries account-restriction risk). Only start (`docker compose --profile bonus up -d`) if using a dedicated secondary number, QR-pairing it cleanly, and verifying an actual WhatsApp Status post before claiming bonus points.
