# Education LMS
Monorepo: `backend` (NestJS+Postgres), `website` (Next.js), `mobile` (Flutter), `docs`.

## Status (honest)
See `docs/milestones.md` for the exact built / verified / not-done table. Backend and website build and the core flows were verified against real PostgreSQL; the Flutter app and third-party integrations (Razorpay, LiveKit, FCM, MSG91) need your keys/SDK and device testing. Not production-ready until the 'NOT done' list is closed.

## Run backend
```
docker compose up -d db redis
cd backend && cp .env.example .env && npm install
npm run migrate && npm run start:dev
npm test
```
Create the first admin: register via API, then `UPDATE users SET role='admin' WHERE email='you@example.com';`
