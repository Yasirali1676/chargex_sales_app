import 'package:flutter_test/flutter_test.dart';

import 'package:chargex_sales/main.dart';

void main() {
  testWidgets('sign-in screen offers OneID login', (tester) async {
    await tester.pumpWidget(const ChargeXApp());
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.textContaining('Welcome to ChargeX'), findsOneWidget);
    expect(find.text('Sign in with OneID'), findsOneWidget);
  });
}
