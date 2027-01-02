import 'package:flutter/material.dart';
import '../../core/api_client.dart';

class OtpScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onDone;
  const OtpScreen({super.key, required this.api, required this.onDone});
  @override
  State<OtpScreen> createState() => _S();
}

class _S extends State<OtpScreen> {
  final m = TextEditingController(), o = TextEditingController();
  bool sent = false;
  bool busy = false;
  String? err;

  @override
  void dispose() {
    m.dispose();
    o.dispose();
    super.dispose();
  }

  Future<void> req() async {
    setState(() {
      busy = true;
      err = null;
    });
    try {
      await widget.api.dio.post('/auth/otp/request', data: {'mobile': m.text.trim()});
      setState(() => sent = true);
    } catch (ex) {
      setState(() => err = formatApiError(ex, fallback: 'Could not send OTP'));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> verify() async {
    setState(() {
      busy = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.post('/auth/otp/verify', data: {'mobile': m.text.trim(), 'code': o.text.trim()});
      await widget.api.saveTokens(
        r.data['accessToken'],
        r.data['refreshToken'],
        sessionExpiresAt: r.data['sessionExpiresAt']?.toString(),
        role: r.data['user'] is Map ? r.data['user']['role']?.toString() : null,
      );
      widget.onDone();
    } catch (ex) {
      setState(() => err = formatApiError(ex, fallback: 'Invalid OTP'));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(title: const Text('Login with OTP'), backgroundColor: Colors.white, elevation: 0),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(22),
                  child: Image.asset('assets/icon/app_icon.png', width: 88, height: 88),
                ),
                const SizedBox(height: 10),
                const Text(
                  'EngineersGuru',
                  style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Quick mobile OTP verification',
                  style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 22),
                TextField(
                  controller: m,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Mobile number', prefixIcon: Icon(Icons.phone_android_outlined)),
                ),
                if (sent) ...[
                  const SizedBox(height: 12),
                  TextField(
                    controller: o,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: '6-digit OTP', prefixIcon: Icon(Icons.pin_outlined)),
                  ),
                ],
                if (err != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(err!, textAlign: TextAlign.center, style: TextStyle(color: Theme.of(c).colorScheme.error, fontSize: 12.5)),
                  ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: busy ? null : (sent ? verify : req),
                    child: busy
                        ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : Text(sent ? 'Verify OTP' : 'Send OTP'),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}
