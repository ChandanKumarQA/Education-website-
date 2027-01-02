import 'package:flutter/material.dart';
import '../../core/api_client.dart';

class RegisterScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onDone;
  const RegisterScreen({super.key, required this.api, required this.onDone});
  @override
  State<RegisterScreen> createState() => _S();
}

class _S extends State<RegisterScreen> {
  final n = TextEditingController(), e = TextEditingController(), p = TextEditingController();
  String? err;
  bool busy = false;
  bool obscure = true;

  @override
  void dispose() {
    n.dispose();
    e.dispose();
    p.dispose();
    super.dispose();
  }

  Future<void> go() async {
    setState(() {
      busy = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.post('/auth/register', data: {
        'fullName': n.text.trim(),
        'email': e.text.trim(),
        'password': p.text,
      });
      await widget.api.saveTokens(
        r.data['accessToken'],
        r.data['refreshToken'],
        sessionExpiresAt: r.data['sessionExpiresAt']?.toString(),
        role: r.data['user'] is Map ? r.data['user']['role']?.toString() : null,
      );
      widget.onDone();
    } catch (ex) {
      setState(() => err = formatApiError(ex, fallback: 'Could not register'));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(title: const Text('Create account'), backgroundColor: Colors.white, elevation: 0),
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
                  'Create your free student account',
                  style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 22),
                TextField(controller: n, decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline))),
                const SizedBox(height: 12),
                TextField(
                  controller: e,
                  keyboardType: TextInputType.emailAddress,
                  autocorrect: false,
                  decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.email_outlined)),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: p,
                  obscureText: obscure,
                  decoration: InputDecoration(
                    labelText: 'Password',
                    prefixIcon: const Icon(Icons.lock_outline),
                    helperText: '8–64 chars, must include a letter and a digit',
                    suffixIcon: IconButton(
                      icon: Icon(obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                      onPressed: () => setState(() => obscure = !obscure),
                    ),
                  ),
                ),
                if (err != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(err!, textAlign: TextAlign.center, style: TextStyle(color: Theme.of(c).colorScheme.error, fontSize: 12.5)),
                  ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: busy ? null : go,
                    child: busy
                        ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Text('Register'),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}
