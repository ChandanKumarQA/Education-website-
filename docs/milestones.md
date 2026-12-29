# PrepArena Feature & Verification Checklist

Updated: 29 December 2026

| Area | Status | Verification |
| --- | --- | --- |
| Core infrastructure (`.env` loader, `GlobalExceptionFilter`, `CacheService`, OpenAPI `/api/v1/docs`, `/health`, `/system/integrations`) | Built | `backend` `tsc` passes |
| Migrations `001`–`007` (legacy LMS core) | Built | Existing schema preserved cleanly |
| Migrations `008` (`rbac`, `devices`, `sessions`, `plans`, `plan_versions`, `entitlements`, `pass_orders`, `invoices`, `wallet`, `activation_codes`, `exams`, `question_bank`, `question_versions`, `pyp_papers`, `practice_answers`, `topic_stats`) & `009` (`study_notes`, `books`, `current_affairs`, `job_notifications`, `bookmarks`, `doubts`, `referrals`, `predictor_configs`, `training_programs`, `selections`, `cms_pages`, `seo_meta`, `redirects`, `notification_campaigns`, `import_jobs`) | Built | SQL written idempotently; **needs live `npm run migrate` & `npm run seed` once PostgreSQL 16 is started** |
| Auth v2 (password policy, 5-fail lockout, refresh rotation reuse detection, device tracking/revoke, logout-all, forgot/reset password, 7-day deletion request, OTP 5/hr & 10/day limits) | Built | Policy & mobile validation unit-tested (`security-and-utils.spec.ts`); `tsc` passes; **needs live DB e2e run** |
| Google OAuth & Sign in with Apple | Interface ready | Returns `503` until `GOOGLE_CLIENT_ID` / `APPLE_CLIENT_ID` configured |
| RBAC (`roles`, `permissions`, `role_permissions`, `user_roles`, 60s cached `RbacService`) | Built | `tsc` passes |
| PrepArena Pass & Subscription Engine (`plans`, `plan_versions`, `benefits`, `entitlements`, coupon validation order, wallet 50% cap, GST, upgrade proration, sequential invoices, activation codes, maker-checker refunds) | Built | All pricing/coupon/proration rules unit-tested (`pricing.spec.ts`); `tsc` passes |
| Razorpay checkout verify & raw-body webhook HMAC | Built | Constant-time HMAC unit-tested (`grading.spec.ts`); **pending live `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`** |
| Apple StoreKit 2 & Google Play Billing verification | Interface ready | Returns `503` until store keys configured |
| Exam Engine v2 (no answer-key leak, deterministic `seededShuffle`, `clientSeq` auto-save, 10s network grace, idempotent submit, multi-type `gradeAdvanced`, LQ-004 rank/percentile tie-break, review/solutions, leaderboard) | Built | Multi-type grading, tie-break & seeded shuffle unit-tested (`grading.spec.ts`); website `/exam/[testId]` wired to live API + localStorage backup |
| Question Bank v2 (EN/HI, versioning, author-cannot-approve-own review, 5-report urgent flag, CSV bulk import) | Built | CSV parser & duplicate/error checks unit-tested (`security-and-utils.spec.ts`); admin UI wired |
| Practice Bank, Quizzes, Previous Year Papers, Study Notes, Books, Current Affairs, Job Updates, Bookmarks, Doubts, Refer & Earn, Rank Predictor, Teacher Training, Selections, CMS | Built | Rank predictor unit-tested (`security-and-utils.spec.ts`); all website pages wired to live APIs (zero mock arrays) |
| Admin Panel (`/dashboard/admin/*`) | Built | Live KPIs, Pass plans, refunds, question review, CSV import, integrations status wired to `/admin/v2/*` & `/admin/*`; `next build` check pending completion |
| Website (`Next.js 14` + PrepArena `#4338CA` / `#0F766E` light/dark theme, sidebar, global search, mobile bottom bar, `/`, `/pass`, `/account`, `/forgot-password`, `/reset-password`) | Built | `tsc --noEmit` passes; `next build` running |
| Flutter Mobile App (`mobile/`) | Existing baseline | **Not compiled here (Flutter SDK not installed on this machine)** — needs StoreKit 2, Play Billing, Sign in with Apple, CI `flutter analyze` & device testing |
| Pending Production / External Setup | Not done | Live PostgreSQL migration/seed/e2e run, Redis + BullMQ multi-instance workers, S3/R2 presigned file uploads, OCR/DRM VOD, LiveKit/IVS live verification, FCM/MSG91/SES credentials, load tests, legal copy review, App Store / Play Store signing & submission, visual review against reference screenshots (OQ-01) |
