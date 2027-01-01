import 'package:flutter/material.dart';
import '../../core/api_client.dart';

class OtpScreen extends StatefulWidget {
  final ApiClient api; final VoidCallback onDone;
  const OtpScreen({super.key, required this.api, required this.onDone});
  @override State<OtpScreen> createState() => _S();
}
class _S extends State<OtpScreen> {
  final m = TextEditingController(), o = TextEditingController(); bool sent = false; String? err;
  Future<void> req() async { try { await widget.api.dio.post('/auth/otp/request', data: {'mobile': m.text.trim()}); setState(() { sent = true; err = null; }); } catch (_) { setState(() => err = 'Could not send OTP'); } }
  Future<void> verify() async {
    try { final r = await widget.api.dio.post('/auth/otp/verify', data: {'mobile': m.text.trim(), 'code': o.text.trim()});
      await widget.api.saveTokens(
        r.data['accessToken'],
        r.data['refreshToken'],
        sessionExpiresAt: r.data['sessionExpiresAt']?.toString(),
      ); widget.onDone(); } catch (_) { setState(() => err = 'Invalid OTP'); }
  }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Login with OTP')), body: Padding(padding: const EdgeInsets.all(24), child: Column(children: [
    TextField(controller: m, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile number')),
    if (sent) ...[const SizedBox(height: 12), TextField(controller: o, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'OTP'))],
    if (err != null) Text(err!, style: TextStyle(color: Theme.of(c).colorScheme.error)),
    const SizedBox(height: 16), FilledButton(onPressed: sent ? verify : req, child: Text(sent ? 'Verify' : 'Send OTP'))])));
}
