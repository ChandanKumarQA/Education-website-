import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';

import '../exam_selection/exam_selection_screens.dart';

class SimpleListScreen extends StatelessWidget {
  final ApiClient api; final String path, title; final String Function(Map<String, dynamic>) line1; final String Function(Map<String, dynamic>)? line2;
  const SimpleListScreen({super.key, required this.api, required this.path, required this.title, required this.line1, this.line2});
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: Text(title)), body: AsyncList(load: () async => (await api.dio.get(path)).data,
    item: (_, x) => ListTile(title: Text(line1(x)), subtitle: line2 == null ? null : Text(line2!(x)))));
}
class ProfileScreen extends StatefulWidget {
  final ApiClient api; final VoidCallback onLogout;
  const ProfileScreen({super.key, required this.api, required this.onLogout});
  @override State<ProfileScreen> createState() => _S();
}
class _S extends State<ProfileScreen> {
  final name = TextEditingController();
  String? msg;
  String? selectedExamLabel;

  Future<void> _loadExam() async {
    try {
      final r = await widget.api.dio.get('/exam-selection/me');
      final p = r.data['primaryExam'];
      if (mounted) {
        setState(() {
          selectedExamLabel = p == null
              ? 'Not selected'
              : '${p['examName']}${p['branchCode'] != null ? ' (${p['branchCode']})' : ''}';
        });
      }
    } catch (_) {}
  }

  @override
  void initState() {
    super.initState();
    widget.api.dio.get('/me').then((r) => name.text = r.data['fullName'] ?? '');
    _loadExam();
  }

  @override
  Widget build(BuildContext c) => ListView(padding: const EdgeInsets.all(16), children: [
    Card(
      color: const Color(0xFFEEF2FF),
      child: ListTile(
        leading: const Icon(Icons.track_changes, color: Color(0xFF4338CA)),
        title: const Text('My Selected Exam', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
        subtitle: Text(selectedExamLabel ?? 'Loading...', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
        trailing: TextButton(
          onPressed: () async {
            final ok = await Navigator.push<bool>(c, MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api)));
            if (ok == true) _loadExam();
          },
          child: const Text('Change'),
        ),
      ),
    ),
    const SizedBox(height: 10),
    TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')), const SizedBox(height: 8),
    FilledButton(onPressed: () async { await widget.api.dio.patch('/me', data: {'fullName': name.text}); setState(() => msg = 'Saved'); }, child: const Text('Save')),
    if (msg != null) Text(msg!),
    ListTile(leading: const Icon(Icons.receipt_long), title: const Text('Payment history'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SimpleListScreen(api: widget.api, path: '/me/payments', title: 'Payments', line1: (x) => '${x['course']} · ₹${x['amountPaise'] / 100}', line2: (x) => x['status'])))),
    ListTile(leading: const Icon(Icons.groups), title: const Text('My batches'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SimpleListScreen(api: widget.api, path: '/me/batches', title: 'Batches', line1: (x) => x['name'], line2: (x) => x['course'])))),
    ListTile(leading: const Icon(Icons.support_agent), title: const Text('Help and support'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SupportScreen(api: widget.api)))),
    ListTile(leading: const Icon(Icons.logout), title: const Text('Log out'), onTap: widget.onLogout)]);
}
class SupportScreen extends StatelessWidget {
  final ApiClient api; SupportScreen({super.key, required this.api});
  final s = TextEditingController(), m = TextEditingController();
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: const Text('Help and support')), body: Padding(padding: const EdgeInsets.all(16), child: Column(children: [
    TextField(controller: s, decoration: const InputDecoration(labelText: 'Subject')), const SizedBox(height: 8),
    TextField(controller: m, maxLines: 4, decoration: const InputDecoration(labelText: 'Message')), const SizedBox(height: 12),
    FilledButton(onPressed: () async { await api.dio.post('/support', data: {'subject': s.text, 'message': m.text}); if (c.mounted) Navigator.pop(c); }, child: const Text('Send'))])));
}
