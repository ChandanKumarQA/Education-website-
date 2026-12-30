import 'package:flutter/material.dart';
import 'core/api_client.dart';
import 'core/theme.dart';
import 'core/async_list.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/courses/course_list_screen.dart';
import 'features/home/home_dashboard_screen.dart';
import 'features/learn/my_courses_screen.dart';
import 'features/live/live_screen.dart';
import 'features/account/account_screens.dart';
import 'features/modules/preparena_screens.dart';
import 'features/engineering/engineering_screens.dart';
import 'features/exam_selection/exam_selection_screens.dart';
import 'services/push_service.dart';

void main() => runApp(const LmsApp());

class LmsApp extends StatefulWidget {
  const LmsApp({super.key});
  @override
  State<LmsApp> createState() => _LmsAppState();
}

class _LmsAppState extends State<LmsApp> {
  final api = ApiClient();
  bool? loggedIn;
  bool? hasExamSelection;
  bool onboarded = false;

  Future<void> _checkSelection() async {
    try {
      final r = await api.dio.get('/exam-selection/me');
      if (mounted) setState(() => hasExamSelection = r.data['hasSelection'] == true);
    } catch (_) {
      if (mounted) setState(() => hasExamSelection = true);
    }
  }

  @override
  void initState() {
    super.initState();
    api.hasSession().then((v) {
      setState(() => loggedIn = v);
      if (v) {
        PushService.init(api);
        _checkSelection();
      }
    });
  }

  void _in() {
    setState(() {
      loggedIn = true;
      hasExamSelection = null;
    });
    PushService.init(api);
    _checkSelection();
  }

  Future<void> _out() async {
    await api.clear();
    setState(() {
      loggedIn = false;
      hasExamSelection = null;
    });
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'PrepArena',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: loggedIn == null
            ? Scaffold(body: Center(child: Image.asset('assets/icon/app_icon.png', width: 96, height: 96)))
            : loggedIn!
                ? (hasExamSelection == null
                    ? const Scaffold(body: Center(child: CircularProgressIndicator()))
                    : !hasExamSelection!
                        ? ExamSelectionScreen(
                            api: api,
                            isOnboarding: true,
                            onCompleted: () => setState(() => hasExamSelection = true),
                          )
                        : HomeShell(api: api, onLogout: _out))
                : !onboarded
                    ? Onboarding(onDone: () => setState(() => onboarded = true))
                    : AuthGate(api: api, onDone: _in),
      );
}

class Onboarding extends StatelessWidget {
  final VoidCallback onDone;
  const Onboarding({super.key, required this.onDone});

  @override
  Widget build(BuildContext c) => Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: Image.asset('assets/icon/app_icon.png', width: 120, height: 120),
                ),
                const SizedBox(height: 20),
                Text('PrepArena', style: Theme.of(c).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                const Text(
                  'Mock tests, previous year papers, practice bank, live classes, notes, current affairs & rank predictor.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 28),
                SizedBox(width: double.infinity, child: FilledButton(onPressed: onDone, child: const Text('Get Started'))),
              ],
            ),
          ),
        ),
      );
}

class AuthGate extends StatelessWidget {
  final ApiClient api;
  final VoidCallback onDone;
  const AuthGate({super.key, required this.api, required this.onDone});

  @override
  Widget build(BuildContext c) => Stack(
        children: [
          LoginScreen(api: api, onLoggedIn: onDone),
          Positioned(
            bottom: 24,
            left: 0,
            right: 0,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                TextButton(
                  onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => RegisterScreen(api: api, onDone: () { Navigator.pop(c); onDone(); }))),
                  child: const Text('Create account'),
                ),
                TextButton(
                  onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => OtpScreen(api: api, onDone: () { Navigator.pop(c); onDone(); }))),
                  child: const Text('Login with OTP'),
                ),
              ],
            ),
          ),
        ],
      );
}

class HomeShell extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onLogout;
  const HomeShell({super.key, required this.api, required this.onLogout});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int i = 0;

  void _open(Widget screen) {
    Navigator.pop(context); // close drawer
    Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext c) {
    final pages = [
      PersonalizedDashboardScreen(api: widget.api, onSwitchTab: (idx) => setState(() => i = idx)),
      DefaultTabController(
        length: 3,
        child: Column(
          children: [
            const Material(
              color: Colors.white,
              child: TabBar(labelColor: primaryIndigo, tabs: [Tab(text: 'All Courses'), Tab(text: 'My Courses'), Tab(text: 'Live')]),
            ),
            Expanded(
              child: TabBarView(
                children: [
                  CourseListScreen(api: widget.api),
                  MyCoursesScreen(api: widget.api),
                  LiveScreen(api: widget.api),
                ],
              ),
            ),
          ],
        ),
      ),
      TestSeriesListScreen(api: widget.api),
      PassPlansScreen(api: widget.api),
      ListView(
        children: [
          ProfileScreen(api: widget.api, onLogout: widget.onLogout),
          const Divider(),
          ListTile(
            leading: const Icon(Icons.history),
            title: const Text('Attempted Tests'),
            onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => AttemptHistoryScreen(api: widget.api))),
          ),
          ListTile(
            leading: const Icon(Icons.help_outline),
            title: const Text('Doubt Support'),
            onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => DoubtsScreen(api: widget.api))),
          ),
          ListTile(
            leading: const Icon(Icons.share),
            title: const Text('Refer & Earn'),
            onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => ReferScreen(api: widget.api))),
          ),
          ListTile(
            leading: const Icon(Icons.notifications),
            title: const Text('Notifications'),
            onTap: () => Navigator.push(
              c,
              MaterialPageRoute(
                builder: (_) => Scaffold(
                  appBar: AppBar(title: const Text('Notifications')),
                  body: AsyncList(
                    load: () async => (await widget.api.dio.get('/notifications')).data,
                    item: (_, x) => ListTile(title: Text(x['title'] ?? ''), subtitle: Text(x['body'] ?? '')),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    ];

    return Scaffold(
      appBar: i == 2 || i == 3 ? null : AppBar(title: const Text('PrepArena', style: TextStyle(fontWeight: FontWeight.w800))),
      drawer: Drawer(
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            const DrawerHeader(
              decoration: BoxDecoration(color: navy),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text('PrepArena', style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900)),
                  Text('Competitive Exam Prep', style: TextStyle(color: Color(0xFF5EEAD4), fontSize: 12)),
                ],
              ),
            ),
            ListTile(leading: const Icon(Icons.home), title: const Text('My Exam Dashboard'), onTap: () { Navigator.pop(context); setState(() => i = 0); }),
            ListTile(leading: const Icon(Icons.swap_horiz), title: const Text('Select / Change Exam'), onTap: () => _open(ExamSelectionScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.explore), title: const Text('All PrepArena Home'), onTap: () => _open(Scaffold(appBar: AppBar(title: const Text('PrepArena Explore')), body: HomeDashboardScreen(api: widget.api, onSwitchTab: (idx) { Navigator.pop(context); setState(() => i = idx); })))),
            ListTile(leading: const Icon(Icons.engineering), title: const Text('Engineering Exams (SSC JE / GATE / RRB JE)'), onTap: () => _open(EngineeringHubScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.school), title: const Text('Courses'), onTap: () { Navigator.pop(context); setState(() => i = 1); }),
            ListTile(leading: const Icon(Icons.assignment), title: const Text('Test Series'), onTap: () { Navigator.pop(context); setState(() => i = 2); }),
            ListTile(leading: const Icon(Icons.track_changes), title: const Text('Practice'), onTap: () => _open(PracticeScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.live_tv), title: const Text('Live Classes'), onTap: () => _open(Scaffold(appBar: AppBar(title: const Text('Live Classes')), body: LiveScreen(api: widget.api)))),
            ListTile(leading: const Icon(Icons.play_lesson), title: const Text('My Learning'), onTap: () => _open(MyLearningScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.download_for_offline), title: const Text('Downloads'), onTap: () => _open(DownloadsScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.receipt_long), title: const Text('My Purchases'), onTap: () => _open(MyPurchasesScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.person), title: const Text('Profile'), onTap: () { Navigator.pop(context); setState(() => i = 4); }),
            const Divider(),
            ListTile(leading: const Icon(Icons.local_fire_department), title: const Text('Free & Daily Quizzes'), onTap: () => _open(QuizzesScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.history_edu), title: const Text('Previous Year Papers'), onTap: () => _open(PypScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.description), title: const Text('Study Notes & Formulas'), onTap: () => _open(StudyNotesScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.menu_book), title: const Text('Books Library'), onTap: () => _open(BooksScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.newspaper), title: const Text('Current Affairs'), onTap: () => _open(CurrentAffairsScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.work_outline), title: const Text('Govt. Job Updates'), onTap: () => _open(JobsScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.trending_up), title: const Text('Rank Predictor'), onTap: () => _open(RankPredictorScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.history), title: const Text('Attempted Tests'), onTap: () => _open(AttemptHistoryScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.help_outline), title: const Text('Doubt Support'), onTap: () => _open(DoubtsScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.share), title: const Text('Refer & Earn'), onTap: () => _open(ReferScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.emoji_events), title: const Text('Our Selections'), onTap: () => _open(SelectionsScreen(api: widget.api))),
            ListTile(leading: const Icon(Icons.school), title: const Text('Teacher Training'), onTap: () => _open(TeacherTrainingScreen(api: widget.api))),
          ],
        ),
      ),
      body: pages[i],
      bottomNavigationBar: NavigationBar(
        selectedIndex: i,
        onDestinationSelected: (v) => setState(() => i = v),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.school), label: 'Courses'),
          NavigationDestination(icon: Icon(Icons.assignment), label: 'Tests'),
          NavigationDestination(icon: Icon(Icons.workspace_premium), label: 'Pass'),
          NavigationDestination(icon: Icon(Icons.person), label: 'Profile'),
        ],
      ),
    );
  }
}
