# PrepArena Mobile Setup (Android + iOS — Flutter)

> **Status:** Flutter SDK is not installed on the current development machine, so Dart compilation, `flutter analyze`, and device testing must be run in an environment with Flutter 3.3+ installed.

## Setup Steps
1. Generate native `android/` and `ios/` folders (keeps existing `lib/`):
   ```bash
   flutter create . --org in.preparena.app
   ```
2. Configure Firebase Cloud Messaging (FCM):
   - Add `android/app/google-services.json` and `ios/Runner/GoogleService-Info.plist`.
   - Upload APNs auth key in Firebase Console.
3. Configure deep links / app links:
   - iOS: Associated Domains (`applinks:preparena.in`), Push Notifications + Background Modes, Sign in with Apple capability.
   - Android: `intent-filter` for `https://preparena.in/*` deep links and `FLAG_SECURE` on protected screens.
4. Run against your shared PrepArena backend:
   ```bash
   flutter run --dart-define=API_URL=http://localhost:4000/api/v1
   ```
5. Store Billing & App Store Compliance (Required before release):
   - **iOS (`StoreKit 2`)**: Digital subscriptions unlocked in-app **must** use Apple In-App Purchase (`POST /api/v1/pass/store/apple/verify`). Hide external Razorpay buttons, external purchase links, and prepaid activation code redemption (`ACT-005`, guideline 3.1.1). Offer Sign in with Apple alongside Google login (guideline 4.8).
   - **Android (`Google Play Billing`)**: Verify purchases server-side via `POST /api/v1/pass/store/google/verify` and acknowledge within 3 days. If enrolling in India User Choice Billing, follow Google Play's reporting and compliance rules.
6. Release builds:
   ```bash
   flutter analyze && flutter test
   flutter build appbundle --release
   flutter build ipa --release
   ```
7. Live Classroom: integrate `livekit_client` using URL + token returned by `POST /api/v1/live/:id/join`.
