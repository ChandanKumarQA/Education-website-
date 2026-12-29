import 'package:flutter_test/flutter_test.dart';
import 'package:lms_mobile/main.dart';

void main() {
  testWidgets('LmsApp builds cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(const LmsApp());
    expect(find.byType(LmsApp), findsOneWidget);
  });
}
