import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../widgets/exam_icon.dart';
import '../courses/course_list_screen.dart';
import '../modules/preparena_screens.dart';
import '../engineering/engineering_screens.dart';
import '../practice_hub/practice_hub_screens.dart';
import '../exam_selection/exam_selection_screens.dart';
import '../parity/web_parity_screens.dart';
import '../tests/exam_screen.dart';

String _resolveMedia(dynamic raw) {
  final s = (raw ?? '').toString().trim();
  if (s.isEmpty) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('/api/v1/')) return '${apiBase.replaceAll('/api/v1', '')}$s';
  return '$apiBase${s.startsWith('/') ? '' : '/'}$s';
}

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n <= 0) return 'FREE';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(0)}';
}

int _discountPct(dynamic origRaw, dynamic sellRaw, dynamic given) {
  final g = int.tryParse(given?.toString() ?? '') ?? 0;
  if (g > 0) return g;
  final orig = num.tryParse(origRaw?.toString() ?? '0') ?? 0;
  final sell = num.tryParse(sellRaw?.toString() ?? '0') ?? 0;
  if (orig > sell && orig > 0) {
    return (((orig - sell) / orig) * 100).round();
  }
  return 0;
}

class HomeDashboardScreen extends StatefulWidget {
  final ApiClient api;
  final void Function(int tabIndex) onSwitchTab;
  final bool showSearch;
  final VoidCallback? onCloseSearch;

  const HomeDashboardScreen({
    super.key,
    required this.api,
    required this.onSwitchTab,
    this.showSearch = false,
    this.onCloseSearch,
  });

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  final _searchCtrl = TextEditingController();
  Timer? _debounce;
  Map<String, dynamic>? overview;
  Map<String, dynamic>? passStatus;
  Map<String, dynamic>? searchResults;
  String examTab = 'all';
  bool searching = false;
  bool loading = true;
  bool isAdmin = false;
  String? err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final results = await Future.wait<Map<String, dynamic>>([
        widget.api.dio.get('/public/overview').then((r) => Map<String, dynamic>.from(r.data)),
        widget.api.dio.get('/pass/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
      ]);
      if (!mounted) return;
      final role = (results[2]['role'] ?? '').toString();
      setState(() {
        overview = results[0];
        passStatus = results[1];
        isAdmin = role == 'admin' || role == 'super_admin';
      });
    } catch (e) {
      // Fallback gracefully to /home if /public/overview fails
      try {
        final r = await widget.api.dio.get('/home');
        if (!mounted) return;
        final h = Map<String, dynamic>.from(r.data);
        setState(() {
          isAdmin = false;
          overview = {
            'stats': null,
            'categories': h['categories'] ?? [],
            'exams': h['exams'] ?? [],
            'popularCourses': h['recommendedCourses'] ?? [],
            'popularTestSeries': h['recommendedTestSeries'] ?? [],
            'currentAffairs': h['currentAffairs'] ?? [],
            'jobNotifications': h['jobNotifications'] ?? [],
            'selections': h['selections'] ?? [],
            'freeMockTests': [],
            'passPlans': [],
            'visibility': {},
          };
          passStatus = h['passStatus'] is Map ? Map<String, dynamic>.from(h['passStatus']) : null;
        });
      } catch (e2) {
        if (mounted) setState(() => err = formatApiError(e));
      }
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _onSearchChanged(String raw) {
    _debounce?.cancel();
    final q = raw.trim();
    if (q.length < 2) {
      setState(() {
        searchResults = null;
        searching = false;
      });
      return;
    }
    setState(() => searching = true);
    _debounce = Timer(const Duration(milliseconds: 300), () async {
      try {
        final r = await widget.api.dio.get('/search', queryParameters: {'q': q});
        if (!mounted) return;
        setState(() => searchResults = Map<String, dynamic>.from(r.data));
      } catch (_) {
        if (!mounted) return;
        setState(() => searchResults = {});
      } finally {
        if (mounted) setState(() => searching = false);
      }
    });
  }

  void _open(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _skeleton(250, radius: 22),
          const SizedBox(height: 20),
          _skeleton(24, width: 160),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 3,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 0.92,
            children: List.generate(6, (_) => _skeleton(100, radius: 16)),
          ),
        ],
      );
    }

    if (err != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, color: Color(0xFFDC2626), size: 42),
              const SizedBox(height: 10),
              Text(err!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13)),
              const SizedBox(height: 14),
              FilledButton.icon(onPressed: _load, icon: const Icon(Icons.refresh, size: 18), label: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final d = overview!;
    final stats = d['stats'] is Map ? Map<String, dynamic>.from(d['stats']) : <String, dynamic>{};
    final visibility = d['visibility'] is Map ? Map<String, dynamic>.from(d['visibility']) : <String, dynamic>{};
    final categories = List<dynamic>.from(d['categories'] ?? []);
    final exams = List<dynamic>.from(d['exams'] ?? []);
    final courses = List<dynamic>.from(d['popularCourses'] ?? []);
    final series = List<dynamic>.from(d['popularTestSeries'] ?? []);
    final freeMocks = List<dynamic>.from(d['freeMockTests'] ?? []);
    final passPlans = List<dynamic>.from(d['passPlans'] ?? []);
    final affairs = List<dynamic>.from(d['currentAffairs'] ?? []);
    final jobs = List<dynamic>.from(d['jobNotifications'] ?? []);
    final selections = List<dynamic>.from(d['selections'] ?? []);

    final examsCount = stats['examsCount'] ?? exams.length;
    final coursesCount = stats['coursesCount'] ?? courses.length;
    final testsCount = stats['testsCount'] ?? 0;

    final filteredExams = exams
        .where((e) => examTab == 'all' || (e['categorySlug'] ?? '').toString() == examTab)
        .take(12)
        .toList();

    final hasSearchQuery = _searchCtrl.text.trim().length >= 2;
    final sr = searchResults;
    final searchSeries = List<dynamic>.from(sr?['testSeries'] ?? []);
    final searchCourses = List<dynamic>.from(sr?['courses'] ?? []);
    final searchNotes = List<dynamic>.from(sr?['notes'] ?? []);
    final searchBooks = List<dynamic>.from(sr?['books'] ?? []);
    final searchExams = List<dynamic>.from(sr?['exams'] ?? []);
    final totalHits = searchSeries.length + searchCourses.length + searchNotes.length + searchBooks.length + searchExams.length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 28),
        children: [
          // Toggleable Search Bar (keeps top uncluttered just like website)
          if (widget.showSearch) ...[
            _buildSearchBox(hasSearchQuery, totalHits, searchSeries, searchCourses, searchNotes, searchBooks, searchExams),
            const SizedBox(height: 12),
          ],

          // Expired Pass Strip
          if (passStatus?['state'] == 'expired') ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF2F2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFFECACA)),
              ),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Your EngineersGuru Pass has expired. Renew to continue premium access.',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFFB91C1C)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    style: FilledButton.styleFrom(backgroundColor: const Color(0xFFDC2626), padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6)),
                    onPressed: () => widget.onSwitchTab(3),
                    child: const Text('Renew', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                  ),
                ],
              ),
            ),
          ],

          // Admin Offer Strip
          if (visibility['showOfferBanner'] != false && (visibility['offerBannerText'] ?? '').toString().trim().isNotEmpty) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              margin: const EdgeInsets.only(bottom: 12),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [Color(0xFFF59E0B), Color(0xFFF97316)]),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Icon(Icons.auto_awesome, color: Colors.white, size: 16),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      visibility['offerBannerText'].toString(),
                      style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: () => widget.onSwitchTab(3),
                    style: TextButton.styleFrom(backgroundColor: Colors.white.withValues(alpha: 0.22), foregroundColor: Colors.white, padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), minimumSize: Size.zero),
                    child: const Text('View →', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                  ),
                ],
              ),
            ),
          ],

          // 1. HERO CARD (Exact Match to Website Screenshot)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFFEEF2FF), Color(0xFFFFFFFF), Color(0xFFECFDF5)],
              ),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFE0E7FF)),
              boxShadow: [
                BoxShadow(
                  color: primaryIndigo.withValues(alpha: 0.05),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: primaryIndigo.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.workspace_premium_outlined, size: 13, color: primaryIndigo),
                      SizedBox(width: 5),
                      Text(
                        'LEARN. PRACTICE. CRACK IT.',
                        style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: primaryIndigo, letterSpacing: 0.6),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Crack Your Dream Govt. & Engineering Exam',
                  style: TextStyle(fontSize: 25, fontWeight: FontWeight.w900, height: 1.15, color: navy, letterSpacing: -0.4),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Get exam-level mock tests, live classes, previous year papers, practice questions and study notes for SSC, Railway, GATE, PSU & State Exams — all in one place.',
                  style: TextStyle(fontSize: 12.5, height: 1.45, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    OutlinedButton(
                      onPressed: () => widget.onSwitchTab(2),
                      style: OutlinedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF047857),
                        side: const BorderSide(color: Color(0xFF059669)),
                        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text('Explore Test Series', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    ),
                    FilledButton(
                      onPressed: () => widget.onSwitchTab(1),
                      style: FilledButton.styleFrom(
                        backgroundColor: primaryIndigo,
                        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text('Explore Courses', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    ),
                  ],
                ),
                if (isAdmin && stats.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(child: _statCard(examsCount.toString(), 'Active Exams')),
                      const SizedBox(width: 8),
                      Expanded(child: _statCard(coursesCount.toString(), 'Published Courses')),
                      const SizedBox(width: 8),
                      Expanded(child: _statCard(testsCount.toString(), 'Published Tests')),
                    ],
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Live platform counts from PostgreSQL database (Admin only).',
                    style: TextStyle(fontSize: 9.5, color: Color(0xFF64748B)),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 24),

          // 2. POPULAR EXAMS (Exact Match to Website Screenshot)
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Popular Exams', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: navy)),
                    SizedBox(height: 2),
                    Text(
                      'Explore syllabus, exam patterns, courses and mock tests for every category.',
                      style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: () => _open(ExamSelectionScreen(api: widget.api)),
                style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 6), minimumSize: Size.zero),
                child: const Text('Explore All →', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: primaryIndigo)),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Category Filter Chips (solid indigo active, white outlined inactive)
          SizedBox(
            height: 36,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                _catChip('All', 'all'),
                for (final cat in categories)
                  Padding(
                    padding: const EdgeInsets.only(left: 8),
                    child: _catChip(cat['name']?.toString() ?? '', cat['slug']?.toString() ?? ''),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // 3-Column Exam Card Grid with Colored Rounded-Square ExamIcon
          if (filteredExams.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: const Center(child: Text('No exams found in this category yet.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B)))),
            )
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: 0.9,
              ),
              itemCount: filteredExams.length,
              itemBuilder: (_, idx) {
                final ex = Map<String, dynamic>.from(filteredExams[idx]);
                final shortLabel = (ex['shortName'] ?? ex['name'] ?? '').toString();
                final catName = (ex['categoryName'] ?? '').toString();
                return InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () {
                    final slug = (ex['slug'] ?? '').toString();
                    if (slug.isNotEmpty) {
                      _open(ExamOverviewScreen(api: widget.api, slug: slug, title: shortLabel));
                    } else {
                      widget.onSwitchTab(2);
                    }
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.025),
                          blurRadius: 6,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        ExamIcon(
                          name: (ex['name'] ?? '').toString(),
                          shortName: shortLabel,
                          slug: ex['slug']?.toString(),
                          categorySlug: ex['categorySlug']?.toString(),
                          logoUrl: ex['logoUrl']?.toString(),
                          size: 46,
                        ),
                        const SizedBox(height: 9),
                        Text(
                          shortLabel,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: navy),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          catName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 9.5, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          const SizedBox(height: 24),

          // 3. TOP COURSES
          if (courses.isNotEmpty) ...[
            _sectionHeader(
              icon: Icons.school_outlined,
              iconColor: primaryIndigo,
              title: 'Top Courses',
              subtitle: 'Branch-wise recorded lectures, live classes & PDFs.',
              actionLabel: 'View All →',
              onAction: () => widget.onSwitchTab(1),
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 266,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: courses.take(8).length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, idx) => _courseCard(Map<String, dynamic>.from(courses[idx])),
              ),
            ),
            const SizedBox(height: 24),
          ],

          // 4. POPULAR TEST SERIES
          if (series.isNotEmpty) ...[
            _sectionHeader(
              icon: Icons.assignment_outlined,
              iconColor: const Color(0xFF059669),
              title: 'Popular Test Series',
              subtitle: 'Full-length mocks, subject & chapter tests.',
              actionLabel: 'Explore All →',
              onAction: () => widget.onSwitchTab(2),
            ),
            const SizedBox(height: 12),
            for (final raw in series.take(4)) _testSeriesCard(Map<String, dynamic>.from(raw)),
            const SizedBox(height: 20),
          ],

          // 5. ENGINEERING HUB + QUICK PREP MODULES
          _quickToolStrip(),
          const SizedBox(height: 20),

          // 6. FREE MOCK TESTS
          if (freeMocks.isNotEmpty) ...[
            const Text('Try Free Mock Tests Now', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: navy)),
            const SizedBox(height: 8),
            for (final raw in freeMocks.take(3))
              Builder(builder: (_) {
                final t = Map<String, dynamic>.from(raw);
                return Card(
                  child: ListTile(
                    leading: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(10)),
                      child: const Icon(Icons.play_arrow_rounded, color: Color(0xFF059669)),
                    ),
                    title: Text(t['title']?.toString() ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    subtitle: Text('${t['durationMin'] ?? 0}m · ${t['questionCount'] ?? 0} Qs', style: const TextStyle(fontSize: 11)),
                    trailing: FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6)),
                      onPressed: () => _open(ExamScreen(api: widget.api, testId: t['id'].toString())),
                      child: const Text('Start', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                    ),
                  ),
                );
              }),
            const SizedBox(height: 20),
          ],

          // 7. ENGINEERSGURU PASS GRADIENT BANNER
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF312E81), primaryIndigo, Color(0xFF059669)]),
              borderRadius: BorderRadius.circular(22),
              boxShadow: [
                BoxShadow(color: primaryIndigo.withValues(alpha: 0.25), blurRadius: 14, offset: const Offset(0, 6)),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.workspace_premium, color: Color(0xFFFCD34D), size: 18),
                    SizedBox(width: 6),
                    Text('ENGINEERSGURU PASS', style: TextStyle(color: Color(0xFFFCD34D), fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.8)),
                  ],
                ),
                const SizedBox(height: 6),
                const Text('One Pass for All Competitive Exams', style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
                const SizedBox(height: 4),
                Text(
                  passPlans.isNotEmpty
                      ? 'Plans starting at ${_inr(passPlans.first['pricePaise'])} · Unlimited mocks, PYP & E-Books'
                      : 'Unlock unlimited mock tests, PYPs, E-Books & notes.',
                  style: const TextStyle(color: Color(0xFFE0E7FF), fontSize: 12),
                ),
                const SizedBox(height: 14),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: primaryIndigo),
                  onPressed: () => widget.onSwitchTab(3),
                  child: const Text('Compare All Plans →', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          // 8. CURRENT AFFAIRS
          if (affairs.isNotEmpty) ...[
            _sectionHeader(
              icon: Icons.newspaper_outlined,
              iconColor: const Color(0xFF0284C7),
              title: 'Daily Current Affairs',
              subtitle: 'Stay updated with exam-focused GK & news.',
              actionLabel: 'Read All →',
              onAction: () => _open(CurrentAffairsScreen(api: widget.api)),
            ),
            const SizedBox(height: 10),
            for (final raw in affairs.take(3))
              Builder(builder: (_) {
                final ca = Map<String, dynamic>.from(raw);
                final isFree = ca['accessType'] == null || ca['accessType'] == 'free' || (num.tryParse(ca['pricePaise']?.toString() ?? '0') ?? 0) == 0;
                return Card(
                  child: ListTile(
                    onTap: () => _open(CurrentAffairsScreen(api: widget.api)),
                    title: Text(ca['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    subtitle: Text('${(ca['category'] ?? '').toString().toUpperCase()} · ${ca['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                      decoration: BoxDecoration(
                        color: isFree ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Text(isFree ? 'FREE' : 'PASS', style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: isFree ? const Color(0xFF047857) : const Color(0xFFB45309))),
                    ),
                  ),
                );
              }),
            const SizedBox(height: 18),
          ],

          // 9. GOVT JOBS
          if (jobs.isNotEmpty) ...[
            _sectionHeader(
              icon: Icons.work_outline,
              iconColor: const Color(0xFFB91C1C),
              title: 'Latest Govt. Jobs',
              subtitle: 'Verified exam notifications & vacancies.',
              actionLabel: 'See All →',
              onAction: () => _open(JobsScreen(api: widget.api)),
            ),
            const SizedBox(height: 10),
            for (final raw in jobs.take(3))
              Builder(builder: (_) {
                final j = Map<String, dynamic>.from(raw);
                return Card(
                  child: ListTile(
                    onTap: () => _open(JobsScreen(api: widget.api)),
                    leading: const Icon(Icons.work_outline, color: primaryIndigo),
                    title: Text(j['title']?.toString() ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    subtitle: Text('${j['organization'] ?? ''} · ${j['vacancies'] ?? ''}', style: const TextStyle(fontSize: 11)),
                  ),
                );
              }),
            const SizedBox(height: 18),
          ],

          // 10. SELECTIONS
          if (selections.isNotEmpty) ...[
            _sectionHeader(
              icon: Icons.emoji_events_outlined,
              iconColor: const Color(0xFFF59E0B),
              title: 'Student Success Stories',
              subtitle: 'Consent-verified selections across exams.',
              actionLabel: 'See All →',
              onAction: () => _open(SelectionsScreen(api: widget.api)),
            ),
            const SizedBox(height: 10),
            for (final raw in selections.take(3))
              Builder(builder: (_) {
                final s = Map<String, dynamic>.from(raw);
                return Card(
                  child: ListTile(
                    leading: const Icon(Icons.emoji_events, color: Color(0xFFF59E0B)),
                    title: Text('${s['studentName']} · ${s['rankLabel']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    subtitle: Text('${s['postName']} (${s['year']})', style: const TextStyle(fontSize: 11)),
                  ),
                );
              }),
          ],
        ],
      ),
    );
  }

  Widget _statCard(String value, String label) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.9),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: navy)),
            const SizedBox(height: 2),
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
          ],
        ),
      );

  Widget _catChip(String label, String key) {
    final active = examTab == key;
    return InkWell(
      borderRadius: BorderRadius.circular(999),
      onTap: () => setState(() => examTab = key),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 8),
        decoration: BoxDecoration(
          color: active ? primaryIndigo : Colors.white,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: active ? primaryIndigo : const Color(0xFFE2E8F0)),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }

  Widget _sectionHeader({
    required IconData icon,
    required Color iconColor,
    required String title,
    required String subtitle,
    required String actionLabel,
    required VoidCallback onAction,
  }) =>
      Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(icon, color: iconColor, size: 20),
                    const SizedBox(width: 6),
                    Expanded(child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: navy))),
                  ],
                ),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
              ],
            ),
          ),
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 6), minimumSize: Size.zero),
            child: Text(actionLabel, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: primaryIndigo)),
          ),
        ],
      );

  Widget _courseCard(Map<String, dynamic> c) {
    final thumb = _resolveMedia(c['thumbnailUrl']);
    final isFree = (num.tryParse(c['pricePaise']?.toString() ?? '0') ?? 0) == 0;
    final pct = _discountPct(c['originalPricePaise'], c['pricePaise'], c['discountPercent']);
    final orig = num.tryParse(c['originalPricePaise']?.toString() ?? '0') ?? 0;
    return SizedBox(
      width: 230,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 116,
              width: double.infinity,
              child: thumb.isNotEmpty
                  ? Image.network(
                      thumb,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => _courseFallback(),
                    )
                  : _courseFallback(),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(11),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(
                            color: isFree ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            isFree ? 'FREE' : 'PREMIUM',
                            style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: isFree ? const Color(0xFF047857) : const Color(0xFFB45309)),
                          ),
                        ),
                        if ((c['examName'] ?? '').toString().isNotEmpty) ...[
                          const SizedBox(width: 5),
                          Expanded(
                            child: Text(
                              c['examName'].toString(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: primaryIndigo),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(c['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: navy)),
                    const Spacer(),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (pct > 0 && orig > 0)
                                Text(
                                  '${_inr(orig)} ($pct% OFF)',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: Color(0xFF059669)),
                                ),
                              Text(
                                isFree ? 'FREE' : _inr(c['pricePaise']),
                                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: isFree ? const Color(0xFF059669) : navy),
                              ),
                            ],
                          ),
                        ),
                        FilledButton(
                          style: FilledButton.styleFrom(backgroundColor: primaryIndigo, padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6), minimumSize: Size.zero),
                          onPressed: () => _open(CourseDetailScreen(api: widget.api, course: c)),
                          child: const Text('View', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _courseFallback() => Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFFEEF2FF), Color(0xFFCCFBF1)]),
        ),
        child: const Center(child: Icon(Icons.play_circle_fill_rounded, color: primaryIndigo, size: 42)),
      );

  Widget _testSeriesCard(Map<String, dynamic> ts) {
    final isFree = ts['accessType'] == 'FREE';
    final total = ts['totalTests'] ?? ts['testsCount'] ?? 0;
    final freeCount = ts['freeTests'] ?? 0;
    return Card(
      child: ListTile(
        onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'].toString(), title: ts['title']?.toString() ?? 'Test Series')),
        leading: Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)),
          child: const Icon(Icons.assignment_outlined, color: Color(0xFF059669)),
        ),
        title: Text(ts['title']?.toString() ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
        subtitle: Text('$total Total Tests · $freeCount Free', style: const TextStyle(fontSize: 11, color: primaryIndigo, fontWeight: FontWeight.w600)),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
          decoration: BoxDecoration(
            color: isFree ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
            borderRadius: BorderRadius.circular(99),
          ),
          child: Text(isFree ? 'FREE' : 'PASS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: isFree ? const Color(0xFF047857) : const Color(0xFFB45309))),
        ),
      ),
    );
  }

  Widget _quickToolStrip() {
    final items = [
      ('Engineering\nHub', Icons.engineering, const Color(0xFF4338CA), () => _open(EngineeringHubScreen(api: widget.api))),
      ('E-Books &\nPDFs', Icons.menu_book_rounded, const Color(0xFF047857), () => _open(BooksScreen(api: widget.api))),
      ('Daily\nQuizzes', Icons.local_fire_department, const Color(0xFFEA580C), () => _open(QuizzesScreen(api: widget.api))),
      ('Practice\nBank', Icons.track_changes, const Color(0xFF0284C7), () => _open(PracticeHubScreen(api: widget.api))),
    ];
    return Row(
      children: [
        for (var idx = 0; idx < items.length; idx++) ...[
          if (idx > 0) const SizedBox(width: 8),
          Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: items[idx].$4,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  children: [
                    Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: items[idx].$3.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(items[idx].$2, color: items[idx].$3, size: 19),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      items[idx].$1,
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, height: 1.2, color: navy),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSearchBox(
    bool hasQuery,
    int totalHits,
    List<dynamic> searchSeries,
    List<dynamic> searchCourses,
    List<dynamic> searchNotes,
    List<dynamic> searchBooks,
    List<dynamic> searchExams,
  ) =>
      Column(
        children: [
          TextField(
            controller: _searchCtrl,
            autofocus: true,
            onChanged: _onSearchChanged,
            decoration: InputDecoration(
              hintText: 'Search exams, test series, courses, e-books...',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: IconButton(
                icon: const Icon(Icons.close),
                onPressed: () {
                  _searchCtrl.clear();
                  _onSearchChanged('');
                  widget.onCloseSearch?.call();
                },
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 14),
            ),
          ),
          if (hasQuery)
            Card(
              child: searching
                  ? const Padding(padding: EdgeInsets.all(14), child: Center(child: CircularProgressIndicator()))
                  : totalHits == 0
                      ? const Padding(padding: EdgeInsets.all(14), child: Text('No matching results found.'))
                      : Column(
                          children: [
                            for (final ts in searchSeries)
                              ListTile(dense: true, leading: const Icon(Icons.assignment, color: primaryIndigo), title: Text(ts['title'] ?? ''), subtitle: const Text('Test Series'), onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'], title: ts['title'] ?? ''))),
                            for (final c in searchCourses)
                              ListTile(dense: true, leading: const Icon(Icons.school, color: accentTeal), title: Text(c['title'] ?? ''), subtitle: const Text('Course'), onTap: () => widget.onSwitchTab(1)),
                            for (final n in searchNotes)
                              ListTile(dense: true, leading: const Icon(Icons.description, color: Color(0xFF7C3AED)), title: Text(n['title'] ?? ''), subtitle: const Text('Study Note'), onTap: () => _open(StudyNotesScreen(api: widget.api))),
                            for (final b in searchBooks)
                              ListTile(dense: true, leading: const Icon(Icons.menu_book, color: Color(0xFF047857)), title: Text(b['title'] ?? ''), subtitle: const Text('E-Book'), onTap: () => _open(BooksScreen(api: widget.api))),
                            for (final ex in searchExams)
                              ListTile(dense: true, leading: const Icon(Icons.school_outlined, color: primaryIndigo), title: Text(ex['name'] ?? ''), subtitle: const Text('Exam'), onTap: () => _open(ExamOverviewScreen(api: widget.api, slug: (ex['slug'] ?? '').toString(), title: (ex['name'] ?? '').toString()))),
                          ],
                        ),
            ),
        ],
      );

  Widget _skeleton(double height, {double? width, double radius = 12}) => Container(
        height: height,
        width: width,
        decoration: BoxDecoration(
          color: const Color(0xFFE2E8F0),
          borderRadius: BorderRadius.circular(radius),
        ),
      );
}
