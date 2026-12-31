import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../engineering/engineering_screens.dart';
import '../practice_hub/practice_hub_screens.dart';
import '../ecosystem/ecosystem_screens.dart';
import '../learn/video_screen.dart';
import '../modules/preparena_screens.dart';
import '../tests/exam_screen.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n == 0) return 'Free';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

// ========================================================
// 1. SELECT YOUR EXAM SCREEN (Dynamic 4-Step Flow)
// ========================================================
class ExamSelectionScreen extends StatefulWidget {
  final ApiClient api;
  final bool isOnboarding;
  final bool addAsAdditional;
  final VoidCallback? onCompleted;

  const ExamSelectionScreen({
    super.key,
    required this.api,
    this.isOnboarding = false,
    this.addAsAdditional = false,
    this.onCompleted,
  });

  @override
  State<ExamSelectionScreen> createState() => _ExamSelectionScreenState();
}

class _ExamSelectionScreenState extends State<ExamSelectionScreen> {
  final _searchCtrl = TextEditingController();
  List<Map<String, dynamic>> categories = [];
  List<Map<String, dynamic>> allExams = [];
  List<Map<String, dynamic>> popular = [];
  List<Map<String, dynamic>> recent = [];

  String? categoryId;
  String? examId;
  String? branchId;
  bool keepPrimary = false;
  bool loading = true;
  bool saving = false;
  String? err;

  @override
  void initState() {
    super.initState();
    keepPrimary = widget.addAsAdditional;
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final res = await Future.wait([
        widget.api.dio.get('/exam-selection/categories'),
        widget.api.dio.get('/exam-selection/exams'),
        widget.api.dio.get('/exam-selection/popular'),
        widget.api.dio.get('/exam-selection/me'),
      ]);
      if (!mounted) return;
      setState(() {
        categories = List<Map<String, dynamic>>.from((res[0].data as List).map((e) => Map<String, dynamic>.from(e)));
        allExams = List<Map<String, dynamic>>.from((res[1].data as List).map((e) => Map<String, dynamic>.from(e)));
        popular = List<Map<String, dynamic>>.from((res[2].data as List).map((e) => Map<String, dynamic>.from(e)));
        recent = List<Map<String, dynamic>>.from(((res[3].data['recentlySelected'] ?? []) as List).map((e) => Map<String, dynamic>.from(e)));
      });
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  List<Map<String, dynamic>> get filteredExams {
    final q = _searchCtrl.text.trim().toLowerCase();
    return allExams.where((e) {
      final okCat = categoryId == null || e['categoryId']?.toString() == categoryId;
      final okQ = q.isEmpty ||
          (e['name'] ?? '').toString().toLowerCase().contains(q) ||
          (e['shortName'] ?? '').toString().toLowerCase().contains(q) ||
          (e['categoryName'] ?? '').toString().toLowerCase().contains(q);
      return okCat && okQ;
    }).toList();
  }

  Map<String, dynamic>? get selectedExam {
    for (final e in allExams) {
      if (e['id']?.toString() == examId) return e;
    }
    return null;
  }

  List<Map<String, dynamic>> get applicableBranches {
    final ex = selectedExam;
    if (ex == null) return [];
    return List<Map<String, dynamic>>.from(((ex['branches'] ?? []) as List).map((b) => Map<String, dynamic>.from(b)));
  }

  bool get needsBranch => selectedExam?['requiresBranch'] == true && applicableBranches.isNotEmpty;

  Future<void> _save() async {
    if (examId == null) {
      setState(() => err = 'Please select your exam.');
      return;
    }
    if (needsBranch && branchId == null) {
      setState(() => err = 'Please select a branch for ${selectedExam?['name']}.');
      return;
    }
    setState(() {
      saving = true;
      err = null;
    });
    try {
      await widget.api.dio.post('/exam-selection/me/select', data: {
        'examId': examId,
        'branchId': needsBranch ? branchId : null,
        'setAsPrimary': !keepPrimary,
      });
      if (!mounted) return;
      if (widget.onCompleted != null) {
        widget.onCompleted!();
      } else {
        Navigator.pop(context, true);
      }
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  void _clear() {
    setState(() {
      _searchCtrl.clear();
      categoryId = null;
      examId = null;
      branchId = null;
      err = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final ex = selectedExam;
    final branches = applicableBranches;
    final selBranch = branches.cast<Map<String, dynamic>?>().firstWhere(
          (b) => b?['id']?.toString() == branchId,
          orElse: () => null,
        );

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: !widget.isOnboarding,
        title: const Text('Select Your Exam'),
        actions: [
          TextButton(
            onPressed: _clear,
            child: const Text('Clear', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text(
                  'Choose Your Target Exam',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Your dashboard will display only courses, test series, notes & syllabus mapped to your selection.',
                  style: TextStyle(fontSize: 12.5, color: Colors.black54),
                ),
                const SizedBox(height: 14),

                TextField(
                  controller: _searchCtrl,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'Search GATE, SSC JE, RRB JE, ISRO, BHEL...',
                    prefixIcon: const Icon(Icons.search),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 14),

                if (recent.isNotEmpty) ...[
                  const Text('Recently Selected', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: primaryIndigo)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    children: [
                      for (final r in recent)
                        ActionChip(
                          label: Text('${r['examShort'] ?? r['examName']}${r['branchCode'] != null ? ' · ${r['branchCode']}' : ''}'),
                          onPressed: () => setState(() {
                            categoryId = r['categoryId']?.toString();
                            examId = r['examId']?.toString();
                            branchId = r['branchId']?.toString();
                            err = null;
                          }),
                        ),
                    ],
                  ),
                  const SizedBox(height: 12),
                ],

                if (popular.isNotEmpty && _searchCtrl.text.trim().isEmpty) ...[
                  const Text('Popular Exams', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    children: [
                      for (final p in popular)
                        ChoiceChip(
                          selected: examId == p['id']?.toString(),
                          label: Text(p['shortName'] ?? p['name'] ?? ''),
                          onSelected: (_) => setState(() {
                            categoryId = p['categoryId']?.toString();
                            examId = p['id']?.toString();
                            branchId = null;
                            err = null;
                          }),
                        ),
                    ],
                  ),
                  const SizedBox(height: 16),
                ],

                // Step 1: Category Dropdown
                const Text('Step 1: Exam Category', style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 6),
                DropdownButtonFormField<String?>(
                  initialValue: categoryId,
                  isExpanded: true,
                  decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white),
                  items: [
                    const DropdownMenuItem(value: null, child: Text('All Categories')),
                    for (final c in categories)
                      DropdownMenuItem(value: c['id']?.toString(), child: Text('${c['name']} (${c['examsCount']})')),
                  ],
                  onChanged: (v) => setState(() {
                    categoryId = v;
                    examId = null;
                    branchId = null;
                  }),
                ),
                const SizedBox(height: 14),

                // Step 2: Specific Exam Dropdown
                const Text('Step 2: Specific Exam', style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 6),
                DropdownButtonFormField<String?>(
                  initialValue: filteredExams.any((e) => e['id']?.toString() == examId) ? examId : null,
                  isExpanded: true,
                  decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white),
                  hint: const Text('Select Exam'),
                  items: [
                    for (final e in filteredExams)
                      DropdownMenuItem(value: e['id']?.toString(), child: Text('${e['name']} (${e['categoryName']})')),
                  ],
                  onChanged: (v) {
                    final match = filteredExams.firstWhere((e) => e['id']?.toString() == v);
                    setState(() {
                      examId = v;
                      categoryId = match['categoryId']?.toString();
                      branchId = null;
                      err = null;
                    });
                  },
                ),
                const SizedBox(height: 14),

                // Step 3: Conditional Branch Dropdown
                if (needsBranch) ...[
                  Text('Step 3: Branch for ${ex?['name']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String?>(
                    initialValue: branchId,
                    isExpanded: true,
                    decoration: const InputDecoration(border: OutlineInputBorder(), filled: true, fillColor: Colors.white),
                    hint: const Text('Select Engineering Branch'),
                    items: [
                      for (final b in branches)
                        DropdownMenuItem(value: b['id']?.toString(), child: Text('${b['name']} (${b['code']})')),
                    ],
                    onChanged: (v) => setState(() {
                      branchId = v;
                      err = null;
                    }),
                  ),
                  const SizedBox(height: 14),
                ],

                // Step 4: Confirm Card
                if (ex != null && (!needsBranch || selBranch != null))
                  Card(
                    color: const Color(0xFFECFDF5),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Step 4: Confirm Selection', style: TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF047857))),
                          const SizedBox(height: 4),
                          Text('Category: ${ex['categoryName']}'),
                          Text('Exam: ${ex['name']}'),
                          if (selBranch != null) Text('Branch: ${selBranch['name']} (${selBranch['code']})'),
                        ],
                      ),
                    ),
                  ),

                if (recent.isNotEmpty)
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: keepPrimary,
                    title: const Text('Add as additional exam (keep current primary)', style: TextStyle(fontSize: 12.5)),
                    onChanged: (v) => setState(() => keepPrimary = v == true),
                  ),

                if (err != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(err!, style: const TextStyle(color: Colors.red, fontWeight: FontWeight.bold, fontSize: 12)),
                  ),

                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: FilledButton(
                    onPressed: (saving || examId == null || (needsBranch && branchId == null)) ? null : _save,
                    child: Text(saving ? 'Saving...' : 'Continue to Dashboard'),
                  ),
                ),
              ],
            ),
    );
  }
}

// ========================================================
// 2. PERSONALIZED STUDENT DASHBOARD (Strict Active Exam)
// ========================================================
class PersonalizedDashboardScreen extends StatefulWidget {
  final ApiClient api;
  final void Function(int tabIndex) onSwitchTab;

  const PersonalizedDashboardScreen({super.key, required this.api, required this.onSwitchTab});

  @override
  State<PersonalizedDashboardScreen> createState() => _PersonalizedDashboardScreenState();
}

class _PersonalizedDashboardScreenState extends State<PersonalizedDashboardScreen> {
  Map<String, dynamic>? dash;
  bool loading = true;
  String? err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.get('/exam-selection/me/dashboard');
      final d = Map<String, dynamic>.from(r.data);
      if (d['hasSelection'] != true && mounted) {
        final ok = await Navigator.push<bool>(
          context,
          MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api, isOnboarding: true)),
        );
        if (ok == true) {
          _load();
          return;
        }
      }
      if (mounted) setState(() => dash = d);
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _switch(String selectionId) async {
    try {
      await widget.api.dio.put('/exam-selection/me/switch', data: {'selectionId': selectionId});
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  void _open(Widget s) => Navigator.push(context, MaterialPageRoute(builder: (_) => s));

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (err != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(err!, textAlign: TextAlign.center),
            const SizedBox(height: 12),
            FilledButton(onPressed: _load, child: const Text('Retry')),
          ]),
        ),
      );
    }

    final active = dash?['activeSelection'] as Map<String, dynamic>?;
    if (active == null) {
      return Center(
        child: FilledButton(
          onPressed: () async {
            final ok = await Navigator.push<bool>(
              context,
              MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api)),
            );
            if (ok == true) _load();
          },
          child: const Text('Select Your Exam'),
        ),
      );
    }

    final label = '${active['shortName'] ?? active['name']}${active['branchCode'] != null ? ' ${active['branchCode']}' : ''}';
    final selectedExams = List<dynamic>.from(dash?['selectedExams'] ?? []);
    final courses = List<dynamic>.from(dash?['courses'] ?? []);
    final series = List<dynamic>.from(dash?['testSeries'] ?? []);
    final freeMocks = List<dynamic>.from(dash?['freeMocks'] ?? []);
    final lectures = List<dynamic>.from(dash?['lectures'] ?? []);
    final notes = List<dynamic>.from(dash?['notes'] ?? []);
    final syllabus = List<dynamic>.from(dash?['syllabus'] ?? []);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          // My Selected Exam Banner + Quick Switcher
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [navy, primaryIndigo, accentTeal]),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('MY SELECTED EXAM · ${active['categoryName']}',
                    style: const TextStyle(color: Color(0xFF99F6E4), fontSize: 10.5, fontWeight: FontWeight.bold)),
                const SizedBox(height: 4),
                Text('$label Dashboard', style: const TextStyle(color: Colors.white, fontSize: 21, fontWeight: FontWeight.w900)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    ElevatedButton.icon(
                      onPressed: () async {
                        final ok = await Navigator.push<bool>(
                          context,
                          MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api)),
                        );
                        if (ok == true) _load();
                      },
                      style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: primaryIndigo),
                      icon: const Icon(Icons.swap_horiz, size: 16),
                      label: const Text('Change Exam'),
                    ),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final ok = await Navigator.push<bool>(
                          context,
                          MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api, addAsAdditional: true)),
                        );
                        if (ok == true) _load();
                      },
                      style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white70)),
                      icon: const Icon(Icons.add, size: 16),
                      label: const Text('Add Exam'),
                    ),
                  ],
                ),
                if (selectedExams.length > 1) ...[
                  const SizedBox(height: 10),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final se in selectedExams)
                          Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: ActionChip(
                              label: Text('${se['examShort'] ?? se['examName']}${se['branchCode'] != null ? ' ${se['branchCode']}' : ''}'),
                              onPressed: () => _switch(se['id'].toString()),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Quick shortcuts for the 10-section student flow
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              ActionChip(avatar: const Icon(Icons.engineering, size: 16), label: const Text('All Exams'), onPressed: () => _open(EngineeringHubScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.play_lesson, size: 16), label: const Text('My Learning'), onPressed: () => _open(MyLearningScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.track_changes, size: 16), label: const Text('Practice Hub'), onPressed: () => _open(PracticeHubScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.calendar_today, size: 16), label: const Text('Planner'), onPressed: () => _open(StudyPlannerScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.analytics, size: 16), label: const Text('Analytics'), onPressed: () => _open(AnalyticsScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.auto_stories, size: 16), label: const Text('Revision'), onPressed: () => _open(SmartRevisionScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.download, size: 16), label: const Text('Downloads'), onPressed: () => _open(DownloadsScreen(api: widget.api))),
              ActionChip(avatar: const Icon(Icons.receipt_long, size: 16), label: const Text('Purchases'), onPressed: () => _open(MyPurchasesScreen(api: widget.api))),
            ],
          ),
          const SizedBox(height: 16),

          // Strictly Filtered Courses
          Text('$label Courses (${courses.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          if (courses.isEmpty)
            Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text('No courses mapped to $label yet.', style: const TextStyle(fontSize: 12, color: Colors.black54))),
          for (final c in courses)
            Card(
              child: ListTile(
                leading: const CircleAvatar(backgroundColor: Color(0xFFE0E7FF), child: Icon(Icons.play_circle_fill, color: primaryIndigo)),
                title: Text(c['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                subtitle: Text('${c['teacherName'] ?? 'Faculty'} · ${c['totalLectures'] ?? 0} lectures · ${_inr(c['pricePaise'])}'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _open(EngineeringCourseDetailScreen(api: widget.api, courseId: c['id'])),
              ),
            ),
          const SizedBox(height: 14),

          // Strictly Filtered Test Series
          Text('$label Test Series (${series.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          if (series.isEmpty)
            Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text('No test series mapped to $label yet.', style: const TextStyle(fontSize: 12, color: Colors.black54))),
          for (final ts in series)
            Card(
              child: ListTile(
                title: Text(ts['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                subtitle: Text('${ts['testsCount'] ?? 0} tests · ${ts['accessType']}'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _open(TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'], title: ts['title'] ?? '')),
              ),
            ),
          const SizedBox(height: 14),

          // Strictly Filtered Free / Demo Mock Tests
          if (freeMocks.isNotEmpty) ...[
            Text('$label Demo & Free Tests (${freeMocks.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            for (final t in freeMocks)
              Card(
                child: ListTile(
                  leading: const Icon(Icons.bolt, color: accentTeal),
                  title: Text(t['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                  subtitle: Text('${t['paperStage'] ?? 'Demo'} · ${t['questionCount'] ?? 0} Qs · ${t['durationMin']} min · +${t['marksPerQuestion']}/-${t['negativeMarks']}'),
                  trailing: FilledButton(
                    onPressed: () => _open(ExamScreen(api: widget.api, testId: t['id'])),
                    child: const Text('Start'),
                  ),
                ),
              ),
            const SizedBox(height: 14),
          ],

          // Lectures & Notes
          if (lectures.isNotEmpty) ...[
            Text('$label Video Lectures (${lectures.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            for (final l in lectures.take(12))
              Card(
                child: ListTile(
                  leading: l['thumbnailUrl'] != null
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.network(
                            l['thumbnailUrl'],
                            width: 64,
                            height: 40,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(Icons.ondemand_video, color: primaryIndigo),
                          ),
                        )
                      : const Icon(Icons.ondemand_video, color: primaryIndigo),
                  title: Text(l['title'] ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                  subtitle: Text('${l['teacherName'] ?? 'Demo Instructor'} · ${((int.tryParse(l['durationSec']?.toString() ?? '0') ?? 0) / 60).round()} min'),
                  onTap: () => _open(VideoScreen(api: widget.api, lectureId: l['id'], title: l['title'] ?? 'Lecture')),
                ),
              ),
            const SizedBox(height: 14),
          ],

          if (notes.isNotEmpty) ...[
            Text('$label PDF Notes', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            for (final n in notes.take(5))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.description, color: accentTeal),
                  title: Text(n['title'] ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                  subtitle: Text(n['summary'] ?? ''),
                  onTap: () => _open(StudyNotesScreen(api: widget.api)),
                ),
              ),
            const SizedBox(height: 14),
          ],

          if (syllabus.isNotEmpty) ...[
            Text('$label Syllabus Subjects', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: [
                for (final s in syllabus.take(18))
                  Chip(label: Text('${s['name']}', style: const TextStyle(fontSize: 11))),
              ],
            ),
          ],
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}
