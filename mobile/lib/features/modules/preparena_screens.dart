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
  const TestSeriesListScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Test Series')),
      body: AsyncList(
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
      ),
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
  const PassPlansScreen({super.key, required this.api});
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
    return Scaffold(
      appBar: AppBar(title: const Text('Get Access to All Exams')),
      body: loading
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
                ),
    );
  }
}

// 5. STUDY NOTES, BOOKS, CURRENT AFFAIRS, JOBS
class StudyNotesScreen extends StatelessWidget {
  final ApiClient api;
  const StudyNotesScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Study Notes & Formulas')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/notes')).data),
          empty: 'No study notes published yet.',
          item: (ctx, n) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                leading: Icon(n['accessType'] == 'free' ? Icons.description : Icons.lock, color: n['accessType'] == 'free' ? primaryIndigo : accentTeal),
                title: Text(n['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${n['noteType']} · ${n['summary'] ?? ''}'),
                onTap: () async {
                  final d = (await api.dio.get('/notes/${n['id']}')).data;
                  if (!ctx.mounted) return;
                  showModalBottomSheet(
                    context: ctx,
                    isScrollControlled: true,
                    builder: (_) => Padding(
                      padding: const EdgeInsets.all(20),
                      child: SingleChildScrollView(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(d['title'] ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                            const SizedBox(height: 10),
                            Text(d['body'] ?? ''),
                            if (d['locked'] == true)
                              const Padding(
                                padding: EdgeInsets.only(top: 12),
                                child: Text('Preview only — PrepArena Pass unlocks full notes.', style: TextStyle(color: accentTeal, fontWeight: FontWeight.bold)),
                              ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      );
}

class BooksScreen extends StatelessWidget {
  final ApiClient api;
  const BooksScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Digital Books Library')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/books')).data),
          empty: 'No digital books available yet.',
          item: (_, b) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.menu_book, color: primaryIndigo),
                title: Text(b['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${b['author'] ?? 'PrepArena'} · ${b['pages'] ?? 0} pages · ${b['accessType']?.toString().toUpperCase()}'),
              ),
            ),
          ),
        ),
      );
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
          load: () async => List<dynamic>.from((await api.dio.get('/jobs')).data),
          empty: 'No active job notifications.',
          item: (_, j) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.work_outline, color: primaryIndigo),
                title: Text(j['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${j['organization'] ?? ''} · Vacancies: ${j['vacancies'] ?? '—'}\nLast Date: ${_dateShort(j['applyEnd'])}'),
                isThreeLine: true,
              ),
            ),
          ),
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
                item: (_, d) => Card(
                  margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  child: ListTile(
                    title: Text(d['body'] ?? ''),
                    subtitle: Text('${d['subjectLabel']} · ${d['status']}'),
                  ),
                ),
              ),
            ),
          ],
        ),
      );
}

class ReferScreen extends StatelessWidget {
  final ApiClient api;
  const ReferScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Refer & Earn')),
        body: FutureBuilder(
          future: api.dio.get('/referrals/me'),
          builder: (ctx, s) {
            if (s.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
            if (s.hasError) return Center(child: Text(formatApiError(s.error!)));
            final d = Map<String, dynamic>.from(s.data!.data);
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  color: const Color(0xFFEEF2FF),
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      children: [
                        const Text('Your Referral Code'),
                        const SizedBox(height: 6),
                        SelectableText(d['code'] ?? '', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: primaryIndigo)),
                        const SizedBox(height: 10),
                        FilledButton.icon(
                          onPressed: () {
                            Clipboard.setData(ClipboardData(text: d['code'] ?? ''));
                            ScaffoldMessenger.of(ctx).showSnackBar(const SnackBar(content: Text('Code copied!')));
                          },
                          icon: const Icon(Icons.copy),
                          label: const Text('Copy Code'),
                        ),
                      ],
                    ),
                  ),
                ),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.account_balance_wallet, color: accentTeal),
                    title: const Text('Wallet Credit Balance'),
                    trailing: Text(_inr(d['walletBalancePaise']), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                  ),
                ),
              ],
            );
          },
        ),
      );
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

class TeacherTrainingScreen extends StatelessWidget {
  final ApiClient api;
  const TeacherTrainingScreen({super.key, required this.api});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Teacher Training Program')),
        body: AsyncList(
          load: () async => List<dynamic>.from((await api.dio.get('/teacher-training')).data),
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
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}
