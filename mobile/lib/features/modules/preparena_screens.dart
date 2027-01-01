import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import '../../core/theme.dart';
import '../tests/exam_screen.dart';

String _inr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(2)}';
}

String _dateShort(dynamic raw) {
  if (raw == null) return '—';
  final s = raw.toString();
  return s.length >= 10 ? s.substring(0, 10) : s;
}

// 1. TEST SERIES + DRILL INTO TESTS
class TestSeriesListScreen extends StatelessWidget {
  final ApiClient api;
  final bool showAppBar;
  const TestSeriesListScreen({super.key, required this.api, this.showAppBar = true});

  @override
  Widget build(BuildContext context) {
    final body = AsyncList(
        load: () async => List<dynamic>.from((await api.dio.get('/test-series-market')).data),
        empty: 'No published test series yet.',
        item: (ctx, x) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Card(
            child: ListTile(
              contentPadding: const EdgeInsets.all(14),
              leading: CircleAvatar(
                backgroundColor: primaryIndigo.withValues(alpha: 0.12),
                child: const Icon(Icons.assignment, color: primaryIndigo),
              ),
              title: Text(x['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
              subtitle: Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  '${x['testsCount'] ?? 0} tests · ${x['accessType'] == 'FREE' ? 'Free' : _inr(x['discountPricePaise'])}',
                ),
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.push(
                ctx,
                MaterialPageRoute(
                  builder: (_) => TestSeriesDetailScreen(api: api, seriesId: x['id'], title: x['title'] ?? 'Series'),
                ),
              ),
            ),
          ),
        ),
      );
    if (!showAppBar) return body;
    return Scaffold(
      appBar: AppBar(title: const Text('Test Series')),
      body: body,
    );
  }
}

class TestSeriesDetailScreen extends StatelessWidget {
  final ApiClient api;
  final String seriesId;
  final String title;
  const TestSeriesDetailScreen({super.key, required this.api, required this.seriesId, required this.title});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: FutureBuilder(
        future: api.dio.get('/test-series-market/$seriesId'),
        builder: (ctx, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) {
            return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(formatApiError(snap.error!))));
          }
          final data = Map<String, dynamic>.from(snap.data!.data);
          final tests = List<dynamic>.from(data['tests'] ?? []);
          if (tests.isEmpty) {
            return const Center(child: Text('No tests in this series yet.'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: tests.length,
            itemBuilder: (_, idx) {
              final t = Map<String, dynamic>.from(tests[idx]);
              return Card(
                child: ListTile(
                  title: Text(t['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${t['durationMin']} min · +${t['marksPerQuestion']} / -${t['negativeMarks']}'),
                  trailing: FilledButton(
                    onPressed: () => Navigator.push(
                      ctx,
                      MaterialPageRoute(builder: (_) => ExamScreen(api: api, testId: t['id'])),
                    ),
                    child: const Text('Start'),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

// 2. QUIZZES & PREVIOUS YEAR PAPERS
class QuizzesScreen extends StatelessWidget {
  final ApiClient api;
  const QuizzesScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Free & Daily Quizzes')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/quizzes')).data),
          empty: 'No quizzes available yet.',
          item: (ctx, q) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFFEF3C7),
                  child: Icon(Icons.local_fire_department, color: Color(0xFFB45309)),
                ),
                title: Text(q['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${q['durationMin']} min · ${q['questionCount'] ?? 0} Qs'),
                trailing: FilledButton(
                  onPressed: () => Navigator.push(
                    ctx,
                    MaterialPageRoute(builder: (_) => ExamScreen(api: api, testId: q['id'])),
                  ),
                  child: const Text('Play'),
                ),
              ),
            ),
          ),
        ),
      );
}

class PypScreen extends StatelessWidget {
  final ApiClient api;
  const PypScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Previous Year Papers')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/pyp')).data),
          empty: 'No previous year papers yet.',
          item: (ctx, p) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                title: Text('${p['title']} (${p['year']} · ${p['shift']})', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${p['examName'] ?? ''}${p['isMemoryBased'] == true ? ' · Memory-based' : ''}'),
                trailing: p['testId'] == null
                    ? const Icon(Icons.lock_outline)
                    : FilledButton(
                        onPressed: () => Navigator.push(
                          ctx,
                          MaterialPageRoute(builder: (_) => ExamScreen(api: api, testId: p['testId'])),
                        ),
                        child: const Text('Attempt'),
                      ),
              ),
            ),
          ),
        ),
      );
}

// 3. PRACTICE BANK (EN / HI + Instant Feedback)
class PracticeScreen extends StatefulWidget {
  final ApiClient api;
  const PracticeScreen({super.key, required this.api});
  @override
  State<PracticeScreen> createState() => _PracticeScreenState();
}

class _PracticeScreenState extends State<PracticeScreen> {
  String lang = 'en';
  bool loading = true;
  String? err;
  List<Map<String, dynamic>> qs = [];
  Map<String, Map<String, dynamic>> fb = {};
  Map<String, dynamic>? stats;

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
      final res = await widget.api.dio.get('/practice/questions?lang=$lang&limit=15');
      final st = await widget.api.dio.get('/practice/stats').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{});
      setState(() {
        qs = List<Map<String, dynamic>>.from((res.data as List).map((e) => Map<String, dynamic>.from(e)));
        stats = st.isEmpty ? null : st;
      });
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _answer(String qId, String letter) async {
    try {
      final r = await widget.api.dio.post('/practice/answer', data: {'questionId': qId, 'answer': letter});
      setState(() => fb[qId] = Map<String, dynamic>.from(r.data));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Practice Bank'),
        actions: [
          TextButton(
            onPressed: () {
              setState(() {
                lang = lang == 'en' ? 'hi' : 'en';
                fb = {};
              });
              _load();
            },
            child: Text(lang == 'en' ? 'हिंदी' : 'EN', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Text(err!))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: qs.length + 1,
                    itemBuilder: (_, idx) {
                      if (idx == 0) {
                        if (stats == null) return const SizedBox.shrink();
                        return Card(
                          color: const Color(0xFFEEF2FF),
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Text(
                              'Today Practised: ${stats!['todayAttempted'] ?? 0}'
                              '${stats!['dailyLimit'] != null ? ' / ${stats!['dailyLimit']}' : ' (Unlimited)'}',
                              style: const TextStyle(fontWeight: FontWeight.bold, color: primaryIndigo),
                            ),
                          ),
                        );
                      }
                      final q = qs[idx - 1];
                      final id = q['id'] as String;
                      final opts = List<dynamic>.from(q['options'] ?? []);
                      final res = fb[id];
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${q['code']} · ${q['subjectName'] ?? ''}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: primaryIndigo)),
                              const SizedBox(height: 6),
                              Text('Q$idx. ${q['stem']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                              const SizedBox(height: 8),
                              for (var i = 0; i < opts.length; i++)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 6),
                                  child: SizedBox(
                                    width: double.infinity,
                                    child: OutlinedButton(
                                      onPressed: res != null ? null : () => _answer(id, String.fromCharCode(65 + i)),
                                      child: Align(
                                        alignment: Alignment.centerLeft,
                                        child: Text('${String.fromCharCode(65 + i)}. ${opts[i]}'),
                                      ),
                                    ),
                                  ),
                                ),
                              if (res != null)
                                Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.all(10),
                                  decoration: BoxDecoration(
                                    color: res['isCorrect'] == true ? const Color(0xFFDCFCE7) : const Color(0xFFFEE2E2),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    '${res['isCorrect'] == true ? 'Correct!' : 'Wrong (Ans: ${res['correctAnswer']})'}\n${res['explanation'] ?? ''}',
                                    style: const TextStyle(fontSize: 12),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}

// 4. PASS & SUBSCRIPTION PLANS
class PassPlansScreen extends StatefulWidget {
  final ApiClient api;
  final bool showAppBar;
  const PassPlansScreen({super.key, required this.api, this.showAppBar = true});
  @override
  State<PassPlansScreen> createState() => _PassPlansScreenState();
}

class _PassPlansScreenState extends State<PassPlansScreen> {
  Map<String, dynamic>? catalog;
  Map<String, dynamic>? status;
  String? selectedVersionId;
  final couponCtrl = TextEditingController();
  Map<String, dynamic>? couponRes;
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
      final p = await widget.api.dio.get('/pass/plans');
      final me = await widget.api.dio.get('/pass/me').then((r) => Map<String, dynamic>.from(r.data)).catchError((_) => <String, dynamic>{});
      final data = Map<String, dynamic>.from(p.data);
      final plans = List<dynamic>.from(data['plans'] ?? []);
      String? recId;
      for (final x in plans) {
        if (x['isRecommended'] == true) recId = x['planVersionId'];
      }
      setState(() {
        catalog = data;
        status = me.isEmpty ? null : me;
        selectedVersionId = recId ?? (plans.isNotEmpty ? plans.last['planVersionId'] : null);
      });
    } catch (e) {
      setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _validateCoupon() async {
    if (selectedVersionId == null || couponCtrl.text.trim().isEmpty) return;
    try {
      final r = await widget.api.dio.post('/pass/coupons/validate', data: {
        'code': couponCtrl.text.trim().toUpperCase(),
        'planVersionId': selectedVersionId,
        'channel': 'web',
      });
      setState(() => couponRes = Map<String, dynamic>.from(r.data));
    } catch (e) {
      setState(() => couponRes = {'valid': false, 'message': formatApiError(e)});
    }
  }

  @override
  Widget build(BuildContext context) {
    final plans = List<dynamic>.from(catalog?['plans'] ?? []);
    final selectedPlan = plans.cast<Map<String, dynamic>?>().firstWhere(
          (x) => x?['planVersionId'] == selectedVersionId,
          orElse: () => null,
        );
    final planBenefits = List<dynamic>.from(selectedPlan?['benefits'] ?? catalog?['benefits'] ?? []);
    final renewalRuleText = (status?['renewalRuleText'] ?? catalog?['renewalRuleText'])?.toString();
    final body = loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Text(err!))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      if (status != null)
                        Container(
                          padding: const EdgeInsets.all(12),
                          margin: const EdgeInsets.only(bottom: 12),
                          decoration: BoxDecoration(
                            color: status!['state'] == 'active' ? const Color(0xFFCCFBF1) : const Color(0xFFEEF2FF),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            status!['state'] == 'active'
                                ? 'Pass Active · ${status!['daysLeft']} days left'
                                : 'Status: ${status!['state'].toString().toUpperCase()} — Pick a plan to unlock all mocks, PYP & notes.',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ),
                      const Text('Pick Your Plan', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 8),
                      for (final raw in plans)
                        Builder(builder: (_) {
                          final p = Map<String, dynamic>.from(raw);
                          final sel = p['planVersionId'] == selectedVersionId;
                          return Card(
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                              side: BorderSide(color: sel ? primaryIndigo : const Color(0xFFE2E8F0), width: sel ? 2 : 1),
                            ),
                            child: ListTile(
                              onTap: () => setState(() {
                                selectedVersionId = p['planVersionId'];
                                couponRes = null;
                              }),
                              title: Row(
                                children: [
                                  Expanded(child: Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold))),
                                  if (p['isRecommended'] == true)
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                      decoration: BoxDecoration(color: accentTeal, borderRadius: BorderRadius.circular(99)),
                                      child: const Text('BEST', style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                                    ),
                                ],
                              ),
                              subtitle: Text('${p['validityDays']} days · ${p['discountPercent']}% OFF (was ${_inr(p['originalPricePaise'])})'),
                              trailing: Text(_inr(p['pricePaise']), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: primaryIndigo)),
                            ),
                          );
                        }),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(child: TextField(controller: couponCtrl, decoration: const InputDecoration(labelText: 'Coupon code (e.g. SAVE10)'))),
                          const SizedBox(width: 8),
                          FilledButton(onPressed: _validateCoupon, child: const Text('Apply')),
                        ],
                      ),
                      if (couponRes != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            couponRes!['message'] ?? '',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: couponRes!['valid'] == true ? const Color(0xFF15803D) : const Color(0xFFB91C1C),
                            ),
                          ),
                        ),
                      if (renewalRuleText != null && renewalRuleText.isNotEmpty)
                        Container(
                          margin: const EdgeInsets.only(top: 10),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: const Color(0xFFEEF2FF), borderRadius: BorderRadius.circular(10)),
                          child: Text('Renewal Rule: $renewalRuleText', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                        ),
                      const SizedBox(height: 16),
                      const Text('Included Plan Benefits', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 6),
                      for (final b in planBenefits)
                        ListTile(
                          dense: true,
                          leading: const Icon(Icons.check_circle, color: Color(0xFF15803D), size: 20),
                          title: Text(b['label'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: b['description'] != null ? Text(b['description']) : null,
                        ),
                      Container(
                        margin: const EdgeInsets.only(top: 12),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(color: const Color(0xFFFEF3C7), borderRadius: BorderRadius.circular(10)),
                        child: const Text(
                          'Store Billing Notice: In-app mobile purchases use Google Play Billing / Apple In-App Purchase once store product keys are configured. Web checkout runs via Razorpay on preparena-web.vercel.app/pass.',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                );
    if (!widget.showAppBar) return body;
    return Scaffold(
      appBar: AppBar(title: const Text('Get Access to All Exams')),
      body: body,
    );
  }
}

// 5. STUDY NOTES (Search + Type Filter + Real PDF/Word Link & Verification)
class StudyNotesScreen extends StatefulWidget {
  final ApiClient api;
  const StudyNotesScreen({super.key, required this.api});
  @override
  State<StudyNotesScreen> createState() => _StudyNotesScreenState();
}

class _StudyNotesScreenState extends State<StudyNotesScreen> {
  final _searchCtrl = TextEditingController();
  String? noteType;
  bool loading = true;
  String? err;
  List<dynamic> notes = [];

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
      final qp = <String, dynamic>{};
      if (noteType != null) qp['type'] = noteType;
      if (_searchCtrl.text.trim().isNotEmpty) qp['q'] = _searchCtrl.text.trim();
      final r = await widget.api.dio.get('/notes', queryParameters: qp);
      if (mounted) setState(() => notes = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _openNote(Map<String, dynamic> n) async {
    try {
      final d = Map<String, dynamic>.from((await widget.api.dio.get('/notes/${n['id']}')).data);
      if (!mounted) return;
      final rawPdfUrl = (d['pdfUrl'] ?? '').toString().trim();
      final pdfDownloadUrl = rawPdfUrl.startsWith('http')
          ? rawPdfUrl
          : rawPdfUrl.startsWith('/api/v1/')
              ? '${apiBase.replaceAll('/api/v1', '')}$rawPdfUrl'
              : '$apiBase/notes/${n['id']}/pdf';
      showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        builder: (ctx) {
          String? pdfStatus;
          bool checking = false;
          return StatefulBuilder(
            builder: (ctx, setS) => DraggableScrollableSheet(
              expand: false,
              initialChildSize: 0.72,
              maxChildSize: 0.94,
              builder: (_, sc) => ListView(
                controller: sc,
                padding: const EdgeInsets.all(20),
                children: [
                  Text(d['title']?.toString() ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 4),
                  Text('${d['examName'] ?? 'All Exams'} · ${d['noteType'] ?? ''} · ${(d['accessType'] ?? 'free').toString().toUpperCase()}',
                      style: const TextStyle(fontSize: 12, color: primaryIndigo, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 12),
                  if (d['locked'] != true) ...[
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        FilledButton.icon(
                          onPressed: () {
                            Clipboard.setData(ClipboardData(text: pdfDownloadUrl));
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              const SnackBar(content: Text('PDF/Document link copied — paste in browser to view or download.')),
                            );
                          },
                          icon: const Icon(Icons.picture_as_pdf, size: 18),
                          label: const Text('Copy PDF Link'),
                        ),
                        OutlinedButton.icon(
                          onPressed: checking
                              ? null
                              : () async {
                                  setS(() {
                                    checking = true;
                                    pdfStatus = null;
                                  });
                                  try {
                                    final resp = await widget.api.dio.get<List<int>>(
                                      '/notes/${n['id']}/pdf',
                                      options: Options(responseType: ResponseType.bytes),
                                    );
                                    final kb = ((resp.data?.length ?? 0) / 1024).toStringAsFixed(1);
                                    setS(() => pdfStatus = 'Verified downloadable file ready ($kb KB)');
                                  } catch (e) {
                                    setS(() => pdfStatus = formatApiError(e));
                                  } finally {
                                    setS(() => checking = false);
                                  }
                                },
                          icon: const Icon(Icons.verified, size: 16),
                          label: Text(checking ? 'Checking...' : 'Verify PDF'),
                        ),
                      ],
                    ),
                    if (pdfStatus != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(pdfStatus!, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: accentTeal)),
                      ),
                    const SizedBox(height: 12),
                  ],
                  Text(d['body']?.toString() ?? ''),
                  if (d['locked'] == true)
                    const Padding(
                      padding: EdgeInsets.only(top: 12),
                      child: Text(
                        'Preview only — EngineersGuru Pass unlocks full notes & PDF download.',
                        style: TextStyle(color: accentTeal, fontWeight: FontWeight.bold),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      );
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    const types = [
      (null, 'All'),
      ('formula', 'Formula'),
      ('short_notes', 'Short Notes'),
      ('summary', 'Summary'),
      ('pyq_solution', 'PYQ Notes'),
    ];
    return Scaffold(
      appBar: AppBar(title: const Text('Study Notes & PDFs')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
            child: TextField(
              controller: _searchCtrl,
              onSubmitted: (_) => _load(),
              decoration: InputDecoration(
                hintText: 'Search GATE EC, SSC JE, formula PDFs...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(icon: const Icon(Icons.arrow_forward), onPressed: _load),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.symmetric(horizontal: 14),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              children: [
                for (final t in types)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(t.$2),
                      selected: noteType == t.$1,
                      onSelected: (_) {
                        setState(() => noteType = t.$1);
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
                    ? Center(child: Text(err!))
                    : notes.isEmpty
                        ? const Center(child: Text('No study notes matched.'))
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.builder(
                              padding: const EdgeInsets.all(12),
                              itemCount: notes.length,
                              itemBuilder: (_, i) {
                                final n = Map<String, dynamic>.from(notes[i]);
                                final isFree = n['accessType'] == 'free';
                                return Card(
                                  child: ListTile(
                                    leading: Icon(isFree ? Icons.picture_as_pdf : Icons.lock, color: isFree ? primaryIndigo : accentTeal),
                                    title: Text(n['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                                    subtitle: Text('${n['examShort'] ?? n['examName'] ?? 'General'} · ${n['noteType']} · ${n['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis),
                                    trailing: Text(isFree ? 'FREE' : 'PASS', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w900, color: isFree ? const Color(0xFF047857) : primaryIndigo)),
                                    onTap: () => _openNote(n),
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

String _resolveMedia(dynamic raw) {
  final s = (raw ?? '').toString().trim();
  if (s.isEmpty) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('/api/v1/')) return '${apiBase.replaceAll('/api/v1', '')}$s';
  return '$apiBase${s.startsWith('/') ? '' : '/'}$s';
}

class BooksScreen extends StatelessWidget {
  final ApiClient api;
  const BooksScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Books & E-Books')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/books')).data),
          empty: 'No E-Books available yet.',
          item: (ctx, b) {
            final cover = _resolveMedia(b['coverUrl']);
            final isFree = b['accessType'] == 'free';
            final hasPdf = b['hasPdf'] == true;
            final priceText = isFree ? 'FREE' : _inr(b['pricePaise']);
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Card(
                child: ListTile(
                  leading: cover.isNotEmpty
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: Image.network(
                            cover,
                            width: 48,
                            height: 48,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Icon(Icons.menu_book, color: primaryIndigo),
                          ),
                        )
                      : const Icon(Icons.menu_book, color: primaryIndigo),
                  title: Text(b['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text(
                    '${b['author'] ?? 'EngineersGuru'} · ${b['pages'] ?? 0} pages · $priceText${hasPdf ? ' · IN-APP E-BOOK' : ''}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.push(
                    ctx,
                    MaterialPageRoute(
                      builder: (_) => BookDetailScreen(
                        api: api,
                        bookId: b['id'].toString(),
                        title: b['title']?.toString() ?? '',
                      ),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      );
}

class BookDetailScreen extends StatefulWidget {
  final ApiClient api;
  final String bookId;
  final String title;
  const BookDetailScreen({super.key, required this.api, required this.bookId, required this.title});
  @override
  State<BookDetailScreen> createState() => _BookDetailScreenState();
}

class _BookDetailScreenState extends State<BookDetailScreen> {
  Map<String, dynamic>? book;
  final _pageCtrl = TextEditingController(text: '1');
  bool loading = true;
  String? err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await widget.api.dio.get('/books/${widget.bookId}');
      if (!mounted) return;
      final d = Map<String, dynamic>.from(r.data);
      _pageCtrl.text = (d['lastPage'] ?? 1).toString();
      setState(() => book = d);
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _savePage(int page) async {
    try {
      await widget.api.dio.put('/books/${widget.bookId}/progress', data: {'lastPage': page < 1 ? 1 : page});
      if (mounted) {
        _pageCtrl.text = '$page';
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Saved reading progress at page $page.')));
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final chapters = List<dynamic>.from(book?['chapters'] ?? []);
    final cover = _resolveMedia(book?['coverUrl']);
    final hasPdf = book?['hasPdf'] == true;
    final hasStream = (book?['pdfStreamPath'] ?? '').toString().isNotEmpty;
    final locked = book?['locked'] == true;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Text(err!))
              : ListView(
                  padding: const EdgeInsets.all(14),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (cover.isNotEmpty)
                                  Padding(
                                    padding: const EdgeInsets.only(right: 12),
                                    child: ClipRRect(
                                      borderRadius: BorderRadius.circular(10),
                                      child: Image.network(
                                        cover,
                                        width: 72,
                                        height: 72,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                                      ),
                                    ),
                                  ),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      if (hasPdf)
                                        Container(
                                          margin: const EdgeInsets.only(bottom: 6),
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFDCFCE7),
                                            borderRadius: BorderRadius.circular(99),
                                          ),
                                          child: const Text(
                                            'IN-APP E-BOOK · NO EXTERNAL DOWNLOAD',
                                            style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: Color(0xFF047857)),
                                          ),
                                        ),
                                      Text(book?['title']?.toString() ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                                      Text('${book?['author'] ?? 'EngineersGuru'} · ${book?['pages'] ?? 0} pages', style: const TextStyle(color: Colors.black54)),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            if ((book?['description'] ?? '').toString().isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Text(book!['description'].toString()),
                            ],
                            if (locked)
                              const Padding(
                                padding: EdgeInsets.only(top: 10),
                                child: Text('EngineersGuru Pass required to unlock full E-Book & chapters.', style: TextStyle(color: accentTeal, fontWeight: FontWeight.bold)),
                              )
                            else ...[
                              if (hasPdf)
                                Container(
                                  margin: const EdgeInsets.only(top: 12),
                                  padding: const EdgeInsets.all(10),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFEEF2FF),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Text(
                                    hasStream
                                        ? 'Protected E-Book stream is ready inside the app. External browser links are disabled. Add a native PDF viewer + path_provider plugin to render pages and save offline inside app storage on mobile.'
                                        : 'E-Book PDF is linked for in-app viewing only.',
                                    style: const TextStyle(fontSize: 12, color: primaryIndigo, fontWeight: FontWeight.w600),
                                  ),
                                ),
                              const SizedBox(height: 12),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: _pageCtrl,
                                      keyboardType: TextInputType.number,
                                      decoration: const InputDecoration(labelText: 'Bookmark Page', isDense: true, border: OutlineInputBorder()),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  FilledButton(
                                    onPressed: () => _savePage(int.tryParse(_pageCtrl.text.trim()) ?? 1),
                                    child: const Text('Save'),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text('Chapters', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    if (chapters.isEmpty)
                      const Padding(padding: EdgeInsets.all(10), child: Text('No chapters indexed yet.')),
                    for (final ch in chapters)
                      Card(
                        child: ListTile(
                          title: Text(ch['title']?.toString() ?? ''),
                          subtitle: Text('Starts page ${ch['startPage'] ?? 1}'),
                          trailing: book?['locked'] == true
                              ? const Icon(Icons.lock)
                              : TextButton(onPressed: () => _savePage((ch['startPage'] as num?)?.toInt() ?? 1), child: const Text('Bookmark')),
                        ),
                      ),
                  ],
                ),
    );
  }
}

class CurrentAffairsScreen extends StatelessWidget {
  final ApiClient api;
  const CurrentAffairsScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('GK & Current Affairs')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/current-affairs')).data),
          empty: 'No articles published yet.',
          item: (_, a) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${(a['category'] ?? '').toString().toUpperCase()} · ${_dateShort(a['publishedOn'])}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: accentTeal)),
                    const SizedBox(height: 4),
                    Text(a['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                    const SizedBox(height: 6),
                    Text(a['body'] ?? '', style: const TextStyle(fontSize: 13)),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}

class JobsScreen extends StatelessWidget {
  final ApiClient api;
  const JobsScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Govt. Job Updates')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/ecosystem/jobs')).data),
          empty: 'No active job notifications.',
          item: (_, j) {
            final closingSoon = j['closingSoon'] == true;
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Card(
                child: ListTile(
                  leading: Icon(Icons.work_outline, color: closingSoon ? Colors.red : primaryIndigo),
                  title: Text(j['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Text(
                    '${j['organization'] ?? ''} · Vacancies: ${j['vacancies'] ?? '—'}'
                    '${j['state'] != null ? ' · ${j['state']}' : ''}\n'
                    'Last Date: ${_dateShort(j['applyEnd'])}'
                    '${closingSoon ? ' (Closing Soon!)' : ''}',
                  ),
                  isThreeLine: true,
                  trailing: closingSoon
                      ? const Chip(
                          backgroundColor: Color(0xFFFEE2E2),
                          label: Text('SOON', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFF991B1B))),
                        )
                      : null,
                ),
              ),
            );
          },
        ),
      );
}

// 6. RANK PREDICTOR
class RankPredictorScreen extends StatefulWidget {
  final ApiClient api;
  const RankPredictorScreen({super.key, required this.api});
  @override
  State<RankPredictorScreen> createState() => _RankPredictorScreenState();
}

class _RankPredictorScreenState extends State<RankPredictorScreen> {
  List<dynamic> configs = [];
  String? configId;
  final marksCtrl = TextEditingController();
  String category = 'UR';
  Map<String, dynamic>? result;
  String? err;

  @override
  void initState() {
    super.initState();
    widget.api.dio.get('/rank-predictor/configs').then((r) {
      final list = List<dynamic>.from(r.data);
      setState(() {
        configs = list;
        if (list.isNotEmpty) configId = list.first['id'];
      });
    }).catchError((e) => setState(() => err = formatApiError(e)));
  }

  Future<void> _estimate() async {
    if (configId == null) return;
    setState(() {
      err = null;
      result = null;
    });
    try {
      final r = await widget.api.dio.post('/rank-predictor/estimate', data: {
        'configId': configId,
        'marks': double.tryParse(marksCtrl.text) ?? 0,
        'category': category,
      });
      setState(() => result = Map<String, dynamic>.from(r.data));
    } catch (e) {
      setState(() => err = formatApiError(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Rank Predictor')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (configs.isNotEmpty)
            DropdownButtonFormField<String>(
              initialValue: configId,
              decoration: const InputDecoration(labelText: 'Select Exam'),
              items: [for (final c in configs) DropdownMenuItem(value: c['id'], child: Text('${c['title']} ${c['year']} (${c['shift']})'))],
              onChanged: (v) => setState(() => configId = v),
            ),
          const SizedBox(height: 12),
          TextField(controller: marksCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Your Raw Marks')),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: category,
            decoration: const InputDecoration(labelText: 'Category'),
            items: ['UR', 'OBC', 'EWS', 'SC', 'ST'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
            onChanged: (v) => setState(() => category = v ?? 'UR'),
          ),
          const SizedBox(height: 16),
          FilledButton(onPressed: _estimate, child: const Text('Estimate Rank & Cutoff')),
          if (err != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(err!, style: const TextStyle(color: Colors.red))),
          if (result != null) ...[
            const SizedBox(height: 16),
            Card(
              color: const Color(0xFFEEF2FF),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Rank Range: ${result!['estimatedRankLow']} – ${result!['estimatedRankHigh']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                    Text('Estimated Percentile: ${result!['estimatedPercentile']}%'),
                    if (result!['expectedCutoffLow'] != null) Text('Expected Cutoff ($category): ${result!['expectedCutoffLow']} – ${result!['expectedCutoffHigh']}'),
                    if (result!['lowConfidenceWarning'] != null)
                      Padding(padding: const EdgeInsets.only(top: 8), child: Text(result!['lowConfidenceWarning'], style: const TextStyle(fontSize: 12, color: Color(0xFFB45309)))),
                    Padding(padding: const EdgeInsets.only(top: 8), child: Text(result!['disclaimer'] ?? '', style: const TextStyle(fontSize: 11))),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

// 7. DOUBTS, REFER & EARN, ATTEMPT HISTORY, SELECTIONS, TEACHER TRAINING
class DoubtsScreen extends StatefulWidget {
  final ApiClient api;
  const DoubtsScreen({super.key, required this.api});
  @override
  State<DoubtsScreen> createState() => _DoubtsScreenState();
}

class _DoubtsScreenState extends State<DoubtsScreen> {
  final bodyCtrl = TextEditingController();
  int _rev = 0;

  Future<void> _submit() async {
    try {
      await widget.api.dio.post('/doubts', data: {'subjectLabel': 'General', 'body': bodyCtrl.text.trim()});
      bodyCtrl.clear();
      setState(() => _rev++);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    }
  }

  Future<void> _replyDialog(String doubtId) async {
    final c = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reply to Doubt'),
        content: TextField(controller: c, maxLines: 3, decoration: const InputDecoration(labelText: 'Follow-up message')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send')),
        ],
      ),
    );
    if (ok == true && c.text.trim().length >= 2) {
      try {
        await widget.api.dio.post('/doubts/$doubtId/reply', data: {'body': c.text.trim()});
        setState(() => _rev++);
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  Future<void> _rateDialog(String doubtId) async {
    int stars = 5;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          title: const Text('Rate Doubt Resolution'),
          content: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(
              5,
              (i) => IconButton(
                icon: Icon(i < stars ? Icons.star : Icons.star_border, color: Colors.amber),
                onPressed: () => setS(() => stars = i + 1),
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit')),
          ],
        ),
      ),
    );
    if (ok == true) {
      try {
        await widget.api.dio.post('/doubts/$doubtId/rate', data: {'rating': stars});
        setState(() => _rev++);
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Doubt Support')),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                children: [
                  Expanded(child: TextField(controller: bodyCtrl, decoration: const InputDecoration(labelText: 'Ask a doubt (min 10 chars)'))),
                  const SizedBox(width: 8),
                  FilledButton(onPressed: _submit, child: const Text('Ask')),
                ],
              ),
            ),
            Expanded(
              child: AsyncList(
                key: ValueKey(_rev),
                load: () async => List<dynamic>.from((await widget.api.dio.get('/doubts')).data),
                empty: 'No doubts posted yet.',
                item: (_, d) {
                  final replies = List<dynamic>.from(d['replies'] ?? []);
                  return Card(
                    margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    child: ExpansionTile(
                      title: Text(d['body'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5)),
                      subtitle: Text('${d['subjectLabel']} · ${d['status']}${d['rating'] != null ? ' · Rated ${d['rating']}/5' : ''}'),
                      childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                      children: [
                        for (final rep in replies)
                          Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: Text('${rep['senderName']} (${rep['senderRole']}): ${rep['body']}', style: const TextStyle(fontSize: 12.5)),
                            ),
                          ),
                        Row(
                          children: [
                            TextButton.icon(onPressed: () => _replyDialog(d['id'].toString()), icon: const Icon(Icons.reply, size: 16), label: const Text('Reply')),
                            if (d['status'] == 'answered')
                              TextButton.icon(onPressed: () => _rateDialog(d['id'].toString()), icon: const Icon(Icons.star_outline, size: 16), label: const Text('Rate')),
                          ],
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      );
}

class ReferScreen extends StatefulWidget {
  final ApiClient api;
  const ReferScreen({super.key, required this.api});
  @override
  State<ReferScreen> createState() => _ReferScreenState();
}

class _ReferScreenState extends State<ReferScreen> {
  final _upiCtrl = TextEditingController();
  final _inviteCtrl = TextEditingController();
  Map<String, dynamic>? refData;
  Map<String, dynamic>? lbData;
  bool loading = true;
  bool busyUpi = false;
  bool busyInvite = false;
  String? err;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _upiCtrl.dispose();
    _inviteCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      err = null;
    });
    try {
      final res = await Future.wait([
        widget.api.dio.get('/referrals/me'),
        widget.api.dio.get('/referrals/leaderboard'),
      ]);
      if (!mounted) return;
      final r = Map<String, dynamic>.from(res[0].data);
      final l = Map<String, dynamic>.from(res[1].data);
      _upiCtrl.text = (r['upiId'] ?? '').toString();
      setState(() {
        refData = r;
        lbData = l;
      });
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _saveUpi() async {
    setState(() => busyUpi = true);
    try {
      await widget.api.dio.put('/referrals/upi', data: {'upiId': _upiCtrl.text.trim()});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('UPI ID saved!')));
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    } finally {
      if (mounted) setState(() => busyUpi = false);
    }
  }

  Future<void> _sendInvite() async {
    setState(() => busyInvite = true);
    try {
      await widget.api.dio.post('/referrals/invite', data: {'contact': _inviteCtrl.text.trim()});
      if (!mounted) return;
      _inviteCtrl.clear();
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Invite recorded!')));
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
    } finally {
      if (mounted) setState(() => busyInvite = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = refData ?? {};
    final invites = List<dynamic>.from(d['invites'] ?? []);
    final leaders = List<dynamic>.from(lbData?['leaders'] ?? []);
    final meRow = lbData?['me'] as Map?;

    return Scaffold(
      appBar: AppBar(title: const Text('Refer & Earn')),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : err != null
              ? Center(child: Padding(padding: const EdgeInsets.all(20), child: Text(err!)))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      Card(
                        color: const Color(0xFFEEF2FF),
                        child: Padding(
                          padding: const EdgeInsets.all(18),
                          child: Column(
                            children: [
                              const Text('Your Invite Code'),
                              const SizedBox(height: 4),
                              SelectableText(d['code']?.toString() ?? '', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: primaryIndigo)),
                              const SizedBox(height: 6),
                              Text(d['inviteLink']?.toString() ?? '', style: const TextStyle(fontSize: 11.5, color: Colors.black54)),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                children: [
                                  FilledButton.icon(
                                    onPressed: () {
                                      Clipboard.setData(ClipboardData(text: d['code']?.toString() ?? ''));
                                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Code copied!')));
                                    },
                                    icon: const Icon(Icons.copy, size: 16),
                                    label: const Text('Copy Code'),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () {
                                      Clipboard.setData(ClipboardData(text: d['inviteLink']?.toString() ?? ''));
                                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Invite link copied!')));
                                    },
                                    icon: const Icon(Icons.link, size: 16),
                                    label: const Text('Copy Link'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      Card(
                        child: ListTile(
                          leading: const Icon(Icons.account_balance_wallet, color: accentTeal),
                          title: const Text('Wallet Credit · Total Cashback'),
                          subtitle: Text('Signups: ${d['signupsCount'] ?? 0}'),
                          trailing: Text(_inr(d['walletBalancePaise']), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Your UPI ID (Cashback Payout)', style: TextStyle(fontWeight: FontWeight.w800)),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: _upiCtrl,
                                      decoration: const InputDecoration(hintText: 'yourname@oksbi', isDense: true, border: OutlineInputBorder()),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  FilledButton(onPressed: busyUpi ? null : _saveUpi, child: Text(busyUpi ? '...' : 'Save')),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Invite Friend (Email or Mobile)', style: TextStyle(fontWeight: FontWeight.w800)),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: _inviteCtrl,
                                      decoration: const InputDecoration(hintText: 'friend@email.com or 9876543210', isDense: true, border: OutlineInputBorder()),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  FilledButton(onPressed: busyInvite ? null : _sendInvite, child: Text(busyInvite ? '...' : 'Invite')),
                                ],
                              ),
                              if (invites.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                for (final inv in invites.take(5))
                                  Text('• ${inv['contact']} (${inv['channel']} · ${inv['status']})', style: const TextStyle(fontSize: 12)),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text('Contest Leaderboard', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      if (leaders.isEmpty)
                        const Padding(padding: EdgeInsets.all(8), child: Text('No leaderboard entries yet.')),
                      for (final row in leaders)
                        Card(
                          color: row['isMe'] == true ? const Color(0xFFEEF2FF) : null,
                          child: ListTile(
                            dense: true,
                            leading: CircleAvatar(radius: 14, child: Text('#${row['rank']}', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold))),
                            title: Text(row['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                            subtitle: Text('${row['signups']} signups · ${row['points']} pts'),
                            trailing: Text(_inr(row['cashbackPaise']), style: const TextStyle(fontWeight: FontWeight.w900)),
                          ),
                        ),
                      if (meRow != null && !leaders.any((x) => x['isMe'] == true))
                        Card(
                          color: const Color(0xFFEEF2FF),
                          child: ListTile(
                            dense: true,
                            leading: CircleAvatar(radius: 14, child: Text('#${meRow['rank']}', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold))),
                            title: const Text('You', style: TextStyle(fontWeight: FontWeight.bold)),
                            subtitle: Text('${meRow['signups']} signups · ${meRow['points']} pts'),
                            trailing: Text(_inr(meRow['cashbackPaise']), style: const TextStyle(fontWeight: FontWeight.w900)),
                          ),
                        ),
                    ],
                  ),
                ),
    );
  }
}

class AttemptHistoryScreen extends StatelessWidget {
  final ApiClient api;
  const AttemptHistoryScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Attempted Tests')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/tests/my/attempts')).data),
          empty: 'No tests attempted yet.',
          item: (ctx, a) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                title: Text(a['testTitle'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('Score: ${a['score'] ?? '—'} · Acc: ${a['accuracy'] ?? '—'}% · Rank: ${a['rank'] ?? '—'}'),
                trailing: TextButton(
                  onPressed: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => ExamScreen(api: api, testId: a['testId']))),
                  child: Text(a['status'] == 'in_progress' ? 'Resume' : 'Retake'),
                ),
              ),
            ),
          ),
        ),
      );
}

class SelectionsScreen extends StatelessWidget {
  final ApiClient api;
  const SelectionsScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Our Selections')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/selections')).data),
          empty: 'No selections published yet.',
          item: (_, s) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.emoji_events, color: Color(0xFFB45309)),
                title: Text('${s['studentName']} · ${s['rankLabel'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${s['postName'] ?? ''} (${s['year']})\n"${s['testimonial'] ?? ''}"'),
                isThreeLine: true,
              ),
            ),
          ),
        ),
      );
}

class TeacherTrainingScreen extends StatefulWidget {
  final ApiClient api;
  const TeacherTrainingScreen({super.key, required this.api});
  @override
  State<TeacherTrainingScreen> createState() => _TeacherTrainingScreenState();
}

class _TeacherTrainingScreenState extends State<TeacherTrainingScreen> {
  int _rev = 0;

  Future<void> _applyDialog(String progId, String progTitle) async {
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final qualCtrl = TextEditingController();
    final subjCtrl = TextEditingController();
    final expCtrl = TextEditingController(text: '1');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Apply · $progTitle'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
              TextField(controller: emailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email *')),
              TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone (10 digits) *')),
              TextField(controller: qualCtrl, decoration: const InputDecoration(labelText: 'Qualification *')),
              TextField(controller: subjCtrl, decoration: const InputDecoration(labelText: 'Subject *')),
              TextField(controller: expCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Experience (years)')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit')),
        ],
      ),
    );
    if (ok == true) {
      try {
        await widget.api.dio.post('/teacher-training/$progId/apply', data: {
          'fullName': nameCtrl.text.trim(),
          'email': emailCtrl.text.trim(),
          'phone': phoneCtrl.text.trim(),
          'qualification': qualCtrl.text.trim(),
          'subject': subjCtrl.text.trim(),
          'experienceYears': double.tryParse(expCtrl.text.trim()) ?? 0,
        });
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Application submitted!')));
        setState(() => _rev++);
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(formatApiError(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 2,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('Teacher Training Program'),
            bottom: const TabBar(
              labelColor: Colors.white,
              unselectedLabelColor: Colors.white70,
              tabs: [Tab(text: 'Programs'), Tab(text: 'My Applications')],
            ),
          ),
          body: TabBarView(
            children: [
              AsyncList(
                key: ValueKey('p$_rev'),
                load: () async => List<dynamic>.from((await widget.api.dio.get('/teacher-training')).data),
                empty: 'No programs open right now.',
                item: (_, p) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                          const SizedBox(height: 4),
                          Text(p['description'] ?? ''),
                          const SizedBox(height: 6),
                          Text('Eligibility: ${p['eligibility'] ?? '—'}', style: const TextStyle(fontSize: 12)),
                          Text('Schedule: ${p['schedule'] ?? '—'}', style: const TextStyle(fontSize: 12)),
                          if (p['status'] == 'open') ...[
                            const SizedBox(height: 10),
                            FilledButton(
                              onPressed: () => _applyDialog(p['id'].toString(), p['title']?.toString() ?? ''),
                              child: const Text('Apply Now'),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              AsyncList(
                key: ValueKey('a$_rev'),
                load: () async => List<dynamic>.from((await widget.api.dio.get('/teacher-training/my/applications')).data),
                empty: 'No applications submitted yet.',
                item: (_, a) => Card(
                  margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  child: ListTile(
                    title: Text(a['programTitle']?.toString() ?? ''),
                    subtitle: Text('Status: ${a['status']}${a['reviewerNote'] != null ? '\nNote: ${a['reviewerNote']}' : ''}'),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
}
