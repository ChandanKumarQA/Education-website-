import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../engineering/engineering_screens.dart';
import '../modules/preparena_screens.dart';
import '../practice_hub/practice_hub_screens.dart';

String _fmtDate(dynamic iso) {
  if (iso == null) return '—';
  final dt = DateTime.tryParse(iso.toString());
  if (dt == null) return iso.toString();
  final l = dt.toLocal();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${l.day} ${months[l.month - 1]} ${l.year}';
}

// 1. EXAM CALENDAR + EXAM OVERVIEW EXPLORER (Synced with /public/exams & /public/exams/:slug)
class ExamCalendarScreen extends StatefulWidget {
  final ApiClient api;
  const ExamCalendarScreen({super.key, required this.api});
  @override
  State<ExamCalendarScreen> createState() => _ExamCalendarScreenState();
}

class _ExamCalendarScreenState extends State<ExamCalendarScreen> {
  final _searchCtrl = TextEditingController();
  bool loading = true;
  String? err;
  List<dynamic> exams = [];

  @override
  void initState() {
    super.initState();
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
      final r = await widget.api.dio.get('/public/exams');
      if (mounted) {
        final d = Map<String, dynamic>.from(r.data);
        setState(() => exams = List<dynamic>.from(d['exams'] ?? []));
      }
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = exams.where((e) {
      if (q.isEmpty) return true;
      final name = (e['name'] ?? '').toString().toLowerCase();
      final cat = (e['categoryName'] ?? '').toString().toLowerCase();
      return name.contains(q) || cat.contains(q);
    }).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Exam Calendar & Explorer')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _searchCtrl,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                hintText: 'Search SSC JE, GATE, RRB JE, Banking...',
                prefixIcon: const Icon(Icons.search),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.symmetric(horizontal: 14),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : err != null
                    ? Center(child: Text(err!))
                    : RefreshIndicator(
                        onRefresh: _load,
                        child: ListView.builder(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          itemCount: filtered.length,
                          itemBuilder: (_, i) {
                            final ex = Map<String, dynamic>.from(filtered[i]);
                            final dateLabel = ex['examDate'] != null
                                ? _fmtDate(ex['examDate'])
                                : ex['isUpcoming'] == true
                                    ? 'Upcoming (TBA)'
                                    : 'Active';
                            return Card(
                              child: ListTile(
                                leading: const CircleAvatar(
                                  backgroundColor: Color(0xFFEEF2FF),
                                  child: Icon(Icons.calendar_month, color: primaryIndigo, size: 20),
                                ),
                                title: Text(ex['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                                subtitle: Text('${ex['categoryName'] ?? ''} · $dateLabel', style: const TextStyle(fontSize: 12)),
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () => Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => ExamOverviewScreen(
                                      api: widget.api,
                                      slug: ex['slug'].toString(),
                                      title: ex['name'].toString(),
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

class ExamOverviewScreen extends StatefulWidget {
  final ApiClient api;
  final String slug;
  final String title;
  const ExamOverviewScreen({super.key, required this.api, required this.slug, required this.title});
  @override
  State<ExamOverviewScreen> createState() => _ExamOverviewScreenState();
}

class _ExamOverviewScreenState extends State<ExamOverviewScreen> {
  Map<String, dynamic>? data;
  bool loading = true;
  String? err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await widget.api.dio.get('/public/exams/${widget.slug}');
      if (mounted) setState(() => data = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final exam = Map<String, dynamic>.from(data?['exam'] ?? {});
    final courses = List<dynamic>.from(data?['courses'] ?? []);
    final series = List<dynamic>.from(data?['testSeries'] ?? []);
    final branches = List<dynamic>.from(data?['branches'] ?? []);

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
              : ListView(
                  padding: const EdgeInsets.all(14),
                  children: [
                    Card(
                      color: const Color(0xFFEEF2FF),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(exam['categoryName']?.toString() ?? '', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                            const SizedBox(height: 4),
                            Text(exam['name']?.toString() ?? widget.title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900)),
                            if ((exam['description'] ?? '').toString().isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(exam['description'].toString(), style: const TextStyle(fontSize: 13)),
                            ],
                            const SizedBox(height: 10),
                            FilledButton.icon(
                              onPressed: () => Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => ExamPracticeDetailScreen(
                                    api: widget.api,
                                    examSlug: widget.slug,
                                    examTitle: widget.title,
                                  ),
                                ),
                              ),
                              icon: const Icon(Icons.track_changes, size: 18),
                              label: const Text('Open Practice Sets'),
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (branches.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      const Text('Branches', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      Wrap(
                        spacing: 6,
                        children: [for (final b in branches) Chip(label: Text('${b['name']} (${b['code']})'))],
                      ),
                    ],
                    const SizedBox(height: 12),
                    Text('Courses (${courses.length})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    for (final c in courses)
                      Card(
                        child: ListTile(
                          leading: const Icon(Icons.play_circle_fill, color: primaryIndigo),
                          title: Text(c['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                          subtitle: Text(c['teacherName']?.toString() ?? 'Faculty'),
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => EngineeringCourseDetailScreen(api: widget.api, courseId: c['id'].toString())),
                          ),
                        ),
                      ),
                    const SizedBox(height: 12),
                    Text('Test Series (${series.length})', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    for (final ts in series)
                      Card(
                        child: ListTile(
                          leading: const Icon(Icons.assignment, color: accentTeal),
                          title: Text(ts['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                          subtitle: Text('${ts['testsCount'] ?? 0} tests · ${ts['accessType'] ?? ''}'),
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => TestSeriesDetailScreen(api: widget.api, seriesId: ts['id'].toString(), title: ts['title']?.toString() ?? ''),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
    );
  }
}

// 2. FORGOT & RESET PASSWORD (/auth/forgot-password, /auth/reset-password)
class ForgotResetPasswordScreen extends StatefulWidget {
  final ApiClient api;
  const ForgotResetPasswordScreen({super.key, required this.api});
  @override
  State<ForgotResetPasswordScreen> createState() => _ForgotResetPasswordScreenState();
}

class _ForgotResetPasswordScreenState extends State<ForgotResetPasswordScreen> {
  final _emailCtrl = TextEditingController();
  final _tokenCtrl = TextEditingController();
  final _pwCtrl = TextEditingController();
  bool requested = false;
  bool busy = false;
  String? msg;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _tokenCtrl.dispose();
    _pwCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendReset() async {
    setState(() {
      busy = true;
      msg = null;
    });
    try {
      await widget.api.dio.post('/auth/forgot-password', data: {'email': _emailCtrl.text.trim()});
      if (!mounted) return;
      setState(() {
        requested = true;
        msg = 'If your email exists, a password reset token has been sent.';
      });
    } catch (e) {
      if (mounted) setState(() => msg = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _reset() async {
    setState(() {
      busy = true;
      msg = null;
    });
    try {
      await widget.api.dio.post('/auth/reset-password', data: {
        'token': _tokenCtrl.text.trim(),
        'newPassword': _pwCtrl.text,
      });
      if (!mounted) return;
      setState(() => msg = 'Password reset successfully! You can sign in now.');
    } catch (e) {
      if (mounted) setState(() => msg = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Reset Password')),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Registered Email'),
            ),
            const SizedBox(height: 12),
            FilledButton(onPressed: busy ? null : _sendReset, child: const Text('Send Reset Token')),
            if (requested) ...[
              const Divider(height: 32),
              TextField(controller: _tokenCtrl, decoration: const InputDecoration(labelText: 'Reset Token from Email')),
              const SizedBox(height: 8),
              TextField(controller: _pwCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'New Password (min 8 chars)')),
              const SizedBox(height: 12),
              FilledButton(onPressed: busy ? null : _reset, child: const Text('Update Password')),
            ],
            if (msg != null) ...[
              const SizedBox(height: 14),
              Text(msg!, style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo)),
            ],
          ],
        ),
      );
}

// 3. DEVICES, LOGOUT ALL & ACCOUNT DELETION (/auth/devices, /auth/logout-all, /auth/delete-account)
class DevicesSecurityScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onLogout;
  const DevicesSecurityScreen({super.key, required this.api, required this.onLogout});
  @override
  State<DevicesSecurityScreen> createState() => _DevicesSecurityScreenState();
}

class _DevicesSecurityScreenState extends State<DevicesSecurityScreen> {
  List<dynamic> devices = [];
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
      final r = await widget.api.dio.get('/auth/devices');
      if (mounted) setState(() => devices = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _revoke(String id) async {
    try {
      await widget.api.dio.delete('/auth/devices/$id');
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _logoutAll() async {
    try {
      await widget.api.dio.post('/auth/logout-all');
      widget.onLogout();
      if (mounted) Navigator.popUntil(context, (r) => r.isFirst);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _requestDelete() async {
    final reasonCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Request Account Deletion'),
        content: TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Reason (optional)')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Request Delete'),
          ),
        ],
      ),
    );
    if (ok == true) {
      try {
        await widget.api.dio.post('/auth/delete-account', data: {'reason': reasonCtrl.text.trim()});
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Deletion request submitted.')));
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Devices & Security')),
        body: loading
            ? const Center(child: CircularProgressIndicator())
            : err != null
                ? Center(child: Text(err!))
                : ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      const Text('Active Signed-In Devices', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      if (devices.isEmpty)
                        const Padding(padding: EdgeInsets.all(10), child: Text('No registered devices found.')),
                      for (final raw in devices) ...[
                        Builder(builder: (_) {
                          final d = Map<String, dynamic>.from(raw);
                          return Card(
                            child: ListTile(
                              leading: const Icon(Icons.devices, color: primaryIndigo),
                              title: Text(d['deviceName']?.toString() ?? d['platform']?.toString() ?? 'Device'),
                              subtitle: Text('Last seen: ${_fmtDate(d['lastSeenAt'])}'),
                              trailing: IconButton(
                                icon: const Icon(Icons.remove_circle_outline, color: Colors.red),
                                onPressed: () => _revoke(d['id'].toString()),
                              ),
                            ),
                          );
                        }),
                      ],
                      const SizedBox(height: 16),
                      OutlinedButton.icon(
                        onPressed: _logoutAll,
                        icon: const Icon(Icons.logout),
                        label: const Text('Log Out From All Devices'),
                      ),
                      const SizedBox(height: 8),
                      TextButton.icon(
                        onPressed: _requestDelete,
                        icon: const Icon(Icons.delete_forever, color: Colors.red),
                        label: const Text('Request Account Deletion', style: TextStyle(color: Colors.red)),
                      ),
                    ],
                  ),
      );
}

// 4. ACTIVATE PREPAID CODE (Android/Web only — never shown on iOS per App Store guideline 3.1.1)
class ActivateCodeScreen extends StatefulWidget {
  final ApiClient api;
  const ActivateCodeScreen({super.key, required this.api});
  @override
  State<ActivateCodeScreen> createState() => _ActivateCodeScreenState();
}

class _ActivateCodeScreenState extends State<ActivateCodeScreen> {
  final _codeCtrl = TextEditingController();
  Map<String, dynamic>? preview;
  List<dynamic> history = [];
  String? msg;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final r = await widget.api.dio.get('/activate/history');
      if (mounted) setState(() => history = List<dynamic>.from(r.data));
    } catch (_) {
      // ignore
    }
  }

  Future<void> _preview() async {
    setState(() {
      busy = true;
      msg = null;
      preview = null;
    });
    try {
      final r = await widget.api.dio.post('/activate/preview', data: {'code': _codeCtrl.text.trim()});
      if (mounted) setState(() => preview = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => msg = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _redeem() async {
    setState(() {
      busy = true;
      msg = null;
    });
    try {
      final r = await widget.api.dio.post('/activate/redeem', data: {'code': _codeCtrl.text.trim()});
      if (!mounted) return;
      setState(() {
        msg = 'Activated "${r.data['productName']}" until ${_fmtDate(r.data['expiresAt'])}!';
        preview = null;
        _codeCtrl.clear();
      });
      _loadHistory();
    } catch (e) {
      if (mounted) setState(() => msg = formatApiError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) {
      return Scaffold(
        appBar: AppBar(title: const Text('Activate Code')),
        body: const Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text('Code activation is available on web (preparena-web.vercel.app/activate).', textAlign: TextAlign.center),
          ),
        ),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Activate Product Code')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _codeCtrl,
            textCapitalization: TextCapitalization.characters,
            decoration: const InputDecoration(labelText: 'Prepaid Activation Code', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 10),
          FilledButton(onPressed: busy ? null : _preview, child: const Text('Check Code')),
          if (preview != null)
            Card(
              color: const Color(0xFFECFDF5),
              child: ListTile(
                title: Text(preview!['productName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('Validity: ${preview!['validityDays'] ?? 365} days'),
                trailing: FilledButton(onPressed: busy ? null : _redeem, child: const Text('Activate')),
              ),
            ),
          if (msg != null)
            Padding(padding: const EdgeInsets.only(top: 10), child: Text(msg!, style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo))),
          if (history.isNotEmpty) ...[
            const SizedBox(height: 20),
            const Text('Activation History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            for (final h in history)
              Card(
                child: ListTile(
                  title: Text(h['productName']?.toString() ?? h['code']?.toString() ?? ''),
                  subtitle: Text('Activated ${_fmtDate(h['redeemedAt'] ?? h['createdAt'])}'),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
