# PrepArena Admin User Manual

Access the Admin Console at `/dashboard/admin/overview` using an account with role `admin` or `super_admin` (development seed: `admin@preparena.in` / `Admin@123`).

## Key Workflows

### 1. Monitor KPIs & External Integrations
- **Dashboard (`/dashboard/admin/overview`)**: Live PostgreSQL counts for students, DAU/MAU, active Passes, revenue, exams, question bank size, tests conducted, open doubts, and pending refunds.
- **Integrations (`/dashboard/admin/integrations`)**: Shows which external services are `configured` vs `pending_credentials` and lists the exact environment variable names required in `backend/.env`.

### 2. Question Bank & Review Workflow
- Navigate to **Question Bank (`/dashboard/admin/question-bank`)**.
- **CSV Bulk Import**: Paste CSV rows with header `code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks` (up to 5,000 rows). Duplicate codes/stems and invalid rows are reported without failing valid rows; imported rows start as `draft`.
- **Approval Rules**: Click **Approve** or **Reject**. Authors cannot approve their own questions (unless `super_admin`). Rejections require a comment. Questions with 5+ student error reports are flagged urgent.

### 3. PrepArena Pass Plans, Coupons & Refunds
- **Pass Plans (`/dashboard/admin/plans`)**: Create/version plans via `/api/v1/admin/v2/plans`. Price changes create new `plan_versions` so existing orders remain immutable.
- **Coupons (`/dashboard/admin/coupons`)**: Manage codes, percentage/fixed discounts, max caps, minimum order value, first-purchase-only flags, and per-user limits.
- **Pass Refunds (`/dashboard/admin/pass-refunds`)**: Maker-checker queue. Support requests refunds; Admins click **Approve** (marks order refunded, revokes subscription & invalidates entitlements cache immediately) or **Reject**.
- **Activation Codes (`/dashboard/admin/activation-codes`)**: Web-only prepaid codes generated via `/api/v1/admin/v2/activation-codes` (stored SHA-256 hashed).

### 4. Selections & Content
- **Selections (`/dashboard/admin/selections`)**: Written student consent (`consentVerified: true`) is mandatory before a selection can be published.
- **Study Notes / Books / Current Affairs / Jobs / CMS**: All editable via `/api/v1/admin/v2/*` without code changes.

### 5. Admin Content Management System (CMS) & Cloud Video Studio
- **Test Series CMS (`/dashboard/admin/cms-test-series`)**: Create, edit, duplicate (deep-copies tests & questions), delete, schedule, publish/unpublish test series and tests. Add questions manually, attach from the Question Bank, import via CSV, preview full tests with answers, and view student attempts & average scores.
- **Course & Video Upload Studio (`/dashboard/admin/cms-videos`)**: Manage `Exam → Course → Subject → Section → Lecture → Video`. Upload MP4/WebM/MOV directly to cloud storage (Cloudflare Stream, Mux, or S3/R2 SigV4 presigned PUT) with live progress tracking, or attach external HTTPS MP4/HLS/YouTube/Vimeo URLs. Track video asset status (`pending`, `uploading`, `processing`, `ready`, `failed`, `published`, `unpublished`), configure free/premium access & download toggles, and publish directly to the Student Video Player (`/learn/[courseId]`).
- **Study Notes, Books & PDFs CMS (`/dashboard/admin/cms-library`)**: Full create, publish/unpublish, and soft-delete controls for notes, revision sheets, formula sheets, digital books, and PDF access/download permissions.

### 6. Security & Audit Logs
- **Audit Logs (`/dashboard/admin/audit-logs`)**: Immutable log of admin actions recording actor, entity, timestamp, and before/after JSON snapshots.
