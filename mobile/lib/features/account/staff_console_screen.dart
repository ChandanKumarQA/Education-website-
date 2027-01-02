import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n <= 0) return '₹0';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

class StaffConsoleScreen extends StatefulWidget {
  final ApiClient api;
  final String role; // 'admin' | 'super_admin' | 'teacher'
  const StaffConsoleScreen({super.key, required this.api, required this.role});

  @override
  State<StaffConsoleScreen> createState() => _StaffConsoleScreenState();
}

class _StaffConsoleScreenState extends State<StaffConsoleScreen> {
  Map<String, dynamic>? overview;
  Map<String, dynamic>? summary;
  bool loading = true;
  String? err;

  bool get isAdmin => widget.role == 'admin' || widget.role == 'super_admin';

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
      final futures = <Future<Map<String, dynamic>>>[
        widget.api.dio
            .get('/admin/v2/upload-summary')
            .then((r) => Map<String, dynamic>.from(r.data))
            .catchError((_) => <String, dynamic>{}),
      ];
      if (isAdmin) {
        futures.add(
          widget.api.dio
              .get('/admin/v2/analytics/overview')
              .then((r) => Map<String, dynamic>.from(r.data))
              .catchError((_) => <String, dynamic>{}),
        );
      }
      final res = await Future.wait(futures);
      if (!mounted) return;
      setState(() {
        summary = res[0];
        overview = isAdmin && res.length > 1 ? res[1] : null;
      });
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _copyUrl(String url, String label) async {
    await Clipboard.setData(ClipboardData(text: url));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('$label link copied — open in Chrome to upload.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final kpis = overview?['kpis'] is Map
        ? Map<String, dynamic>.from(overview!['kpis'])
        : <String, dynamic>{};
    final s = summary ?? <String, dynamic>{};
    final webUrl = isAdmin
        ? 'https://preparena-web.vercel.app/dashboard/admin/overview'
        : 'https://preparena-web.vercel.app/dashboard/admin/upload-center';

    return Scaffold(
      appBar: AppBar(
        title: Text(isAdmin ? 'Admin Console' : 'Teacher Console'),
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: loading
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: const Color(0xFF16191D),
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: isAdmin
                                ? const Color(0xFFF59E0B).withValues(alpha: 0.2)
                                : const Color(0xFF14B8A6).withValues(alpha: 0.2),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            isAdmin ? 'ADMINISTRATOR ACCESS' : 'TEACHER ACCESS',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.1,
                              color: isAdmin ? const Color(0xFFFCD34D) : const Color(0xFF5EEAD4),
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          isAdmin ? 'EngineersGuru Admin Overview' : 'EngineersGuru Teacher Upload Stats',
                          style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Live PostgreSQL counts. Video, PDF, E-Book, Test Series & CSV uploads web console par karein.',
                          style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                        ),
                        const SizedBox(height: 12),
                        FilledButton.icon(
                          onPressed: () => _copyUrl(webUrl, isAdmin ? 'Web Admin' : 'Teacher Upload Center'),
                          icon: const Icon(Icons.copy, size: 16),
                          label: Text(isAdmin ? 'Copy Web Admin Link' : 'Copy Upload Center Link'),
                          style: FilledButton.styleFrom(backgroundColor: primaryIndigo),
                        ),
                      ],
                    ),
                  ),
                  if (err != null) ...[
                    const SizedBox(height: 12),
                    Text(err!, style: const TextStyle(color: Colors.red, fontSize: 12)),
                  ],
                  if (isAdmin && kpis.isNotEmpty) ...[
                    const SizedBox(height: 18),
                    const Text('Live Admin KPIs', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: navy)),
                    const SizedBox(height: 8),
                    GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      childAspectRatio: 1.65,
                      children: [
                        _kpiCard('Total Students', '${kpis['totalStudents'] ?? 0}', Icons.people_outline),
                        _kpiCard('DAU / MAU', '${kpis['dau'] ?? 0} / ${kpis['mau'] ?? 0}', Icons.trending_up),
                        _kpiCard('Active Passes', '${kpis['activeSubscriptions'] ?? 0}', Icons.workspace_premium_outlined),
                        _kpiCard('Total Revenue', _inr((num.tryParse('${kpis['passRevenuePaise'] ?? 0}') ?? 0) + (num.tryParse('${kpis['courseRevenuePaise'] ?? 0}') ?? 0)), Icons.currency_rupee),
                        _kpiCard('Exams', '${kpis['totalExams'] ?? 0}', Icons.menu_book_outlined),
                        _kpiCard('Tests Conducted', '${kpis['testsConducted'] ?? 0}', Icons.assignment_turned_in_outlined),
                      ],
                    ),
                  ],
                  const SizedBox(height: 18),
                  const Text('Upload Center Content', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: navy)),
                  const SizedBox(height: 8),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                    childAspectRatio: 1.8,
                    children: [
                      _kpiCard('Courses / Batches', '${s['courses'] ?? 0}', Icons.school_outlined),
                      _kpiCard('Test Series', '${s['testSeries'] ?? 0}', Icons.library_books_outlined),
                      _kpiCard('Published Tests', '${s['tests'] ?? 0}', Icons.quiz_outlined),
                      _kpiCard('Recorded Lectures', '${s['recordedLectures'] ?? 0}', Icons.play_circle_outline),
                      _kpiCard('Live Classes', '${s['liveClasses'] ?? 0}', Icons.live_tv_outlined),
                      _kpiCard('Study Notes', '${s['studyNotes'] ?? 0}', Icons.description_outlined),
                      _kpiCard('E-Books & Books', '${s['books'] ?? 0}', Icons.book_outlined),
                      _kpiCard('Current Affairs', '${s['currentAffairs'] ?? 0}', Icons.newspaper_outlined),
                    ],
                  ),
                ],
              ),
      ),
    );
  }

  Widget _kpiCard(String label, String value, IconData icon) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              children: [
                Icon(icon, size: 16, color: primaryIndigo),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B)),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: navy)),
          ],
        ),
      );
}
