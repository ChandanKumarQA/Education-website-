import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const apiBase = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:4000/api/v1');

class ApiClient {
  final _storage = const FlutterSecureStorage();
  late final Dio dio = Dio(BaseOptions(baseUrl: apiBase, connectTimeout: const Duration(seconds: 10)))
    ..interceptors.add(InterceptorsWrapper(
      onRequest: (o, h) async {
        final t = await _storage.read(key: 'access');
        if (t != null) o.headers['Authorization'] = 'Bearer $t';
        h.next(o);
      },
      onError: (e, h) async {
        if (e.response?.statusCode == 401 && await _refresh()) {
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
    } catch (_) { return false; }
  }

  Future<void> saveTokens(String a, String r) async {
    await _storage.write(key: 'access', value: a);
    await _storage.write(key: 'refresh', value: r);
  }

  Future<bool> hasSession() async => (await _storage.read(key: 'refresh')) != null;
  Future<void> clear() => _storage.deleteAll();
}
