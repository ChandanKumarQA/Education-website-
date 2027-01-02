import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/theme.dart';

String _fmtInr(dynamic paise) {
  final n = (num.tryParse(paise?.toString() ?? '0') ?? 0) / 100;
  if (n <= 0) return 'FREE';
  return n % 1 == 0 ? '₹${n.toInt()}' : '₹${n.toStringAsFixed(0)}';
}

int _calcPaise(String rupeesText) {
  final v = double.tryParse(rupeesText.trim()) ?? 0;
  return v <= 0 ? 0 : (v * 100).round();
}

String _applyDiscountPct(String mrpText, String pctText) {
  final mrp = double.tryParse(mrpText.trim()) ?? 0;
  final pct = (double.tryParse(pctText.trim()) ?? 0).clamp(0, 100);
  if (mrp <= 0) return '0';
  final sell = mrp * (1 - pct / 100);
  return sell <= 0 ? '0' : sell.round().toString();
}

void _toast(BuildContext context, String msg, {bool isError = false}) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(msg),
      backgroundColor: isError ? const Color(0xFFDC2626) : const Color(0xFF0F172A),
    ),
  );
}

Widget _sectionCard({required String title, required List<Widget> children}) => Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 10),
          ...children,
        ],
      ),
    );

Widget _tf(TextEditingController ctrl, String label, {int maxLines = 1, TextInputType? type, String? hint}) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextField(
        controller: ctrl,
        maxLines: maxLines,
        keyboardType: type,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          isDense: true,
          border: const OutlineInputBorder(),
        ),
      ),
    );

const _sampleBankCsv =
    'code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks\n'
    'EG-MCQ-001,single_mcq,"What is the SI unit of electrical resistance?","विद्युत प्रतिरोध का SI मात्रक क्या है?",Ampere,Ohm,Volt,Watt,B,"R = V/I, SI unit is Ohm.",1,1,0.33\n'
    'EG-NUM-002,numerical,"Calculate current (A) for 12V across 4 ohm.","4 ओम पर 12V के लिए धारा (A) निकालें।",,,,,3,"I = 12 / 4 = 3 A.",2,2,0';

const _sampleTestCsv =
    'type,stem,option_a,option_b,option_c,option_d,correct,explanation,marks,negative_marks,tolerance,partial_credit\n'
    'MCQ,"What is Ohm\'s Law?",V=IR,V=I/R,P=VI,Q=CV,A,"Voltage equals current times resistance.",1,0.33,,false\n'
    'MSQ,"Universal logic gates?",NAND,AND,NOR,XOR,"A,C","NAND and NOR are universal gates.",2,0,,true\n'
    'NAT,"Load current (A) for 12V / 4 ohm",,,,,3,"I = V / R = 3 A.",2,0,0.05,false';

// ---------------------------------------------------------------------------
// 1. COURSES / BATCHES UPLOAD (Image, Name, MRP, % Offer, Free, Validity)
// ---------------------------------------------------------------------------
class StaffCoursesScreen extends StatefulWidget {
  final ApiClient api;
  const StaffCoursesScreen({super.key, required this.api});
  @override
  State<StaffCoursesScreen> createState() => _StaffCoursesScreenState();
}

class _StaffCoursesScreenState extends State<StaffCoursesScreen> {
  final titleCtrl = TextEditingController(),
      descCtrl = TextEditingController(),
      imgCtrl = TextEditingController(),
      mrpCtrl = TextEditingController(),
      pctCtrl = TextEditingController(),
      priceCtrl = TextEditingController(text: '0'),
      validityLabelCtrl = TextEditingController(text: 'Till Exam'),
      validityDaysCtrl = TextEditingController(text: '365');
  String accessType = 'paid', status = 'published';
  String? examId, editId;
  List<dynamic> courses = [], exams = [];
  bool loading = true, saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final res = await Future.wait([
        widget.api.dio.get('/admin/courses').then((r) => List<dynamic>.from(r.data)),
        widget.api.dio.get('/admin/v2/exams').then((r) => List<dynamic>.from(r.data)).catchError((_) => <dynamic>[]),
      ]);
      if (!mounted) return;
      setState(() {
        courses = res[0];
        exams = res[1];
      });
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void _reset() {
    setState(() {
      editId = null;
      titleCtrl.clear();
      descCtrl.clear();
      imgCtrl.clear();
      mrpCtrl.clear();
      pctCtrl.clear();
      priceCtrl.text = '0';
      validityLabelCtrl.text = 'Till Exam';
      validityDaysCtrl.text = '365';
      accessType = 'paid';
      status = 'published';
      examId = null;
    });
  }

  void _startEdit(Map<String, dynamic> c) {
    final orig = num.tryParse('${c['originalPricePaise'] ?? 0}') ?? 0;
    final sell = num.tryParse('${c['pricePaise'] ?? 0}') ?? 0;
    setState(() {
      editId = c['id']?.toString();
      titleCtrl.text = c['title']?.toString() ?? '';
      descCtrl.text = c['description']?.toString() ?? '';
      imgCtrl.text = c['thumbnailUrl']?.toString() ?? '';
      mrpCtrl.text = orig > 0 ? (orig / 100).round().toString() : '';
      priceCtrl.text = (sell / 100).round().toString();
      pctCtrl.text = orig > sell && orig > 0 ? (((orig - sell) / orig) * 100).round().toString() : '';
      validityLabelCtrl.text = c['validityLabel']?.toString() ?? 'Till Exam';
      validityDaysCtrl.text = '${c['validityDays'] ?? 365}';
      accessType = c['accessType']?.toString() ?? 'paid';
      status = c['status']?.toString() ?? 'published';
      examId = c['examId']?.toString();
    });
  }

  Future<void> _save() async {
    if (titleCtrl.text.trim().isEmpty) {
      _toast(context, 'Course / Batch name required.', isError: true);
      return;
    }
    setState(() => saving = true);
    try {
      final body = {
        'title': titleCtrl.text.trim(),
        'description': descCtrl.text.trim(),
        'thumbnailUrl': imgCtrl.text.trim().isEmpty ? null : imgCtrl.text.trim(),
        'originalPricePaise': _calcPaise(mrpCtrl.text),
        'pricePaise': accessType == 'free' ? 0 : _calcPaise(priceCtrl.text),
        'validityLabel': validityLabelCtrl.text.trim(),
        'validityDays': int.tryParse(validityDaysCtrl.text.trim()) ?? 365,
        'accessType': accessType,
        'status': status,
        'isPublished': status == 'published',
        'examId': examId,
      };
      if (editId != null) {
        await widget.api.dio.patch('/admin/cms/courses/$editId', data: body);
        if (mounted) _toast(context, 'Course / Batch updated.');
      } else {
        await widget.api.dio.post('/admin/cms/courses', data: body);
        if (mounted) _toast(context, 'Course / Batch created!');
      }
      _reset();
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          _sectionCard(
            title: editId != null ? 'Edit Course / Batch' : 'Create Course / Batch',
            children: [
              _tf(titleCtrl, 'Course / Batch Name *'),
              _tf(descCtrl, 'Description', maxLines: 2),
              _tf(imgCtrl, 'Cover Image URL (https://...)', hint: 'Optional thumbnail URL'),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: accessType,
                      decoration: const InputDecoration(labelText: 'Access', isDense: true, border: OutlineInputBorder()),
                      items: const [
                        DropdownMenuItem(value: 'paid', child: Text('Paid')),
                        DropdownMenuItem(value: 'free', child: Text('Free')),
                        DropdownMenuItem(value: 'pass', child: Text('Pass')),
                      ],
                      onChanged: (v) => setState(() {
                        accessType = v ?? 'paid';
                        if (accessType == 'free') priceCtrl.text = '0';
                      }),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: status,
                      decoration: const InputDecoration(labelText: 'Status', isDense: true, border: OutlineInputBorder()),
                      items: const [
                        DropdownMenuItem(value: 'published', child: Text('Published')),
                        DropdownMenuItem(value: 'draft', child: Text('Draft')),
                        DropdownMenuItem(value: 'unpublished', child: Text('Unpublished')),
                      ],
                      onChanged: (v) => setState(() => status = v ?? 'published'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (exams.isNotEmpty) ...[
                DropdownButtonFormField<String?>(
                  initialValue: exams.any((e) => e['id'] == examId) ? examId : null,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Exam (optional)', isDense: true, border: OutlineInputBorder()),
                  items: [
                    const DropdownMenuItem<String?>(value: null, child: Text('All / General')),
                    ...exams.map((e) => DropdownMenuItem<String?>(value: e['id']?.toString(), child: Text(e['name']?.toString() ?? ''))),
                  ],
                  onChanged: (v) => setState(() => examId = v),
                ),
                const SizedBox(height: 10),
              ],
              if (accessType != 'free')
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: mrpCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'MRP (₹)', isDense: true, border: OutlineInputBorder()),
                        onChanged: (_) {
                          if (pctCtrl.text.trim().isNotEmpty) {
                            priceCtrl.text = _applyDiscountPct(mrpCtrl.text, pctCtrl.text);
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: pctCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Offer %', isDense: true, border: OutlineInputBorder()),
                        onChanged: (v) {
                          if (mrpCtrl.text.trim().isNotEmpty) {
                            priceCtrl.text = _applyDiscountPct(mrpCtrl.text, v);
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: priceCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Sell (₹)', isDense: true, border: OutlineInputBorder()),
                      ),
                    ),
                  ],
                ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: _tf(validityLabelCtrl, 'Validity Label')),
                  const SizedBox(width: 8),
                  Expanded(child: _tf(validityDaysCtrl, 'Days', type: TextInputType.number)),
                ],
              ),
              Row(
                children: [
                  Expanded(
                    child: FilledButton(
                      onPressed: saving ? null : _save,
                      child: Text(saving ? 'Saving…' : (editId != null ? 'Save Changes' : 'Publish Course / Batch')),
                    ),
                  ),
                  if (editId != null) ...[
                    const SizedBox(width: 8),
                    OutlinedButton(onPressed: _reset, child: const Text('Cancel')),
                  ],
                ],
              ),
            ],
          ),
          Text('Existing Courses / Batches (${courses.length})', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: navy)),
          const SizedBox(height: 8),
          if (loading) const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator())),
          ...courses.map((raw) {
            final c = Map<String, dynamic>.from(raw);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(c['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                subtitle: Text('${c['accessType'] ?? 'paid'} · ${_fmtInr(c['pricePaise'])} · ${c['status'] ?? ''}', style: const TextStyle(fontSize: 11)),
                trailing: IconButton(icon: const Icon(Icons.edit_outlined, size: 20, color: primaryIndigo), onPressed: () => _startEdit(c)),
              ),
            );
          }),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 2. BATCH GROUPS
// ---------------------------------------------------------------------------
class StaffBatchesScreen extends StatefulWidget {
  final ApiClient api;
  const StaffBatchesScreen({super.key, required this.api});
  @override
  State<StaffBatchesScreen> createState() => _StaffBatchesScreenState();
}

class _StaffBatchesScreenState extends State<StaffBatchesScreen> {
  final nameCtrl = TextEditingController(),
      mrpCtrl = TextEditingController(),
      priceCtrl = TextEditingController(),
      validityCtrl = TextEditingController(text: 'Till Exam');
  String? courseId;
  List<dynamic> batches = [], courses = [];
  bool loading = true, saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final res = await Future.wait([
        widget.api.dio.get('/admin/batches').then((r) => List<dynamic>.from(r.data)),
        widget.api.dio.get('/admin/courses').then((r) => List<dynamic>.from(r.data)),
      ]);
      if (!mounted) return;
      setState(() {
        batches = res[0];
        courses = res[1];
        if (courseId == null && courses.isNotEmpty) courseId = courses.first['id']?.toString();
      });
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _create() async {
    if (nameCtrl.text.trim().isEmpty || courseId == null) {
      _toast(context, 'Batch name and course required.', isError: true);
      return;
    }
    setState(() => saving = true);
    try {
      await widget.api.dio.post('/admin/batches', data: {
        'courseId': courseId,
        'name': nameCtrl.text.trim(),
        'originalPricePaise': _calcPaise(mrpCtrl.text),
        'pricePaise': _calcPaise(priceCtrl.text),
        'validityLabel': validityCtrl.text.trim(),
      });
      nameCtrl.clear();
      mrpCtrl.clear();
      priceCtrl.clear();
      if (mounted) _toast(context, 'Batch created!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: 'Create Batch Group',
              children: [
                DropdownButtonFormField<String>(
                  initialValue: courses.any((c) => c['id'] == courseId) ? courseId : null,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Parent Course *', isDense: true, border: OutlineInputBorder()),
                  items: courses.map((c) => DropdownMenuItem<String>(value: c['id'].toString(), child: Text(c['title']?.toString() ?? '', overflow: TextOverflow.ellipsis))).toList(),
                  onChanged: (v) => setState(() => courseId = v),
                ),
                const SizedBox(height: 10),
                _tf(nameCtrl, 'Batch Name *'),
                Row(
                  children: [
                    Expanded(child: _tf(mrpCtrl, 'MRP (₹)', type: TextInputType.number)),
                    const SizedBox(width: 8),
                    Expanded(child: _tf(priceCtrl, 'Sell (₹)', type: TextInputType.number)),
                    const SizedBox(width: 8),
                    Expanded(child: _tf(validityCtrl, 'Validity')),
                  ],
                ),
                SizedBox(width: double.infinity, child: FilledButton(onPressed: saving ? null : _create, child: Text(saving ? 'Saving…' : 'Create Batch'))),
              ],
            ),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...batches.map((raw) {
              final b = Map<String, dynamic>.from(raw);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(b['name']?.toString() ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text('${b['course'] ?? ''} · ${b['students'] ?? 0} students · ${_fmtInr(b['pricePaise'])}', style: const TextStyle(fontSize: 11)),
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 3. TEST SERIES UPLOAD (+ CREATE TEST + BULK CSV)
// ---------------------------------------------------------------------------
class StaffTestSeriesScreen extends StatefulWidget {
  final ApiClient api;
  const StaffTestSeriesScreen({super.key, required this.api});
  @override
  State<StaffTestSeriesScreen> createState() => _StaffTestSeriesScreenState();
}

class _StaffTestSeriesScreenState extends State<StaffTestSeriesScreen> {
  final titleCtrl = TextEditingController(),
      descCtrl = TextEditingController(),
      imgCtrl = TextEditingController(),
      mrpCtrl = TextEditingController(),
      pctCtrl = TextEditingController(),
      priceCtrl = TextEditingController(text: '0'),
      marksCtrl = TextEditingController(text: '100'),
      negCtrl = TextEditingController(text: '0.33');
  final testTitleCtrl = TextEditingController(),
      testDurCtrl = TextEditingController(text: '60'),
      testMarksCtrl = TextEditingController(text: '100'),
      testNegCtrl = TextEditingController(text: '0.33'),
      csvCtrl = TextEditingController();
  String accessType = 'FREE';
  String? examId, selectedSeriesId, selectedTestId;
  List<dynamic> series = [], exams = [], testsInSeries = [];
  bool loading = true, saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final res = await Future.wait([
        widget.api.dio.get('/admin/cms/test-series').then((r) => List<dynamic>.from(r.data)),
        widget.api.dio.get('/admin/v2/exams').then((r) => List<dynamic>.from(r.data)).catchError((_) => <dynamic>[]),
      ]);
      if (!mounted) return;
      setState(() {
        series = res[0];
        exams = res[1];
      });
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _loadTests(String sid) async {
    setState(() {
      selectedSeriesId = sid;
      selectedTestId = null;
      testsInSeries = [];
    });
    try {
      final r = await widget.api.dio.get('/admin/cms/test-series/$sid/tests');
      if (mounted) setState(() => testsInSeries = List<dynamic>.from(r.data));
    } catch (_) {}
  }

  Future<void> _createSeries() async {
    if (titleCtrl.text.trim().isEmpty) {
      _toast(context, 'Test series title required.', isError: true);
      return;
    }
    setState(() => saving = true);
    try {
      await widget.api.dio.post('/admin/cms/test-series', data: {
        'title': titleCtrl.text.trim(),
        'description': descCtrl.text.trim(),
        'thumbnailUrl': imgCtrl.text.trim().isEmpty ? null : imgCtrl.text.trim(),
        'examId': examId,
        'accessType': accessType,
        'defaultTotalMarks': double.tryParse(marksCtrl.text.trim()),
        'defaultNegativeMarks': double.tryParse(negCtrl.text.trim()),
        'originalPricePaise': _calcPaise(mrpCtrl.text),
        'discountPricePaise': accessType == 'FREE' ? 0 : _calcPaise(priceCtrl.text),
        'status': 'published',
        'isPublished': true,
      });
      titleCtrl.clear();
      descCtrl.clear();
      imgCtrl.clear();
      mrpCtrl.clear();
      pctCtrl.clear();
      priceCtrl.text = '0';
      if (mounted) _toast(context, 'Test Series published!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Future<void> _createTest() async {
    if (selectedSeriesId == null || testTitleCtrl.text.trim().isEmpty) return;
    try {
      final r = await widget.api.dio.post('/admin/cms/test-series/$selectedSeriesId/tests', data: {
        'title': testTitleCtrl.text.trim(),
        'durationMin': int.tryParse(testDurCtrl.text.trim()) ?? 60,
        'totalMarks': double.tryParse(testMarksCtrl.text.trim()),
        'negativeMarks': double.tryParse(testNegCtrl.text.trim()) ?? 0.33,
        'accessType': 'free',
        'status': 'published',
        'isPublished': true,
      });
      testTitleCtrl.clear();
      setState(() => selectedTestId = r.data['id']?.toString());
      if (mounted) _toast(context, 'Test added!');
      await _loadTests(selectedSeriesId!);
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  Future<void> _importBulk() async {
    if (selectedTestId == null || csvCtrl.text.trim().isEmpty) return;
    try {
      final r = await widget.api.dio.post('/admin/engineering/tests/$selectedTestId/questions/import-bulk', data: {
        'csvText': csvCtrl.text,
      });
      if (mounted) _toast(context, 'Imported ${r.data['importedRows'] ?? r.data['imported'] ?? 0} questions!');
      csvCtrl.clear();
      await _loadTests(selectedSeriesId!);
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: 'Create Test Series',
              children: [
                _tf(titleCtrl, 'Test Series Title *'),
                _tf(descCtrl, 'Description', maxLines: 2),
                _tf(imgCtrl, 'Thumbnail Image URL (optional)'),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: accessType,
                        decoration: const InputDecoration(labelText: 'Access', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'FREE', child: Text('FREE')),
                          DropdownMenuItem(value: 'PAID', child: Text('PAID / PASS')),
                        ],
                        onChanged: (v) => setState(() {
                          accessType = v ?? 'FREE';
                          if (accessType == 'FREE') priceCtrl.text = '0';
                        }),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(child: _tf(marksCtrl, 'Total Marks', type: TextInputType.number)),
                    const SizedBox(width: 8),
                    Expanded(child: _tf(negCtrl, 'Neg Marks', type: TextInputType.number)),
                  ],
                ),
                if (accessType == 'PAID') ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(child: _tf(mrpCtrl, 'MRP (₹)', type: TextInputType.number)),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: pctCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Offer %', isDense: true, border: OutlineInputBorder()),
                          onChanged: (v) {
                            if (mrpCtrl.text.trim().isNotEmpty) priceCtrl.text = _applyDiscountPct(mrpCtrl.text, v);
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(child: _tf(priceCtrl, 'Sell (₹)', type: TextInputType.number)),
                    ],
                  ),
                ],
                if (exams.isNotEmpty) ...[
                  DropdownButtonFormField<String?>(
                    initialValue: exams.any((e) => e['id'] == examId) ? examId : null,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Exam (optional)', isDense: true, border: OutlineInputBorder()),
                    items: [
                      const DropdownMenuItem<String?>(value: null, child: Text('All Exams')),
                      ...exams.map((e) => DropdownMenuItem<String?>(value: e['id']?.toString(), child: Text(e['name']?.toString() ?? ''))),
                    ],
                    onChanged: (v) => setState(() => examId = v),
                  ),
                  const SizedBox(height: 10),
                ],
                SizedBox(width: double.infinity, child: FilledButton(onPressed: saving ? null : _createSeries, child: Text(saving ? 'Saving…' : 'Publish Test Series'))),
              ],
            ),
            if (selectedSeriesId != null)
              _sectionCard(
                title: 'Add Test & Bulk CSV Questions',
                children: [
                  _tf(testTitleCtrl, 'New Test Title *'),
                  Row(
                    children: [
                      Expanded(child: _tf(testDurCtrl, 'Minutes', type: TextInputType.number)),
                      const SizedBox(width: 8),
                      Expanded(child: _tf(testMarksCtrl, 'Marks', type: TextInputType.number)),
                      const SizedBox(width: 8),
                      Expanded(child: _tf(testNegCtrl, 'Neg', type: TextInputType.number)),
                    ],
                  ),
                  FilledButton(onPressed: _createTest, child: const Text('+ Add Test')),
                  if (testsInSeries.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      initialValue: testsInSeries.any((t) => t['id'] == selectedTestId) ? selectedTestId : null,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Select Test for CSV Upload', isDense: true, border: OutlineInputBorder()),
                      items: testsInSeries.map((t) => DropdownMenuItem<String>(value: t['id'].toString(), child: Text('${t['title']} (${t['questionCount'] ?? 0} Qs)', overflow: TextOverflow.ellipsis))).toList(),
                      onChanged: (v) => setState(() => selectedTestId = v),
                    ),
                    const SizedBox(height: 8),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: OutlinedButton.icon(
                        onPressed: () => csvCtrl.text = _sampleTestCsv,
                        icon: const Icon(Icons.description_outlined, size: 15),
                        label: const Text('Load Sample CSV (MCQ/MSQ/NAT)'),
                      ),
                    ),
                    const SizedBox(height: 6),
                    _tf(csvCtrl, 'Paste CSV rows', maxLines: 5, hint: 'type,stem,option_a..d,correct,explanation,marks,negative_marks'),
                    FilledButton(onPressed: selectedTestId == null ? null : _importBulk, child: const Text('Import CSV to Test')),
                  ],
                ],
              ),
            Text('Test Series (${series.length}) — Tap to add tests', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: navy)),
            const SizedBox(height: 8),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...series.map((raw) {
              final s = Map<String, dynamic>.from(raw);
              final isSel = s['id']?.toString() == selectedSeriesId;
              return Card(
                color: isSel ? const Color(0xFFEEF2FF) : null,
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  onTap: () => _loadTests(s['id'].toString()),
                  title: Text(s['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text('${s['accessType'] ?? 'FREE'} · ${s['testsCount'] ?? 0} tests · ${_fmtInr(s['discountPricePaise'])}', style: const TextStyle(fontSize: 11)),
                  trailing: const Icon(Icons.chevron_right),
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 4. RECORDED LECTURES UPLOAD (Course → Section → External Video URL)
// ---------------------------------------------------------------------------
class StaffVideosScreen extends StatefulWidget {
  final ApiClient api;
  const StaffVideosScreen({super.key, required this.api});
  @override
  State<StaffVideosScreen> createState() => _StaffVideosScreenState();
}

class _StaffVideosScreenState extends State<StaffVideosScreen> {
  final secCtrl = TextEditingController(),
      lecTitleCtrl = TextEditingController(),
      videoUrlCtrl = TextEditingController();
  String? courseId, sectionId;
  List<dynamic> courses = [], tree = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/admin/cms/courses');
      if (!mounted) return;
      final list = List<dynamic>.from(r.data);
      setState(() {
        courses = list;
        if (courseId == null && list.isNotEmpty) courseId = list.first['id']?.toString();
      });
      if (courseId != null) await _loadTree(courseId!);
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _loadTree(String cid) async {
    try {
      final r = await widget.api.dio.get('/admin/cms/courses/$cid/tree');
      if (!mounted) return;
      final list = List<dynamic>.from(r.data);
      setState(() {
        tree = list;
        sectionId = list.isNotEmpty ? list.first['id']?.toString() : null;
      });
    } catch (_) {}
  }

  Future<void> _addSection() async {
    if (courseId == null || secCtrl.text.trim().isEmpty) return;
    try {
      await widget.api.dio.post('/admin/cms/courses/$courseId/sections', data: {'title': secCtrl.text.trim()});
      secCtrl.clear();
      if (mounted) _toast(context, 'Section added!');
      await _loadTree(courseId!);
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  Future<void> _addLecture() async {
    if (sectionId == null || lecTitleCtrl.text.trim().isEmpty || videoUrlCtrl.text.trim().isEmpty) {
      _toast(context, 'Section, title & video URL required.', isError: true);
      return;
    }
    try {
      final lec = await widget.api.dio.post('/admin/cms/sections/$sectionId/lectures', data: {
        'title': lecTitleCtrl.text.trim(),
        'accessType': 'premium',
        'status': 'published',
      });
      final lid = lec.data['id']?.toString();
      await widget.api.dio.post('/admin/cms/videos/external', data: {
        'title': lecTitleCtrl.text.trim(),
        'url': videoUrlCtrl.text.trim(),
        'lectureId': lid,
      });
      lecTitleCtrl.clear();
      videoUrlCtrl.clear();
      if (mounted) _toast(context, 'Video lecture published!');
      if (courseId != null) await _loadTree(courseId!);
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
        padding: const EdgeInsets.all(14),
        children: [
          _sectionCard(
            title: 'Upload Recorded Video Lecture',
            children: [
              DropdownButtonFormField<String>(
                initialValue: courses.any((c) => c['id'] == courseId) ? courseId : null,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Select Course *', isDense: true, border: OutlineInputBorder()),
                items: courses.map((c) => DropdownMenuItem<String>(value: c['id'].toString(), child: Text(c['title']?.toString() ?? '', overflow: TextOverflow.ellipsis))).toList(),
                onChanged: (v) {
                  setState(() => courseId = v);
                  if (v != null) _loadTree(v);
                },
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: _tf(secCtrl, 'New Section Name')),
                  const SizedBox(width: 8),
                  FilledButton(onPressed: _addSection, child: const Text('+ Section')),
                ],
              ),
              if (tree.isNotEmpty) ...[
                DropdownButtonFormField<String>(
                  initialValue: tree.any((s) => s['id'] == sectionId) ? sectionId : null,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Target Section *', isDense: true, border: OutlineInputBorder()),
                  items: tree.map((s) => DropdownMenuItem<String>(value: s['id'].toString(), child: Text(s['title']?.toString() ?? '', overflow: TextOverflow.ellipsis))).toList(),
                  onChanged: (v) => setState(() => sectionId = v),
                ),
                const SizedBox(height: 10),
              ],
              _tf(lecTitleCtrl, 'Lecture Title *'),
              _tf(videoUrlCtrl, 'Video URL (YouTube / MP4 / HLS .m3u8) *'),
              SizedBox(width: double.infinity, child: FilledButton(onPressed: _addLecture, child: const Text('Publish Video Lecture'))),
            ],
          ),
          if (loading) const Center(child: CircularProgressIndicator()),
          ...tree.map((s) => _sectionCard(
                title: s['title']?.toString() ?? 'Section',
                children: List<dynamic>.from(s['lectures'] ?? []).isEmpty
                    ? [const Text('No lectures yet.', style: TextStyle(fontSize: 12, color: Colors.black54))]
                    : List<dynamic>.from(s['lectures'] ?? []).map((l) => ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(Icons.play_circle_outline, color: primaryIndigo, size: 20),
                          title: Text(l['title']?.toString() ?? '', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                          subtitle: Text(l['status']?.toString() ?? '', style: const TextStyle(fontSize: 10.5)),
                        )).toList(),
              )),
        ],
      );
}

// ---------------------------------------------------------------------------
// 5. LIVE CLASSES SCHEDULE
// ---------------------------------------------------------------------------
class StaffLiveClassesScreen extends StatefulWidget {
  final ApiClient api;
  const StaffLiveClassesScreen({super.key, required this.api});
  @override
  State<StaffLiveClassesScreen> createState() => _StaffLiveClassesScreenState();
}

class _StaffLiveClassesScreenState extends State<StaffLiveClassesScreen> {
  final titleCtrl = TextEditingController(),
      urlCtrl = TextEditingController(),
      startsCtrl = TextEditingController(text: DateTime.now().add(const Duration(hours: 2)).toIso8601String().substring(0, 16));
  String? courseId;
  String provider = 'youtube', accessType = 'paid', status = 'scheduled';
  List<dynamic> classes = [], courses = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final res = await Future.wait([
        widget.api.dio.get('/admin/v2/live-classes').then((r) => List<dynamic>.from(r.data)),
        widget.api.dio.get('/admin/courses').then((r) => List<dynamic>.from(r.data)),
      ]);
      if (!mounted) return;
      setState(() {
        classes = res[0];
        courses = res[1];
        if (courseId == null && courses.isNotEmpty) courseId = courses.first['id']?.toString();
      });
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _create() async {
    if (titleCtrl.text.trim().isEmpty || courseId == null) {
      _toast(context, 'Title and course required.', isError: true);
      return;
    }
    try {
      await widget.api.dio.post('/admin/v2/live-classes', data: {
        'courseId': courseId,
        'title': titleCtrl.text.trim(),
        'provider': provider,
        'meetingReference': urlCtrl.text.trim(),
        'startsAt': DateTime.tryParse(startsCtrl.text.trim())?.toUtc().toIso8601String() ?? DateTime.now().add(const Duration(hours: 2)).toUtc().toIso8601String(),
        'accessType': accessType,
        'status': status,
      });
      titleCtrl.clear();
      urlCtrl.clear();
      if (mounted) _toast(context, 'Live class scheduled!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: 'Schedule Live Class',
              children: [
                DropdownButtonFormField<String>(
                  initialValue: courses.any((c) => c['id'] == courseId) ? courseId : null,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Course *', isDense: true, border: OutlineInputBorder()),
                  items: courses.map((c) => DropdownMenuItem<String>(value: c['id'].toString(), child: Text(c['title']?.toString() ?? '', overflow: TextOverflow.ellipsis))).toList(),
                  onChanged: (v) => setState(() => courseId = v),
                ),
                const SizedBox(height: 10),
                _tf(titleCtrl, 'Class Title *'),
                _tf(urlCtrl, 'YouTube Live / Meeting URL'),
                _tf(startsCtrl, 'Starts At (YYYY-MM-DDTHH:mm)'),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: provider,
                        decoration: const InputDecoration(labelText: 'Provider', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'youtube', child: Text('YouTube')),
                          DropdownMenuItem(value: 'livekit', child: Text('LiveKit')),
                          DropdownMenuItem(value: 'zoom', child: Text('Zoom')),
                          DropdownMenuItem(value: 'external', child: Text('External')),
                        ],
                        onChanged: (v) => setState(() => provider = v ?? 'youtube'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: accessType,
                        decoration: const InputDecoration(labelText: 'Access', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'paid', child: Text('Paid')),
                          DropdownMenuItem(value: 'free', child: Text('Free')),
                          DropdownMenuItem(value: 'pass', child: Text('Pass')),
                        ],
                        onChanged: (v) => setState(() => accessType = v ?? 'paid'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(width: double.infinity, child: FilledButton(onPressed: _create, child: const Text('Schedule Live Class'))),
              ],
            ),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...classes.map((raw) {
              final lc = Map<String, dynamic>.from(raw);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(lc['title']?.toString() ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text('${lc['courseTitle'] ?? ''} · ${lc['provider']} · ${lc['status']}', style: const TextStyle(fontSize: 11)),
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 6. CURRENT AFFAIRS UPLOAD
// ---------------------------------------------------------------------------
class StaffCurrentAffairsScreen extends StatefulWidget {
  final ApiClient api;
  const StaffCurrentAffairsScreen({super.key, required this.api});
  @override
  State<StaffCurrentAffairsScreen> createState() => _StaffCurrentAffairsScreenState();
}

class _StaffCurrentAffairsScreenState extends State<StaffCurrentAffairsScreen> {
  final titleCtrl = TextEditingController(),
      summaryCtrl = TextEditingController(),
      bodyCtrl = TextEditingController(),
      imgCtrl = TextEditingController(),
      priceCtrl = TextEditingController(text: '0');
  String category = 'national', lang = 'en', accessType = 'free';
  List<dynamic> items = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/admin/v2/current-affairs');
      if (mounted) setState(() => items = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _create() async {
    if (titleCtrl.text.trim().isEmpty || bodyCtrl.text.trim().isEmpty) {
      _toast(context, 'Title and content required.', isError: true);
      return;
    }
    try {
      await widget.api.dio.post('/admin/v2/current-affairs', data: {
        'title': titleCtrl.text.trim(),
        'summary': summaryCtrl.text.trim(),
        'body': bodyCtrl.text.trim(),
        'thumbnailUrl': imgCtrl.text.trim().isEmpty ? null : imgCtrl.text.trim(),
        'category': category,
        'language': lang,
        'accessType': accessType,
        'pricePaise': accessType == 'free' ? 0 : _calcPaise(priceCtrl.text),
        'status': 'published',
      });
      titleCtrl.clear();
      summaryCtrl.clear();
      bodyCtrl.clear();
      imgCtrl.clear();
      if (mounted) _toast(context, 'Current Affairs published!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: 'Publish Current Affairs',
              children: [
                _tf(titleCtrl, 'Article Title *'),
                _tf(summaryCtrl, 'Short Summary'),
                _tf(bodyCtrl, 'Full Article Body *', maxLines: 4),
                _tf(imgCtrl, 'Cover Image URL (optional)'),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: category,
                        decoration: const InputDecoration(labelText: 'Category', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'national', child: Text('National')),
                          DropdownMenuItem(value: 'economy', child: Text('Economy')),
                          DropdownMenuItem(value: 'science', child: Text('Science')),
                          DropdownMenuItem(value: 'polity', child: Text('Polity')),
                          DropdownMenuItem(value: 'sports', child: Text('Sports')),
                        ],
                        onChanged: (v) => setState(() => category = v ?? 'national'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: lang,
                        decoration: const InputDecoration(labelText: 'Lang', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'en', child: Text('English')),
                          DropdownMenuItem(value: 'hi', child: Text('Hindi')),
                        ],
                        onChanged: (v) => setState(() => lang = v ?? 'en'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: accessType,
                        decoration: const InputDecoration(labelText: 'Access', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'free', child: Text('Free')),
                          DropdownMenuItem(value: 'paid', child: Text('Paid')),
                        ],
                        onChanged: (v) => setState(() => accessType = v ?? 'free'),
                      ),
                    ),
                  ],
                ),
                if (accessType == 'paid') ...[
                  const SizedBox(height: 10),
                  _tf(priceCtrl, 'Price (₹)', type: TextInputType.number),
                ],
                const SizedBox(height: 10),
                SizedBox(width: double.infinity, child: FilledButton(onPressed: _create, child: const Text('Publish Article'))),
              ],
            ),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...items.map((raw) {
              final a = Map<String, dynamic>.from(raw);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(a['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text('${a['category']} · ${a['language']} · ${a['accessType']}', style: const TextStyle(fontSize: 11)),
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 7. SEPARATE STUDY NOTES & E-BOOKS UPLOAD
// ---------------------------------------------------------------------------
class StaffLibraryScreen extends StatefulWidget {
  final ApiClient api;
  final bool isEbook;
  const StaffLibraryScreen({super.key, required this.api, required this.isEbook});
  @override
  State<StaffLibraryScreen> createState() => _StaffLibraryScreenState();
}

class _StaffLibraryScreenState extends State<StaffLibraryScreen> {
  final titleCtrl = TextEditingController(),
      authorCtrl = TextEditingController(),
      descCtrl = TextEditingController(),
      pdfCtrl = TextEditingController(),
      imgCtrl = TextEditingController(),
      mrpCtrl = TextEditingController(),
      priceCtrl = TextEditingController(text: '0');
  String accessType = 'free', category = 'railway', noteType = 'notes';
  bool allowDownload = true;
  List<dynamic> items = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final path = widget.isEbook ? '/admin/v2/books' : '/admin/v2/notes';
      final r = await widget.api.dio.get(path);
      if (mounted) setState(() => items = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _create() async {
    if (titleCtrl.text.trim().isEmpty) {
      _toast(context, 'Title required.', isError: true);
      return;
    }
    try {
      if (widget.isEbook) {
        await widget.api.dio.post('/admin/v2/books', data: {
          'title': titleCtrl.text.trim(),
          'author': authorCtrl.text.trim(),
          'description': descCtrl.text.trim(),
          'pdfUrl': pdfCtrl.text.trim(),
          'coverUrl': imgCtrl.text.trim(),
          'bookCategory': category,
          'accessType': accessType,
          'originalPricePaise': _calcPaise(mrpCtrl.text),
          'pricePaise': accessType == 'free' ? 0 : _calcPaise(priceCtrl.text),
          'allowDownload': allowDownload,
        });
      } else {
        await widget.api.dio.post('/admin/v2/notes', data: {
          'title': titleCtrl.text.trim(),
          'summary': descCtrl.text.trim(),
          'pdfUrl': pdfCtrl.text.trim(),
          'thumbnailUrl': imgCtrl.text.trim(),
          'noteType': noteType,
          'accessType': accessType,
        });
      }
      titleCtrl.clear();
      authorCtrl.clear();
      descCtrl.clear();
      pdfCtrl.clear();
      imgCtrl.clear();
      mrpCtrl.clear();
      priceCtrl.text = '0';
      if (mounted) _toast(context, widget.isEbook ? 'E-Book published!' : 'Study Note published!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: widget.isEbook ? 'Upload E-Book / Digital Book' : 'Upload Study Note (PDF / Word)',
              children: [
                _tf(titleCtrl, widget.isEbook ? 'E-Book Title *' : 'Study Note Title *'),
                if (widget.isEbook) _tf(authorCtrl, 'Author'),
                _tf(descCtrl, widget.isEbook ? 'Description' : 'Summary', maxLines: 2),
                _tf(pdfCtrl, 'PDF / Word HTTPS URL'),
                _tf(imgCtrl, 'Cover Image URL (optional)'),
                Row(
                  children: [
                    Expanded(
                      child: widget.isEbook
                          ? DropdownButtonFormField<String>(
                              initialValue: category,
                              decoration: const InputDecoration(labelText: 'Category', isDense: true, border: OutlineInputBorder()),
                              items: const [
                                DropdownMenuItem(value: 'gate', child: Text('GATE')),
                                DropdownMenuItem(value: 'railway', child: Text('Railway')),
                                DropdownMenuItem(value: 'ssc', child: Text('SSC')),
                                DropdownMenuItem(value: 'banking', child: Text('Banking')),
                                DropdownMenuItem(value: 'combo', child: Text('Combo')),
                              ],
                              onChanged: (v) => setState(() => category = v ?? 'railway'),
                            )
                          : DropdownButtonFormField<String>(
                              initialValue: noteType,
                              decoration: const InputDecoration(labelText: 'Type', isDense: true, border: OutlineInputBorder()),
                              items: const [
                                DropdownMenuItem(value: 'notes', child: Text('Notes')),
                                DropdownMenuItem(value: 'revision', child: Text('Revision')),
                                DropdownMenuItem(value: 'formulas', child: Text('Formula Sheet')),
                              ],
                              onChanged: (v) => setState(() => noteType = v ?? 'notes'),
                            ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: accessType,
                        decoration: const InputDecoration(labelText: 'Access', isDense: true, border: OutlineInputBorder()),
                        items: const [
                          DropdownMenuItem(value: 'free', child: Text('Free')),
                          DropdownMenuItem(value: 'paid', child: Text('Paid')),
                          DropdownMenuItem(value: 'pass', child: Text('Pass')),
                        ],
                        onChanged: (v) => setState(() => accessType = v ?? 'free'),
                      ),
                    ),
                  ],
                ),
                if (widget.isEbook && accessType == 'paid') ...[
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: _tf(mrpCtrl, 'MRP (₹)', type: TextInputType.number)),
                      const SizedBox(width: 8),
                      Expanded(child: _tf(priceCtrl, 'Sell (₹)', type: TextInputType.number)),
                    ],
                  ),
                ],
                if (widget.isEbook)
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: allowDownload,
                    onChanged: (v) => setState(() => allowDownload = v ?? true),
                    title: const Text('Allow In-App Offline Save (no external download)', style: TextStyle(fontSize: 12)),
                  ),
                const SizedBox(height: 6),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _create,
                    child: Text(widget.isEbook ? 'Publish E-Book' : 'Publish Study Note'),
                  ),
                ),
              ],
            ),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...items.map((raw) {
              final it = Map<String, dynamic>.from(raw);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(it['title']?.toString() ?? '', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text('${it['accessType'] ?? 'free'} · ${widget.isEbook ? (it['bookCategory'] ?? '') : (it['noteType'] ?? '')}', style: const TextStyle(fontSize: 11)),
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 8. QUESTION BANK CSV + PRACTICE CSV
// ---------------------------------------------------------------------------
class StaffQuestionBankScreen extends StatefulWidget {
  final ApiClient api;
  final bool canReview;
  const StaffQuestionBankScreen({super.key, required this.api, required this.canReview});
  @override
  State<StaffQuestionBankScreen> createState() => _StaffQuestionBankScreenState();
}

class _StaffQuestionBankScreenState extends State<StaffQuestionBankScreen> {
  final csvCtrl = TextEditingController();
  List<dynamic> questions = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/admin/v2/questions');
      if (mounted) setState(() => questions = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _import() async {
    if (csvCtrl.text.trim().isEmpty) return;
    try {
      final r = await widget.api.dio.post('/admin/v2/questions/import-csv', data: {'csvText': csvCtrl.text});
      if (mounted) _toast(context, 'Imported ${r.data['importedRows']} / ${r.data['totalRows']} rows (${r.data['failedRows']} failed).');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  Future<void> _review(String id, String decision) async {
    try {
      await widget.api.dio.post('/admin/v2/questions/$id/review', data: {'decision': decision});
      if (mounted) _toast(context, 'Question $decision.');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(14),
          children: [
            _sectionCard(
              title: 'Bulk Import Questions (CSV)',
              children: [
                const Text(
                  'Columns: code, type, stem_en, stem_hi, option_a..d, correct, explanation, difficulty (1-3), marks, negative_marks (0.33 = exact 1/3)',
                  style: TextStyle(fontSize: 11, color: Color(0xFF475569)),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () => csvCtrl.text = _sampleBankCsv,
                  icon: const Icon(Icons.description_outlined, size: 15),
                  label: const Text('Load Sample CSV'),
                ),
                const SizedBox(height: 8),
                _tf(csvCtrl, 'Paste CSV rows', maxLines: 5),
                SizedBox(width: double.infinity, child: FilledButton(onPressed: _import, child: const Text('Validate & Import as Drafts'))),
              ],
            ),
            if (loading) const Center(child: CircularProgressIndicator()),
            ...questions.take(40).map((raw) {
              final q = Map<String, dynamic>.from(raw);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text('${q['code'] ?? ''} · ${q['type'] ?? ''}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                  subtitle: Text('Status: ${q['status']} · v${q['currentVersion'] ?? 1}', style: const TextStyle(fontSize: 11)),
                  trailing: widget.canReview
                      ? Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(icon: const Icon(Icons.check_circle, color: Colors.green, size: 20), onPressed: () => _review(q['id'].toString(), 'approved')),
                            IconButton(icon: const Icon(Icons.cancel, color: Colors.red, size: 20), onPressed: () => _review(q['id'].toString(), 'rejected')),
                          ],
                        )
                      : null,
                ),
              );
            }),
          ],
        ),
      );
}

// ---------------------------------------------------------------------------
// 9. ADMIN JOB UPDATES
// ---------------------------------------------------------------------------
class StaffJobsScreen extends StatefulWidget {
  final ApiClient api;
  const StaffJobsScreen({super.key, required this.api});
  @override
  State<StaffJobsScreen> createState() => _StaffJobsScreenState();
}

class _StaffJobsScreenState extends State<StaffJobsScreen> {
  final titleCtrl = TextEditingController(),
      orgCtrl = TextEditingController(),
      vacCtrl = TextEditingController(),
      urlCtrl = TextEditingController();
  List<dynamic> jobs = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/admin/v2/jobs');
      if (mounted) setState(() => jobs = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _create() async {
    if (titleCtrl.text.trim().isEmpty || orgCtrl.text.trim().isEmpty) return;
    try {
      await widget.api.dio.post('/admin/v2/jobs', data: {
        'title': titleCtrl.text.trim(),
        'organization': orgCtrl.text.trim(),
        'vacancies': vacCtrl.text.trim(),
        'officialUrl': urlCtrl.text.trim(),
        'status': 'open',
      });
      titleCtrl.clear();
      orgCtrl.clear();
      vacCtrl.clear();
      urlCtrl.clear();
      if (mounted) _toast(context, 'Job notification posted!');
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
        padding: const EdgeInsets.all(14),
        children: [
          _sectionCard(
            title: 'Post Government Job Update',
            children: [
              _tf(titleCtrl, 'Job Title *'),
              _tf(orgCtrl, 'Organization *'),
              _tf(vacCtrl, 'Vacancies (e.g. 5000+)'),
              _tf(urlCtrl, 'Official URL'),
              SizedBox(width: double.infinity, child: FilledButton(onPressed: _create, child: const Text('Publish Job Update'))),
            ],
          ),
          if (loading) const Center(child: CircularProgressIndicator()),
          ...jobs.map((raw) {
            final j = Map<String, dynamic>.from(raw);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(j['title']?.toString() ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                subtitle: Text('${j['organization']} · ${j['vacancies'] ?? ''}', style: const TextStyle(fontSize: 11)),
              ),
            );
          }),
        ],
      );
}

// ---------------------------------------------------------------------------
// 10. PRACTICE QUESTIONS CMS
// ---------------------------------------------------------------------------
class StaffPracticeScreen extends StatefulWidget {
  final ApiClient api;
  const StaffPracticeScreen({super.key, required this.api});
  @override
  State<StaffPracticeScreen> createState() => _StaffPracticeScreenState();
}

class _StaffPracticeScreenState extends State<StaffPracticeScreen> {
  final csvCtrl = TextEditingController();
  List<dynamic> sets = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await widget.api.dio.get('/admin/practice/sets');
      if (mounted) setState(() => sets = List<dynamic>.from(r.data));
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _import() async {
    if (csvCtrl.text.trim().isEmpty) return;
    try {
      final r = await widget.api.dio.post('/admin/practice/questions/import-csv', data: {'csvText': csvCtrl.text});
      if (mounted) _toast(context, 'Imported ${r.data['imported'] ?? r.data['importedRows'] ?? 0} practice questions!');
      csvCtrl.clear();
      await _load();
    } catch (e) {
      if (mounted) _toast(context, formatApiError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
        padding: const EdgeInsets.all(14),
        children: [
          _sectionCard(
            title: 'Practice Questions Bulk CSV',
            children: [
              OutlinedButton.icon(
                onPressed: () => csvCtrl.text = _sampleBankCsv,
                icon: const Icon(Icons.description_outlined, size: 15),
                label: const Text('Load Sample CSV'),
              ),
              const SizedBox(height: 8),
              _tf(csvCtrl, 'Paste Practice CSV', maxLines: 5),
              SizedBox(width: double.infinity, child: FilledButton(onPressed: _import, child: const Text('Import Practice Questions'))),
            ],
          ),
          if (loading) const Center(child: CircularProgressIndicator()),
          ...sets.map((raw) {
            final s = Map<String, dynamic>.from(raw);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(s['title']?.toString() ?? '', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                subtitle: Text('${s['setType'] ?? ''} · ${s['accessType'] ?? ''}', style: const TextStyle(fontSize: 11)),
              ),
            );
          }),
        ],
      );
}

// ---------------------------------------------------------------------------
// 11. SIMPLE LIST VIEW (My Courses, My Batches, Students, Teachers, Orders, Refunds, Audit)
// ---------------------------------------------------------------------------
class StaffDataListScreen extends StatefulWidget {
  final ApiClient api;
  final String endpoint;
  final String title;
  final String Function(Map<String, dynamic>) line1;
  final String Function(Map<String, dynamic>) line2;
  const StaffDataListScreen({
    super.key,
    required this.api,
    required this.endpoint,
    required this.title,
    required this.line1,
    required this.line2,
  });
  @override
  State<StaffDataListScreen> createState() => _StaffDataListScreenState();
}

class _StaffDataListScreenState extends State<StaffDataListScreen> {
  List<dynamic> rows = [];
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
      final r = await widget.api.dio.get(widget.endpoint);
      if (mounted) setState(() => rows = r.data is List ? List<dynamic>.from(r.data) : []);
    } catch (e) {
      if (mounted) setState(() => err = formatApiError(e));
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: _load,
        child: loading
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  if (err != null) Text(err!, style: const TextStyle(color: Colors.red, fontSize: 12)),
                  if (rows.isEmpty && err == null)
                    Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Center(child: Text('No records found for ${widget.title}.', style: const TextStyle(color: Colors.black54, fontSize: 13))),
                    ),
                  ...rows.map((raw) {
                    final m = Map<String, dynamic>.from(raw);
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        title: Text(widget.line1(m), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                        subtitle: Text(widget.line2(m), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)),
                      ),
                    );
                  }),
                ],
              ),
      );
}
