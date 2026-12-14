import 'package:flutter_test/flutter_test.dart';
import 'package:lms_mobile/models/course.dart';
void main() {
  test('Course.fromJson', () {
    final c = Course.fromJson({'id': '1', 'title': 'Physics', 'pricePaise': 50000});
    expect(c.title, 'Physics'); expect(c.pricePaise, 50000);
  });
}
