import 'package:dio/dio.dart';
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
  final _storage = const FlutterSecureStorage();
  late final Dio dio = Dio(BaseOptions(baseUrl: apiBase, connectTimeout: const Duration(seconds: 30), receiveTimeout: const Duration(seconds: 30)))
    ..interceptors.add(InterceptorsWrapper(
      onRequest: (o, h) async {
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

  Future<bool> _refresh() async {
    final rt = await _storage.read(key: 'refresh');
    if (rt == null) return false;
    try {
      final r = await Dio(BaseOptions(baseUrl: apiBase)).post('/auth/refresh', data: {'refreshToken': rt});
      await saveTokens(r.data['accessToken'], r.data['refreshToken']);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> saveTokens(String a, String r) async {
    await _storage.write(key: 'access', value: a);
    await _storage.write(key: 'refresh', value: r);
  }

  Future<bool> hasSession() async => (await _storage.read(key: 'refresh')) != null;
  Future<void> clear() => _storage.deleteAll();
}
