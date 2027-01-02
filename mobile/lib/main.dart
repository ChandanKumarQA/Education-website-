import 'dart:async';
import 'package:flutter/material.dart';
import 'core/api_client.dart';
import 'core/theme.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/courses/course_list_screen.dart';
import 'features/home/home_dashboard_screen.dart';
import 'features/learn/my_courses_screen.dart';
import 'features/live/live_screen.dart';
import 'features/account/account_screens.dart';
import 'features/staff/staff_shell.dart';
import 'features/modules/preparena_screens.dart';
import 'features/engineering/engineering_screens.dart';
import 'features/exam_selection/exam_selection_screens.dart';
import 'features/practice_hub/practice_hub_screens.dart';
import 'features/ecosystem/ecosystem_screens.dart';
import 'services/push_service.dart';

void main() => runApp(const LmsApp());

class LmsApp extends StatefulWidget {
  const LmsApp({super.key});
  @override
  State<LmsApp> createState() => _LmsAppState();
}

class _LmsAppState extends State<LmsApp> with WidgetsBindingObserver {
  final api = ApiClient();
  bool? loggedIn;
  bool? hasExamSelection;
  String userRole = 'student';
  bool staffViewingStudent = false;
  Timer? _expiryTimer;

  bool get _isStaff =>
      userRole == 'admin' || userRole == 'super_admin' || userRole == 'teacher';

  Future<void> _refreshRole() async {
    try {
      final r = await api.dio.get('/me').timeout(const Duration(seconds: 6));
      final role = (r.data['role'] ?? '').toString().trim().toLowerCase();
      if (role.isNotEmpty) {
        await api.setCachedUserRole(role);
        if (mounted && role != userRole) {
          setState(() => userRole = role);
        }
      }
    } catch (_) {}
  }

  Future<void> _scheduleExpiryTimer() async {
    _expiryTimer?.cancel();
    final expiry = await api.getSessionExpiry();
    if (expiry == null || !mounted || loggedIn != true) return;
    final remaining = expiry.difference(DateTime.now().toUtc());
    if (remaining <= Duration.zero) {
      await _out();
      return;
    }
    _expiryTimer = Timer(remaining, () {
      _out();
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && loggedIn == true) {
      api.hasSession().then((valid) {
        if (!valid && mounted) {
          _out();
        } else {
          _scheduleExpiryTimer();
        }
      });
    }
  }

  Future<void> _checkSelection({bool background = false}) async {
    try {
      final r = await api.dio
          .get('/exam-selection/me')
          .timeout(const Duration(seconds: 6));
      final selected = r.data['hasSelection'] == true;
      await api.setCachedExamSelection(selected);
      if (mounted) setState(() => hasExamSelection = selected);
    } catch (_) {
      if (!background && mounted && hasExamSelection == null) {
        setState(() => hasExamSelection = true);
      }
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    api.onSessionExpired = () {
      if (mounted) _out();
    };
    api.hasSession().then((v) async {
      if (!mounted) return;
      if (!v) {
        setState(() => loggedIn = false);
        return;
      }
      final cached = await api.getCachedExamSelection();
      final cachedRole = (await api.getCachedUserRole()) ?? 'student';
      final isStaff = cachedRole == 'admin' || cachedRole == 'super_admin' || cachedRole == 'teacher';
      if (!mounted) return;
      setState(() {
        loggedIn = true;
        userRole = cachedRole;
        staffViewingStudent = false;
        // Open immediately when previously onboarded — no blocking cold-start spinner!
        hasExamSelection = isStaff ? true : (cached ?? true);
      });
      unawaited(PushService.init(api));
      unawaited(_refreshRole());
      if (!isStaff) {
        _checkSelection(background: true);
      }
      _scheduleExpiryTimer();
    });
  }

  @override
  void dispose() {
    _expiryTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _in() async {
    final cached = await api.getCachedExamSelection();
    final role = (await api.getCachedUserRole()) ?? '';
    final isStaff = role == 'admin' || role == 'super_admin' || role == 'teacher';
    if (!mounted) return;
    setState(() {
      loggedIn = true;
      userRole = role.isEmpty ? 'student' : role;
      staffViewingStudent = false;
      // Admins & teachers skip student exam-selection onboarding
      hasExamSelection = isStaff ? true : cached;
    });
    unawaited(PushService.init(api));
    unawaited(_refreshRole());
    if (!isStaff) {
      _checkSelection(background: cached != null);
    }
    _scheduleExpiryTimer();
  }

  Future<void> _out() async {
    _expiryTimer?.cancel();
    await api.clear();
    if (!mounted) return;
    setState(() {
      loggedIn = false;
      hasExamSelection = null;
      userRole = 'student';
      staffViewingStudent = false;
    });
  }

  Widget _splashView() => Scaffold(
        backgroundColor: Colors.white,
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(24),
                child: Image.asset('assets/icon/app_icon.png', width: 108, height: 108),
              ),
              const SizedBox(height: 16),
              const Text(
                'EngineersGuru',
                style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
              ),
              const SizedBox(height: 4),
              const Text(
                'Learn. Practice. Crack It.',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 20),
              const SizedBox(
                width: 120,
                child: LinearProgressIndicator(minHeight: 3, borderRadius: BorderRadius.all(Radius.circular(99))),
              ),
            ],
          ),
        ),
      );

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'EngineersGuru',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: loggedIn == null
            ? _splashView()
            : loggedIn!
                ? (_isStaff && !staffViewingStudent
                    ? StaffShell(
                        api: api,
                        role: userRole,
                        onLogout: _out,
                        onSwitchToStudent: () => setState(() => staffViewingStudent = true),
                      )
                    : hasExamSelection == null
                        ? _splashView()
                        : !hasExamSelection!
                            ? ExamSelectionScreen(
                                api: api,
                                isOnboarding: true,
                                onCompleted: () {
                                  api.setCachedExamSelection(true);
                                  setState(() => hasExamSelection = true);
                                },
                              )
                            : HomeShell(
                                api: api,
                                onLogout: _out,
                                onOpenStaffConsole: _isStaff
                                    ? () => setState(() => staffViewingStudent = false)
                                    : null,
                              ))
                : AuthGate(api: api, onDone: _in),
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
  final VoidCallback? onOpenStaffConsole;
  const HomeShell({
    super.key,
    required this.api,
    required this.onLogout,
    this.onOpenStaffConsole,
  });
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _DrawerItem {
  final String label;
  final IconData icon;
  final bool active;
  final String? badge;
  final Color? badgeBg;
  final Color? badgeFg;
  final VoidCallback onTap;

  const _DrawerItem({
    required this.label,
    required this.icon,
    required this.onTap,
    this.active = false,
    this.badge,
    this.badgeBg,
    this.badgeFg,
  });
}

class _HomeShellState extends State<HomeShell> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  int i = 0;
  bool showHomeSearch = false;
  String userName = 'Account';
  String userRole = 'student';
  String passState = '';

  bool get isAdmin => userRole == 'admin' || userRole == 'super_admin';
  bool get isTeacher => userRole == 'teacher';

  @override
  void initState() {
    super.initState();
    _loadHeaderMeta();
  }

  Future<void> _loadHeaderMeta() async {
    final cachedRole = await widget.api.getCachedUserRole();
    if (mounted && cachedRole != null && cachedRole.isNotEmpty) {
      setState(() => userRole = cachedRole);
    }
    try {
      final res = await Future.wait([
        widget.api.dio.get('/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/pass/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
      ]);
      if (!mounted) return;
      final me = res[0];
      final pass = res[1];
      final name = (me['fullName'] ?? me['name'] ?? '').toString().trim();
      final role = (me['role'] ?? '').toString().trim().toLowerCase();
      if (role.isNotEmpty) {
        unawaited(widget.api.setCachedUserRole(role));
      }
      setState(() {
        if (name.isNotEmpty) userName = name.split(' ').first;
        if (role.isNotEmpty) userRole = role;
        passState = (pass['state'] ?? '').toString();
      });
    } catch (_) {}
  }

  void _open(Widget screen) {
    Navigator.pop(context); // close drawer
    Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
  }

  void _selectTab(int idx) {
    Navigator.pop(context); // close drawer
    setState(() => i = idx);
  }

  @override
  Widget build(BuildContext c) {
    final userInitial = userName.isNotEmpty ? userName[0].toUpperCase() : 'U';

    final pages = [
      HomeDashboardScreen(
        api: widget.api,
        onSwitchTab: (idx) => setState(() => i = idx),
        showSearch: showHomeSearch,
        onCloseSearch: () => setState(() => showHomeSearch = false),
      ),
      DefaultTabController(
        length: 3,
        child: Column(
          children: [
            const Material(
              color: Colors.white,
              child: TabBar(
                labelColor: primaryIndigo,
                indicatorColor: primaryIndigo,
                tabs: [Tab(text: 'All Courses'), Tab(text: 'My Courses'), Tab(text: 'Live')],
              ),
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
      TestSeriesListScreen(api: widget.api, showAppBar: false),
      PassPlansScreen(api: widget.api, showAppBar: false),
      ProfileScreen(api: widget.api, onLogout: widget.onLogout),
    ];

    final passBadge = passState == 'active'
        ? ('ACTIVE', const Color(0xFF059669), Colors.white)
        : ('PRO', primaryIndigo.withValues(alpha: 0.45), const Color(0xFFC7D2FE));

    return Scaffold(
      key: _scaffoldKey,
      // Clean White Top Bar (Matches Website Responsive Header Screenshot)
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(60),
        child: Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
          ),
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.menu_rounded, color: Color(0xFF334155)),
                    onPressed: () => _scaffoldKey.currentState?.openDrawer(),
                    tooltip: 'Open menu',
                  ),
                  const Spacer(),
                  if (i == 0)
                    IconButton(
                      icon: Icon(showHomeSearch ? Icons.close_rounded : Icons.search_rounded, color: const Color(0xFF475569), size: 22),
                      onPressed: () => setState(() => showHomeSearch = !showHomeSearch),
                      tooltip: 'Search',
                    ),
                  // Role-aware CTA pill: Admin / Teacher Console or Student Get Pass
                  if (isAdmin || isTeacher)
                    FilledButton.icon(
                      onPressed: () => widget.onOpenStaffConsole?.call(),
                      style: FilledButton.styleFrom(
                        backgroundColor: isAdmin ? const Color(0xFFD97706) : const Color(0xFF0F766E),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      icon: Icon(isAdmin ? Icons.admin_panel_settings : Icons.co_present, size: 15),
                      label: Text(
                        isAdmin ? 'Admin' : 'Teacher',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                      ),
                    )
                  else
                    FilledButton.icon(
                      onPressed: () => setState(() => i = 3),
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      icon: const Icon(Icons.workspace_premium, size: 15),
                      label: Text(
                        passState == 'active' ? 'Pass' : 'Get Pass',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                      ),
                    ),
                  IconButton(
                    icon: const Icon(Icons.notifications_none_rounded, color: Color(0xFF475569), size: 22),
                    onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => JobsScreen(api: widget.api))),
                    tooltip: 'Notifications',
                  ),
                  // User Avatar + Name Pill
                  InkWell(
                    borderRadius: BorderRadius.circular(999),
                    onTap: () => setState(() => i = 4),
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(3, 3, 8, 3),
                      decoration: BoxDecoration(
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircleAvatar(
                            radius: 13,
                            backgroundColor: primaryIndigo,
                            child: Text(userInitial, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800)),
                          ),
                          const SizedBox(width: 6),
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 64),
                            child: Text(
                              userName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: navy),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),

      // Dark Left Navigation Drawer (#16191D — Matches Website Screenshot Verbatim)
      drawer: Drawer(
        width: 286,
        backgroundColor: const Color(0xFF16191D),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        child: SafeArea(
          child: Column(
            children: [
              // Drawer Brand Header
              Container(
                padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
                decoration: BoxDecoration(
                  border: Border(bottom: BorderSide(color: Colors.white.withValues(alpha: 0.1))),
                ),
                child: Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(9),
                      child: Image.asset('assets/icon/app_icon.png', width: 34, height: 34, fit: BoxFit.cover),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('EngineersGuru', style: TextStyle(color: Colors.white, fontSize: 15.5, fontWeight: FontWeight.w900, height: 1.1)),
                          Text(
                            isAdmin
                                ? 'ADMIN CONSOLE'
                                : isTeacher
                                    ? 'TEACHER CONSOLE'
                                    : 'STUDENT PORTAL',
                            style: TextStyle(
                              color: isAdmin
                                  ? const Color(0xFFFCD34D)
                                  : isTeacher
                                      ? const Color(0xFF5EEAD4)
                                      : const Color(0xFFA5B4FC),
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.4,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: Color(0xFF94A3B8), size: 22),
                      onPressed: () => Navigator.pop(context),
                      tooltip: 'Close menu',
                    ),
                  ],
                ),
              ),

              // Grouped Navigation Items
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
                  children: [
                    _drawerTile(_DrawerItem(
                      label: 'Home',
                      icon: Icons.home_outlined,
                      active: i == 0,
                      onTap: () => _selectTab(0),
                    )),
                    if (isAdmin || isTeacher) ...[
                      _drawerSection(isAdmin ? 'ADMIN' : 'TEACHER'),
                      _drawerTile(_DrawerItem(
                        label: isAdmin ? 'Back to Admin Console' : 'Back to Teacher Console',
                        icon: isAdmin ? Icons.admin_panel_settings_outlined : Icons.co_present_outlined,
                        badge: isAdmin ? 'ADMIN' : 'STAFF',
                        badgeBg: isAdmin ? const Color(0xFFD97706) : const Color(0xFF0F766E),
                        badgeFg: Colors.white,
                        onTap: () {
                          Navigator.pop(context);
                          widget.onOpenStaffConsole?.call();
                        },
                      )),
                    ],
                    _drawerSection('LEARN'),
                    _drawerTile(_DrawerItem(
                      label: 'SuperCoaching',
                      icon: Icons.auto_awesome_outlined,
                      active: i == 1,
                      onTap: () => _selectTab(1),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Engineering Hub',
                      icon: Icons.build_outlined,
                      onTap: () => _open(EngineeringHubScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Live Classes',
                      icon: Icons.sensors_rounded,
                      badge: 'LIVE',
                      badgeBg: const Color(0xFFDC2626),
                      badgeFg: Colors.white,
                      onTap: () => _open(Scaffold(appBar: AppBar(title: const Text('Live Classes')), body: LiveScreen(api: widget.api))),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'E-Books',
                      icon: Icons.local_library_outlined,
                      onTap: () => _open(BooksScreen(api: widget.api)),
                    )),
                    _drawerSection('TESTS'),
                    _drawerTile(_DrawerItem(
                      label: 'Test Series',
                      icon: Icons.assignment_outlined,
                      active: i == 2,
                      onTap: () => _selectTab(2),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Live Tests & Quizzes',
                      icon: Icons.play_circle_outline_rounded,
                      onTap: () => _open(QuizzesScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Previous Year Papers',
                      icon: Icons.description_outlined,
                      onTap: () => _open(PypScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Study Notes',
                      icon: Icons.menu_book_outlined,
                      badge: 'NEW',
                      badgeBg: const Color(0xFFF59E0B),
                      badgeFg: const Color(0xFF0F172A),
                      onTap: () => _open(StudyNotesScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Practice',
                      icon: Icons.track_changes_outlined,
                      onTap: () => _open(PracticeHubScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Free Quizzes',
                      icon: Icons.local_fire_department_outlined,
                      badge: 'NEW',
                      badgeBg: const Color(0xFFF59E0B),
                      badgeFg: const Color(0xFF0F172A),
                      onTap: () => _open(QuizzesScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Attempted Tests',
                      icon: Icons.history_rounded,
                      onTap: () => _open(AttemptHistoryScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Pass',
                      icon: Icons.workspace_premium_outlined,
                      active: i == 3,
                      badge: passBadge.$1,
                      badgeBg: passBadge.$2,
                      badgeFg: passBadge.$3,
                      onTap: () => _selectTab(3),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Rank Predictor',
                      icon: Icons.trending_up_rounded,
                      badge: 'NEW',
                      badgeBg: const Color(0xFFF59E0B),
                      badgeFg: const Color(0xFF0F172A),
                      onTap: () => _open(RankPredictorScreen(api: widget.api)),
                    )),
                    _drawerSection('MISCELLANEOUS'),
                    _drawerTile(_DrawerItem(
                      label: 'My Exam Dashboard',
                      icon: Icons.dashboard_outlined,
                      onTap: () => _open(Scaffold(appBar: AppBar(title: const Text('My Exam Dashboard')), body: PersonalizedDashboardScreen(api: widget.api, onSwitchTab: (idx) { Navigator.pop(context); setState(() => i = idx); }))),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'My Learning',
                      icon: Icons.play_lesson_outlined,
                      onTap: () => _open(MyLearningScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Study Planner',
                      icon: Icons.calendar_today_outlined,
                      onTap: () => _open(StudyPlannerScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Analytics',
                      icon: Icons.analytics_outlined,
                      onTap: () => _open(AnalyticsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Smart Revision',
                      icon: Icons.auto_stories_outlined,
                      onTap: () => _open(SmartRevisionScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Govt Jobs',
                      icon: Icons.work_outline,
                      onTap: () => _open(JobsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Exams',
                      icon: Icons.explore_outlined,
                      onTap: () => _open(ExamSelectionScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Current Affairs',
                      icon: Icons.newspaper_outlined,
                      onTap: () => _open(CurrentAffairsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Our Selections',
                      icon: Icons.emoji_events_outlined,
                      onTap: () => _open(SelectionsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Doubts',
                      icon: Icons.help_outline_rounded,
                      onTap: () => _open(DoubtsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Refer & Earn',
                      icon: Icons.share_outlined,
                      onTap: () => _open(ReferScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Downloads',
                      icon: Icons.download_for_offline_outlined,
                      onTap: () => _open(DownloadsScreen(api: widget.api)),
                    )),
                    _drawerTile(_DrawerItem(
                      label: 'Profile Settings',
                      icon: Icons.person_outline_rounded,
                      active: i == 4,
                      onTap: () => _selectTab(4),
                    )),
                  ],
                ),
              ),

              // Pinned Logout Button
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  border: Border(top: BorderSide(color: Colors.white.withValues(alpha: 0.1))),
                ),
                child: ListTile(
                  dense: true,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  leading: const Icon(Icons.logout_rounded, color: Color(0xFFFCA5A5), size: 20),
                  title: const Text('Logout', style: TextStyle(color: Color(0xFFFCA5A5), fontSize: 13.5, fontWeight: FontWeight.w600)),
                  onTap: () {
                    Navigator.pop(context);
                    widget.onLogout();
                  },
                ),
              ),
            ],
          ),
        ),
      ),

      body: pages[i],

      // Clean White Bottom Navigation Bar
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
        ),
        child: NavigationBar(
          backgroundColor: Colors.white,
          indicatorColor: primaryIndigo.withValues(alpha: 0.12),
          elevation: 0,
          height: 64,
          selectedIndex: i,
          onDestinationSelected: (v) => setState(() => i = v),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home, color: primaryIndigo), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.school_outlined), selectedIcon: Icon(Icons.school, color: primaryIndigo), label: 'Courses'),
            NavigationDestination(icon: Icon(Icons.assignment_outlined), selectedIcon: Icon(Icons.assignment, color: primaryIndigo), label: 'Tests'),
            NavigationDestination(icon: Icon(Icons.workspace_premium_outlined), selectedIcon: Icon(Icons.workspace_premium, color: primaryIndigo), label: 'Pass'),
            NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person, color: primaryIndigo), label: 'Profile'),
          ],
        ),
      ),
    );
  }

  Widget _drawerSection(String title) => Padding(
        padding: const EdgeInsets.fromLTRB(12, 16, 12, 6),
        child: Text(
          title,
          style: const TextStyle(color: Color(0xFF64748B), fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1.0),
        ),
      );

  Widget _drawerTile(_DrawerItem item) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 1.5),
        child: Material(
          color: item.active ? Colors.white.withValues(alpha: 0.15) : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: item.onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Row(
                children: [
                  Icon(
                    item.icon,
                    size: 19,
                    color: item.active ? const Color(0xFF67E8F9) : const Color(0xFF94A3B8),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      item.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: item.active ? Colors.white : const Color(0xFFCBD5E1),
                        fontSize: 13.5,
                        fontWeight: item.active ? FontWeight.w700 : FontWeight.w500,
                      ),
                    ),
                  ),
                  if (item.badge != null)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2.5),
                      decoration: BoxDecoration(
                        color: item.badgeBg ?? primaryIndigo,
                        borderRadius: BorderRadius.circular(5),
                      ),
                      child: Text(
                        item.badge!,
                        style: TextStyle(
                          color: item.badgeFg ?? Colors.white,
                          fontSize: 9,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.3,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      );
}
