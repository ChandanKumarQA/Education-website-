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
        appBar: AppBar(title: const Text('Create account')),
        body: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              TextField(controller: n, decoration: const InputDecoration(labelText: 'Full name')),
              const SizedBox(height: 12),
              TextField(
                controller: e,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                decoration: const InputDecoration(labelText: 'Email'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: p,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Password',
                  helperText: '8–64 chars, must include a letter and a digit',
                ),
              ),
              if (err != null)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(err!, style: TextStyle(color: Theme.of(c).colorScheme.error)),
                ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: busy ? null : go,
                child: Text(busy ? 'Creating account…' : 'Register'),
              ),
            ],
          ),
        ),
      );
}
