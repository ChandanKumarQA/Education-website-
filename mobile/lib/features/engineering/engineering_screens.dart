import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../services/offline_video_store.dart';
import '../learn/video_screen.dart';
import '../modules/preparena_screens.dart';
import '../tests/exam_screen.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n == 0) return 'Free';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

String _fmtDur(dynamic sec) {
  final s = int.tryParse(sec?.toString() ?? '0') ?? 0;
  if (s <= 0) return '—';
  final h = s ~/ 3600;
  final m = (s % 3600) ~/ 60;
  return h > 0 ? '${h}h ${m}m' : '${m}m';
}

// ========================================================
// 1. ENGINEERING HUB (SSC JE, GATE, RRB JE + Future Exams)
// ========================================================
class EngineeringHubScreen extends StatefulWidget {
  final ApiClient api;
  const EngineeringHubScreen({super.key, required this.api});

  @override
  State<EngineeringHubScreen> createState() => _EngineeringHubScreenState();
}

class _EngineeringHubScreenState extends State<EngineeringHubScreen> {
  Map<String, dynamic>? overview;
  String? selectedExamId;
  String? selectedBranchId;
  List<dynamic> syllabus = [];
  List<dynamic> courses = [];
  List<dynamic> series = [];
  bool loading = true;
  String? err;

  @override
  void initState() {
    super.initState();
    _loadOverview();
  }

  Future<void> _loadOverview() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.get('/engineering/overview');
      final d = Map<String, dynamic>.from(r.data);
      final exams = List<dynamic>.from(d['exams'] ?? []);
      setState(() {
        overview = d;
        courses = List<dynamic>.from(d['popularCourses'] ?? []);
        series = List<dynamic>.from(d['recommendedTestSeries'] ?? []);
        if (exams.isNotEmpty) {
          selectedExamId = exams[0]['id']?.toString();
        }
      });
      if (selectedExamId != null) {
        await _loadFiltered();
      }
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _loadFiltered() async {
    if (selectedExamId == null) return;
    final qp = <String, dynamic>{'examId': selectedExamId};
    if (selectedBranchId != null) qp['branchId'] = selectedBranchId;
    try {
      final res = await Future.wait([
        widget.api.dio.get('/engineering/syllabus', queryParameters: qp),
        widget.api.dio.get('/engineering/courses', queryParameters: qp),
        widget.api.dio.get('/engineering/test-series', queryParameters: qp),
      ]);
      if (!mounted) return;
      setState(() {
        syllabus = List<dynamic>.from(res[0].data);
        courses = List<dynamic>.from(res[1].data);
        series = List<dynamic>.from(res[2].data);
      });
    } catch (_) {}
  }

  void _open(Widget s) => Navigator.push(context, MaterialPageRoute(builder: (_) => s));

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (err != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Engineering Exams')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(err!, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                FilledButton(onPressed: _loadOverview, child: const Text('Retry')),
              ],
            ),
          ),
        ),
      );
    }

    final d = overview!;
    final exams = List<dynamic>.from(d['exams'] ?? []);
    final activeExam = exams.cast<Map<String, dynamic>?>().firstWhere(
          (e) => e?['id']?.toString() == selectedExamId,
          orElse: () => null,
        );
    final branches = List<dynamic>.from(activeExam?['branches'] ?? d['branches'] ?? []);
    final freeMocks = List<dynamic>.from(d['freeMocks'] ?? []);
    final recentLectures = List<dynamic>.from(d['recentLectures'] ?? []);
    final packages = List<dynamic>.from(d['packages'] ?? []);

    return Scaffold(
      appBar: AppBar(title: const Text('Engineering Exams')),
      body: RefreshIndicator(
        onRefresh: _loadOverview,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            // Hero Banner
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [navy, primaryIndigo, accentTeal]),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('SSC JE · GATE · RRB JE', style: TextStyle(color: Color(0xFF99F6E4), fontSize: 11, fontWeight: FontWeight.bold)),
                  SizedBox(height: 4),
                  Text('Engineering Exam Preparation', style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900)),
                  SizedBox(height: 4),
                  Text('Branch-wise courses, syllabus, notes & MCQ / MSQ / NAT mock tests.', style: TextStyle(color: Colors.white70, fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Exam Selector
            const Text('Select Exam', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            SizedBox(
              height: 44,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: exams.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, idx) {
                  final ex = exams[idx];
                  final selected = ex['id']?.toString() == selectedExamId;
                  return ChoiceChip(
                    selected: selected,
                    label: Text(ex['shortName'] ?? ex['name'] ?? ''),
                    onSelected: (_) {
                      setState(() {
                        selectedExamId = ex['id']?.toString();
                        selectedBranchId = null;
                      });
                      _loadFiltered();
                    },
                  );
                },
              ),
            ),
            const SizedBox(height: 10),

            // Branch Selector
            if (branches.isNotEmpty) ...[
              const Text('Filter Branch', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: [
                  ChoiceChip(
                    selected: selectedBranchId == null,
                    label: const Text('All'),
                    onSelected: (_) {
                      setState(() => selectedBranchId = null);
                      _loadFiltered();
                    },
                  ),
                  for (final b in branches)
                    ChoiceChip(
                      selected: selectedBranchId == b['id']?.toString(),
                      label: Text('${b['code']}'),
                      onSelected: (_) {
                        setState(() => selectedBranchId = b['id']?.toString());
                        _loadFiltered();
                      },
                    ),
                ],
              ),
              const SizedBox(height: 14),
            ],

            // Mapped Syllabus Subjects
            if (syllabus.isNotEmpty) ...[
              Text('Syllabus Subjects (${syllabus.length})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final s in syllabus.take(18))
                    Chip(
                      label: Text(
                        '${s['name']}',
                        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 14),
            ],

            // Free Mock Tests (MCQ / MSQ / NAT)
            if (freeMocks.isNotEmpty) ...[
              const Text('Free Mock Tests (MCQ · MSQ · NAT)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              for (final t in freeMocks)
                Card(
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: Color(0xFFCCFBF1),
                      child: Icon(Icons.bolt, color: accentTeal),
                    ),
                    title: Text(t['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                    subtitle: Text('${t['examShort'] ?? ''} · ${t['branchCode'] ?? ''} · ${t['questionCount'] ?? 0} Qs · ${t['durationMin']} min'),
                    trailing: FilledButton(
                      onPressed: () => _open(ExamScreen(api: widget.api, testId: t['id'])),
                      child: const Text('Start'),
                    ),
                  ),
                ),
              const SizedBox(height: 14),
            ],

            // Engineering Courses
            Text('Courses (${courses.length})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            for (final c in courses)
              Card(
                child: ListTile(
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFE0E7FF),
                    child: Icon(Icons.play_circle_fill, color: primaryIndigo),
                  ),
                  title: Text(c['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                  subtitle: Text('${c['examShort'] ?? ''} ${c['branchCode'] ?? ''} · ${c['totalLectures'] ?? 0} lectures · ${_fmtDur(c['totalDurationSec'])} · ${_inr(c['pricePaise'])}'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _open(EngineeringCourseDetailScreen(api: widget.api, courseId: c['id'])),
                ),
              ),
            const SizedBox(height: 14),

            // Test Series
            Text('Test Series (${series.length})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            for (final ts in series)
              Card(
                child: ListTile(
                  title: Text(ts['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                  subtitle: Text('${ts['examShort'] ?? ''} · ${ts['branchCode'] ?? ''} · ${ts['testsCount'] ?? 0} tests · ${ts['accessType']}'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'], title: ts['title'] ?? '')),
                ),
              ),
            const SizedBox(height: 14),

            // Packages (1/3/6/12 months)
            if (packages.isNotEmpty) ...[
              const Text('Exam-Wise Packages', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              for (final p in packages)
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.inventory_2_outlined, color: accentTeal),
                    title: Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                    subtitle: Text('${p['validityDays']} days validity · ${_inr(p['pricePaise'])}'),
                  ),
                ),
              const SizedBox(height: 14),
            ],

            // Recent Lectures
            if (recentLectures.isNotEmpty) ...[
              const Text('Recently Added Lectures', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              for (final l in recentLectures)
                Card(
                  child: ListTile(
                    leading: Icon(l['accessType'] == 'free' ? Icons.play_circle : Icons.lock_outline, color: primaryIndigo),
                    title: Text(l['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                    subtitle: Text('${l['courseTitle'] ?? ''} · ${_fmtDur(l['durationSec'])}'),
                    onTap: () => _open(EngineeringCourseDetailScreen(api: widget.api, courseId: l['courseId'])),
                  ),
                ),
            ],
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }
}

// ========================================================
// 2. ENGINEERING COURSE DETAIL (Hierarchy + Demo + Reviews)
// ========================================================
class EngineeringCourseDetailScreen extends StatefulWidget {
  final ApiClient api;
  final String courseId;
  const EngineeringCourseDetailScreen({super.key, required this.api, required this.courseId});

  @override
  State<EngineeringCourseDetailScreen> createState() => _EngineeringCourseDetailScreenState();
}

class _EngineeringCourseDetailScreenState extends State<EngineeringCourseDetailScreen> {
  Map<String, dynamic>? data;
  bool loading = true;
  String? err;
  int myRating = 5;
  final _reviewCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _reviewCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.get('/engineering/courses/${widget.courseId}');
      setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _submitReview() async {
    try {
      await widget.api.dio.post('/engineering/courses/${widget.courseId}/reviews', data: {
        'rating': myRating,
        'review': _reviewCtrl.text.trim(),
      });
      _reviewCtrl.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Review submitted!')));
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    if (err != null) return Scaffold(appBar: AppBar(), body: Center(child: Text(err!)));

    final c = Map<String, dynamic>.from(data!['course'] ?? {});
    final prog = Map<String, dynamic>.from(data!['progress'] ?? {});
    final sections = List<dynamic>.from(data!['sections'] ?? []);
    final reviews = List<dynamic>.from(data!['reviews'] ?? []);

    return Scaffold(
      appBar: AppBar(title: Text(c['title'] ?? 'Course')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${c['examShort'] ?? ''} · ${c['branchCode'] ?? ''} · ${c['subjectName'] ?? ''}',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                  const SizedBox(height: 6),
                  Text(c['title'] ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 6),
                  Text(c['description'] ?? '', style: const TextStyle(fontSize: 13)),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 12,
                    children: [
                      Text('Faculty: ${c['teacherName'] ?? 'EngineersGuru'}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                      Text('${c['totalLectures'] ?? 0} lectures', style: const TextStyle(fontSize: 12)),
                      Text('★ ${c['ratingAvg'] ?? '0.0'} (${c['ratingCount'] ?? 0})', style: const TextStyle(fontSize: 12, color: Colors.amber)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  LinearProgressIndicator(value: (num.tryParse(prog['percent']?.toString() ?? '0') ?? 0) / 100),
                  const SizedBox(height: 4),
                  Text('Progress: ${prog['completedLectures'] ?? 0}/${prog['totalLectures'] ?? 0} (${prog['percent'] ?? 0}%)', style: const TextStyle(fontSize: 11)),
                  const SizedBox(height: 10),
                  Text(_inr(c['pricePaise']), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: accentTeal)),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          const Text('Curriculum', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          for (final sec in sections) ...[
            Padding(
              padding: const EdgeInsets.only(top: 10, bottom: 4),
              child: Text(sec['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo)),
            ),
            for (final l in List<dynamic>.from(sec['lectures'] ?? []))
              Card(
                child: ListTile(
                  leading: Icon(l['locked'] == true ? Icons.lock : (l['completed'] == true ? Icons.check_circle : Icons.play_circle),
                      color: l['locked'] == true ? Colors.amber : accentTeal),
                  title: Text(l['title'] ?? '', style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                  subtitle: Text('${l['accessType'] == 'free' ? 'FREE DEMO · ' : ''}${_fmtDur(l['durationSec'])}'),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => VideoScreen(api: widget.api, lectureId: l['id'], title: l['title'] ?? 'Lecture'))),
                ),
              ),
          ],
          const SizedBox(height: 16),
          const Text('Reviews & Ratings', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Text('Rate: ', style: TextStyle(fontWeight: FontWeight.bold)),
                      for (var s = 1; s <= 5; s++)
                        IconButton(
                          icon: Icon(s <= myRating ? Icons.star : Icons.star_border, color: Colors.amber),
                          onPressed: () => setState(() => myRating = s),
                        ),
                    ],
                  ),
                  TextField(controller: _reviewCtrl, decoration: const InputDecoration(hintText: 'Write a review...')),
                  const SizedBox(height: 8),
                  FilledButton(onPressed: _submitReview, child: const Text('Submit Review')),
                ],
              ),
            ),
          ),
          for (final r in reviews)
            Card(
              child: ListTile(
                title: Text('${r['studentName']} · ${'★' * (r['rating'] ?? 5)}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                subtitle: Text(r['review'] ?? ''),
              ),
            ),
        ],
      ),
    );
  }
}

// ========================================================
// 3. MY LEARNING, DOWNLOADS & MY PURCHASES
// ========================================================
class MyLearningScreen extends StatelessWidget {
  final ApiClient api;
  const MyLearningScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('My Learning')),
      body: FutureBuilder(
        future: api.dio.get('/engineering/my-learning'),
        builder: (ctx, snap) {
          if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snap.hasError) return Center(child: Text(formatApiError(snap.error!)));
          final d = Map<String, dynamic>.from(snap.data!.data);
          final courses = List<dynamic>.from(d['courses'] ?? []);
          final packages = List<dynamic>.from(d['packages'] ?? []);
          final cont = List<dynamic>.from(d['continueWatching'] ?? []);
          return ListView(
            padding: const EdgeInsets.all(14),
            children: [
              const Text('Continue Watching', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              if (cont.isEmpty) const Padding(padding: EdgeInsets.all(8), child: Text('No watch history yet.')),
              for (final w in cont)
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.play_circle, color: accentTeal),
                    title: Text(w['lectureTitle'] ?? ''),
                    subtitle: Text('${w['courseTitle']} · ${w['watchedPercent'] ?? 0}%'),
                    onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => VideoScreen(api: api, lectureId: w['lectureId'], title: w['lectureTitle'] ?? 'Lecture'))),
                  ),
                ),
              const SizedBox(height: 12),
              const Text('Enrolled Courses & Packages', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              if (courses.isEmpty && packages.isEmpty) const Padding(padding: EdgeInsets.all(8), child: Text('No active enrollments yet.')),
              for (final c in courses)
                Card(
                  child: ListTile(
                    title: Text(c['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('${c['completedLectures']}/${c['totalLectures']} lectures'),
                    onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => EngineeringCourseDetailScreen(api: api, courseId: c['id']))),
                  ),
                ),
              for (final p in packages)
                Card(
                  child: ListTile(
                    title: Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('Status: ${p['status']} · Expires: ${p['expiresAt']?.toString().substring(0, 10) ?? ''}'),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class DownloadsScreen extends StatefulWidget {
  final ApiClient api;
  const DownloadsScreen({super.key, required this.api});

  @override
  State<DownloadsScreen> createState() => _DownloadsScreenState();
}

class _DownloadsScreenState extends State<DownloadsScreen> {
  List<OfflineVideoEntry> offlineVideos = [];
  List<dynamic> pdfResources = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    final vids = await OfflineVideoStore.list();
    List<dynamic> docs = [];
    try {
      final r = await widget.api.dio.get('/engineering/downloads');
      final d = Map<String, dynamic>.from(r.data);
      docs = [...List<dynamic>.from(d['saved'] ?? []), ...List<dynamic>.from(d['availableResources'] ?? [])];
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      offlineVideos = vids;
      pdfResources = docs;
      loading = false;
    });
  }

  Future<void> _deleteVideo(String lectureId) async {
    await OfflineVideoStore.remove(lectureId);
    _load();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Downloads (In-App Offline)')),
        body: loading
            ? const Center(child: CircularProgressIndicator())
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  padding: const EdgeInsets.all(14),
                  children: [
                    const Text('Offline Videos (Private App Storage)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    if (offlineVideos.isEmpty)
                      const Card(
                        child: Padding(
                          padding: EdgeInsets.all(14),
                          child: Text(
                            'No offline videos saved yet. Open any lecture and tap "Save Offline in App". Videos stay strictly inside the app — never in Gallery/Downloads.',
                            style: TextStyle(fontSize: 12, color: Colors.black54),
                          ),
                        ),
                      )
                    else
                      for (final v in offlineVideos)
                        Card(
                          child: ListTile(
                            leading: const CircleAvatar(
                              backgroundColor: Color(0xFFDCFCE7),
                              child: Icon(Icons.play_circle_fill, color: Color(0xFF047857)),
                            ),
                            title: Text(v.title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                            subtitle: Text('${(v.sizeBytes / (1024 * 1024)).toStringAsFixed(1)} MB · In-App Only'),
                            trailing: IconButton(
                              icon: const Icon(Icons.delete_outline, color: Colors.red),
                              onPressed: () => _deleteVideo(v.lectureId),
                            ),
                            onTap: () => Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => VideoScreen(api: widget.api, lectureId: v.lectureId, title: v.title),
                              ),
                            ).then((_) => _load()),
                          ),
                        ),
                    const SizedBox(height: 18),
                    const Text('Attached PDFs & Resources', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    if (pdfResources.isEmpty)
                      const Card(
                        child: Padding(
                          padding: EdgeInsets.all(14),
                          child: Text('No attached PDFs yet.', style: TextStyle(fontSize: 12, color: Colors.black54)),
                        ),
                      )
                    else
                      for (final res in pdfResources)
                        Card(
                          child: ListTile(
                            leading: const Icon(Icons.picture_as_pdf, color: primaryIndigo),
                            title: Text(res['title']?.toString() ?? ''),
                            subtitle: Text(res['resourceType']?.toString() ?? ''),
                          ),
                        ),
                  ],
                ),
              ),
      );
}

class MyPurchasesScreen extends StatelessWidget {
  final ApiClient api;
  const MyPurchasesScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('My Purchases')),
        body: FutureBuilder(
          future: api.dio.get('/engineering/my-purchases'),
          builder: (_, snap) {
            if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
            if (snap.hasError) return Center(child: Text(formatApiError(snap.error!)));
            final orders = List<dynamic>.from(snap.data!.data['orders'] ?? []);
            if (orders.isEmpty) return const Center(child: Text('No orders yet.'));
            return ListView.builder(
              padding: const EdgeInsets.all(14),
              itemCount: orders.length,
              itemBuilder: (_, i) {
                final o = orders[i];
                return Card(
                  child: ListTile(
                    title: Text(o['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('${o['type']?.toString().toUpperCase()} · ${o['status']} · ${o['createdAt']?.toString().substring(0, 10) ?? ''}'),
                    trailing: Text(_inr(o['amountPaise']), style: const TextStyle(fontWeight: FontWeight.w900)),
                  ),
                );
              },
            );
          },
        ),
      );
}
