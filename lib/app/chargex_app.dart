import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';
import '../viewmodels/sales_state.dart';
import '../viewmodels/sales_view_model.dart';
import '../views/auth/sign_in_screen.dart';
import '../views/shell/main_shell.dart';
import '../widgets/charge_x_logo.dart';

class ChargeXApp extends StatefulWidget {
  const ChargeXApp({super.key});

  @override
  State<ChargeXApp> createState() => _ChargeXAppState();
}

class _ChargeXAppState extends State<ChargeXApp> {
  final SalesStore store = SalesStore();
  bool darkMode = false;
  bool ready = false;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      darkMode = prefs.getBool('sp_theme_dark') ?? false;
      await store.bootstrap().timeout(const Duration(seconds: 8));
    } catch (_) {
      // Show sign-in even if storage/session restore fails.
    }
    if (mounted) setState(() => ready = true);
  }

  Future<void> _setDarkMode(bool value) async {
    setState(() => darkMode = value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('sp_theme_dark', value);
  }

  @override
  void dispose() {
    store.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<SalesStore>.value(
      value: store,
      child: MaterialApp(
        title: 'ChargeX Sales',
        debugShowCheckedModeBanner: false,
        theme: Cx.theme(darkMode: false),
        darkTheme: Cx.theme(darkMode: true),
        themeMode: darkMode ? ThemeMode.dark : ThemeMode.light,
        home: !ready
            ? Scaffold(
                backgroundColor: darkMode ? darkPage : pageColor,
                body: const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ChargeXLogo(size: 88, border_radius: 22),
                      SizedBox(height: 28),
                      CircularProgressIndicator(color: brandRed),
                    ],
                  ),
                ),
              )
            : BlocBuilder<SalesStore, SalesState>(
                bloc: store,
                buildWhen: (previous, current) =>
                    previous.signed_in != current.signed_in,
                builder: (context, state) {
                  if (!state.signed_in) {
                    return SignInScreen(store: store);
                  }
                  return MainShell(
                    store: store,
                    darkMode: darkMode,
                    onThemeChanged: _setDarkMode,
                    onLogout: () => store.logout(),
                  );
                },
              ),
      ),
    );
  }
}
