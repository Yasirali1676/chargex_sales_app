import 'package:material_ui/material_ui.dart';

import '../../routing/app_router.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';

/// Bottom-bar "+" quick actions — moved from dashboard Add (QA Order Module).
Future<void> showQuickAddSheet(
  BuildContext context, {
  required SalesStore store,
  required VoidCallback onOnboard,
  required VoidCallback onCreateOrder,
  required VoidCallback onPurchaseOrders,
}) {
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    backgroundColor: Cx.isDark(context) ? darkPanel : Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
    ),
    builder: (sheetContext) {
      void run(VoidCallback action) {
        Navigator.of(sheetContext).pop();
        action();
      }

      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Add new',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 20,
                  color: Cx.text(sheetContext),
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Choose what you want to create',
                style: TextStyle(
                  color: Cx.textMuted(sheetContext),
                  fontSize: 13,
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: _QuickActionTile(
                      icon: Icons.person_add_alt_1_rounded,
                      title: 'Onboard Partner',
                      color: brandRed,
                      soft: Cx.pinkSoft,
                      onTap: () => run(onOnboard),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _QuickActionTile(
                      icon: Icons.add_shopping_cart_rounded,
                      title: 'New Order',
                      color: Cx.blue,
                      soft: Cx.blueSoft,
                      onTap: () => run(onCreateOrder),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _QuickActionTile(
                      icon: Icons.description_outlined,
                      title: 'Purchase Order',
                      color: Cx.purple,
                      soft: Cx.purpleSoft,
                      onTap: () => run(onPurchaseOrders),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _QuickActionTile(
                      icon: Icons.handshake_outlined,
                      title: 'Lead Management',
                      color: Cx.green,
                      soft: Cx.greenSoft,
                      onTap: () => run(
                        () => AppRouter.open_leads(context, store),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    },
  );
}

class _QuickActionTile extends StatelessWidget {
  const _QuickActionTile({
    required this.icon,
    required this.title,
    required this.color,
    required this.soft,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final Color color;
  final Color soft;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => PastelCardShell(
        accent: color,
        soft: soft,
        padding: 11,
        height: 84,
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                AccentIconBox(
                  icon: icon,
                  color: color,
                  soft: soft,
                  size: 32,
                ),
                const Spacer(),
                SoftArrowButton(color: color, onTap: onTap, size: 24),
              ],
            ),
            const Spacer(),
            Text(
              title,
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 12,
                color: Cx.text(context),
              ),
            ),
          ],
        ),
      );
}
