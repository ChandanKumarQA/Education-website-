import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';

String _optText(dynamic o) {
  if (o is Map) {
    return (o['text'] ?? o['body'] ?? o['label'] ?? o.toString()).toString();
  }
  return o?.toString() ?? '';
}

String _stemOf(dynamic content, String lang) {
  if (content is Map) {
    final loc = content[lang] ?? content['en'] ?? content;
    if (loc is Map) return (loc['stem'] ?? loc['body'] ?? loc['question'] ?? '').toString();
  }
  return content?.toString() ?? '';
}

List<dynamic> _optionsOf(dynamic content, String lang) {
  if (content is Map) {
    final loc = content[lang] ?? content['en'] ?? content;
    if (loc is Map && loc['options'] is List) return List<dynamic>.from(loc['options']);
  }
  return const [];
}

String _explanationOf(dynamic exp, String lang) {
  if (exp is Map) {
    return (exp[lang] ?? exp['en'] ?? exp['text'] ?? '').toString();
  }
  return exp?.toString() ?? '';
}

// 1. PRACTICE HUB (20 Categories + Search + Exam Goals)
class PracticeHubScreen extends StatefulWidget {
  final ApiClient api;
  const PracticeHubScreen({super.key, required this.api});
  @override
  State<PracticeHubScreen> createState() => _PracticeHubScreenState();
}

class _PracticeHubScreenState extends State<PracticeHubScreen> {
  final _qCtrl = TextEditingController();
  Timer? _debounce;
  String? _selectedCategory;
  bool loading = true;
  String? err;
  List<dynamic> categories = [];
  List<dynamic> exams = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _qCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final qp = <String, dynamic>{};
      if (_selectedCategory != null) qp['category'] = _selectedCategory;
      if (_qCtrl.text.trim().isNotEmpty) qp['q'] = _qCtrl.text.trim();
      final r = await widget.api.dio.get('/practice-hub/goals', queryParameters: qp);
      if (!mounted) return;
      final d = Map<String, dynamic>.from(r.data);
      setState(() {
        categories = List<dynamic>.from(d['categories'] ?? []);
        exams = List<dynamic>.from(d['exams'] ?? []);
      });
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _onSearch(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), _load);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Practice Hub')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 6),
            child: TextField(
              controller: _qCtrl,
              onChanged: _onSearch,
              decoration: InputDecoration(
                hintText: 'Search SSC JE, GATE EC, RRB JE, Banking...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _qCtrl.text.isEmpty
                    ? null
                    : IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _qCtrl.clear();
                          _load();
                        },
                      ),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.symmetric(horizontal: 14),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ),
          if (categories.isNotEmpty)
            SizedBox(
              height: 46,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 12),
                children: [
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: const Text('All'),
                      selected: _selectedCategory == null,
                      onSelected: (_) {
                        setState(() => _selectedCategory = null);
                        _load();
                      },
                    ),
                  ),
                  for (final cat in categories)
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(cat['name']?.toString() ?? ''),
                        selected: _selectedCategory == cat['slug'],
                        onSelected: (_) {
                          setState(() => _selectedCategory = cat['slug']?.toString());
                          _load();
                        },
                      ),
                    ),
                ],
              ),
            ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : err != null
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(err!, textAlign: TextAlign.center),
                              const SizedBox(height: 10),
                              FilledButton(onPressed: _load, child: const Text('Retry')),
                            ],
                          ),
                        ),
                      )
                    : exams.isEmpty
                        ? const Center(child: Text('No exams matched your filter.'))
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.builder(
                              padding: const EdgeInsets.all(12),
                              itemCount: exams.length,
                              itemBuilder: (_, idx) {
                                final ex = Map<String, dynamic>.from(exams[idx]);
                                final branches = List<dynamic>.from(ex['branches'] ?? []);
                                return Card(
                                  child: ListTile(
                                    leading: CircleAvatar(
                                      backgroundColor: const Color(0xFFEEF2FF),
                                      child: Text(
                                        (ex['shortName'] ?? ex['name'] ?? 'EX')
                                            .toString()
                                            .characters
                                            .take(2)
                                            .toString()
                                            .toUpperCase(),
                                        style: const TextStyle(color: primaryIndigo, fontWeight: FontWeight.w800, fontSize: 12),
                                      ),
                                    ),
                                    title: Text(ex['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                                    subtitle: Text(
                                      '${ex['categoryName'] ?? ''} · ${ex['setsCount'] ?? 0} sets · ${ex['questionsCount'] ?? 0} Qs'
                                      '${branches.isNotEmpty ? ' · ${branches.length} branches' : ''}',
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                    trailing: const Icon(Icons.chevron_right),
                                    onTap: () => Navigator.push(
                                      context,
                                      MaterialPageRoute(
                                        builder: (_) => ExamPracticeDetailScreen(
                                          api: widget.api,
                                          examSlug: ex['slug'].toString(),
                                          examTitle: ex['name'].toString(),
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}

// 2. EXAM PRACTICE DETAIL (Branch -> Subject -> Chapter -> Sets & PYQ)
class ExamPracticeDetailScreen extends StatefulWidget {
  final ApiClient api;
  final String examSlug;
  final String examTitle;
  const ExamPracticeDetailScreen({super.key, required this.api, required this.examSlug, required this.examTitle});

  @override
  State<ExamPracticeDetailScreen> createState() => _ExamPracticeDetailScreenState();
}

class _ExamPracticeDetailScreenState extends State<ExamPracticeDetailScreen> {
  String? branchCode;
  bool loading = true;
  String? err;
  Map<String, dynamic>? data;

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
      final qp = branchCode != null ? {'branch': branchCode} : null;
      final r = await widget.api.dio.get('/practice-hub/exams/${widget.examSlug}', queryParameters: qp);
      if (mounted) setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _openSet(String setId, String title) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => PracticeSetRunnerScreen(api: widget.api, setId: setId, title: title)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final branches = List<dynamic>.from(data?['branches'] ?? []);
    final subjects = List<dynamic>.from(data?['subjects'] ?? []);
    final practiceSets = List<dynamic>.from(data?['practiceSets'] ?? []);
    final pyqSets = List<dynamic>.from(data?['pyqSets'] ?? []);

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text(widget.examTitle),
          bottom: const TabBar(
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white70,
            tabs: [
              Tab(text: 'Subjects'),
              Tab(text: 'Practice Sets'),
              Tab(text: 'PYQ Sets'),
            ],
          ),
        ),
        body: loading
            ? const Center(child: CircularProgressIndicator())
            : err != null
                ? Center(child: Text(err!))
                : Column(
                    children: [
                      if (branches.isNotEmpty)
                        SizedBox(
                          height: 46,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            children: [
                              Padding(
                                padding: const EdgeInsets.only(right: 6),
                                child: ChoiceChip(
                                  label: const Text('All Branches'),
                                  selected: branchCode == null,
                                  onSelected: (_) {
                                    setState(() => branchCode = null);
                                    _load();
                                  },
                                ),
                              ),
                              for (final b in branches)
                                Padding(
                                  padding: const EdgeInsets.only(right: 6),
                                  child: ChoiceChip(
                                    label: Text(b['code']?.toString() ?? b['name']?.toString() ?? ''),
                                    selected: branchCode == b['code'],
                                    onSelected: (_) {
                                      setState(() => branchCode = b['code']?.toString());
                                      _load();
                                    },
                                  ),
                                ),
                            ],
                          ),
                        ),
                      Expanded(
                        child: TabBarView(
                          children: [
                            // Tab 1: Subjects & Chapters
                            subjects.isEmpty
                                ? const Center(child: Text('No subjects mapped yet.'))
                                : ListView.builder(
                                    padding: const EdgeInsets.all(12),
                                    itemCount: subjects.length,
                                    itemBuilder: (_, i) {
                                      final sub = Map<String, dynamic>.from(subjects[i]);
                                      final chapters = List<dynamic>.from(sub['chapters'] ?? []);
                                      return Card(
                                        child: ExpansionTile(
                                          title: Text(sub['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                                          subtitle: Text('${sub['setsCount'] ?? 0} sets · ${sub['questionsCount'] ?? 0} Qs', style: const TextStyle(fontSize: 12)),
                                          children: [
                                            for (final ch in chapters)
                                              ListTile(
                                                dense: true,
                                                title: Text(ch['name']?.toString() ?? ''),
                                                subtitle: Text(
                                                  '${ch['questionsCount'] ?? 0} Qs · Diff ${ch['difficulty'] ?? 2}/3'
                                                  '${ch['bestAccuracy'] != null ? ' · Best ${ch['bestAccuracy']}%' : ''}',
                                                  style: const TextStyle(fontSize: 11.5),
                                                ),
                                                trailing: FilledButton.tonal(
                                                  onPressed: () => _openSet(ch['practiceSetId'].toString(), ch['name'].toString()),
                                                  child: const Text('Start'),
                                                ),
                                              ),
                                          ],
                                        ),
                                      );
                                    },
                                  ),
                            // Tab 2: Practice Sets
                            _setList(practiceSets, 'No chapter practice sets published yet.'),
                            // Tab 3: PYQ Sets
                            _setList(pyqSets, 'No previous year sets published yet.'),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }

  Widget _setList(List<dynamic> sets, String empty) {
    if (sets.isEmpty) return Center(child: Text(empty));
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: sets.length,
      itemBuilder: (_, i) {
        final s = Map<String, dynamic>.from(sets[i]);
        final prog = s['userProgress'] as Map?;
        return Card(
          child: ListTile(
            title: Text(s['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
            subtitle: Text(
              '${s['subjectName'] ?? ''} · ${s['questionsCount'] ?? 0} Qs · ${s['durationMin'] ?? 20} min'
              ' · ${(s['accessType'] ?? 'free').toString().toUpperCase()}'
              '${prog != null ? ' · Best ${prog['bestAccuracy'] ?? 0}%' : ''}',
              style: const TextStyle(fontSize: 11.5),
            ),
            trailing: FilledButton(
              onPressed: () => _openSet(s['id'].toString(), s['title'].toString()),
              child: Text(prog != null ? 'Reattempt' : 'Start'),
            ),
          ),
        );
      },
    );
  }
}

// 3. PRACTICE SET RUNNER (MCQ / MSQ / NAT + EN/HI + Reattempt Incorrect/Skipped + Solutions)
class PracticeSetRunnerScreen extends StatefulWidget {
  final ApiClient api;
  final String setId;
  final String title;
  const PracticeSetRunnerScreen({super.key, required this.api, required this.setId, required this.title});

  @override
  State<PracticeSetRunnerScreen> createState() => _PracticeSetRunnerScreenState();
}

class _PracticeSetRunnerScreenState extends State<PracticeSetRunnerScreen> {
  Map<String, dynamic>? setMeta;
  List<dynamic> prevAttempts = [];
  Map<String, dynamic>? attempt;
  List<dynamic> questions = [];
  final Map<String, String> answers = {};
  final Set<String> marked = {};
  final Set<String> bookmarked = {};
  int currentIdx = 0;
  String lang = 'en';
  int secondsLeft = 1200;
  int elapsedSec = 0;
  Timer? _timer;
  Map<String, dynamic>? review;
  bool loading = true;
  bool busy = false;
  String? err;
  final _natCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadMeta();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _natCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadMeta() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final r = await widget.api.dio.get('/practice-hub/sets/${widget.setId}');
      if (!mounted) return;
      final d = Map<String, dynamic>.from(r.data);
      setState(() {
        setMeta = Map<String, dynamic>.from(d['set']);
        prevAttempts = List<dynamic>.from(d['attempts'] ?? []);
      });
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _start(String mode) async {
    setState(() {
      busy = true;
      err = null;
    });
    try {
      final targetId = setMeta?['id']?.toString() ?? widget.setId;
      final r = await widget.api.dio.post('/practice-hub/sets/$targetId/start', data: {'mode': mode});
      final d = Map<String, dynamic>.from(r.data);
      _timer?.cancel();
      if (!mounted) return;
      setState(() {
        review = null;
        attempt = Map<String, dynamic>.from(d['attempt']);
        questions = List<dynamic>.from(d['questions'] ?? []);
        answers.clear();
        marked.clear();
        bookmarked
          ..clear()
          ..addAll(List<dynamic>.from(d['bookmarkedIds'] ?? []).map((e) => e.toString()));
        currentIdx = 0;
        elapsedSec = 0;
        final mins = (d['set']?['durationMin'] as num?)?.toInt() ?? 20;
        secondsLeft = (mins * 60).clamp(60, 14400);
        _natCtrl.text = '';
      });
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted || attempt == null || review != null) return;
        setState(() {
          elapsedSec++;
          if (secondsLeft > 0) secondsLeft--;
        });
      });
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _saveAns(String qId, String? value, bool isMarked) async {
    if (attempt == null) return;
    try {
      await widget.api.dio.put('/practice-hub/attempts/${attempt!['id']}/answer', data: {
        'questionId': qId,
        'answer': value,
        'markedForReview': isMarked,
        'timeSec': (elapsedSec / (currentIdx + 1)).round().clamp(1, 3600),
      });
    } catch (_) {
      // Allow uninterrupted practice on brief network blips
    }
  }

  Future<void> _toggleBookmark(String qId, String title) async {
    try {
      final r = await widget.api.dio.post('/bookmarks/toggle', data: {
        'objectType': 'question',
        'objectId': qId,
        'title': title.length > 80 ? title.substring(0, 80) : title,
      });
      if (!mounted) return;
      setState(() {
        if (r.data['bookmarked'] == true) {
          bookmarked.add(qId);
        } else {
          bookmarked.remove(qId);
        }
      });
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _submit() async {
    if (attempt == null || busy) return;
    setState(() => busy = true);
    _timer?.cancel();
    try {
      final r = await widget.api.dio.post('/practice-hub/attempts/${attempt!['id']}/submit', data: {'timeTakenSec': elapsedSec});
      if (!mounted) return;
      setState(() => review = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _openPrevReview(String attemptId) async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/practice-hub/attempts/$attemptId/review');
      if (mounted) setState(() => review = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title, overflow: TextOverflow.ellipsis),
        actions: [
          TextButton(
            onPressed: () => setState(() => lang = lang == 'en' ? 'hi' : 'en'),
            child: Text(lang == 'en' ? 'हिंदी' : 'EN', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
              : review != null
                  ? _buildReview()
                  : attempt == null
                      ? _buildIntro()
                      : _buildRunner(),
    );
  }

  Widget _buildIntro() {
    final hasSubmitted = prevAttempts.any((a) => a['status'] == 'submitted');
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (setMeta?['isDemo'] == true)
                  const Chip(label: Text('DEMO / SAMPLE', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold))),
                Text(setMeta?['title']?.toString() ?? widget.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                const SizedBox(height: 6),
                Text(
                  '${setMeta?['examName'] ?? ''} · ${setMeta?['subjectName'] ?? 'Mixed'}\n'
                  '${setMeta?['questionsCount'] ?? 0} Questions · ${setMeta?['durationMin'] ?? 20} min · '
                  '+${setMeta?['marksPerQuestion'] ?? 2} / -${setMeta?['negativeMarks'] ?? 0.5}',
                  style: const TextStyle(fontSize: 13, color: Colors.black54),
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: busy ? null : () => _start('full'),
                    icon: const Icon(Icons.play_arrow),
                    label: Text(busy ? 'Starting...' : 'Start Full Practice Set'),
                  ),
                ),
                if (hasSubmitted) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      OutlinedButton.icon(
                        onPressed: busy ? null : () => _start('incorrect'),
                        icon: const Icon(Icons.replay, size: 16),
                        label: const Text('Reattempt Incorrect'),
                      ),
                      OutlinedButton.icon(
                        onPressed: busy ? null : () => _start('skipped'),
                        icon: const Icon(Icons.skip_next, size: 16),
                        label: const Text('Reattempt Skipped'),
                      ),
                      OutlinedButton.icon(
                        onPressed: busy ? null : () => _start('bookmarked'),
                        icon: const Icon(Icons.bookmark, size: 16),
                        label: const Text('Bookmarked Only'),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
        if (prevAttempts.isNotEmpty) ...[
          const SizedBox(height: 14),
          const Text('Previous Attempts', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
          for (final a in prevAttempts)
            Card(
              child: ListTile(
                title: Text('Mode: ${a['mode']} · Score ${a['score'] ?? 0}/${a['maxScore'] ?? 0}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                subtitle: Text('Accuracy: ${a['accuracy'] ?? 0}% · Correct ${a['correctCount'] ?? 0} · Wrong ${a['incorrectCount'] ?? 0}'),
                trailing: a['status'] == 'submitted'
                    ? TextButton(onPressed: () => _openPrevReview(a['id'].toString()), child: const Text('Review'))
                    : null,
              ),
            ),
        ],
      ],
    );
  }

  Widget _buildRunner() {
    if (questions.isEmpty) return const Center(child: Text('No questions available in this set.'));
    final q = Map<String, dynamic>.from(questions[currentIdx]);
    final qId = q['id'].toString();
    final type = (q['type'] ?? 'mcq').toString().toLowerCase();
    final stem = _stemOf(q['content'], lang);
    final options = _optionsOf(q['content'], lang);
    final cur = answers[qId] ?? '';
    final mm = (secondsLeft ~/ 60).toString().padLeft(2, '0');
    final ss = (secondsLeft % 60).toString().padLeft(2, '0');
    final isMarked = marked.contains(qId);
    final isBm = bookmarked.contains(qId);

    return Column(
      children: [
        Container(
          color: const Color(0xFFEEF2FF),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Q${currentIdx + 1}/${questions.length} · ${type.toUpperCase()}', style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo)),
              Row(
                children: [
                  IconButton(
                    icon: Icon(isBm ? Icons.bookmark : Icons.bookmark_border, color: primaryIndigo),
                    onPressed: () => _toggleBookmark(qId, stem),
                    tooltip: 'Bookmark',
                  ),
                  Text('$mm:$ss', style: TextStyle(fontWeight: FontWeight.w900, color: secondsLeft < 60 ? Colors.red : navy)),
                ],
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(14),
            children: [
              Text('${q['subjectName'] ?? ''} · ${q['topicName'] ?? ''} · +${q['marks'] ?? 2} / -${q['negativeMarks'] ?? 0.5}',
                  style: const TextStyle(fontSize: 11.5, color: Colors.black54)),
              const SizedBox(height: 8),
              Text(stem, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.bold)),
              const SizedBox(height: 14),
              if (type == 'nat')
                TextField(
                  controller: _natCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                  decoration: const InputDecoration(
                    labelText: 'Numerical Answer (NAT)',
                    border: OutlineInputBorder(),
                  ),
                  onChanged: (v) {
                    setState(() {
                      if (v.trim().isEmpty) {
                        answers.remove(qId);
                      } else {
                        answers[qId] = v.trim();
                      }
                    });
                    _saveAns(qId, v.trim().isEmpty ? null : v.trim(), isMarked);
                  },
                )
              else if (type == 'msq')
                ...List.generate(options.length, (i) {
                  final letter = String.fromCharCode(65 + i);
                  final picked = cur.isEmpty ? <String>{} : cur.split(',').map((e) => e.trim()).toSet();
                  final isChecked = picked.contains(letter);
                  return Card(
                    child: CheckboxListTile(
                      value: isChecked,
                      title: Text('$letter. ${_optText(options[i])}'),
                      onChanged: (val) {
                        if (val == true) {
                          picked.add(letter);
                        } else {
                          picked.remove(letter);
                        }
                        final joined = (picked.toList()..sort()).join(',');
                        setState(() {
                          if (joined.isEmpty) {
                            answers.remove(qId);
                          } else {
                            answers[qId] = joined;
                          }
                        });
                        _saveAns(qId, joined.isEmpty ? null : joined, isMarked);
                      },
                    ),
                  );
                })
              else
                ...List.generate(options.length, (i) {
                  final letter = String.fromCharCode(65 + i);
                  final selected = cur == letter;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          backgroundColor: selected ? const Color(0xFFEEF2FF) : null,
                          side: BorderSide(color: selected ? primaryIndigo : const Color(0xFFCBD5E1), width: selected ? 2 : 1),
                          padding: const EdgeInsets.all(14),
                          alignment: Alignment.centerLeft,
                        ),
                        onPressed: () {
                          setState(() => answers[qId] = letter);
                          _saveAns(qId, letter, isMarked);
                        },
                        child: Text('$letter. ${_optText(options[i])}', style: TextStyle(fontWeight: selected ? FontWeight.bold : FontWeight.normal)),
                      ),
                    ),
                  );
                }),
            ],
          ),
        ),
        SafeArea(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: Color(0xFFE2E8F0)))),
            child: Row(
              children: [
                IconButton(
                  tooltip: 'Mark for review',
                  icon: Icon(Icons.flag, color: isMarked ? Colors.amber[800] : Colors.grey),
                  onPressed: () {
                    setState(() {
                      if (isMarked) {
                        marked.remove(qId);
                      } else {
                        marked.add(qId);
                      }
                    });
                    _saveAns(qId, answers[qId], !isMarked);
                  },
                ),
                TextButton(
                  onPressed: () {
                    setState(() {
                      answers.remove(qId);
                      _natCtrl.text = '';
                    });
                    _saveAns(qId, null, isMarked);
                  },
                  child: const Text('Clear'),
                ),
                const Spacer(),
                OutlinedButton(
                  onPressed: currentIdx == 0
                      ? null
                      : () {
                          final next = currentIdx - 1;
                          setState(() {
                            currentIdx = next;
                            _natCtrl.text = answers[questions[next]['id'].toString()] ?? '';
                          });
                        },
                  child: const Text('Prev'),
                ),
                const SizedBox(width: 6),
                FilledButton(
                  onPressed: currentIdx < questions.length - 1
                      ? () {
                          final next = currentIdx + 1;
                          setState(() {
                            currentIdx = next;
                            _natCtrl.text = answers[questions[next]['id'].toString()] ?? '';
                          });
                        }
                      : _submit,
                  child: Text(currentIdx < questions.length - 1 ? 'Next' : (busy ? '...' : 'Submit')),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildReview() {
    final att = Map<String, dynamic>.from(review!['attempt'] ?? {});
    final weakTopics = List<dynamic>.from(review!['weakTopics'] ?? []);
    final qs = List<dynamic>.from(review!['questions'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          color: const Color(0xFFEEF2FF),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Score: ${att['score'] ?? 0} / ${att['maxScore'] ?? 0}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: primaryIndigo)),
                const SizedBox(height: 6),
                Text(
                  'Accuracy: ${att['accuracy'] ?? 0}% · Correct: ${att['correctCount'] ?? 0} · Wrong: ${att['incorrectCount'] ?? 0} · Skipped: ${att['skippedCount'] ?? 0}',
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                ),
                if (att['improvementAccuracyDelta'] != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(
                      'Change vs previous attempt: ${(att['improvementAccuracyDelta'] as num) >= 0 ? '+' : ''}${att['improvementAccuracyDelta']}% accuracy',
                      style: const TextStyle(fontSize: 12, color: accentTeal, fontWeight: FontWeight.bold),
                    ),
                  ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  children: [
                    FilledButton.tonal(onPressed: () => _start('incorrect'), child: const Text('Reattempt Wrong')),
                    FilledButton.tonal(onPressed: () => _start('skipped'), child: const Text('Reattempt Skipped')),
                    OutlinedButton(onPressed: () => setState(() { review = null; attempt = null; _loadMeta(); }), child: const Text('Back')),
                  ],
                ),
              ],
            ),
          ),
        ),
        if (weakTopics.isNotEmpty) ...[
          const SizedBox(height: 10),
          const Text('Weak Topics to Revise', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
          Wrap(
            spacing: 6,
            children: [
              for (final wt in weakTopics)
                Chip(label: Text('${wt['name']} (${wt['accuracy']}%)', style: const TextStyle(fontSize: 11.5))),
            ],
          ),
        ],
        const SizedBox(height: 12),
        const Text('Detailed Solutions', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        for (var i = 0; i < qs.length; i++) ...[
          Builder(builder: (_) {
            final q = Map<String, dynamic>.from(qs[i]);
            final stem = _stemOf(q['content'], lang);
            final exp = _explanationOf(q['explanation'], lang);
            final isOk = q['isCorrect'] == true;
            final skipped = q['isCorrect'] == null;
            return Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Q${i + 1} · ${q['type']?.toString().toUpperCase()} · ${q['subjectName'] ?? ''}',
                        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                    const SizedBox(height: 4),
                    Text(stem, style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 6),
                    Text(
                      'Your Answer: ${skipped ? 'Skipped' : q['userAnswer']}  |  Correct: ${q['correctAnswer']}',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.bold, color: skipped ? Colors.black54 : (isOk ? const Color(0xFF047857) : Colors.red)),
                    ),
                    if (exp.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(exp, style: const TextStyle(fontSize: 12.5)),
                    ],
                    if ((q['formulaText'] ?? '').toString().isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text('Formula: ${q['formulaText']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: primaryIndigo)),
                      ),
                  ],
                ),
              ),
            );
          }),
        ],
      ],
    );
  }
}
