import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';

class ExamScreen extends StatefulWidget {
  final ApiClient api; final String testId;
  const ExamScreen({super.key, required this.api, required this.testId});
  @override State<ExamScreen> createState() => _S();
}
class _S extends State<ExamScreen> {
  List<Map<String, dynamic>> qs = []; String attempt = ''; DateTime? deadline; Timer? timer;
  int i = 0; final ans = <String, String>{}; final review = <String, bool>{};
  Duration left = Duration.zero; Map<String, dynamic>? result; String? err; bool submitting = false;
  @override void initState() { super.initState(); _start(); }
  Future<void> _start() async {
    try {
      final r = await widget.api.dio.post('/tests/${widget.testId}/start');
      qs = List<Map<String, dynamic>>.from((r.data['questions'] as List).map((e) => Map<String, dynamic>.from(e)));
      attempt = r.data['attemptId']; deadline = DateTime.parse(r.data['deadline']).toLocal();
      timer = Timer.periodic(const Duration(seconds: 1), (_) {
        final l = deadline!.difference(DateTime.now());
        if (l <= Duration.zero) { _submit(); } else { setState(() => left = l); }
      });
      setState(() {});
    } catch (e) { setState(() => err = formatApiError(e)); }
  }
  Future<void> _submit() async {
    if (submitting) return; submitting = true; timer?.cancel();
    try {
      final r = await widget.api.dio.post('/tests/attempts/$attempt/submit', data: {'answers': [for (final q in qs) {'questionId': q['id'], if (ans[q['id']] != null) 'optionId': ans[q['id']], 'markedForReview': review[q['id']] ?? false}]});
      setState(() => result = Map<String, dynamic>.from(r.data));
    } catch (e) { setState(() => err = formatApiError(e)); submitting = false; }
  }
  @override void dispose() { timer?.cancel(); super.dispose(); }
  String get clock => '${left.inMinutes}:${(left.inSeconds % 60).toString().padLeft(2, '0')}';
  @override Widget build(BuildContext c) {
    if (err != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Exam')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Text(err!, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: () => Navigator.pop(c), child: const Text('Go back')),
            ]),
          ),
        ),
      );
    }
    if (result != null) {
      final rank = result!['rank'];
      final percentile = result!['percentile'];
      return Scaffold(
        appBar: AppBar(title: const Text('Result')),
        body: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Score: ${result!['score']}', style: Theme.of(c).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text('Correct ${result!['correct']} · Wrong ${result!['wrong']} · Skipped ${result!['unattempted']}'),
            Text('Accuracy ${result!['accuracy']}%'),
            if (rank != null || percentile != null) ...[
              const SizedBox(height: 12),
              Wrap(spacing: 12, children: [
                if (rank != null) Chip(avatar: const Icon(Icons.emoji_events, size: 18), label: Text('Rank #$rank')),
                if (percentile != null) Chip(avatar: const Icon(Icons.trending_up, size: 18), label: Text('Percentile $percentile')),
              ]),
            ],
            const Spacer(),
            SizedBox(width: double.infinity, child: FilledButton(onPressed: () => Navigator.pop(c), child: const Text('Done'))),
          ]),
        ),
      );
    }
    if (qs.isEmpty) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    final q = qs[i]; final id = q['id'] as String;
    return PopScope(canPop: false, child: Scaffold(
      appBar: AppBar(title: Text('Q${i + 1}/${qs.length}'), actions: [Padding(padding: const EdgeInsets.all(16), child: Text(clock))]),
      body: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(q['body'], style: Theme.of(c).textTheme.titleMedium), const SizedBox(height: 12),
        for (final o in q['options']) RadioListTile<String>(value: o['id'], groupValue: ans[id], title: Text(o['body']), onChanged: (v) => setState(() => ans[id] = v!)),
        const Spacer(),
        Wrap(spacing: 4, children: [for (var k = 0; k < qs.length; k++) ChoiceChip(label: Text('${k + 1}'), selected: k == i, backgroundColor: review[qs[k]['id']] == true ? Colors.amber : ans[qs[k]['id']] != null ? Colors.green.shade200 : null, onSelected: (_) => setState(() => i = k))]),
        Row(children: [TextButton(onPressed: i > 0 ? () => setState(() => i--) : null, child: const Text('Prev')),
          TextButton(onPressed: () => setState(() => review[id] = !(review[id] ?? false)), child: Text(review[id] == true ? 'Unmark' : 'Review')),
          TextButton(onPressed: i < qs.length - 1 ? () => setState(() => i++) : null, child: const Text('Next')), const Spacer(),
          FilledButton(onPressed: _submit, child: const Text('Submit'))])]))));
  }
}
