import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';

class ExamScreen extends StatefulWidget {
  final ApiClient api;
  final String testId;
  const ExamScreen({super.key, required this.api, required this.testId});
  @override
  State<ExamScreen> createState() => _ExamScreenState();
}

class _ExamScreenState extends State<ExamScreen> {
  List<Map<String, dynamic>> qs = [];
  String attempt = '';
  DateTime? deadline;
  Timer? timer;
  int i = 0;

  final singleAns = <String, String>{};
  final multiAns = <String, Set<String>>{};
  final natAns = <String, String>{};
  final review = <String, bool>{};
  final _natCtrl = TextEditingController();

  Duration left = Duration.zero;
  Map<String, dynamic>? result;
  List<dynamic> solutions = [];
  bool showSolutions = false;
  String? err;
  bool submitting = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void dispose() {
    timer?.cancel();
    _natCtrl.dispose();
    super.dispose();
  }

  bool _isAnswered(Map<String, dynamic> q) {
    final id = q['id'].toString();
    final t = q['questionType']?.toString() ?? 'single_mcq';
    if (t == 'multiple_correct') return (multiAns[id] ?? {}).isNotEmpty;
    if (t == 'numerical') return (natAns[id] ?? '').trim().isNotEmpty;
    return singleAns[id] != null;
  }

  void _syncNatField() {
    if (qs.isEmpty) return;
    final id = qs[i]['id'].toString();
    _natCtrl.text = natAns[id] ?? '';
  }

  Future<void> _start() async {
    try {
      final r = await widget.api.dio.post('/tests/${widget.testId}/start');
      qs = List<Map<String, dynamic>>.from(
        (r.data['questions'] as List).map((e) => Map<String, dynamic>.from(e)),
      );
      attempt = r.data['attemptId'];
      deadline = DateTime.parse(r.data['deadline']).toLocal();
      for (final s in List<dynamic>.from(r.data['savedAnswers'] ?? [])) {
        final qid = s['questionId'].toString();
        if (s['optionId'] != null) singleAns[qid] = s['optionId'].toString();
        if (s['selectedOptionIds'] != null) {
          multiAns[qid] = Set<String>.from((s['selectedOptionIds'] as List).map((e) => e.toString()));
        }
        if (s['numericalValue'] != null) natAns[qid] = s['numericalValue'].toString();
        if (s['markedForReview'] == true) review[qid] = true;
      }
      _syncNatField();
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        final l = deadline!.difference(DateTime.now());
        if (l <= Duration.zero) {
          _submit();
        } else {
          setState(() => left = l);
        }
      });
      setState(() {});
    } catch (e) {
      setState(() => err = formatApiError(e));
    }
  }

  Future<void> _saveOne(Map<String, dynamic> q) async {
    final id = q['id'].toString();
    final t = q['questionType']?.toString() ?? 'single_mcq';
    try {
      await widget.api.dio.put('/tests/attempts/$attempt/answer', data: {
        'questionId': id,
        if (t == 'single_mcq' && singleAns[id] != null) 'optionId': singleAns[id],
        if (t == 'multiple_correct') 'selectedOptionIds': (multiAns[id] ?? {}).toList(),
        if (t == 'numerical') 'numericalValue': natAns[id] ?? '',
        'markedForReview': review[id] ?? false,
      });
    } catch (_) {}
  }

  Future<void> _submit() async {
    if (submitting) return;
    submitting = true;
    timer?.cancel();
    try {
      final answers = [
        for (final q in qs)
          {
            'questionId': q['id'],
            if (singleAns[q['id']] != null) 'optionId': singleAns[q['id']],
            if ((multiAns[q['id']] ?? {}).isNotEmpty) 'selectedOptionIds': multiAns[q['id']]!.toList(),
            if ((natAns[q['id']] ?? '').trim().isNotEmpty) 'numericalValue': natAns[q['id']]!.trim(),
            'markedForReview': review[q['id']] ?? false,
          }
      ];
      final r = await widget.api.dio.post('/tests/attempts/$attempt/submit', data: {'answers': answers});
      setState(() => result = Map<String, dynamic>.from(r.data));
      try {
        final rev = await widget.api.dio.get('/tests/attempts/$attempt/review');
        setState(() => solutions = List<dynamic>.from(rev.data['questions'] ?? []));
      } catch (_) {}
    } catch (e) {
      setState(() => err = formatApiError(e));
      submitting = false;
    }
  }

  String get clock => '${left.inMinutes}:${(left.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext c) {
    if (err != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Exam')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(err!, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                FilledButton(onPressed: () => Navigator.pop(c), child: const Text('Go back')),
              ],
            ),
          ),
        ),
      );
    }

    if (result != null) {
      final rank = result!['rank'];
      final percentile = result!['percentile'];
      final timeSec = int.tryParse(result!['timeSpentSec']?.toString() ?? '0') ?? 0;
      final subj = List<dynamic>.from(result!['subjectBreakdown'] ?? []);

      return Scaffold(
        appBar: AppBar(title: const Text('Result Analysis')),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Score: ${result!['score']} / ${result!['totalMarks'] ?? '—'}',
                      style: Theme.of(c).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
                    ),
                    const SizedBox(height: 8),
                    Text('Correct ${result!['correct']} · Wrong ${result!['wrong']} · Skipped ${result!['unattempted']}'),
                    Text('Accuracy ${result!['accuracy']}% · Time ${timeSec ~/ 60}m ${timeSec % 60}s'),
                    if (rank != null || percentile != null) ...[
                      const SizedBox(height: 10),
                      Wrap(spacing: 8, children: [
                        if (rank != null) Chip(label: Text('Rank #$rank')),
                        if (percentile != null) Chip(label: Text('Percentile $percentile%')),
                      ]),
                    ],
                  ],
                ),
              ),
            ),
            if (subj.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text('Subject-Wise Performance', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
              for (final s in subj)
                Card(
                  child: ListTile(
                    title: Text(s['subjectName'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('${s['correct']}/${s['total']} correct · Accuracy ${s['accuracy']}%'),
                    trailing: Text('${s['score']}/${s['maxMarks']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ),
            ],
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: () => setState(() => showSolutions = !showSolutions),
              child: Text(showSolutions ? 'Hide Solutions' : 'Show Detailed Solutions'),
            ),
            if (showSolutions)
              for (var k = 0; k < solutions.length; k++)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Q${k + 1}. ${solutions[k]['body']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                        if (solutions[k]['questionType'] == 'numerical')
                          Text('Correct Answer: ${solutions[k]['numericalAnswer']} (±${solutions[k]['numericalTolerance']})',
                              style: const TextStyle(color: Colors.green, fontSize: 12, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text('Explanation: ${solutions[k]['explanation'] ?? '—'}', style: const TextStyle(fontSize: 12)),
                      ],
                    ),
                  ),
                ),
            const SizedBox(height: 16),
            FilledButton(onPressed: () => Navigator.pop(c), child: const Text('Done')),
          ],
        ),
      );
    }

    if (qs.isEmpty) return const Scaffold(body: Center(child: CircularProgressIndicator()));

    final q = qs[i];
    final id = q['id'].toString();
    final qType = q['questionType']?.toString() ?? 'single_mcq';
    final opts = List<dynamic>.from(q['options'] ?? []);

    return PopScope(
      canPop: false,
      child: Scaffold(
        appBar: AppBar(
          title: Text('Q${i + 1}/${qs.length}'),
          actions: [
            Center(
              child: Padding(
                padding: const EdgeInsets.only(right: 16),
                child: Text(clock, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
              ),
            ),
          ],
        ),
        body: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Chip(
                    visualDensity: VisualDensity.compact,
                    label: Text(
                      qType == 'multiple_correct' ? 'MSQ · Multi Select' : qType == 'numerical' ? 'NAT · Numerical' : 'MCQ · Single',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo),
                    ),
                  ),
                  const Spacer(),
                  Text('+${q['marks'] ?? 1} / -${q['negativeMarks'] ?? 0}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                ],
              ),
              const SizedBox(height: 8),
              Text(q['body'] ?? '', style: Theme.of(c).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 12),
              if (qType == 'numerical')
                TextField(
                  controller: _natCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                  decoration: const InputDecoration(
                    labelText: 'Numerical Answer',
                    hintText: 'Enter value (e.g. 3.14)',
                    border: OutlineInputBorder(),
                  ),
                  onChanged: (v) {
                    natAns[id] = v;
                    setState(() {});
                    _saveOne(q);
                  },
                )
              else if (qType == 'multiple_correct')
                Expanded(
                  child: ListView(
                    children: [
                      for (final o in opts)
                        CheckboxListTile(
                          value: (multiAns[id] ?? {}).contains(o['id'].toString()),
                          title: Text(o['body'] ?? ''),
                          onChanged: (checked) {
                            final s = multiAns.putIfAbsent(id, () => <String>{});
                            if (checked == true) {
                              s.add(o['id'].toString());
                            } else {
                              s.remove(o['id'].toString());
                            }
                            setState(() {});
                            _saveOne(q);
                          },
                        ),
                    ],
                  ),
                )
              else
                Expanded(
                  child: ListView(
                    children: [
                      for (final o in opts)
                        ListTile(
                          leading: Icon(
                            singleAns[id] == o['id'].toString() ? Icons.radio_button_checked : Icons.radio_button_off,
                            color: singleAns[id] == o['id'].toString() ? primaryIndigo : Colors.grey,
                          ),
                          title: Text(o['body'] ?? ''),
                          onTap: () {
                            setState(() => singleAns[id] = o['id'].toString());
                            _saveOne(q);
                          },
                        ),
                    ],
                  ),
                ),
              if (qType == 'numerical') const Spacer(),
              Wrap(
                spacing: 4,
                children: [
                  for (var k = 0; k < qs.length; k++)
                    ChoiceChip(
                      label: Text('${k + 1}'),
                      selected: k == i,
                      backgroundColor: review[qs[k]['id']] == true
                          ? Colors.amber
                          : _isAnswered(qs[k])
                              ? Colors.green.shade200
                              : null,
                      onSelected: (_) {
                        setState(() => i = k);
                        _syncNatField();
                      },
                    ),
                ],
              ),
              Row(
                children: [
                  TextButton(
                    onPressed: i > 0
                        ? () {
                            setState(() => i--);
                            _syncNatField();
                          }
                        : null,
                    child: const Text('Prev'),
                  ),
                  TextButton(
                    onPressed: () {
                      setState(() => review[id] = !(review[id] ?? false));
                      _saveOne(q);
                    },
                    child: Text(review[id] == true ? 'Unmark' : 'Review'),
                  ),
                  TextButton(
                    onPressed: () {
                      setState(() {
                        singleAns.remove(id);
                        multiAns.remove(id);
                        natAns.remove(id);
                        _natCtrl.clear();
                      });
                      _saveOne(q);
                    },
                    child: const Text('Clear'),
                  ),
                  TextButton(
                    onPressed: i < qs.length - 1
                        ? () {
                            setState(() => i++);
                            _syncNatField();
                          }
                        : null,
                    child: const Text('Next'),
                  ),
                  const Spacer(),
                  FilledButton(onPressed: _submit, child: const Text('Submit')),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
