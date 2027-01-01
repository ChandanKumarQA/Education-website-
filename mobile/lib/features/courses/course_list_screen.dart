import 'dart:io' show Platform;
import 'package:flutter/material.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';
import '../../core/theme.dart';
import '../learn/my_courses_screen.dart';

class CourseListScreen extends StatelessWidget {
  final ApiClient api;
  const CourseListScreen({super.key, required this.api});

  @override
  Widget build(BuildContext c) => AsyncList(
        load: () async => (await api.dio.get('/courses')).data,
        item: (ctx, x) {
          final pricePaise = num.tryParse(x['pricePaise']?.toString() ?? '0') ?? 0;
          final isFree = pricePaise <= 0;
          return Card(
            child: ListTile(
              title: Text(x['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(x['description'] ?? '', maxLines: 2, overflow: TextOverflow.ellipsis),
              trailing: isFree
                  ? Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDCFCE7),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: const Text(
                        'FREE',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF047857)),
                      ),
                    )
                  : Text(
                      '₹${(pricePaise / 100).toStringAsFixed(0)}',
                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14, color: navy),
                    ),
              onTap: () => Navigator.push(
                ctx,
                MaterialPageRoute(builder: (_) => CourseDetailScreen(api: api, course: Map<String, dynamic>.from(x))),
              ),
            ),
          );
        },
      );
}

class CourseDetailScreen extends StatefulWidget {
  final ApiClient api;
  final Map<String, dynamic> course;
  const CourseDetailScreen({super.key, required this.api, required this.course});
  @override
  State<CourseDetailScreen> createState() => _S();
}

class _S extends State<CourseDetailScreen> {
  final _rz = Razorpay();
  final coupon = TextEditingController();
  bool hasAccess = false;
  bool busy = false;
  String? msg;

  bool get isFree => (num.tryParse(widget.course['pricePaise']?.toString() ?? '0') ?? 0) <= 0;

  @override
  void initState() {
    super.initState();
    _checkAccess();
    _rz.on(Razorpay.EVENT_PAYMENT_SUCCESS, (PaymentSuccessResponse r) async {
      try {
        // Never trust the client: backend verifies the signature before enrolling.
        await widget.api.dio.post('/payments/verify', data: {
          'razorpay_order_id': r.orderId,
          'razorpay_payment_id': r.paymentId,
          'razorpay_signature': r.signature,
        });
        if (!mounted) return;
        setState(() {
          hasAccess = true;
          msg = 'Payment verified. You are enrolled!';
        });
      } catch (_) {
        if (mounted) setState(() => msg = 'Verification failed. Contact support if money was debited.');
      }
    });
    _rz.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse r) {
      if (mounted) setState(() => msg = 'Payment failed');
    });
  }

  Future<void> _checkAccess() async {
    try {
      final r = await widget.api.dio.get('/student/courses/${widget.course['id']}/access-status');
      if (mounted && r.data is Map && r.data['hasAccess'] == true) {
        setState(() => hasAccess = true);
      }
    } catch (_) {}
  }

  @override
  void dispose() {
    _rz.clear();
    coupon.dispose();
    super.dispose();
  }

  void _openCourse() {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (_) => CourseHubScreen(
          api: widget.api,
          courseId: widget.course['id'].toString(),
          title: (widget.course['title'] ?? 'Course').toString(),
        ),
      ),
    );
  }

  Future<void> _enrollOrBuy() async {
    setState(() {
      busy = true;
      msg = null;
    });
    try {
      final payload = <String, dynamic>{
        'courseId': widget.course['id'],
        if (!isFree && coupon.text.trim().isNotEmpty) 'couponCode': coupon.text.trim().toUpperCase(),
      };
      final r = await widget.api.dio.post('/payments/orders', data: payload);
      final data = Map<String, dynamic>.from(r.data);

      // Free course, 100% coupon, or already enrolled: no payment gateway!
      if (data['enrolled'] == true || data['alreadyEnrolled'] == true) {
        if (!mounted) return;
        setState(() {
          hasAccess = true;
          msg = data['alreadyEnrolled'] == true ? 'Already enrolled! Opening course…' : 'Enrolled for FREE!';
        });
        _openCourse();
        return;
      }

      if (data['paymentMode'] == 'razorpay' && data['keyId'] != null) {
        _rz.open({
          'key': data['keyId'],
          'amount': data['amountPaise'],
          'order_id': data['providerOrderId'],
          'name': 'EngineersGuru',
          'description': widget.course['title'] ?? '',
        });
      } else {
        setState(() => msg = 'Order created. Complete payment on website checkout.');
      }
    } catch (e) {
      if (mounted) setState(() => msg = formatApiError(e, fallback: 'Could not complete enrollment.'));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext c) {
    final pricePaise = num.tryParse(widget.course['pricePaise']?.toString() ?? '0') ?? 0;
    return Scaffold(
      appBar: AppBar(title: Text(widget.course['title'] ?? 'Course')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if ((widget.course['description'] ?? '').toString().isNotEmpty) ...[
            Text(widget.course['description'].toString(), style: const TextStyle(fontSize: 13.5, height: 1.45)),
            const SizedBox(height: 16),
          ],
          if (isFree)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFF86EFAC)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.check_circle_outline, color: Color(0xFF047857), size: 20),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'FREE COURSE — No payment required',
                      style: TextStyle(fontWeight: FontWeight.w800, color: Color(0xFF047857), fontSize: 13),
                    ),
                  ),
                ],
              ),
            )
          else ...[
            Text(
              '₹${(pricePaise / 100).toStringAsFixed(0)}',
              style: Theme.of(c).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 12),
            if (!hasAccess) ...[
              TextField(
                controller: coupon,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(labelText: 'Coupon code (optional)'),
              ),
              const SizedBox(height: 12),
            ],
          ],
          const SizedBox(height: 16),
          if (hasAccess)
            SizedBox(
              width: double.infinity,
              height: 48,
              child: FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669)),
                onPressed: _openCourse,
                icon: const Icon(Icons.play_circle_fill),
                label: const Text('Start Learning', style: TextStyle(fontWeight: FontWeight.w800)),
              ),
            )
          else if (isFree)
            SizedBox(
              width: double.infinity,
              height: 48,
              child: FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669)),
                onPressed: busy ? null : _enrollOrBuy,
                icon: const Icon(Icons.school_outlined),
                label: Text(busy ? 'Enrolling…' : 'Enroll Free & Start', style: const TextStyle(fontWeight: FontWeight.w800)),
              ),
            )
          else if (Platform.isIOS)
            const Text('Purchases on iOS are not enabled yet. Please buy on the website.')
          else
            SizedBox(
              width: double.infinity,
              height: 48,
              child: FilledButton(
                onPressed: busy ? null : _enrollOrBuy,
                child: Text(busy ? 'Processing…' : 'Buy Now', style: const TextStyle(fontWeight: FontWeight.w800)),
              ),
            ),
          if (msg != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(msg!, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12.5)),
            ),
        ],
      ),
    );
  }
}
