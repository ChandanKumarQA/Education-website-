import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import 'exam_screen.dart';

class TestListScreen extends StatelessWidget {
  final ApiClient api; final String courseId;
  const TestListScreen({super.key, required this.api, required this.courseId});
  @override Widget build(BuildContext c) => AsyncList(
    load: () async => (await api.dio.get('/courses/$courseId/tests')).data, empty: 'No tests yet',
    item: (ctx, x) => ListTile(title: Text(x['title']), subtitle: Text('${x['category']} · ${x['durationMin']} min'), trailing: const Icon(Icons.chevron_right),
      onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => InstructionsScreen(api: api, test: x)))));
}

class InstructionsScreen extends StatelessWidget {
  final ApiClient api; final Map<String, dynamic> test;
  const InstructionsScreen({super.key, required this.api, required this.test});
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: Text(test['title'])), body: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Text('Duration: ${test['durationMin']} minutes'), const SizedBox(height: 8),
    const Text('• The timer cannot be paused.\n• The test auto-submits when time ends.\n• Use "Mark for review" to flag questions.\n• Negative marking may apply.'),
    const Spacer(), SizedBox(width: double.infinity, child: FilledButton(onPressed: () => Navigator.pushReplacement(c, MaterialPageRoute(builder: (_) => ExamScreen(api: api, testId: test['id']))), child: const Text('Start test'))),
    TextButton(onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => LeaderboardScreen(api: api, testId: test['id']))), child: const Text('Leaderboard'))])));
}

class LeaderboardScreen extends StatelessWidget {
  final ApiClient api; final String testId;
  const LeaderboardScreen({super.key, required this.api, required this.testId});
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Leaderboard')), body: AsyncList(
    load: () async => (await api.dio.get('/tests/$testId/leaderboard')).data,
    item: (ctx, x) => ListTile(title: Text(x['name']), trailing: Text('${x['score']}'), subtitle: Text('Accuracy ${x['accuracy']}%'))));
}
