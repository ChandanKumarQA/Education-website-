import 'dart:io' show Platform;
import 'package:flutter/material.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../core/api_client.dart';
import '../../core/async_list.dart';

class CourseListScreen extends StatelessWidget {
  final ApiClient api;
  const CourseListScreen({super.key, required this.api});
  @override Widget build(BuildContext c) => AsyncList(
    load: () async => (await api.dio.get('/courses')).data,
    item: (ctx, x) => Card(child: ListTile(title: Text(x['title']), subtitle: Text(x['description'] ?? ''), trailing: Text('₹${(x['pricePaise'] / 100).toStringAsFixed(0)}'),
      onTap: () => Navigator.push(ctx, MaterialPageRoute(builder: (_) => CourseDetailScreen(api: api, course: x))))));
}

class CourseDetailScreen extends StatefulWidget {
  final ApiClient api; final Map<String, dynamic> course;
  const CourseDetailScreen({super.key, required this.api, required this.course});
  @override State<CourseDetailScreen> createState() => _S();
}
class _S extends State<CourseDetailScreen> {
  final _rz = Razorpay(); final coupon = TextEditingController(); String? msg;
  @override void initState() {
    super.initState();
    _rz.on(Razorpay.EVENT_PAYMENT_SUCCESS, (PaymentSuccessResponse r) async {
      try { // Never trust the client: backend verifies the signature before enrolling.
        await widget.api.dio.post('/payments/verify', data: {'razorpay_order_id': r.orderId, 'razorpay_payment_id': r.paymentId, 'razorpay_signature': r.signature});
        setState(() => msg = 'Payment verified. You are enrolled!');
      } catch (_) { setState(() => msg = 'Verification failed. Contact support if money was debited.'); }
    });
    _rz.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse r) => setState(() => msg = 'Payment failed'));
  }
  @override void dispose() { _rz.clear(); super.dispose(); }
  Future<void> buy() async {
    try {
      final r = await widget.api.dio.post('/payments/orders', data: {'courseId': widget.course['id'], if (coupon.text.isNotEmpty) 'coupon': coupon.text});
      if (r.data['enrolled'] == true) return setState(() => msg = 'Enrolled!');
      _rz.open({'key': r.data['keyId'], 'amount': r.data['amountPaise'], 'order_id': r.data['razorpayOrderId'], 'name': 'Education LMS'});
    } catch (_) { setState(() => msg = 'Could not start payment (log in? already enrolled?)'); }
  }
  @override Widget build(BuildContext c) => Scaffold(appBar: AppBar(title: Text(widget.course['title'])), body: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Text(widget.course['description'] ?? ''), const SizedBox(height: 12),
    Text('₹${(widget.course['pricePaise'] / 100).toStringAsFixed(2)}', style: Theme.of(c).textTheme.headlineSmall),
    TextField(controller: coupon, decoration: const InputDecoration(labelText: 'Coupon (optional)')), const SizedBox(height: 12),
    if (Platform.isIOS) const Text('Purchases on iOS are not enabled yet. Please buy on the website.') else FilledButton(onPressed: buy, child: const Text('Buy now')), if (msg != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(msg!))])));
}
