# Deployment
Local: `docker compose up -d db redis`, then in `backend/`: `cp .env.example .env && npm i && npm run migrate && npm run start:dev`.
Prod: RDS Postgres (automated backups, PITR), ElastiCache Redis, ECS/Fargate for API (Dockerfile provided), Vercel or ECS for website, S3+CloudFront for media. Set all env vars from `.env.example` in Secrets Manager. Point Razorpay webhook to `/api/v1/payments/webhook`.
Mobile: `flutter create .` inside `mobile/` once to generate android/ios platform folders (not generated here), add Firebase config files, then `flutter build appbundle` / `flutter build ipa`.
