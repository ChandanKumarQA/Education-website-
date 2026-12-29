# PrepArena — Competitive Exam Preparation Platform

Full-stack monorepo supporting **SSC, Railways, Banking, UPSC, State PSC, Police, Teaching, Defence, PSU, and Technical** exam preparation across:
- **`backend/`** — NestJS REST API + PostgreSQL 16 (with built-in `.env` loader & OpenAPI docs at `/api/v1/docs`)
- **`website/`** — Next.js 14 + React 18 + TypeScript + Tailwind CSS (Student Portal + PrepArena Pass + Live Exam Engine + Admin Console)
- **`mobile/`** — Flutter app (Android + iOS; requires Flutter SDK & store billing setup for StoreKit 2 / Google Play Billing)
- **`docs/`** — Architecture, database design, API docs, deployment, milestones, and admin manual

## Honest Verification Status
See [docs/milestones.md](docs/milestones.md) for the exact breakdown of what is built, unit-tested, build-verified, pending live PostgreSQL end-to-end execution, or pending external credentials (Razorpay, Apple IAP, Google Play, OAuth, S3/R2, LiveKit, FCM, MSG91, SES, Redis, Flutter SDK).

> **Zero fake payments:** The PrepArena Pass checkout (`/pass`) enforces server-side pricing, coupon validation, HMAC signature verification, and raw-body webhooks. When `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are missing, checkout returns HTTP `503` instead of simulating payment success.

## Quick Start (macOS with Homebrew PostgreSQL 16 — No Docker Required)

### 1. Start PostgreSQL 16 & create database
```bash
brew services start postgresql@16
psql postgres -c "CREATE USER lms WITH PASSWORD 'lms';"
psql postgres -c "CREATE DATABASE lms OWNER lms;"
```

### 2. Backend API (Terminal 1)
`.env` is loaded automatically by `backend/src/common/env.ts`.
```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run seed
npm test
npm run build
npm run start:dev
```
- API base URL: `http://localhost:4000/api/v1`
- OpenAPI spec: `http://localhost:4000/api/v1/openapi.json`
- Interactive API docs: `http://localhost:4000/api/v1/docs`
- Health check: `http://localhost:4000/api/v1/health`
- Integration credential status: `http://localhost:4000/api/v1/system/integrations`

### 3. Website & Admin Panel (Terminal 2)
```bash
cd website
npm install
npm run dev
```
- Student Home Dashboard: `http://localhost:3000/`
- PrepArena Pass & Plans: `http://localhost:3000/pass`
- Practice Bank / Quizzes / PYP / Notes / Books / Current Affairs / Rank Predictor / Doubts / Refer / Activate / Selections / Teacher Training
- Admin Console: `http://localhost:3000/dashboard/admin/overview`

### Default Seeded Accounts (Development Only)
- **Admin:** `admin@preparena.in` / `Admin@123` (legacy `admin@lms.test` / `Admin@123` also works)
- **Teacher:** `teacher@preparena.in` / `Teacher@123`
- **Student:** `student@preparena.in` / `Student@123`
- **Sample Coupon:** `SAVE10` (10% off, max ₹50, on Pass orders ≥ ₹100)

## Environment Variables
See [backend/.env.example](backend/.env.example) for all configuration keys (PostgreSQL, JWT, Razorpay, GST, Apple IAP, Google Play, Google/Apple OAuth, S3/R2, LiveKit, FCM, MSG91, SES/SMTP, Redis, referral rewards, daily quotas).

## Key Tests & Build Commands
```bash
cd backend && npm test && npm run build
cd website && npx tsc --noEmit && npm run build
```
