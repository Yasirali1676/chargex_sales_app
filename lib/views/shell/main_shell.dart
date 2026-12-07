import 'package:material_ui/material_ui.dart';

import '../../routing/app_router.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import '../dashboard/dashboard_screen.dart';
import '../orders/create_order_screen.dart';
import '../orders/orders_screen.dart';
import '../partners/partners_screen.dart';
import '../profile/profile_screen.dart';
import 'quick_add_sheet.dart';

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
  /// Home is selected by default.
  int _tab = 0;

  void _openOnboarding() => AppRouter.open_onboarding(context, widget.store);

  void _selectTab(int index) {
    setState(() => _tab = index);
  }

  @override
  Widget build(BuildContext context) {
    final userName = widget.store.user?.name ?? 'Sales';
    final pages = [
      DashboardScreen(
        store: widget.store,
        userName: userName,
        onOpenTab: _selectTab,
      ),
      PartnersScreen(
        store: widget.store,
        onNewPartner: _openOnboarding,
      ),
      OrdersScreen(store: widget.store),
      ProfileScreen(
        store: widget.store,
        darkMode: widget.darkMode,
        onThemeChanged: widget.onThemeChanged,
        onLogout: widget.onLogout,
        onBack: () => _selectTab(0),
        onOpenDeliveries: () => AppRouter.open_deliveries(context, widget.store),
      ),
    ];
    return Scaffold(
      backgroundColor: Cx.page(context),
      body: SoftPageBackground(
        child: IndexedStack(index: _tab, children: pages),
      ),
      bottomNavigationBar: _ChargeXBottomBar(
        selectedIndex: _tab,
        onSelect: _selectTab,
        onAdd: _openQuickAdd,
      ),
    );
  }

  Future<void> _openQuickAdd() {
    return showQuickAddSheet(
      context,
      store: widget.store,
      onOnboard: _openOnboarding,
      onCreateOrder: () {
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => CreateOrderScreen(store: widget.store),
          ),
        );
      },
      onDeliveries: () => AppRouter.open_deliveries(context, widget.store),
    );
  }
}

/// Matches the product bottom bar: Home · Partners · + · Orders · More.
class _ChargeXBottomBar extends StatelessWidget {
  const _ChargeXBottomBar({
    required this.selectedIndex,
    required this.onSelect,
    required this.onAdd,
  });

  final int selectedIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.fromLTRB(16, 6, 16, 10),
      child: SizedBox(
        height: 74,
        child: Stack(
          alignment: Alignment.bottomCenter,
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: Container(
                decoration: BoxDecoration(
                  color: dark
                      ? darkPanelElevated.withValues(alpha: .96)
                      : Colors.white.withValues(alpha: .94),
                  borderRadius: BorderRadius.circular(28),
                  border: Border.all(
                    color: dark ? darkEdge : const Color(0xFFE8EAEF),
                  ),
                  boxShadow: Cx.softShadowFor(context),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 6),
                child: Row(
                  children: [
                    Expanded(
                      child: _NavTab(
                        icon: Icons.home_outlined,
                        activeIcon: Icons.home_rounded,
                        label: 'Home',
                        selected: selectedIndex == 0,
                        onTap: () => onSelect(0),
                      ),
                    ),
                    Expanded(
                      child: _NavTab(
                        icon: Icons.people_outline_rounded,
                        activeIcon: Icons.people_rounded,
                        label: 'Partners',
                        selected: selectedIndex == 1,
                        onTap: () => onSelect(1),
                      ),
                    ),
                    const SizedBox(width: 64),
                    Expanded(
                      child: _NavTab(
                        icon: Icons.receipt_long_outlined,
                        activeIcon: Icons.receipt_long_rounded,
                        label: 'Orders',
                        selected: selectedIndex == 2,
                        onTap: () => onSelect(2),
                      ),
                    ),
                    Expanded(
                      child: _NavTab(
                        icon: Icons.grid_view_outlined,
                        activeIcon: Icons.grid_view_rounded,
                        label: 'More',
                        selected: selectedIndex == 3,
                        onTap: () => onSelect(3),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              top: -8,
              child: Material(
                color: brandRed,
                shape: const CircleBorder(),
                elevation: 8,
                shadowColor: brandRed.withValues(alpha: dark ? .55 : .4),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: onAdd,
                  child: const SizedBox(
                    width: 55,
                    height: 55,
                    child: Icon(
                      Icons.add_rounded,
                      color: Colors.white,
                      size: 30,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _NavTab extends StatelessWidget {
  const _NavTab({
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
  Widget build(BuildContext context) {
    final color = selected ? brandRed : Cx.textMuted(context);
    return InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOutCubic,
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedScale(
              scale: selected ? 1.06 : 1,
              duration: const Duration(milliseconds: 200),
              child: Icon(
                selected ? activeIcon : icon,
                color: color,
                size: 22,
              ),
            ),
            const SizedBox(height: 3),
            AnimatedDefaultTextStyle(
              duration: const Duration(milliseconds: 200),
              style: TextStyle(
                color: color,
                fontSize: 11,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
              ),
              child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis),
            ),
          ],
        ),
      ),
    );
  }
}
