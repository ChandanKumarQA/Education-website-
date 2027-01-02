import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const apiBase = String.fromEnvironment('API_URL', defaultValue: 'https://preparena-api-wt58.onrender.com/api/v1');

String formatApiError(Object error, {String fallback = 'Request failed'}) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map && data['message'] != null) {
      final msg = data['message'];
      if (msg is List && msg.isNotEmpty) return msg.join(', ');
      return msg.toString();
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.connectionError) {
      return 'Cannot reach server ($apiBase). Check internet connection (Render cold start can take ~30s) or override with --dart-define=API_URL=<URL>.';
    }
    if (error.response?.statusCode != null) {
      return 'Server error (${error.response!.statusCode})';
    }
    return error.message ?? fallback;
  }
  return fallback;
}

class ApiClient {
  static const Duration sessionMaxAge = Duration(hours: 24);
  static const String _expiryKey = 'session_expires_at';
  static const String _roleKey = 'user_role';

  final _storage = const FlutterSecureStorage();
  VoidCallback? onSessionExpired;
  Future<bool>? _refreshInFlight;

  late final Dio dio = Dio(BaseOptions(baseUrl: apiBase, connectTimeout: const Duration(seconds: 30), receiveTimeout: const Duration(seconds: 30)))
    ..interceptors.add(InterceptorsWrapper(
      onRequest: (o, h) async {
        final isAuthRoute = o.path.startsWith('/auth/');
        if (!isAuthRoute && await isSessionExpired()) {
          await _handleExpired();
          return h.reject(
            DioException(
              requestOptions: o,
              response: Response(
                requestOptions: o,
                statusCode: 401,
                data: {'message': 'Session expired after 24 hours. Please log in again.'},
              ),
              type: DioExceptionType.badResponse,
            ),
          );
        }
        final t = await _storage.read(key: 'access');
        if (t != null) o.headers['Authorization'] = 'Bearer $t';
        h.next(o);
      },
      onError: (e, h) async {
        if (e.response?.statusCode == 401 &&
            !e.requestOptions.path.startsWith('/auth/') &&
            await _refresh()) {
          final r = await dio.fetch(e.requestOptions);
          return h.resolve(r);
        }
        h.next(e);
      },
    ));

  Future<void> _handleExpired() async {
    final hadToken = (await _storage.read(key: 'refresh')) != null || (await _storage.read(key: 'access')) != null;
    await clear();
    if (hadToken) onSessionExpired?.call();
  }

  Future<bool> _refresh() {
    final active = _refreshInFlight;
    if (active != null) return active;
    final future = _performRefresh();
    _refreshInFlight = future;
    future.whenComplete(() => _refreshInFlight = null);
    return future;
  }

  Future<bool> _performRefresh() async {
    if (await isSessionExpired()) {
      await _handleExpired();
      return false;
    }
    final rt = await _storage.read(key: 'refresh');
    if (rt == null) return false;
    try {
      final r = await Dio(BaseOptions(baseUrl: apiBase)).post('/auth/refresh', data: {'refreshToken': rt});
      await saveTokens(
        r.data['accessToken'],
        r.data['refreshToken'],
        sessionExpiresAt: r.data['sessionExpiresAt']?.toString(),
      );
      return true;
    } on DioException catch (e) {
      final code = e.response?.statusCode;
      if (code == 401 || code == 403) {
        await _handleExpired();
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<void> saveTokens(String a, String r, {String? sessionExpiresAt, String? role}) async {
    final parsed = sessionExpiresAt != null ? DateTime.tryParse(sessionExpiresAt)?.toUtc() : null;
    final expiry = parsed ?? DateTime.now().toUtc().add(sessionMaxAge);
    await _storage.write(key: 'access', value: a);
    await _storage.write(key: 'refresh', value: r);
    await _storage.write(key: _expiryKey, value: expiry.toIso8601String());
    if (role != null && role.trim().isNotEmpty) {
      await _storage.write(key: _roleKey, value: role.trim().toLowerCase());
    }
  }

  Future<String?> getCachedUserRole() => _storage.read(key: _roleKey);

  Future<void> setCachedUserRole(String role) =>
      _storage.write(key: _roleKey, value: role.trim().toLowerCase());

  Future<DateTime?> getSessionExpiry() async {
    final raw = await _storage.read(key: _expiryKey);
    if (raw == null || raw.isEmpty) return null;
    return DateTime.tryParse(raw)?.toUtc();
  }

  Future<bool> isSessionExpired() async {
    final rt = await _storage.read(key: 'refresh');
    if (rt == null) return false;
    final expiry = await getSessionExpiry();
    if (expiry == null) {
      // Backfill 24h cap for pre-existing app sessions created before this update
      final capped = DateTime.now().toUtc().add(sessionMaxAge);
      await _storage.write(key: _expiryKey, value: capped.toIso8601String());
      return false;
    }
    return !DateTime.now().toUtc().isBefore(expiry);
  }

  Future<bool> hasSession() async {
    final rt = await _storage.read(key: 'refresh');
    if (rt == null) return false;
    if (await isSessionExpired()) {
      await clear();
      return false;
    }
    return true;
  }

  static const String _selectionKey = 'has_exam_selection';

  Future<bool?> getCachedExamSelection() async {
    final v = await _storage.read(key: _selectionKey);
    if (v == 'true') return true;
    if (v == 'false') return false;
    return null;
  }

  Future<void> setCachedExamSelection(bool value) =>
      _storage.write(key: _selectionKey, value: value ? 'true' : 'false');

  Future<void> clear() => _storage.deleteAll();
}
