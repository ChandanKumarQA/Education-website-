# API (base `/api/v1`) — Bearer JWT unless public

**Public:** POST /auth/register, /auth/login, /auth/refresh, /auth/otp/request, /auth/otp/verify · GET /courses, /courses/:id, /banners · POST /payments/webhook (HMAC-signed)

**Student:** GET /me, PATCH /me, PUT /me/fcm-token, GET /me/payments, /me/batches, /me/analytics · GET /courses/mine, /courses/:id/content, /courses/:id/tests · GET /lectures/:id/playback (signed URL + resume) · PUT /lectures/:id/progress · GET /live/upcoming · POST /live/:id/join · POST /payments/orders, /payments/verify · POST /tests/:id/start, /tests/attempts/:id/submit · GET /tests/attempts/:id/review, /tests/:id/leaderboard · GET /notifications, POST /notifications/read · POST /support

**Teacher (own batches/courses only):** GET /teacher/courses, /teacher/batches, /teacher/live-classes, /teacher/live-classes/:id/attendance, /teacher/batches/:id/results · POST /teacher/lectures (needs admin approval), /teacher/live-classes, /teacher/live-classes/:id/mic, /teacher/test-series, /teacher/tests, /teacher/questions, /teacher/tests/:id/publish

**Admin:** GET /admin/stats, /admin/users, /admin/courses, /admin/batches, /admin/coupons, /admin/orders, /admin/settings, /admin/lectures/pending, /admin/reports/revenue(.csv), /admin/reports/students · POST /admin/teachers, categories, subjects, chapters, topics, batches, batches/:id/students, enrollments, coupons, lectures/:id/status, orders/:id/refund-status, notifications, announcements, banners, settings · PATCH /admin/courses/:id, /admin/users/:id/active, /admin/batches/:id/teacher · DELETE /admin/batches/:id/students/:sid, /admin/enrollments/:uid/:cid · POST /courses
