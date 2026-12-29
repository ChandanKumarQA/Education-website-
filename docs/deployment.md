# PrepArena Deployment Guide (24×7 Permanent Cloud Hosting)

## Recommended Zero-Config Free/Low-Cost Stack
- **PostgreSQL 16 + NestJS Backend API:** Render (1-click via [render.yaml](../render.yaml))
  - *Alternative:* Neon/Supabase Postgres + Railway / Fly.io
- **Website & Admin Panel (`website/`):** Vercel (Next.js 14)
- **Android APK (`mobile/`):** Release build pointed at your live Render HTTPS API URL

---

## Step 1: Deploy Backend + PostgreSQL 16 on Render (2 minutes)
1. Go to https://dashboard.render.com → **New + → Blueprint**.
2. Connect GitHub repo: `https://github.com/ChandanKumarQA/Education-website-`
3. Render automatically detects [render.yaml](../render.yaml) and provisions:
   - `preparena-db` (PostgreSQL 16)
   - `preparena-api` (NestJS REST API; auto-runs `migrate.js`, `seed.js`, and starts `main.js`)
4. Copy your live backend URL (example: `https://preparena-api.onrender.com`).
5. Verify:
   - `https://<your-backend>.onrender.com/api/v1/health` → `{"status":"ok","database":"connected"}`
   - `https://<your-backend>.onrender.com/api/v1/docs` → OpenAPI docs

> Note: Render Free tier sleeps after 15 minutes idle (first request takes ~30–50s to wake up). Upgrade to Starter ($7/mo) for instant always-on demos. Also rotate the seeded dev passwords (`Admin@123`, `Teacher@123`, `Student@123`) before real public launch.

---

## Step 2: Deploy Website & Admin Panel on Vercel (2 minutes)
1. Go to https://vercel.com/new and import `ChandanKumarQA/Education-website-`.
2. Set **Root Directory:** `website`
3. Add **Environment Variable:**
   - `NEXT_PUBLIC_API_URL` = `https://<your-backend>.onrender.com/api/v1`
4. Click **Deploy**.
   - Student Home: `https://<your-app>.vercel.app/`
   - PrepArena Pass: `https://<your-app>.vercel.app/pass`
   - Admin Console: `https://<your-app>.vercel.app/dashboard/admin/overview`
   - *(Render CORS already allows `*.vercel.app` origins automatically via `ALLOW_VERCEL_ORIGINS=true`.)*

---

## Step 3: Build Shareable Android APK (Works Anywhere in the World)
```bash
cd /Users/chandankumar/Education-website/mobile
flutter build apk --release --dart-define=API_URL=https://<your-backend>.onrender.com/api/v1
```
Share this file with any remote customer (WhatsApp / Google Drive):
`mobile/build/app/outputs/flutter-apk/app-release.apk`

Demo logins on both Web & Mobile:
- Student: `student@preparena.in` / `Student@123`
- Teacher: `teacher@preparena.in` / `Teacher@123`
- Admin: `admin@preparena.in` / `Admin@123`
- Sample Coupon: `SAVE10`

---

## Step 4: Optional Live External Credentials
Set these in Render **Environment** tab as you enable live services:
- **Payments:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (webhook URL: `https://<your-backend>.onrender.com/api/v1/pass/webhooks/razorpay`)
- **Cloud Video:** `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN` (or `MUX_TOKEN_ID`/`MUX_TOKEN_SECRET`, or `S3_BUCKET`/`S3_REGION`/`S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY`)
- **Push / OTP / Email / OAuth:** `FCM_SERVICE_ACCOUNT_JSON`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `SES_FROM_EMAIL`, `SMTP_HOST`, `GOOGLE_CLIENT_ID`, `APPLE_CLIENT_ID`
