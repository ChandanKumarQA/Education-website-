import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../practice_hub/practice_hub_screens.dart';

// 1. STUDY PLANNER & DAILY GOALS
class StudyPlannerScreen extends StatefulWidget {
  final ApiClient api;
  const StudyPlannerScreen({super.key, required this.api});
  @override
  State<StudyPlannerScreen> createState() => _StudyPlannerScreenState();
}

class _StudyPlannerScreenState extends State<StudyPlannerScreen> {
  Map<String, dynamic>? data;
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
      final r = await widget.api.dio.get('/ecosystem/planner');
      if (mounted) setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _addTaskDialog() async {
    final titleCtrl = TextEditingController();
    final subjectCtrl = TextEditingController();
    final minsCtrl = TextEditingController(text: '45');
    String taskType = 'practice';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          title: const Text('Add Study Task'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Task Title')),
                TextField(controller: subjectCtrl, decoration: const InputDecoration(labelText: 'Subject (optional)')),
                TextField(controller: minsCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Minutes')),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: taskType,
                  items: const [
                    DropdownMenuItem(value: 'practice', child: Text('Practice')),
                    DropdownMenuItem(value: 'lecture', child: Text('Lecture')),
                    DropdownMenuItem(value: 'test', child: Text('Test')),
                    DropdownMenuItem(value: 'revision', child: Text('Revision')),
                    DropdownMenuItem(value: 'notes', child: Text('Notes')),
                  ],
                  onChanged: (v) => setS(() => taskType = v ?? 'practice'),
                  decoration: const InputDecoration(labelText: 'Type'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Add')),
          ],
        ),
      ),
    );
    if (ok == true && titleCtrl.text.trim().isNotEmpty) {
      try {
        await widget.api.dio.post('/ecosystem/planner/tasks', data: {
          'title': titleCtrl.text.trim(),
          'subjectLabel': subjectCtrl.text.trim().isEmpty ? null : subjectCtrl.text.trim(),
          'taskType': taskType,
          'plannedMinutes': int.tryParse(minsCtrl.text.trim()) ?? 45,
          'planId': data?['activePlan']?['id'],
        });
        _load();
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  Future<void> _logMinutesDialog() async {
    final minsCtrl = TextEditingController(text: '30');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Log Study Time'),
        content: TextField(controller: minsCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Minutes studied today')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok == true) {
      final mins = int.tryParse(minsCtrl.text.trim()) ?? 0;
      if (mins > 0) {
        try {
          await widget.api.dio.post('/ecosystem/planner/log-time', data: {'minutes': mins});
          _load();
        } catch (e) {
          if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
        }
      }
    }
  }

  Future<void> _toggleTask(Map<String, dynamic> task) async {
    try {
      await widget.api.dio.patch('/ecosystem/planner/tasks/${task['id']}', data: {'isCompleted': task['isCompleted'] != true});
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _deleteTask(String id) async {
    try {
      await widget.api.dio.delete('/ecosystem/planner/tasks/$id');
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final today = Map<String, dynamic>.from(data?['today'] ?? {});
    final activePlan = data?['activePlan'] as Map?;
    final tasks = List<dynamic>.from(data?['tasks'] ?? []);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Study Planner'),
        actions: [
          IconButton(icon: const Icon(Icons.timer), tooltip: 'Log minutes', onPressed: _logMinutesDialog),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addTaskDialog,
        icon: const Icon(Icons.add),
        label: const Text('Task'),
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(colors: [navy, primaryIndigo]),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(activePlan?['title']?.toString() ?? 'Daily Study Goals', style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 14,
                              runSpacing: 8,
                              children: [
                                _statPill('Streak', '${today['streakDays'] ?? 0}d'),
                                _statPill('Questions', '${today['questionsSolved'] ?? 0}/${activePlan?['dailyQuestionsTarget'] ?? 30}'),
                                _statPill('Lectures', '${today['lecturesCompleted'] ?? 0}/${activePlan?['dailyLecturesTarget'] ?? 2}'),
                                _statPill('Minutes', '${today['minutesStudied'] ?? 0}/${activePlan?['dailyMinutesTarget'] ?? 120}'),
                                if (today['daysToExam'] != null) _statPill('Countdown', '${today['daysToExam']}d'),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text('Your Tasks (${tasks.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      if (tasks.isEmpty)
                        const Padding(padding: EdgeInsets.all(16), child: Text('No study tasks yet. Tap + Task to add today’s goal.')),
                      for (final raw in tasks) ...[
                        Builder(builder: (_) {
                          final t = Map<String, dynamic>.from(raw);
                          final done = t['isCompleted'] == true;
                          return Card(
                            child: ListTile(
                              leading: Checkbox(value: done, onChanged: (_) => _toggleTask(t)),
                              title: Text(
                                t['title']?.toString() ?? '',
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  decoration: done ? TextDecoration.lineThrough : null,
                                ),
                              ),
                              subtitle: Text(
                                '${t['taskType']?.toString().toUpperCase() ?? 'TASK'} · ${t['plannedMinutes'] ?? 45} min'
                                '${t['subjectLabel'] != null ? ' · ${t['subjectLabel']}' : ''}',
                                style: const TextStyle(fontSize: 12),
                              ),
                              trailing: IconButton(
                                icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
                                onPressed: () => _deleteTask(t['id'].toString()),
                              ),
                            ),
                          );
                        }),
                      ],
                    ],
                  ),
                ),
    );
  }

  Widget _statPill(String label, String value) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 10.5)),
          Text(value, style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w900)),
        ],
      );
}

// 2. PERFORMANCE ANALYTICS & WEAK TOPIC RECOMMENDATIONS
class AnalyticsScreen extends StatefulWidget {
  final ApiClient api;
  const AnalyticsScreen({super.key, required this.api});
  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  Map<String, dynamic>? data;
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
      final r = await widget.api.dio.get('/ecosystem/analytics');
      if (mounted) setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = Map<String, dynamic>.from(data?['summary'] ?? {});
    final subjects = List<dynamic>.from(data?['subjectPerformance'] ?? []);
    final weak = List<dynamic>.from(data?['weakTopics'] ?? []);
    final strong = List<dynamic>.from(data?['strongTopics'] ?? []);
    final recs = Map<String, dynamic>.from(data?['recommendations'] ?? {});
    final recSets = List<dynamic>.from(recs['practiceSets'] ?? []);

    return Scaffold(
      appBar: AppBar(title: const Text('Performance Analytics')),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      GridView.count(
                        crossAxisCount: 2,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        childAspectRatio: 2.1,
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        children: [
                          _kpi('Overall Accuracy', '${s['overallAccuracy'] ?? 0}%', primaryIndigo),
                          _kpi('Questions Attempted', '${s['questionsAttempted'] ?? 0}', accentTeal),
                          _kpi('Tests Attempted', '${s['testsAttempted'] ?? 0}', const Color(0xFF1D4ED8)),
                          _kpi('Avg Time / Q', '${s['avgTimePerQuestionSec'] ?? 0}s', const Color(0xFFB45309)),
                        ],
                      ),
                      const SizedBox(height: 16),
                      const Text('Subject-Wise Accuracy', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      if (subjects.isEmpty)
                        const Padding(padding: EdgeInsets.all(12), child: Text('Attempt practice sets or mock tests to unlock analytics.')),
                      for (final raw in subjects) ...[
                        Builder(builder: (_) {
                          final sub = Map<String, dynamic>.from(raw);
                          final acc = ((sub['accuracy'] as num?)?.toDouble() ?? 0) / 100;
                          return Card(
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(child: Text(sub['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold))),
                                      Text('${sub['accuracy'] ?? 0}% (${sub['correct']}/${sub['attempted']})', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  LinearProgressIndicator(value: acc.clamp(0.0, 1.0)),
                                ],
                              ),
                            ),
                          );
                        }),
                      ],
                      if (weak.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        const Text('Weak Topics (<60% Accuracy)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.redAccent)),
                        Wrap(
                          spacing: 6,
                          children: [
                            for (final t in weak)
                              Chip(
                                backgroundColor: const Color(0xFFFEE2E2),
                                label: Text('${t['topicName']} · ${t['accuracy']}%', style: const TextStyle(fontSize: 11.5, color: Color(0xFF991B1B))),
                              ),
                          ],
                        ),
                      ],
                      if (strong.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        const Text('Strong Topics', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Color(0xFF047857))),
                        Wrap(
                          spacing: 6,
                          children: [
                            for (final t in strong)
                              Chip(
                                backgroundColor: const Color(0xFFDCFCE7),
                                label: Text('${t['topicName']} · ${t['accuracy']}%', style: const TextStyle(fontSize: 11.5, color: Color(0xFF065F46))),
                              ),
                          ],
                        ),
                      ],
                      if (recSets.isNotEmpty) ...[
                        const SizedBox(height: 16),
                        const Text('Recommended Practice for Weak Topics', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                        for (final ps in recSets)
                          Card(
                            child: ListTile(
                              leading: const Icon(Icons.track_changes, color: primaryIndigo),
                              title: Text(ps['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                              subtitle: Text(ps['examName']?.toString() ?? ''),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => Navigator.push(
                                context,
                                MaterialPageRoute(builder: (_) => PracticeSetRunnerScreen(api: widget.api, setId: ps['id'].toString(), title: ps['title'].toString())),
                              ),
                            ),
                          ),
                      ],
                    ],
                  ),
                ),
    );
  }

  Widget _kpi(String label, String val, Color color) => Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(label, style: const TextStyle(fontSize: 11, color: Colors.black54)),
              const SizedBox(height: 2),
              Text(val, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: color)),
            ],
          ),
        ),
      );
}

// 3. SMART REVISION SYSTEM
class SmartRevisionScreen extends StatefulWidget {
  final ApiClient api;
  const SmartRevisionScreen({super.key, required this.api});
  @override
  State<SmartRevisionScreen> createState() => _SmartRevisionScreenState();
}

class _SmartRevisionScreenState extends State<SmartRevisionScreen> {
  Map<String, dynamic>? data;
  String? subjectId;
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
      final qp = subjectId != null ? {'subjectId': subjectId} : null;
      final r = await widget.api.dio.get('/ecosystem/revision', queryParameters: qp);
      if (mounted) setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  String _stem(dynamic content) {
    if (content is Map) {
      final en = content['en'] ?? content;
      if (en is Map) return (en['stem'] ?? en['body'] ?? '').toString();
    }
    return '';
  }

  @override
  Widget build(BuildContext context) {
    final subjects = List<dynamic>.from(data?['subjects'] ?? []);
    final bookmarked = List<dynamic>.from(data?['bookmarked'] ?? []);
    final incorrect = List<dynamic>.from(data?['incorrect'] ?? []);
    final skipped = List<dynamic>.from(data?['skipped'] ?? []);
    final formulas = List<dynamic>.from(data?['formulas'] ?? []);
    final savedNotes = List<dynamic>.from(data?['savedNotes'] ?? []);

    return DefaultTabController(
      length: 5,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Smart Revision'),
          bottom: const TabBar(
            isScrollable: true,
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: 'Bookmarked'),
              Tab(text: 'Incorrect'),
              Tab(text: 'Skipped'),
              Tab(text: 'Formulas'),
              Tab(text: 'Saved Notes'),
            ],
          ),
        ),
        body: loading
            ? const Center(child: CircularProgressIndicator())
            : err != null
                ? Center(child: Text(err!))
                : Column(
                    children: [
                      if (subjects.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                          child: DropdownButtonFormField<String?>(
                            initialValue: subjectId,
                            decoration: const InputDecoration(labelText: 'Filter by Subject', isDense: true, border: OutlineInputBorder()),
                            items: [
                              const DropdownMenuItem<String?>(value: null, child: Text('All Subjects')),
                              for (final s in subjects)
                                DropdownMenuItem<String?>(value: s['id'].toString(), child: Text(s['name'].toString())),
                            ],
                            onChanged: (v) {
                              setState(() => subjectId = v);
                              _load();
                            },
                          ),
                        ),
                      Expanded(
                        child: TabBarView(
                          children: [
                            _qList(bookmarked, 'No bookmarked questions yet.'),
                            _qList(incorrect, 'No incorrect questions logged yet.'),
                            _qList(skipped, 'No skipped questions yet.'),
                            formulas.isEmpty
                                ? const Center(child: Text('No formula cards available yet.'))
                                : ListView.builder(
                                    padding: const EdgeInsets.all(12),
                                    itemCount: formulas.length,
                                    itemBuilder: (_, i) {
                                      final f = Map<String, dynamic>.from(formulas[i]);
                                      return Card(
                                        child: ListTile(
                                          title: Text(f['formulaText']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w900, color: primaryIndigo)),
                                          subtitle: Text('${f['subjectName'] ?? ''} · ${f['stem'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis),
                                        ),
                                      );
                                    },
                                  ),
                            savedNotes.isEmpty
                                ? const Center(child: Text('No saved notes yet.'))
                                : ListView.builder(
                                    padding: const EdgeInsets.all(12),
                                    itemCount: savedNotes.length,
                                    itemBuilder: (_, i) {
                                      final n = Map<String, dynamic>.from(savedNotes[i]);
                                      return Card(
                                        child: ListTile(
                                          title: Text(n['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                                          subtitle: Text('${n['subjectName'] ?? ''} · ${n['summary'] ?? ''}'),
                                        ),
                                      );
                                    },
                                  ),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }

  Widget _qList(List<dynamic> list, String empty) {
    if (list.isEmpty) return Center(child: Text(empty));
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: list.length,
      itemBuilder: (_, i) {
        final q = Map<String, dynamic>.from(list[i]);
        final text = _stem(q['content']).isNotEmpty ? _stem(q['content']) : (q['title']?.toString() ?? '');
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${q['subjectName'] ?? 'General'} · ${q['topicName'] ?? ''}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                const SizedBox(height: 4),
                Text(text, style: const TextStyle(fontWeight: FontWeight.w600)),
                if ((q['formulaText'] ?? '').toString().isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text('Formula: ${q['formulaText']}', style: const TextStyle(fontSize: 12, color: accentTeal, fontWeight: FontWeight.bold)),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

// 4. CONTACT US FORM (Real PostgreSQL contact_inquiries)
class ContactScreen extends StatefulWidget {
  final ApiClient api;
  const ContactScreen({super.key, required this.api});
  @override
  State<ContactScreen> createState() => _ContactScreenState();
}

class _ContactScreenState extends State<ContactScreen> {
  final nameCtrl = TextEditingController();
  final emailCtrl = TextEditingController();
  final mobileCtrl = TextEditingController();
  final subjectCtrl = TextEditingController();
  final orderCtrl = TextEditingController();
  final msgCtrl = TextEditingController();
  bool busy = false;
  String? status;

  @override
  void dispose() {
    nameCtrl.dispose();
    emailCtrl.dispose();
    mobileCtrl.dispose();
    subjectCtrl.dispose();
    orderCtrl.dispose();
    msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      busy = true;
      status = null;
    });
    try {
      final r = await widget.api.dio.post('/public/contact', data: {
        'fullName': nameCtrl.text.trim(),
        'email': emailCtrl.text.trim(),
        'mobile': mobileCtrl.text.trim(),
        'subject': subjectCtrl.text.trim(),
        'orderRef': orderCtrl.text.trim(),
        'message': msgCtrl.text.trim(),
      });
      if (!mounted) return;
      setState(() => status = 'Inquiry submitted! Ticket ID: ${r.data['inquiry']?['id'] ?? 'OK'}');
      nameCtrl.clear();
      emailCtrl.clear();
      mobileCtrl.clear();
      subjectCtrl.clear();
      orderCtrl.clear();
      msgCtrl.clear();
    } catch (e) {
      if (mounted) setState(() => status = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Contact Us')),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
            const SizedBox(height: 8),
            TextField(controller: emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email *')),
            const SizedBox(height: 8),
            TextField(controller: mobileCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile (optional)')),
            const SizedBox(height: 8),
            TextField(controller: subjectCtrl, decoration: const InputDecoration(labelText: 'Subject *')),
            const SizedBox(height: 8),
            TextField(controller: orderCtrl, decoration: const InputDecoration(labelText: 'Order Ref (optional)')),
            const SizedBox(height: 8),
            TextField(controller: msgCtrl, maxLines: 4, decoration: const InputDecoration(labelText: 'Message *')),
            const SizedBox(height: 16),
            FilledButton(onPressed: busy ? null : _submit, child: Text(busy ? 'Submitting...' : 'Submit Inquiry')),
            if (status != null) ...[
              const SizedBox(height: 12),
              Text(status!, style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo)),
            ],
          ],
        ),
      );
}

// 5. CAREERS APPLICATION FORM (Real PostgreSQL career_applications)
class CareersScreen extends StatefulWidget {
  final ApiClient api;
  const CareersScreen({super.key, required this.api});
  @override
  State<CareersScreen> createState() => _CareersScreenState();
}

class _CareersScreenState extends State<CareersScreen> {
  final nameCtrl = TextEditingController();
  final emailCtrl = TextEditingController();
  final mobileCtrl = TextEditingController();
  final roleCtrl = TextEditingController();
  final expCtrl = TextEditingController(text: '0');
  final urlCtrl = TextEditingController();
  final msgCtrl = TextEditingController();
  bool busy = false;
  String? status;

  @override
  void dispose() {
    nameCtrl.dispose();
    emailCtrl.dispose();
    mobileCtrl.dispose();
    roleCtrl.dispose();
    expCtrl.dispose();
    urlCtrl.dispose();
    msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      busy = true;
      status = null;
    });
    try {
      final r = await widget.api.dio.post('/public/careers/apply', data: {
        'fullName': nameCtrl.text.trim(),
        'email': emailCtrl.text.trim(),
        'mobile': mobileCtrl.text.trim(),
        'roleApplied': roleCtrl.text.trim(),
        'experienceYears': double.tryParse(expCtrl.text.trim()) ?? 0,
        'portfolioUrl': urlCtrl.text.trim(),
        'message': msgCtrl.text.trim(),
      });
      if (!mounted) return;
      setState(() => status = 'Application received! Ref: ${r.data['application']?['id'] ?? 'OK'}');
      nameCtrl.clear();
      emailCtrl.clear();
      mobileCtrl.clear();
      roleCtrl.clear();
      urlCtrl.clear();
      msgCtrl.clear();
    } catch (e) {
      if (mounted) setState(() => status = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Careers — Apply Now')),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
            const SizedBox(height: 8),
            TextField(controller: emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email *')),
            const SizedBox(height: 8),
            TextField(controller: mobileCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile (optional)')),
            const SizedBox(height: 8),
            TextField(controller: roleCtrl, decoration: const InputDecoration(labelText: 'Role Applied (e.g. Faculty, Flutter Dev) *')),
            const SizedBox(height: 8),
            TextField(controller: expCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Years of Experience')),
            const SizedBox(height: 8),
            TextField(controller: urlCtrl, decoration: const InputDecoration(labelText: 'Resume / Portfolio URL')),
            const SizedBox(height: 8),
            TextField(controller: msgCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Cover Note')),
            const SizedBox(height: 16),
            FilledButton(onPressed: busy ? null : _submit, child: Text(busy ? 'Submitting...' : 'Submit Application')),
            if (status != null) ...[
              const SizedBox(height: 12),
              Text(status!, style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo)),
            ],
          ],
        ),
      );
}
