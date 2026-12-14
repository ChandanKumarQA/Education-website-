# Mobile setup (Android + iOS)
1. `flutter create . --org com.yourco.lms` (generates android/ios folders; keeps lib/).
2. Firebase: add `android/app/google-services.json`, `ios/Runner/GoogleService-Info.plist`; upload APNs key in Firebase console.
3. iOS: set bundle id, team, signing in Xcode; add Push Notifications + Background Modes capabilities; Associated Domains for universal links. Android: add intent-filter for app links.
4. Run: `flutter run --dart-define=API_URL=https://api.yourdomain.com/api/v1`
5. Release: `flutter build appbundle` / `flutter build ipa`.
6. Live room UI: add `livekit_client`, connect with the url+token from `POST /live/:id/join` in `features/live/live_screen.dart`.
7. iOS purchases: see docs/architecture.md (StoreKit). The Razorpay button in course detail must be hidden on iOS until you decide your App Store payment approach.
