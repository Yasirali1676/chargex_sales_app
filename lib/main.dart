import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app_state.dart';
import 'common.dart';
import 'onboarding_screen.dart';
import 'orders_screen.dart';
import 'partners_screen.dart';
import 'screens/oauth_webview_screen.dart';
import 'services/auth_service.dart';

void main() => runApp(const ChargeXApp());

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
    store.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = ColorScheme.fromSeed(
      seedColor: brandRed,
      brightness: darkMode ? Brightness.dark : Brightness.light,
    );
    return MaterialApp(
      title: 'ChargeX Sales',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: scheme,
        scaffoldBackgroundColor: darkMode ? scheme.surface : pageColor,
        appBarTheme: AppBarTheme(
          backgroundColor: darkMode ? scheme.surface : pageColor,
          foregroundColor: scheme.onSurface,
          elevation: 0,
          centerTitle: false,
        ),
        inputDecorationTheme: const InputDecorationTheme(
          labelStyle: TextStyle(color: mutedInk),
        ),
      ),
      home: !ready
          ? const Scaffold(
              body: Center(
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
          : AnimatedBuilder(
              animation: store,
              builder: (context, _) {
                if (!store.signed_in) {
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
    );
  }
}    

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _sign_in_with_oneid() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await Navigator.of(context).push<OauthLoginResult>(
        MaterialPageRoute(builder: (_) => const OauthWebviewScreen()),
      );
      if (result == null) {
        setState(() => _busy = false);
        return;
      }
      await widget.store.complete_oauth_login(result);
    } catch (error) {
      setState(() => _error = '$error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 430),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const ChargeXLogo(size: 84, border_radius: 22),
                const SizedBox(height: 28),
                Text(
                  'ChargeX Sales',
                  style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.4,
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Sales on the move. Sign in with the same OneID account used on the sales portal.',
                  style: TextStyle(color: mutedInk, height: 1.5),
                ),
                const SizedBox(height: 28),
                SurfaceCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'OneID authentication',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                      SizedBox(height: 6),
                      Text(
                        'You will be redirected to VeevoTech OneID. After approval, your session JWT is stored securely on this device.',
                        style: TextStyle(
                          color: mutedInk,
                          fontSize: 12,
                          height: 1.45,
                        ),
                      ),
                    ],
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 14),
                  Text(
                    _error!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ],
                const SizedBox(height: 24),
                if (_busy)
                  const Center(
                    child: CircularProgressIndicator(color: brandRed),
                  )
                else
                  PrimaryButton(
                    label: 'Sign in with OneID',
                    icon: Icons.login_rounded,
                    onPressed: _sign_in_with_oneid,
                  ),
                const SizedBox(height: 20),
                const Center(
                  child: Text(
                    'sales.chargex.pk',
                    style: TextStyle(
                      color: mutedInk,
                      fontSize: 11,
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class MainShell extends StatefulWidget {
  const MainShell({
    super.key,
    required this.store,
    required this.darkMode,
    required this.onThemeChanged,
    required this.onLogout,
  });

  final SalesStore store;
  final bool darkMode;
  final ValueChanged<bool> onThemeChanged;
  final VoidCallback onLogout;

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _tab = 0;
  int _partnersInitialSegment = 0;

  void _openOnboarding() => Navigator.of(context).push(
    MaterialPageRoute(builder: (_) => OnboardingScreen(store: widget.store)),
  );

  @override
  Widget build(BuildContext context) {
    final userName = widget.store.user?.name ?? 'Sales';
    final pages = [
      DashboardScreen(
        store: widget.store,
        userName: userName,
        onOpenTab: _openDashboardTab,
        onOnboard: _openOnboarding,
        onCreateOrder: () => Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => CreateOrderScreen(store: widget.store),
          ),
        ),
      ),
      PartnersScreen(
        store: widget.store,
        onNewPartner: _openOnboarding,
        initialSegment: _partnersInitialSegment,
      ),
      OrdersScreen(store: widget.store),
      ProfileScreen(
        store: widget.store,
        darkMode: widget.darkMode,
        onThemeChanged: widget.onThemeChanged,
        onLogout: widget.onLogout,
      ),
    ];
    return Scaffold(
      body: IndexedStack(index: _tab, children: pages),
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(12, 4, 12, 8),
        child: Container(
          height: 68,
          decoration: BoxDecoration(
            color: Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: .08),
                blurRadius: 22,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _NavItem(
                icon: Icons.home_outlined,
                activeIcon: Icons.home_rounded,
                label: 'Home',
                selected: _tab == 0,
                onTap: () => setState(() => _tab = 0),
              ),
              _NavItem(
                icon: Icons.people_outline_rounded,
                activeIcon: Icons.people_rounded,
                label: 'Partners',
                selected: _tab == 1,
                onTap: () => setState(() {
                  _tab = 1;
                  _partnersInitialSegment = 0;
                }),
              ),
              IconButton.filled(
                tooltip: 'Onboard partner',
                onPressed: _openOnboarding,
                style: IconButton.styleFrom(
                  backgroundColor: brandRed,
                  foregroundColor: Colors.white,
                  fixedSize: const Size(48, 48),
                ),
                icon: const Icon(Icons.add_rounded, size: 28),
              ),
              _NavItem(
                icon: Icons.receipt_long_outlined,
                activeIcon: Icons.receipt_long_rounded,
                label: 'Orders',
                selected: _tab == 2,
                onTap: () => setState(() => _tab = 2),
              ),
              _NavItem(
                icon: Icons.person_outline_rounded,
                activeIcon: Icons.person_rounded,
                label: 'Profile',
                selected: _tab == 3,
                onTap: () => setState(() => _tab = 3),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openDashboardTab(int tab) {
    setState(() {
      _tab = tab;
      if (tab == 1) _partnersInitialSegment = 1;
    });
  }
}

void _showStock(BuildContext context, SalesStore store) {
  final items = store.stock_items;
  final snapshot = store.dashboard.stock_snapshot;
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 8, 22, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Inventory position',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
            ),
            const SizedBox(height: 5),
            const Text(
              'Read-only stock snapshot from sales portal',
              style: TextStyle(color: mutedInk, fontSize: 12),
            ),
            const SizedBox(height: 18),
            if (items.isEmpty && snapshot.isEmpty)
              const Text(
                'No stock rows returned yet.',
                style: TextStyle(color: mutedInk),
              )
            else ...[
              for (final row in (items.isNotEmpty ? items : snapshot)) ...[
                _StockRow(
                  model: '${row['product_name'] ?? row['model'] ?? row['sku_code'] ?? 'Battery'}',
                  sku: '${row['sku_code'] ?? row['sku'] ?? ''}',
                  stock: '${row['quantity_available'] ?? row['units'] ?? row['qty'] ?? 0}',
                ),
                const Divider(height: 22),
              ],
            ],
          ],
        ),
      ),
    ),
  );
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(14),
    onTap: onTap,
    child: SizedBox(
      width: 58,
      height: 58,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            selected ? activeIcon : icon,
            color: selected ? brandRed : mutedInk,
            size: 21,
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: TextStyle(
              color: selected ? brandRed : mutedInk,
              fontSize: 10,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ],
      ),
    ),
  );
}

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({
    super.key,
    required this.store,
    required this.userName,
    required this.onOpenTab,
    required this.onOnboard,
    required this.onCreateOrder,
  });

  final SalesStore store;
  final String userName;
  final ValueChanged<int> onOpenTab;
  final VoidCallback onOnboard;
  final VoidCallback onCreateOrder;

  @override
  Widget build(BuildContext context) {
    final firstName = userName.split(RegExp(r'[\s@]')).first;
    final dash = store.dashboard;
    return SafeArea(
      child: AnimatedBuilder(
        animation: store,
        builder: (context, _) => RefreshIndicator(
          color: brandRed,
          onRefresh: store.refresh_all,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
            children: [
              if (store.error_message != null) ...[
                SurfaceCard(
                  child: Text(
                    store.error_message!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              Row(
                children: [
                  const ChargeXLogo(
                    size: 44,
                    border_radius: 12,
                    show_shadow: false,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Good ${DateTime.now().hour < 12
                              ? 'morning'
                              : DateTime.now().hour < 17
                              ? 'afternoon'
                              : 'evening'},',
                          style: const TextStyle(color: mutedInk, fontSize: 14),
                        ),
                        Text(
                          firstName,
                          style: Theme.of(context).textTheme.headlineSmall
                              ?.copyWith(fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                  ),
                  if (store.loading)
                    const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: brandRed,
                      ),
                    )
                  else
                    Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        color: brandRed.withValues(alpha: .1),
                        shape: BoxShape.circle,
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        firstName.isEmpty ? 'S' : firstName[0].toUpperCase(),
                        style: const TextStyle(
                          color: brandRed,
                          fontWeight: FontWeight.w800,
                          fontSize: 18,
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 5),
              Text(
                shortDate(DateTime.now()),
                style: const TextStyle(color: mutedInk, fontSize: 12),
              ),
              const SizedBox(height: 23),
              SizedBox(
                height: 138,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    _MetricCard(
                      title: 'Partners',
                      value: '${dash.total_partners.value.toInt()}',
                      detail:
                          '${dash.active_partners} active · ${dash.onboarding_partners} onboarding',
                      icon: Icons.people_alt_outlined,
                      tint: const Color(0xFFE9F0FF),
                      iconColor: const Color(0xFF3D6DD8),
                    ),
                    _MetricCard(
                      title: 'Pending orders',
                      value: '${dash.pending_orders.value.toInt()}',
                      detail: money(dash.orders_backlog_pkr.toDouble()),
                      icon: Icons.receipt_long_outlined,
                      tint: const Color(0xFFFFF1E5),
                      iconColor: const Color(0xFFCB7B20),
                    ),
                    _MetricCard(
                      title: 'Open invoices',
                      value: '${dash.pending_invoices.value.toInt()}',
                      detail:
                          '${money(dash.invoices_outstanding_pkr.toDouble())} outstanding',
                      icon: Icons.account_balance_wallet_outlined,
                      tint: const Color(0xFFE8F6EF),
                      iconColor: const Color(0xFF25845A),
                    ),
                    _MetricCard(
                      title: 'Deliveries',
                      value: '${dash.deliveries_active}',
                      detail: 'Active deliveries',
                      icon: Icons.local_shipping_outlined,
                      tint: const Color(0xFFF0EAFE),
                      iconColor: const Color(0xFF7B55C8),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 23),
              const SectionHeading('Quick actions'),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _QuickAction(
                      icon: Icons.person_add_alt_1_rounded,
                      title: 'Onboard partner',
                      tint: const Color(0xFFFFE9EA),
                      onTap: onOnboard,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _QuickAction(
                      icon: Icons.add_shopping_cart_rounded,
                      title: 'New order',
                      tint: const Color(0xFFEAF1FF),
                      onTap: onCreateOrder,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _QuickAction(
                      icon: Icons.fact_check_outlined,
                      title: 'KYC directory',
                      tint: const Color(0xFFE9F6EE),
                      onTap: () => onOpenTab(1),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _QuickAction(
                      icon: Icons.receipt_long_outlined,
                      title: 'Purchase orders',
                      tint: const Color(0xFFEAF1FF),
                      onTap: () => onOpenTab(2),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _QuickAction(
                      icon: Icons.battery_charging_full_rounded,
                      title: 'Inventory position',
                      tint: const Color(0xFFE8F6EF),
                      onTap: () => _showStock(context, store),
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Expanded(child: SizedBox.shrink()),
                ],
              ),
              const SizedBox(height: 23),
              SectionHeading(
                'Today’s priority queue',
                action: 'View all',
                onTap: () => onOpenTab(1),
              ),
              const SizedBox(height: 8),
              SurfaceCard(
                padding: 4,
                child: Column(
                  children: [
                    for (final item in dash.priority_queue.take(3))
                      InkWell(
                        onTap: () => onOpenTab(1),
                        borderRadius: BorderRadius.circular(14),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          child: Row(
                            children: [
                              const CircleAvatar(
                                backgroundColor: Color(0xFFFFF1E5),
                                child: Icon(
                                  Icons.assignment_ind_outlined,
                                  color: brandRed,
                                  size: 20,
                                ),
                              ),
                              const SizedBox(width: 11),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${item['partner_name'] ?? item['title'] ?? 'KYC task'}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      '${item['partner_type'] ?? item['type'] ?? ''} · ${item['state'] ?? item['status'] ?? ''}',
                                      style: const TextStyle(
                                        color: mutedInk,
                                        fontSize: 11,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const Icon(Icons.chevron_right_rounded),
                            ],
                          ),
                        ),
                      ),
                    if (dash.priority_queue.isEmpty)
                      for (final partner in store.partners
                          .where(
                            (p) =>
                                p.kycState == 'Application' ||
                                p.kycState == 'Under Review',
                          )
                          .take(3))
                        InkWell(
                          onTap: () => onOpenTab(1),
                          borderRadius: BorderRadius.circular(14),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 10,
                            ),
                            child: Row(
                              children: [
                                const CircleAvatar(
                                  backgroundColor: Color(0xFFFFF1E5),
                                  child: Icon(
                                    Icons.assignment_ind_outlined,
                                    color: brandRed,
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 11),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        partner.name,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        '${partner.type} · ${partner.kycState}',
                                        style: const TextStyle(
                                          color: mutedInk,
                                          fontSize: 11,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const Icon(Icons.chevron_right_rounded),
                              ],
                            ),
                          ),
                        ),
                    if (dash.priority_queue.isEmpty &&
                        store.partners.every(
                          (p) =>
                              p.kycState != 'Application' &&
                              p.kycState != 'Under Review',
                        ))
                      const Padding(
                        padding: EdgeInsets.all(18),
                        child: Text(
                          'No KYC tasks need attention right now.',
                          style: TextStyle(color: mutedInk),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 22),
              const _ActivityStream(),
              const SizedBox(height: 22),
              const SectionHeading('Quick stock snapshot'),
              const SizedBox(height: 8),
              SurfaceCard(
                child: store.stock_items.isEmpty &&
                        store.dashboard.stock_snapshot.isEmpty
                    ? const Text(
                        'Stock snapshot is empty for this org.',
                        style: TextStyle(color: mutedInk),
                      )
                    : Column(
                        children: [
                          for (final row
                              in (store.stock_items.isNotEmpty
                                      ? store.stock_items
                                      : store.dashboard.stock_snapshot)
                                  .take(5)) ...[
                            _StockRow(
                              model:
                                  '${row['product_name'] ?? row['model'] ?? 'Battery'}',
                              sku: '${row['sku_code'] ?? row['sku'] ?? ''}',
                              stock:
                                  '${row['quantity_available'] ?? row['units'] ?? row['qty'] ?? 0}',
                            ),
                            const Divider(height: 22),
                          ],
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
                           
class _MetricCard extends StatelessWidget {
  const _MetricCard({
    required this.title,
    required this.value,
    required this.detail,
    required this.icon,
    required this.tint,
    required this.iconColor,
  });

  final String title;
  final String value;
  final String detail;
  final IconData icon;
  final Color tint;
  final Color iconColor;

  @override
  Widget build(BuildContext context) => Container(
    width: 222,
    margin: const EdgeInsets.only(right: 10),
    padding: const EdgeInsets.all(15),
    decoration: BoxDecoration(
      color: Theme.of(context).cardColor,
      borderRadius: BorderRadius.circular(18),
      border: Border.all(
        color: Theme.of(context).dividerColor.withValues(alpha: .4),
      ),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: tint,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 18, color: iconColor),
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: mutedInk, fontSize: 12),
              ),
            ),
          ],
        ),
        const Spacer(),
        Text(
          value,
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 23),
        ),
        Text(
          detail,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: mutedInk, fontSize: 10),
        ),
      ],
    ),
  );
}

class _QuickAction extends StatelessWidget {
  const _QuickAction({
    required this.icon,
    required this.title,
    required this.tint,
    required this.onTap,
  });
  final IconData icon;
  final String title;
  final Color tint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(16),
    onTap: onTap,
    child: Container(
      height: 102,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: Theme.of(context).dividerColor.withValues(alpha: .4),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Container(
            width: 31,
            height: 31,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: tint,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: brandRed, size: 18),
          ),
          Text(
            title,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11),
          ),
        ],
      ),
    ),
  );
}

class _ActivityStream extends StatefulWidget {
  const _ActivityStream();

  @override
  State<_ActivityStream> createState() => _ActivityStreamState();
}

class _ActivityStreamState extends State<_ActivityStream> {
  String _filter = 'All';

  @override
  Widget build(BuildContext context) {
    final events = [
      const _ActivityEntry(
        category: 'Orders',
        icon: Icons.check_circle_outline_rounded,
        color: Color(0xFF25845A),
        title: 'Orders sync live from portal',
        detail: 'Pull to refresh Home for latest metrics',
        time: 'Live',
      ),
      const _ActivityEntry(
        category: 'Alerts',
        icon: Icons.assignment_outlined,
        color: Color(0xFF3D6DD8),
        title: 'KYC queue from dashboard API',
        detail: 'Priority tasks appear above when present',
        time: 'Live',
      ),
      const _ActivityEntry(
        category: 'Dispatches',
        icon: Icons.local_shipping_outlined,
        color: Color(0xFFCB7B20),
        title: 'Deliveries metric',
        detail: 'Active count from deliveries_ops',
        time: 'Live',
      ),
    ];
    final visible = events.where(
      (event) => _filter == 'All' || event.category == _filter,
    );
    return Column(
      children: [
        const SectionHeading('Operational stream'),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final filter in const [
                'All',
                'Orders',
                'Dispatches',
                'Alerts',
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 7),
                  child: ChoiceChip(
                    label: Text(filter),
                    selected: _filter == filter,
                    onSelected: (_) => setState(() => _filter = filter),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        SurfaceCard(
          child: Column(
            children: [
              for (var index = 0; index < visible.length; index++) ...[
                if (index > 0) const Divider(height: 22),
                _ActivityRow(
                  icon: visible.elementAt(index).icon,
                  color: visible.elementAt(index).color,
                  title: visible.elementAt(index).title,
                  detail: visible.elementAt(index).detail,
                  time: visible.elementAt(index).time,
                ),
              ],
              if (visible.isEmpty)
                const Text(
                  'No recent activity in this category.',
                  style: TextStyle(color: mutedInk),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ActivityEntry {
  const _ActivityEntry({
    required this.category,
    required this.icon,
    required this.color,
    required this.title,
    required this.detail,
    required this.time,
  });

  final String category;
  final IconData icon;
  final Color color;
  final String title;
  final String detail;
  final String time;
}

class _ActivityRow extends StatelessWidget {
  const _ActivityRow({
    required this.icon,
    required this.color,
    required this.title,
    required this.detail,
    required this.time,
  });
  final IconData icon;
  final Color color;
  final String title;
  final String detail;
  final String time;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, color: color, size: 20),
      const SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
            ),
            Text(detail, style: const TextStyle(color: mutedInk, fontSize: 11)),
          ],
        ),
      ),
      Text(time, style: const TextStyle(color: mutedInk, fontSize: 10)),
    ],
  );
}

class _StockRow extends StatelessWidget {
  const _StockRow({
    required this.model,
    required this.sku,
    required this.stock,
  });
  final String model;
  final String sku;
  final String stock;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const Icon(Icons.battery_charging_full_rounded, color: brandRed),
      const SizedBox(width: 11),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              model,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
            Text(sku, style: const TextStyle(color: mutedInk, fontSize: 10)),
          ],
        ),
      ),
      Text('$stock units', style: const TextStyle(fontWeight: FontWeight.w700)),
    ],
  );
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({
    super.key,
    required this.store,
    required this.darkMode,
    required this.onThemeChanged,
    required this.onLogout,
  });

  final SalesStore store;
  final bool darkMode;
  final ValueChanged<bool> onThemeChanged;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    final user = store.user;
    final userName = user?.name ?? 'Sales';
    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const PageTitle(
            title: 'Profile',
            subtitle: 'Your account and preferences',
          ),
          const SizedBox(height: 20),
          const ChargeXBrandRow(
            logo_size: 40,
            title: 'ChargeX Sales',
            subtitle: 'Field sales companion',
          ),
          const SizedBox(height: 16),
          SurfaceCard(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: brandRed.withValues(alpha: .12),
                  child: Text(
                    userName.isEmpty ? 'S' : userName[0].toUpperCase(),
                    style: const TextStyle(
                      color: brandRed,
                      fontWeight: FontWeight.w800,
                      fontSize: 20,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        userName,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        user?.role ?? 'Sales',
                        style: const TextStyle(color: mutedInk),
                      ),
                      if ((user?.email ?? '').isNotEmpty)
                        Text(
                          user!.email,
                          style: const TextStyle(color: mutedInk, fontSize: 11),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          SurfaceCard(
            padding: 4,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 4,
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.dark_mode_outlined),
                      const SizedBox(width: 16),
                      const Expanded(child: Text('Dark theme')),
                      Switch(value: darkMode, onChanged: onThemeChanged),
                    ],
                  ),
                ),
                const Divider(height: 1),
                const ListTile(
                  leading: Icon(Icons.info_outline_rounded),
                  title: Text('App version'),
                  trailing: Text('1.0.0'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.badge_outlined),
                  title: const Text('OneID'),
                  trailing: Text(user?.oneid ?? '—'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          OutlinedButton.icon(
            onPressed: onLogout,
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Sign out'),
            style: OutlinedButton.styleFrom(
              foregroundColor: brandRed,
              minimumSize: const Size.fromHeight(50),
              side: const BorderSide(color: brandRed),
            ),
          ),
        ],
      ),
    );
  }
}
