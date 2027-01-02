import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import 'staff_upload_forms.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n <= 0) return '₹0';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

enum StaffRoute {
  dashboard,
  uploadCenter,
  myCourses,
  myBatches,
  coursesUpload,
  batchesUpload,
  testSeries,
  practice,
  videos,
  liveClasses,
  currentAffairs,
  studyNotes,
  ebooks,
  jobs,
  questionBank,
  students,
  teachers,
  passOrders,
  passRefunds,
  auditLogs,
}

class StaffShell extends StatefulWidget {
  final ApiClient api;
  final String role; // 'admin' | 'super_admin' | 'teacher'
  final VoidCallback onLogout;
  final VoidCallback onSwitchToStudent;

  const StaffShell({
    super.key,
    required this.api,
    required this.role,
    required this.onLogout,
    required this.onSwitchToStudent,
  });

  @override
  State<StaffShell> createState() => _StaffShellState();
}

class _StaffShellState extends State<StaffShell> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  late StaffRoute route;
  String userName = 'Staff';
  Map<String, dynamic>? overview;
  Map<String, dynamic>? summary;
  bool loadingDash = false;

  bool get isAdmin => widget.role == 'admin' || widget.role == 'super_admin';

  @override
  void initState() {
    super.initState();
    route = isAdmin ? StaffRoute.dashboard : StaffRoute.uploadCenter;
    _loadMeta();
  }

  Future<void> _loadMeta() async {
    setState(() => loadingDash = true);
    try {
      final futures = <Future<Map<String, dynamic>>>[
        widget.api.dio.get('/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/admin/v2/upload-summary').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
      ];
      if (isAdmin) {
        futures.add(widget.api.dio.get('/admin/v2/analytics/overview').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}));
      }
      final res = await Future.wait(futures);
      if (!mounted) return;
      final name = (res[0]['fullName'] ?? '').toString().trim();
      setState(() {
        if (name.isNotEmpty) userName = name;
        summary = res[1];
        overview = isAdmin && res.length > 2 ? res[2] : null;
      });
    } finally {
      if (mounted) setState(() => loadingDash = false);
    }
  }

  void _go(StaffRoute next) {
    Navigator.pop(context);
    setState(() => route = next);
  }

  String _titleFor(StaffRoute r) => switch (r) {
        StaffRoute.dashboard => 'Admin Dashboard',
        StaffRoute.uploadCenter => isAdmin ? 'Upload Center' : 'Teacher Upload Center',
        StaffRoute.myCourses => 'My Courses',
        StaffRoute.myBatches => 'My Batches',
        StaffRoute.coursesUpload => 'Batches / Courses Upload',
        StaffRoute.batchesUpload => 'Batch Groups',
        StaffRoute.testSeries => 'Test Series Upload',
        StaffRoute.practice => 'Practice Questions CMS',
        StaffRoute.videos => 'Recorded Lectures',
        StaffRoute.liveClasses => 'Live Classes',
        StaffRoute.currentAffairs => 'Current Affairs',
        StaffRoute.studyNotes => 'Study Notes Upload',
        StaffRoute.ebooks => 'E-Books Upload',
        StaffRoute.jobs => 'Job Updates',
        StaffRoute.questionBank => 'Question Bank CSV',
        StaffRoute.students => 'Students',
        StaffRoute.teachers => 'Teachers',
        StaffRoute.passOrders => 'Pass Orders',
        StaffRoute.passRefunds => 'Pass Refunds',
        StaffRoute.auditLogs => 'Audit Logs',
      };

  Widget _buildBody() => switch (route) {
        StaffRoute.dashboard => _buildDashboard(),
        StaffRoute.uploadCenter => _buildUploadCenter(),
        StaffRoute.myCourses => StaffDataListScreen(
            api: widget.api,
            endpoint: '/teacher/courses',
            title: 'My Courses',
            line1: (m) => m['title']?.toString() ?? '',
            line2: (m) => 'ID: ${m['id'] ?? ''}',
          ),
        StaffRoute.myBatches => StaffDataListScreen(
            api: widget.api,
            endpoint: '/teacher/batches',
            title: 'My Batches',
            line1: (m) => m['name']?.toString() ?? '',
            line2: (m) => '${m['course'] ?? ''} · ${m['students'] ?? 0} students',
          ),
        StaffRoute.coursesUpload => StaffCoursesScreen(api: widget.api),
        StaffRoute.batchesUpload => StaffBatchesScreen(api: widget.api),
        StaffRoute.testSeries => StaffTestSeriesScreen(api: widget.api),
        StaffRoute.practice => StaffPracticeScreen(api: widget.api),
        StaffRoute.videos => StaffVideosScreen(api: widget.api),
        StaffRoute.liveClasses => StaffLiveClassesScreen(api: widget.api),
        StaffRoute.currentAffairs => StaffCurrentAffairsScreen(api: widget.api),
        StaffRoute.studyNotes => StaffLibraryScreen(api: widget.api, isEbook: false),
        StaffRoute.ebooks => StaffLibraryScreen(api: widget.api, isEbook: true),
        StaffRoute.jobs => StaffJobsScreen(api: widget.api),
        StaffRoute.questionBank => StaffQuestionBankScreen(api: widget.api, canReview: isAdmin),
        StaffRoute.students => StaffDataListScreen(
            api: widget.api,
            endpoint: '/admin/users?role=student',
            title: 'Students',
            line1: (m) => m['fullName']?.toString() ?? m['email']?.toString() ?? '',
            line2: (m) => '${m['email'] ?? ''} ${m['mobile'] ?? ''}',
          ),
        StaffRoute.teachers => StaffDataListScreen(
            api: widget.api,
            endpoint: '/admin/users?role=teacher',
            title: 'Teachers',
            line1: (m) => m['fullName']?.toString() ?? '',
            line2: (m) => m['email']?.toString() ?? '',
          ),
        StaffRoute.passOrders => StaffDataListScreen(
            api: widget.api,
            endpoint: '/admin/v2/pass-orders',
            title: 'Pass Orders',
            line1: (m) => '${m['userEmail'] ?? m['userName'] ?? 'Order'} · ${_inr(m['totalPaise'])}',
            line2: (m) => 'Status: ${m['status'] ?? ''}',
          ),
        StaffRoute.passRefunds => StaffDataListScreen(
            api: widget.api,
            endpoint: '/admin/v2/pass-refunds',
            title: 'Pass Refunds',
            line1: (m) => '${m['userEmail'] ?? 'Refund'} · ${_inr(m['amountPaise'])}',
            line2: (m) => 'Status: ${m['status'] ?? ''}',
          ),
        StaffRoute.auditLogs => StaffDataListScreen(
            api: widget.api,
            endpoint: '/admin/v2/audit-logs',
            title: 'Audit Logs',
            line1: (m) => '${m['action'] ?? ''} (${m['entity'] ?? ''})',
            line2: (m) => '${m['actorName'] ?? m['actorEmail'] ?? ''} · ${m['createdAt']?.toString().substring(0, 10) ?? ''}',
          ),
      };

  Widget _buildDashboard() {
    final kpis = overview?['kpis'] is Map ? Map<String, dynamic>.from(overview!['kpis']) : <String, dynamic>{};
    return RefreshIndicator(
      onRefresh: _loadMeta,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF1E293B), Color(0xFF312E81)]),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('EngineersGuru Live Admin Overview', style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
                const SizedBox(height: 4),
                const Text('Real-time PostgreSQL aggregations (zero mock data).', style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 11.5)),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: () => setState(() => route = StaffRoute.uploadCenter),
                  icon: const Icon(Icons.upload_rounded, size: 16),
                  label: const Text('Open Upload Center'),
                  style: FilledButton.styleFrom(backgroundColor: const Color(0xFF4F46E5)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (loadingDash && kpis.isEmpty) const Center(child: CircularProgressIndicator()),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.65,
            children: [
              _kpi('Total Students', '${kpis['totalStudents'] ?? 0}', Icons.people_outline),
              _kpi('DAU / MAU', '${kpis['dau'] ?? 0} / ${kpis['mau'] ?? 0}', Icons.trending_up),
              _kpi('Active Passes', '${kpis['activeSubscriptions'] ?? 0}', Icons.workspace_premium_outlined),
              _kpi('Total Revenue', _inr((num.tryParse('${kpis['passRevenuePaise'] ?? 0}') ?? 0) + (num.tryParse('${kpis['courseRevenuePaise'] ?? 0}') ?? 0)), Icons.currency_rupee),
              _kpi('Exams', '${kpis['totalExams'] ?? 0}', Icons.menu_book_outlined),
              _kpi('Question Bank', '${kpis['totalQuestions'] ?? 0}', Icons.help_outline),
              _kpi('Tests Conducted', '${kpis['testsConducted'] ?? 0}', Icons.assignment_turned_in_outlined),
              _kpi('Doubts / Refunds', '${kpis['openDoubts'] ?? 0} / ${kpis['pendingRefunds'] ?? 0}', Icons.support_agent_outlined),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildUploadCenter() {
    final s = summary ?? <String, dynamic>{};
    final studios = <(String, String, String, IconData, Color, StaffRoute)>[
      ('Batches & Courses', '${s['courses'] ?? 0} Courses', 'Upload Batch', Icons.school_outlined, const Color(0xFF2563EB), StaffRoute.coursesUpload),
      ('Batch Groups', 'Manage groups', 'Create Batch', Icons.groups_outlined, const Color(0xFF4F46E5), StaffRoute.batchesUpload),
      ('Test Series & Tests', '${s['testSeries'] ?? 0} Series · ${s['tests'] ?? 0} Tests', 'Upload Test Series', Icons.library_books_outlined, const Color(0xFF4338CA), StaffRoute.testSeries),
      ('Recorded Lectures', '${s['recordedLectures'] ?? 0} Lectures', 'Upload Video', Icons.play_circle_outline, const Color(0xFF7C3AED), StaffRoute.videos),
      ('Live Classes', '${s['liveClasses'] ?? 0} Classes', 'Schedule Live', Icons.live_tv_outlined, const Color(0xFFE11D48), StaffRoute.liveClasses),
      ('Current Affairs', '${s['currentAffairs'] ?? 0} Articles', 'Publish Article', Icons.newspaper_outlined, const Color(0xFF059669), StaffRoute.currentAffairs),
      ('Study Notes Upload', '${s['studyNotes'] ?? 0} Notes', 'Upload Notes', Icons.description_outlined, const Color(0xFFD97706), StaffRoute.studyNotes),
      ('E-Books Upload', '${s['books'] ?? 0} Books', 'Upload E-Book', Icons.menu_book_outlined, const Color(0xFF0F766E), StaffRoute.ebooks),
      ('Question Bank CSV', '${s['questions'] ?? 0} Questions', 'Bulk CSV', Icons.upload_file_outlined, const Color(0xFF0891B2), StaffRoute.questionBank),
      ('Practice Questions', 'Practice CMS', 'Open CMS', Icons.quiz_outlined, const Color(0xFF0284C7), StaffRoute.practice),
      if (isAdmin) ('Job Updates', '${s['jobs'] ?? 0} Jobs', 'Post Job', Icons.work_outline, const Color(0xFF0369A1), StaffRoute.jobs),
    ];

    return RefreshIndicator(
      onRefresh: _loadMeta,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Text(isAdmin ? 'Admin Upload Center' : 'Teacher Upload Center', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 2),
          const Text('Website jaisa exact upload studio — sabhi modules yahi app me.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.05,
            children: studios.map((st) {
              return InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () => setState(() => route = st.$6),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: st.$5.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Icon(st.$4, color: st.$5, size: 20),
                          ),
                        ],
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(st.$1, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: navy)),
                          const SizedBox(height: 2),
                          Text(st.$2, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                        ],
                      ),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        decoration: BoxDecoration(
                          color: primaryIndigo,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(st.$3, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _kpi(String label, String value, IconData icon) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              children: [
                Icon(icon, size: 15, color: primaryIndigo),
                const SizedBox(width: 5),
                Expanded(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: Color(0xFF64748B)))),
              ],
            ),
            const SizedBox(height: 6),
            Text(value, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: navy)),
          ],
        ),
      );

  Widget _section(String title) => Padding(
        padding: const EdgeInsets.fromLTRB(12, 14, 12, 6),
        child: Text(title, style: const TextStyle(color: Color(0xFF64748B), fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1.2)),
      );

  Widget _item(StaffRoute r, String label, IconData icon) {
    final active = route == r;
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: active ? primaryIndigo : Colors.transparent,
        borderRadius: BorderRadius.circular(10),
        child: ListTile(
          dense: true,
          visualDensity: const VisualDensity(vertical: -2),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          leading: Icon(icon, size: 19, color: active ? Colors.white : const Color(0xFFCBD5E1)),
          title: Text(label, style: TextStyle(color: active ? Colors.white : const Color(0xFFE2E8F0), fontSize: 13, fontWeight: active ? FontWeight.w700 : FontWeight.w500)),
          onTap: () => _go(r),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final parts = userName.trim().split(RegExp(r'\s+'));
    final initials = parts.take(2).map((p) => p.isNotEmpty ? p[0].toUpperCase() : '').join();

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0.5,
        leading: IconButton(
          icon: const Icon(Icons.menu_rounded, color: Color(0xFF334155)),
          onPressed: () => _scaffoldKey.currentState?.openDrawer(),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(isAdmin ? 'Admin' : 'Teacher', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: primaryIndigo)),
            Text(_titleFor(route), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: navy)),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 10),
            child: CircleAvatar(
              radius: 15,
              backgroundColor: isAdmin ? const Color(0xFFD97706) : const Color(0xFF0F766E),
              child: Text(initials.isEmpty ? 'EG' : initials, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
            ),
          ),
        ],
      ),
      drawer: Drawer(
        width: 286,
        backgroundColor: const Color(0xFF16191D),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        child: SafeArea(
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
                decoration: BoxDecoration(border: Border(bottom: BorderSide(color: Colors.white.withValues(alpha: 0.1)))),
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
                            isAdmin ? 'ADMIN CONSOLE' : 'TEACHER CONSOLE',
                            style: TextStyle(
                              color: isAdmin ? const Color(0xFFFCD34D) : const Color(0xFF5EEAD4),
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
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  children: [
                    if (isAdmin) ...[
                      _section('OVERVIEW'),
                      _item(StaffRoute.dashboard, 'Dashboard', Icons.dashboard_outlined),
                      _item(StaffRoute.uploadCenter, 'Upload Center', Icons.upload_rounded),
                    ] else ...[
                      _section('TEACHING'),
                      _item(StaffRoute.uploadCenter, 'Upload Center', Icons.upload_rounded),
                      _item(StaffRoute.myCourses, 'My Courses', Icons.menu_book_outlined),
                      _item(StaffRoute.myBatches, 'My Batches', Icons.calendar_today_outlined),
                    ],
                    _section('UPLOAD & CREATE'),
                    _item(StaffRoute.coursesUpload, 'Batches / Courses Upload', Icons.school_outlined),
                    _item(StaffRoute.batchesUpload, 'Batch Groups', Icons.groups_outlined),
                    _item(StaffRoute.testSeries, 'Test Series Upload', Icons.library_books_outlined),
                    _item(StaffRoute.practice, 'Practice Questions CMS', Icons.quiz_outlined),
                    _item(StaffRoute.videos, 'Recorded Lectures', Icons.play_circle_outline),
                    _item(StaffRoute.liveClasses, 'Live Classes', Icons.live_tv_outlined),
                    _item(StaffRoute.currentAffairs, 'Current Affairs', Icons.newspaper_outlined),
                    _item(StaffRoute.studyNotes, 'Study Notes Upload', Icons.description_outlined),
                    _item(StaffRoute.ebooks, 'E-Books Upload', Icons.book_outlined),
                    if (isAdmin) _item(StaffRoute.jobs, 'Job Updates', Icons.work_outline),
                    _item(StaffRoute.questionBank, 'Question Bank CSV', Icons.upload_file_outlined),
                    if (isAdmin) ...[
                      _section('MANAGE'),
                      _item(StaffRoute.students, 'Students', Icons.people_outline),
                      _item(StaffRoute.teachers, 'Teachers', Icons.badge_outlined),
                      _item(StaffRoute.passOrders, 'Pass Orders', Icons.shopping_cart_outlined),
                      _item(StaffRoute.passRefunds, 'Pass Refunds', Icons.currency_exchange_outlined),
                      _item(StaffRoute.auditLogs, 'Audit Logs', Icons.history_outlined),
                    ],
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(border: Border(top: BorderSide(color: Colors.white.withValues(alpha: 0.1)))),
                child: Column(
                  children: [
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.public_rounded, color: Color(0xFFCBD5E1), size: 19),
                      title: const Text('Student Portal', style: TextStyle(color: Color(0xFFE2E8F0), fontSize: 13, fontWeight: FontWeight.w600)),
                      onTap: () {
                        Navigator.pop(context);
                        widget.onSwitchToStudent();
                      },
                    ),
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.logout_rounded, color: Color(0xFFFCA5A5), size: 19),
                      title: const Text('Logout', style: TextStyle(color: Color(0xFFFCA5A5), fontSize: 13, fontWeight: FontWeight.w600)),
                      onTap: () {
                        Navigator.pop(context);
                        widget.onLogout();
                      },
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      body: _buildBody(),
    );
  }
}
