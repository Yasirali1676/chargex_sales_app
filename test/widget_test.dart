import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:chargex_sales/app/chargex_app.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({'sp_theme_dark': false});
  });

  testWidgets('ChargeXApp builds splash then sign-in', (tester) async {
    await tester.pumpWidget(const ChargeXApp());
    await tester.pump();

    expect(find.byType(ChargeXApp), findsOneWidget);

    // Allow bootstrap (prefs + session restore timeout) to finish.
    await tester.pump(const Duration(seconds: 9));
    await tester.pump();

    expect(find.byType(ChargeXApp), findsOneWidget);
    expect(find.text('Sign in with OneID'), findsOneWidget);
  });
}
