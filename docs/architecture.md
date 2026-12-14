# Architecture

```mermaid
flowchart LR
  Web[Next.js website] --> API
  Mob[Flutter Android/iOS] --> API
  subgraph Backend
    API[NestJS REST /api/v1] --> PG[(PostgreSQL)]
    API --> RD[(Redis: cache + BullMQ jobs)]
  end
  API --> RZ[Razorpay]
  API --> FCM[Firebase Cloud Messaging]
  API --> LIVE[LiveKit / Zoom / AWS IVS adapter]
  API --> VID[Cloudflare Stream signed tokens]
  API --> S3[Object storage + CDN]
  RZ -- webhook --> API
```

- Stateless API behind a load balancer; scale horizontally. Postgres with pooled connections (pgBouncer when >2 API replicas).
- All secrets only in backend env. Clients receive short-lived JWT (15m) + rotating refresh token (30d, stored hashed).
- Answer keys never leave the server until an attempt is submitted. Grading in `modules/tests/grading.ts`.
- Payments: order created server-side; access granted only after HMAC verification (checkout) or verified webhook; idempotent.
- Registered users (1-5k) != concurrent users. Plan for ~5-10% concurrent (50-500); video load is offloaded to CDN/Stream, live classes to LiveKit/Zoom. **Capacity must be measured with k6 before launch; no figure is claimed here.**
- Live classes: `LiveProvider` interface (createRoom, joinToken, endRoom) with LiveKit/Zoom/IVS adapters (see Milestones).

## iOS payments
Apple rules for digital content differ by region and change often. Review Guideline 3.1 before submission; the safe default is StoreKit in-app purchase on iOS (map product -> course in backend, verify App Store Server API receipts) and Razorpay on Android/web. Confirm current rules with counsel/App Review.
