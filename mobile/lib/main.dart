import 'package:flutter/material.dart';
import 'core/api_client.dart';
import 'core/theme.dart';
import 'core/async_list.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/courses/course_list_screen.dart';
import 'features/learn/my_courses_screen.dart';
import 'features/live/live_screen.dart';
import 'features/account/account_screens.dart';
import 'services/push_service.dart';

void main() => runApp(const LmsApp());

class LmsApp extends StatefulWidget {
  const LmsApp({super.key});
  @override State<LmsApp> createState() => _LmsAppState();
}
class _LmsAppState extends State<LmsApp> {
  final api = ApiClient(); bool? loggedIn; bool onboarded = false;
  @override void initState() { super.initState(); api.hasSession().then((v) { setState(() => loggedIn = v); if (v) PushService.init(api); }); }
  void _in() { setState(() => loggedIn = true); PushService.init(api); }
  Future<void> _out() async { await api.clear(); setState(() => loggedIn = false); }
  @override Widget build(BuildContext context) => MaterialApp(title: 'Education LMS', theme: buildTheme(), home: loggedIn == null
    ? const Scaffold(body: Center(child: FlutterLogo(size: 64))) // splash
    : loggedIn! ? HomeShell(api: api, onLogout: _out)
    : !onboarded ? Onboarding(onDone: () => setState(() => onboarded = true))
    : AuthGate(api: api, onDone: _in));
}
class Onboarding extends StatelessWidget {
  final VoidCallback onDone; const Onboarding({super.key, required this.onDone});
  @override Widget build(BuildContext c) => Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.all(32), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
    const Icon(Icons.school, size: 96), const SizedBox(height: 16),
    Text('Live classes, recorded lectures and mock tests', textAlign: TextAlign.center, style: Theme.of(c).textTheme.headlineSmall), const SizedBox(height: 24),
    FilledButton(onPressed: onDone, child: const Text('Get started'))]))));
}
class AuthGate extends StatelessWidget {
  final ApiClient api; final VoidCallback onDone; const AuthGate({super.key, required this.api, required this.onDone});
  @override Widget build(BuildContext c) => Stack(children: [LoginScreen(api: api, onLoggedIn: onDone), Positioned(bottom: 24, left: 0, right: 0, child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
    TextButton(onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => RegisterScreen(api: api, onDone: () { Navigator.pop(c); onDone(); }))), child: const Text('Create account')),
    TextButton(onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => OtpScreen(api: api, onDone: () { Navigator.pop(c); onDone(); }))), child: const Text('Login with OTP'))]))]);
}
class HomeShell extends StatefulWidget {
  final ApiClient api; final VoidCallback onLogout; const HomeShell({super.key, required this.api, required this.onLogout});
  @override State<HomeShell> createState() => _HomeShellState();
}
class _HomeShellState extends State<HomeShell> {
  int i = 0;
  @override Widget build(BuildContext c) {
    final pages = [CourseListScreen(api: widget.api), MyCoursesScreen(api: widget.api), LiveScreen(api: widget.api),
      AsyncList(load: () async => (await widget.api.dio.get('/notifications')).data, item: (_, x) => ListTile(title: Text(x['title']), subtitle: Text(x['body'] ?? ''))),
      ProfileScreen(api: widget.api, onLogout: widget.onLogout)];
    return Scaffold(appBar: AppBar(title: const Text('Education LMS')), body: pages[i], bottomNavigationBar: NavigationBar(selectedIndex: i, onDestinationSelected: (v) => setState(() => i = v), destinations: const [
      NavigationDestination(icon: Icon(Icons.explore), label: 'Explore'), NavigationDestination(icon: Icon(Icons.menu_book), label: 'Learn'),
      NavigationDestination(icon: Icon(Icons.videocam), label: 'Live'), NavigationDestination(icon: Icon(Icons.notifications), label: 'Alerts'), NavigationDestination(icon: Icon(Icons.person), label: 'Me')]));
  }
}
