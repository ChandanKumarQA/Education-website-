import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import '../../core/theme.dart';
import '../exam_selection/exam_selection_screens.dart';
import '../modules/preparena_screens.dart';
import '../ecosystem/ecosystem_screens.dart';
import '../parity/web_parity_screens.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

String _dateShort(dynamic raw) {
  if (raw == null) return '—';
  final s = raw.toString();
  return s.length >= 10 ? s.substring(0, 10) : s;
}

class SimpleListScreen extends StatelessWidget {
  final ApiClient api;
  final String path, title;
  final String Function(Map<String, dynamic>) line1;
  final String Function(Map<String, dynamic>)? line2;
  const SimpleListScreen({super.key, required this.api, required this.path, required this.title, required this.line1, this.line2});
  @override
  Widget build(BuildContext c) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: AsyncList(
          load: () async => (await api.dio.get(path)).data,
          item: (_, x) => ListTile(title: Text(line1(x)), subtitle: line2 == null ? null : Text(line2!(x))),
        ),
      );
}

class ProfileScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onLogout;
  const ProfileScreen({super.key, required this.api, required this.onLogout});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final nameCtrl = TextEditingController();
  Map<String, dynamic>? me;
  Map<String, dynamic>? examSel;
  Map<String, dynamic>? pass;
  Map<String, dynamic>? catalog;
  String? msg;
  bool showBenefits = false;
  bool showTxn = false;

  Future<void> _loadAll() async {
    try {
      final res = await Future.wait([
        widget.api.dio.get('/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/exam-selection/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/pass/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
        widget.api.dio.get('/pass/plans').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{}),
      ]);
      if (!mounted) return;
      setState(() {
        me = res[0];
        nameCtrl.text = me?['fullName']?.toString() ?? '';
        examSel = res[1];
        pass = res[2];
        catalog = res[3];
      });
    } catch (_) {}
  }

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    nameCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext c) {
    final pPrimary = examSel?['primaryExam'];
    final selectedExams = List<dynamic>.from(examSel?['selectedExams'] ?? []);
    final sub = pass?['subscription'] as Map<String, dynamic>?;
    final state = pass?['state']?.toString() ?? 'never';
    final statusLabel = pass?['statusLabel']?.toString() ?? 'Not Purchased';
    final isActive = state == 'active' || state == 'expiring' || state == 'grace';
    final isExpired = state == 'expired';
    final totalValidity = (num.tryParse(sub?['validityDays']?.toString() ?? '365') ?? 365).toDouble();
    final daysLeft = (num.tryParse(pass?['daysLeft']?.toString() ?? '0') ?? 0).toDouble();
    final plans = List<dynamic>.from(catalog?['plans'] ?? []);
    final history = List<dynamic>.from(pass?['history'] ?? []);

    return DefaultTabController(
      length: 4,
      child: Column(
        children: [
          const Material(
            color: Colors.white,
            child: TabBar(
              labelColor: primaryIndigo,
              indicatorColor: primaryIndigo,
              tabs: [
                Tab(text: 'Profile'),
                Tab(text: 'Exams'),
                Tab(text: 'Account'),
                Tab(text: 'Pass'),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              children: [
                // TAB 1: PROFILE
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (me?['role'] != null) ...[
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          margin: const EdgeInsets.only(bottom: 12),
                          decoration: BoxDecoration(
                            color: (me!['role'] == 'admin' || me!['role'] == 'super_admin')
                                ? const Color(0xFFFEF3C7)
                                : me!['role'] == 'teacher'
                                    ? const Color(0xFFCCFBF1)
                                    : const Color(0xFFEEF2FF),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            me!['role'].toString().replaceAll('_', ' ').toUpperCase(),
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.8,
                              color: (me!['role'] == 'admin' || me!['role'] == 'super_admin')
                                  ? const Color(0xFFB45309)
                                  : me!['role'] == 'teacher'
                                      ? const Color(0xFF0F766E)
                                      : primaryIndigo,
                            ),
                          ),
                        ),
                      ),
                    ],
                    TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full name', border: OutlineInputBorder())),
                    const SizedBox(height: 8),
                    if (me?['email'] != null) Text('Email: ${me!['email']}', style: const TextStyle(color: Colors.black54)),
                    const SizedBox(height: 10),
                    FilledButton(
                      onPressed: () async {
                        await widget.api.dio.patch('/me', data: {'fullName': nameCtrl.text.trim()});
                        setState(() => msg = 'Profile saved');
                      },
                      child: const Text('Save'),
                    ),
                    if (msg != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(msg!, style: const TextStyle(color: Colors.green, fontWeight: FontWeight.bold))),
                  ],
                ),

                // TAB 2: YOUR EXAMS
                ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      color: const Color(0xFFEEF2FF),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('MY SELECTED EXAM', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                            const SizedBox(height: 6),
                            Text(
                              pPrimary == null ? 'No exam selected yet' : '${pPrimary['examName']}${pPrimary['branchCode'] != null ? ' (${pPrimary['branchCode']})' : ''}',
                              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                            ),
                            if (selectedExams.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 6,
                                children: [
                                  for (final se in selectedExams)
                                    ActionChip(
                                      backgroundColor: se['isPrimary'] == true ? primaryIndigo : Colors.white,
                                      label: Text(
                                        '${se['examShort'] ?? se['examName']}${se['branchCode'] != null ? ' ${se['branchCode']}' : ''}',
                                        style: TextStyle(color: se['isPrimary'] == true ? Colors.white : primaryIndigo, fontWeight: FontWeight.bold),
                                      ),
                                      onPressed: () async {
                                        await widget.api.dio.put('/exam-selection/me/switch', data: {'selectionId': se['id']});
                                        _loadAll();
                                      },
                                    ),
                                ],
                              ),
                            ],
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 8,
                              children: [
                                FilledButton(
                                  onPressed: () async {
                                    final ok = await Navigator.push<bool>(c, MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api)));
                                    if (ok == true) _loadAll();
                                  },
                                  child: const Text('Change Exam'),
                                ),
                                OutlinedButton(
                                  onPressed: () async {
                                    final ok = await Navigator.push<bool>(c, MaterialPageRoute(builder: (_) => ExamSelectionScreen(api: widget.api, addAsAdditional: true)));
                                    if (ok == true) _loadAll();
                                  },
                                  child: const Text('Add Exam'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),

                // TAB 3: ACCOUNT
                ListView(
                  padding: const EdgeInsets.all(8),
                  children: [
                    ListTile(leading: const Icon(Icons.history), title: const Text('Attempted Tests'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => AttemptHistoryScreen(api: widget.api)))),
                    ListTile(leading: const Icon(Icons.receipt_long), title: const Text('Course Payments'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SimpleListScreen(api: widget.api, path: '/me/payments', title: 'Payments', line1: (x) => '${x['course']} · ${_inr(x['amountPaise'])}', line2: (x) => x['status'])))),
                    ListTile(leading: const Icon(Icons.groups), title: const Text('My Batches'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SimpleListScreen(api: widget.api, path: '/me/batches', title: 'Batches', line1: (x) => x['name'], line2: (x) => x['course'])))),
                    ListTile(leading: const Icon(Icons.help_outline), title: const Text('Doubt Support'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => DoubtsScreen(api: widget.api)))),
                    ListTile(leading: const Icon(Icons.share), title: const Text('Refer & Earn'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => ReferScreen(api: widget.api)))),
                    ListTile(
                      leading: const Icon(Icons.notifications),
                      title: const Text('Notifications'),
                      onTap: () => Navigator.push(
                        c,
                        MaterialPageRoute(
                          builder: (_) => Scaffold(
                            appBar: AppBar(title: const Text('Notifications')),
                            body: AsyncList(load: () async => (await widget.api.dio.get('/notifications')).data, item: (_, x) => ListTile(title: Text(x['title'] ?? ''), subtitle: Text(x['body'] ?? ''))),
                          ),
                        ),
                      ),
                    ),
                    ListTile(leading: const Icon(Icons.support_agent), title: const Text('Help & Support'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => SupportScreen(api: widget.api)))),
                    if (kIsWeb || defaultTargetPlatform != TargetPlatform.iOS)
                      ListTile(leading: const Icon(Icons.vpn_key), title: const Text('Activate Code'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => ActivateCodeScreen(api: widget.api)))),
                    ListTile(leading: const Icon(Icons.security), title: const Text('Devices & Security'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => DevicesSecurityScreen(api: widget.api, onLogout: widget.onLogout)))),
                    ListTile(leading: const Icon(Icons.mail_outline), title: const Text('Contact Us'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => ContactScreen(api: widget.api)))),
                    ListTile(leading: const Icon(Icons.badge_outlined), title: const Text('Careers'), onTap: () => Navigator.push(c, MaterialPageRoute(builder: (_) => CareersScreen(api: widget.api)))),
                    const Divider(),
                    ListTile(leading: const Icon(Icons.logout, color: Colors.red), title: const Text('Log out', style: TextStyle(color: Colors.red)), onTap: widget.onLogout),
                  ],
                ),

                // TAB 4: PASS SUBSCRIPTION MANAGEMENT (Real DB)
                RefreshIndicator(
                  onRefresh: _loadAll,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      if (isActive && sub != null)
                        Card(
                          color: const Color(0xFFECFDF5),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: const BorderSide(color: Color(0xFF6EE7B7), width: 1.5)),
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('ACTIVE PASS', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w900, color: Color(0xFF047857))),
                                const SizedBox(height: 4),
                                Text(sub['planName'] ?? '', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900)),
                                Text('Remaining: ${daysLeft.round()} / ${totalValidity.round()} days', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                                const SizedBox(height: 8),
                                LinearProgressIndicator(value: (daysLeft / (totalValidity > 0 ? totalValidity : 1)).clamp(0.0, 1.0)),
                                const SizedBox(height: 10),
                                Text('Purchased: ${_dateShort(sub['purchasedAt'])} · Activation: ${_dateShort(sub['startsAt'])}', style: const TextStyle(fontSize: 12)),
                                Text('Expiry: ${_dateShort(sub['endsAt'])} · Paid: ${_inr(sub['amountPaise'])} (${sub['paymentStatus']})', style: const TextStyle(fontSize: 12)),
                                const SizedBox(height: 10),
                                Wrap(
                                  spacing: 8,
                                  children: [
                                    OutlinedButton(onPressed: () => setState(() => showBenefits = !showBenefits), child: Text(showBenefits ? 'Hide Benefits' : 'View Benefits')),
                                    OutlinedButton(onPressed: () => setState(() => showTxn = !showTxn), child: Text(showTxn ? 'Hide Txn' : 'View Transaction')),
                                    FilledButton(onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => PassPlansScreen(api: widget.api))), child: const Text('Renew Pass')),
                                  ],
                                ),
                                if (showBenefits)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 8),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        for (final b in List<dynamic>.from(sub['benefits'] ?? []))
                                          Text('✓ ${b['label']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                      ],
                                    ),
                                  ),
                                if (showTxn)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 8),
                                    child: Text('Txn ID: ${sub['transactionId'] ?? '—'}\nInvoice: ${sub['invoiceNumber'] ?? '—'}', style: const TextStyle(fontSize: 12)),
                                  ),
                              ],
                            ),
                          ),
                        )
                      else if (isExpired && sub != null) ...[
                        Card(
                          color: const Color(0xFFFEF2F2),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Your Pass has expired. Renew now to continue enjoying premium benefits.', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFFB91C1C))),
                                const SizedBox(height: 8),
                                Text('Previous Pass: ${sub['planName']}'),
                                Text('Purchased: ${_dateShort(sub['purchasedAt'])} · Expired: ${_dateShort(sub['endsAt'])}'),
                                Text('Amount Paid: ${_inr(sub['amountPaise'])} · Status: Expired'),
                              ],
                            ),
                          ),
                        ),
                      ] else
                        Card(
                          color: const Color(0xFFEEF2FF),
                          child: ListTile(
                            leading: const Icon(Icons.workspace_premium, color: primaryIndigo),
                            title: Text(statusLabel == 'Not Purchased' ? 'No Active Pass' : statusLabel, style: const TextStyle(fontWeight: FontWeight.w900)),
                            subtitle: const Text('Select a plan below to unlock eligible test series, PYPs & study notes.'),
                          ),
                        ),
                      if (!isActive && plans.isNotEmpty) ...[
                        const SizedBox(height: 12),
                        const Text('Get Access to All Exams', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                        for (final p in plans)
                          Card(
                            child: ListTile(
                              title: Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                              subtitle: Text('${p['validityDays']} days · was ${_inr(p['originalPricePaise'])}'),
                              trailing: FilledButton(
                                onPressed: () => Navigator.push(c, MaterialPageRoute(builder: (_) => PassPlansScreen(api: widget.api))),
                                child: Text('${_inr(p['pricePaise'])} · ${isExpired ? 'Renew' : 'Buy'}'),
                              ),
                            ),
                          ),
                      ],
                      const SizedBox(height: 14),
                      const Text('Pass Purchase History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      if (history.isEmpty)
                        const Padding(padding: EdgeInsets.all(8), child: Text('No Pass transactions yet.')),
                      for (final t in history)
                        Card(
                          child: ListTile(
                            title: Text(t['planName'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                            subtitle: Text('${_dateShort(t['createdAt'])} · ${t['status']?.toString().toUpperCase()} · ${t['paymentId'] ?? t['invoiceNumber'] ?? ''}'),
                            trailing: Text(_inr(t['totalPaise']), style: const TextStyle(fontWeight: FontWeight.w900)),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class SupportScreen extends StatelessWidget {
  final ApiClient api;
  SupportScreen({super.key, required this.api});
  final s = TextEditingController(), m = TextEditingController();
  @override
  Widget build(BuildContext c) => Scaffold(
        appBar: AppBar(title: const Text('Help and support')),
        body: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              TextField(controller: s, decoration: const InputDecoration(labelText: 'Subject')),
              const SizedBox(height: 8),
              TextField(controller: m, maxLines: 4, decoration: const InputDecoration(labelText: 'Message')),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () async {
                  await api.dio.post('/support', data: {'subject': s.text, 'message': m.text});
                  if (c.mounted) Navigator.pop(c);
                },
                child: const Text('Send'),
              ),
            ],
          ),
        ),
      );
}
