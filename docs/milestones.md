# Status
| Area | State |
|---|---|
| Schema, auth (password + OTP), RBAC, rate limit, audit log | built, verified on PostgreSQL 16 |
| Courses/content tree, batches, enrollments, coupons, approvals, reports | built, partly verified (smoke flow) |
| Razorpay order/verify/webhook, refund status | built; signature logic unit-tested; **needs live Razorpay test keys to verify** |
| Exam engine + analytics | built, verified (server-side grading, no key leakage) |
| Signed video URLs, progress | built; verifier endpoint is the CDN/edge worker's job (Cloudflare Stream signing keys recommended) |
| Live classes: LiveKit tokens, mic control, attendance, reminders | built; **needs LiveKit project to verify**; Zoom/IVS adapters are stubs |
| FCM push | built; **needs Firebase service account** |
| Website: public pages, auth, dashboards (student/teacher/admin), checkout, exam | built, `next build` passes |
| Flutter app screens | written, **not compiled here (no Flutter SDK)** — run CI/`flutter analyze` |
| NOT done | file upload pipeline (use presigned S3/Cloudflare direct upload), PDF download endpoint, load tests, Android/iOS signing & store builds, physical device testing, StoreKit, deep links config, legal text, Redis caching/BullMQ (in-process scheduler used) |
