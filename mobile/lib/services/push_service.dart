import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import '../core/api_client.dart';

/// Requires google-services.json (Android) and GoogleService-Info.plist + APNs key in Firebase (iOS).
class PushService {
  static Future<void> init(ApiClient api) async {
    try {
      await Firebase.initializeApp();
      final m = FirebaseMessaging.instance;
      await m.requestPermission();
      final t = await m.getToken();
      if (t != null) await api.dio.put('/me/fcm-token', data: {'token': t});
      m.onTokenRefresh.listen((t) => api.dio.put('/me/fcm-token', data: {'token': t}));
    } catch (_) { /* push optional until Firebase is configured */ }
  }
}
