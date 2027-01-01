import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../parity/web_parity_screens.dart';

class LoginScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onLoggedIn;
  const LoginScreen({super.key, required this.api, required this.onLoggedIn});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController(), _pw = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await widget.api.dio.post('/auth/login', data: {
        'email': _email.text.trim(),
        'password': _pw.text,
      });
      await widget.api.saveTokens(
        r.data['accessToken'],
        r.data['refreshToken'],
        sessionExpiresAt: r.data['sessionExpiresAt']?.toString(),
      );
      widget.onLoggedIn();
    } catch (ex) {
      setState(() => _error = formatApiError(ex, fallback: 'Invalid email or password'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext c) => Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text('Welcome back', style: Theme.of(c).textTheme.headlineMedium),
                const SizedBox(height: 24),
                TextField(
                  controller: _email,
                  decoration: const InputDecoration(labelText: 'Email'),
                  keyboardType: TextInputType.emailAddress,
                  autocorrect: false,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _pw,
                  decoration: const InputDecoration(labelText: 'Password'),
                  obscureText: true,
                ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(_error!, style: TextStyle(color: Theme.of(c).colorScheme.error)),
                  ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: Text(_busy ? 'Signing in…' : 'Sign in'),
                ),
                TextButton(
                  onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => ForgotResetPasswordScreen(api: widget.api))),
                  child: const Text('Forgot password?'),
                ),
              ],
            ),
          ),
        ),
      );
}
