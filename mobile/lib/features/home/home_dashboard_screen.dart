import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../courses/course_list_screen.dart';
import '../modules/preparena_screens.dart';
import '../engineering/engineering_screens.dart';
import '../practice_hub/practice_hub_screens.dart';
import '../ecosystem/ecosystem_screens.dart';
import '../parity/web_parity_screens.dart';
import '../tests/exam_screen.dart';

class HomeDashboardScreen extends StatefulWidget {
  final ApiClient api;
  final void Function(int tabIndex) onSwitchTab;
  const HomeDashboardScreen({super.key, required this.api, required this.onSwitchTab});

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  final _searchCtrl = TextEditingController();
  Timer? _debounce;
  Map<String, dynamic>? home;
  Map<String, dynamic>? searchResults;
  bool searching = false;
  String? err;
  bool loading = true;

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

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.get('/home');
      setState(() => home = Map<String, dynamic>.from(r.data));
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _open(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (err != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(err!, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final d = home!;
    final passState = d['passStatus']?['state']?.toString() ?? 'never';
    final banners = List<dynamic>.from(d['banners'] ?? []);
    final recentAttempts = List<dynamic>.from(d['recentAttempts'] ?? []);
    final categories = List<dynamic>.from(d['categories'] ?? []);
    final exams = List<dynamic>.from(d['exams'] ?? []);
    final series = List<dynamic>.from(d['recommendedTestSeries'] ?? []);
    final courses = List<dynamic>.from(d['recommendedCourses'] ?? []);
    final jobs = List<dynamic>.from(d['jobNotifications'] ?? []);
    final affairs = List<dynamic>.from(d['currentAffairs'] ?? []);
    final selections = List<dynamic>.from(d['selections'] ?? []);

    final quickActions = [
      ('Test Series', Icons.assignment, const Color(0xFF4338CA), () => widget.onSwitchTab(2)),
      ('Quizzes', Icons.local_fire_department, const Color(0xFFB45309), () => _open(QuizzesScreen(api: widget.api))),
      ('Practice', Icons.track_changes, const Color(0xFF0F766E), () => _open(PracticeHubScreen(api: widget.api))),
      ('Planner', Icons.calendar_today, const Color(0xFF0369A1), () => _open(StudyPlannerScreen(api: widget.api))),
      ('Analytics', Icons.analytics, const Color(0xFF4338CA), () => _open(AnalyticsScreen(api: widget.api))),
      ('Revision', Icons.auto_stories, const Color(0xFF7C3AED), () => _open(SmartRevisionScreen(api: widget.api))),
      ('PYP', Icons.history_edu, const Color(0xFF1D4ED8), () => _open(PypScreen(api: widget.api))),
      ('Study Notes', Icons.description, const Color(0xFF7C3AED), () => _open(StudyNotesScreen(api: widget.api))),
      ('Books', Icons.menu_book, const Color(0xFF047857), () => _open(BooksScreen(api: widget.api))),
      ('Current Aff.', Icons.newspaper, const Color(0xFF0369A1), () => _open(CurrentAffairsScreen(api: widget.api))),
      ('Govt. Jobs', Icons.work_outline, const Color(0xFFB91C1C), () => _open(JobsScreen(api: widget.api))),
      ('Rank Pred.', Icons.trending_up, const Color(0xFF4338CA), () => _open(RankPredictorScreen(api: widget.api))),
      ('Doubts', Icons.help_outline, const Color(0xFF0F766E), () => _open(DoubtsScreen(api: widget.api))),
      ('Refer & Earn', Icons.share, const Color(0xFF15803D), () => _open(ReferScreen(api: widget.api))),
      ('Selections', Icons.emoji_events, const Color(0xFFB45309), () => _open(SelectionsScreen(api: widget.api))),
      ('Contact Us', Icons.mail_outline, const Color(0xFF334155), () => _open(ContactScreen(api: widget.api))),
      ('Calendar', Icons.calendar_month, const Color(0xFF0369A1), () => _open(ExamCalendarScreen(api: widget.api))),
    ];

    final sr = searchResults;
    final hasSearchQuery = _searchCtrl.text.trim().length >= 2;
    final searchSeries = List<dynamic>.from(sr?['testSeries'] ?? []);
    final searchCourses = List<dynamic>.from(sr?['courses'] ?? []);
    final searchNotes = List<dynamic>.from(sr?['notes'] ?? []);
    final searchBooks = List<dynamic>.from(sr?['books'] ?? []);
    final searchAffairs = List<dynamic>.from(sr?['currentAffairs'] ?? []);
    final searchExams = List<dynamic>.from(sr?['exams'] ?? []);
    final totalHits = searchSeries.length + searchCourses.length + searchNotes.length + searchBooks.length + searchAffairs.length + searchExams.length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          // Live Search Bar
          TextField(
            controller: _searchCtrl,
            onChanged: _onSearchChanged,
            decoration: InputDecoration(
              hintText: 'Search exams, test series, courses, notes...',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: _searchCtrl.text.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.clear),
                      onPressed: () {
                        _searchCtrl.clear();
                        _onSearchChanged('');
                      },
                    ),
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(vertical: 0, horizontal: 14),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
              ),
            ),
          ),
          if (hasSearchQuery) ...[
            const SizedBox(height: 8),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: searching
                    ? const Padding(padding: EdgeInsets.all(12), child: Center(child: CircularProgressIndicator()))
                    : totalHits == 0
                        ? const Padding(padding: EdgeInsets.all(12), child: Text('No matching results found.'))
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              for (final ts in searchSeries)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.assignment, color: primaryIndigo),
                                  title: Text(ts['title'] ?? ''),
                                  subtitle: Text('Test Series · ${ts['accessType'] ?? ''}'),
                                  onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'], title: ts['title'] ?? '')),
                                ),
                              for (final c in searchCourses)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.play_circle_fill, color: accentTeal),
                                  title: Text(c['title'] ?? ''),
                                  subtitle: const Text('Course'),
                                  onTap: () => widget.onSwitchTab(1),
                                ),
                              for (final n in searchNotes)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.description, color: Color(0xFF7C3AED)),
                                  title: Text(n['title'] ?? ''),
                                  subtitle: const Text('Study Note'),
                                  onTap: () => _open(StudyNotesScreen(api: widget.api)),
                                ),
                              for (final b in searchBooks)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.menu_book, color: Color(0xFF047857)),
                                  title: Text(b['title'] ?? ''),
                                  subtitle: const Text('Book'),
                                  onTap: () => _open(BooksScreen(api: widget.api)),
                                ),
                              for (final ca in searchAffairs)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.newspaper, color: Color(0xFF0369A1)),
                                  title: Text(ca['title'] ?? ''),
                                  subtitle: const Text('Current Affairs'),
                                  onTap: () => _open(CurrentAffairsScreen(api: widget.api)),
                                ),
                              for (final ex in searchExams)
                                ListTile(
                                  dense: true,
                                  leading: const Icon(Icons.school, color: primaryIndigo),
                                  title: Text(ex['name'] ?? ''),
                                  subtitle: const Text('Exam'),
                                  onTap: () => widget.onSwitchTab(2),
                                ),
                            ],
                          ),
              ),
            ),
          ],
          const SizedBox(height: 12),

          // Hero Banner
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [primaryIndigo, accentTeal]),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'PrepArena Pass · ${passState.toUpperCase()}',
                  style: const TextStyle(color: Color(0xFFCCFBF1), fontSize: 12, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Crack SSC, Railways, Banking, UPSC & State Exams',
                  style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  children: [
                    ElevatedButton(
                      onPressed: () => widget.onSwitchTab(3),
                      style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: primaryIndigo),
                      child: const Text('Explore Pass'),
                    ),
                    OutlinedButton(
                      onPressed: () => _open(QuizzesScreen(api: widget.api)),
                      style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white70)),
                      child: const Text('Free Quiz'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Promo Banners
          if (banners.isNotEmpty) ...[
            SizedBox(
              height: 92,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: banners.length,
                separatorBuilder: (_, __) => const SizedBox(width: 10),
                itemBuilder: (_, i) {
                  final b = banners[i];
                  return Container(
                    width: 260,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEEF2FF),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFC7D2FE)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(b['title'] ?? '', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: primaryIndigo)),
                        const SizedBox(height: 4),
                        Text(b['subtitle'] ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: Color(0xFF334155))),
                      ],
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 16),
          ],

          // Recent Attempts (Continue Learning)
          if (recentAttempts.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Recent Attempts', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                TextButton(onPressed: () => _open(AttemptHistoryScreen(api: widget.api)), child: const Text('History')),
              ],
            ),
            for (final a in recentAttempts.take(3))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.history, color: primaryIndigo),
                  title: Text(a['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  subtitle: Text('${a['status']} · Score ${a['score'] ?? '-'} · Accuracy ${a['accuracy'] ?? '-'}%'),
                  trailing: a['testId'] == null
                      ? null
                      : TextButton(
                          onPressed: () => _open(ExamScreen(api: widget.api, testId: a['testId'])),
                          child: const Text('Retake'),
                        ),
                ),
              ),
            const SizedBox(height: 12),
          ],

          // Engineering Exam Prep Highlight Card
          Card(
            color: const Color(0xFFEEF2FF),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: const BorderSide(color: Color(0xFFC7D2FE)),
            ),
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              leading: const CircleAvatar(
                backgroundColor: primaryIndigo,
                child: Icon(Icons.engineering, color: Colors.white),
              ),
              title: const Text('Engineering Hub · SSC JE, GATE & RRB JE',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5, color: navy)),
              subtitle: const Text('CE · ME · EE · EC · CS · IN · MCQ / MSQ / NAT mocks',
                  style: TextStyle(fontSize: 11.5)),
              trailing: const Icon(Icons.arrow_forward_ios, size: 16, color: primaryIndigo),
              onTap: () => _open(EngineeringHubScreen(api: widget.api)),
            ),
          ),
          const SizedBox(height: 12),

          // All Modules Grid
          const Text('All Prep Modules', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          const SizedBox(height: 10),
          GridView.count(
            crossAxisCount: 4,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 0.88,
            children: [
              for (final a in quickActions)
                InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: a.$4,
                  child: Container(
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    padding: const EdgeInsets.all(6),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        CircleAvatar(
                          radius: 18,
                          backgroundColor: a.$3.withValues(alpha: 0.12),
                          child: Icon(a.$2, color: a.$3, size: 19),
                        ),
                        const SizedBox(height: 5),
                        Text(a.$1, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 18),

          // Exam Categories
          if (categories.isNotEmpty) ...[
            const Text('Exam Categories', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            SizedBox(
              height: 40,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: categories.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, i) => Chip(label: Text(categories[i]['name'] ?? '')),
              ),
            ),
            const SizedBox(height: 12),
          ],

          // Popular Exams
          if (exams.isNotEmpty) ...[
            const Text('Popular Exams', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final ex in exams.take(10))
                  ActionChip(
                    label: Text(ex['shortName'] ?? ex['name'] ?? ''),
                    onPressed: () => widget.onSwitchTab(2),
                  ),
              ],
            ),
            const SizedBox(height: 16),
          ],

          // Recommended Test Series
          if (series.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Recommended Test Series', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                TextButton(onPressed: () => widget.onSwitchTab(2), child: const Text('View all')),
              ],
            ),
            for (final ts in series.take(4))
              Card(
                child: ListTile(
                  title: Text(ts['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text('${ts['testsCount'] ?? 0} tests · ${ts['accessType']}'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'], title: ts['title'] ?? '')),
                ),
              ),
            const SizedBox(height: 12),
          ],

          // Recommended Courses
          if (courses.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Super Coaching Courses', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                TextButton(onPressed: () => _open(Scaffold(appBar: AppBar(title: const Text('Courses')), body: CourseListScreen(api: widget.api))), child: const Text('View all')),
              ],
            ),
            for (final c in courses.take(3))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.play_circle_fill, color: accentTeal),
                  title: Text(c['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text(c['pricePaise'] == 0 ? 'Free' : '₹${(c['pricePaise'] ?? 0) ~/ 100}'),
                  onTap: () => widget.onSwitchTab(1),
                ),
              ),
            const SizedBox(height: 12),
          ],

          // Govt Job Updates
          if (jobs.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Latest Govt. Job Updates', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                TextButton(onPressed: () => _open(JobsScreen(api: widget.api)), child: const Text('See all')),
              ],
            ),
            for (final j in jobs.take(3))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.work, color: primaryIndigo),
                  title: Text(j['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  subtitle: Text('${j['organization']} · ${j['vacancies'] ?? ''}'),
                ),
              ),
            const SizedBox(height: 12),
          ],

          // Current Affairs
          if (affairs.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Daily Current Affairs', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                TextButton(onPressed: () => _open(CurrentAffairsScreen(api: widget.api)), child: const Text('Read all')),
              ],
            ),
            for (final ca in affairs.take(3))
              Card(
                child: ListTile(
                  title: Text(ca['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  subtitle: Text(ca['summary'] ?? ''),
                ),
              ),
            const SizedBox(height: 12),
          ],

          // Verified Selections
          if (selections.isNotEmpty) ...[
            const Text('Our Selections (Verified)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            for (final s in selections.take(3))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.emoji_events, color: Color(0xFFB45309)),
                  title: Text('${s['studentName']} · ${s['rankLabel']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text('${s['postName']} (${s['year']})'),
                ),
              ),
          ],
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}
