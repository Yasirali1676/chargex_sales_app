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
  required VoidCallback onDeliveries,
}) {
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    backgroundColor: Cx.isDark(context) ? darkPanel : Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (sheetContext) {
      final dark = Cx.isDark(sheetContext);
      final edge = dark ? darkEdge : const Color(0xFFE8EAEF);

      void run(VoidCallback action) {
        Navigator.of(sheetContext).pop();
        action();
      }

      final actions = <_QuickActionData>[
        _QuickActionData(
          icon: Icons.person_add_alt_1_rounded,
          title: 'Onboard Partner',
          subtitle: 'Register a new retailer or partner',
          color: brandRed,
          onTap: () => run(onOnboard),
        ),
        _QuickActionData(
          icon: Icons.add_shopping_cart_rounded,
          title: 'New Order',
          subtitle: 'Create a purchase order',
          color: Cx.blue,
          onTap: () => run(onCreateOrder),
        ),
        _QuickActionData(
          icon: Icons.local_shipping_rounded,
          title: 'Delivery',
          subtitle: 'Track and manage deliveries',
          color: const Color(0xFF6B7C93),
          onTap: () => run(onDeliveries),
        ),
        _QuickActionData(
          icon: Icons.handshake_rounded,
          title: 'Lead Management',
          subtitle: 'Follow up on sales prospects',
          color: Cx.green,
          onTap: () => run(
            () => AppRouter.open_leads(context, store),
          ),
        ),
      ];

      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 2, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Add new',
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 22,
                            color: Cx.text(sheetContext),
                            letterSpacing: -0.4,
                            height: 1.15,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Choose an action to continue',
                          style: TextStyle(
                            color: Cx.textMuted(sheetContext),
                            fontSize: 13.5,
                            height: 1.25,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  CxAppBarAction(
                    icon: Icons.close_rounded,
                    tooltip: 'Close',
                    onPressed: () => Navigator.of(sheetContext).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Container(
                decoration: BoxDecoration(
                  color: dark ? darkPanelElevated : const Color(0xFFF7F8FA),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: edge),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < actions.length; i++) ...[
                      _QuickActionRow(action: actions[i]),
                      if (i < actions.length - 1)
                        Divider(
                          height: 1,
                          thickness: 1,
                          indent: 68,
                          endIndent: 14,
                          color: edge,
                        ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

class _QuickActionData {
  const _QuickActionData({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final Color color;
  final VoidCallback onTap;
}

class _QuickActionRow extends StatelessWidget {
  const _QuickActionRow({required this.action});

  final _QuickActionData action;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: action.onTap,
        borderRadius: BorderRadius.circular(18),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 14, 12, 14),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: dark
                      ? Color.lerp(darkPanel, action.color, .18)
                      : action.color.withValues(alpha: .10),
                  borderRadius: BorderRadius.circular(13),
                  border: Border.all(
                    color: action.color.withValues(alpha: dark ? .28 : .14),
                  ),
                ),
                child: Icon(
                  action.icon,
                  size: 20,
                  color: action.color,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      action.title,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14.5,
                        letterSpacing: -0.15,
                        color: Cx.text(context),
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      action.subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: Cx.textMuted(context),
                        height: 1.25,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                Icons.chevron_right_rounded,
                size: 22,
                color: Cx.textMuted(context).withValues(alpha: .75),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
