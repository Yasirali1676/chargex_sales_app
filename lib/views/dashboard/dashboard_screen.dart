import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import '../../models/sales_order.dart';
import '../../routing/app_router.dart';
import '../../viewmodels/sales_state.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({
    super.key,
    required this.store,
    required this.userName,
    required this.onOpenTab,
  });

  final SalesStore store;
  final String userName;
  final ValueChanged<int> onOpenTab;

  @override
  Widget build(BuildContext context) {
    final firstName = userName.split(RegExp(r'[\s@]')).first;
    final greeting = DateTime.now().hour < 12
        ? 'morning'
        : DateTime.now().hour < 17
            ? 'afternoon'
            : 'evening';
                 
    return SafeArea(
      child: BlocBuilder<SalesStore, SalesState>(
        bloc: store,
        builder: (context, state) {
          // Read from emitted state inside the builder so post-login
          // refresh_all updates show immediately (not only after tab switch).
          final dash = state.dashboard;
          final priorityOrders = dash.priority_queue
              .where((item) {
                final kind = '${item['kind'] ?? ''}'.trim().toUpperCase();
                return kind.isEmpty || kind == 'ORDER';
              })
              .toList();
          
          return RefreshIndicator(
            color: brandRed,
            onRefresh: store.refresh_all,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
              children: [
              if (state.error_message != null) ...[
                SurfaceCard(
                  accent: brandRed,
                  child: Text(
                    state.error_message!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ),
                const SizedBox(height: 12),
              ],
  
              
              Row(
                children: [
                  const ChargeXLogo(
                    size: 46,
                    border_radius: 14,
                    show_shadow: true,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text.rich(
                          TextSpan(
                            style: TextStyle(
                              fontSize: 17,
                              color: Cx.text(context),
                              fontWeight: FontWeight.w600,
                            ),
                            children: [
                              TextSpan(text: 'Good $greeting, '),
                              TextSpan(
                                text: firstName,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            Icon(
                              Icons.calendar_today_outlined,
                              size: 13,
                              color: Cx.textMuted(context).withValues(alpha: .9),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              shortDate(DateTime.now()),
                              style: TextStyle(
                                color: Cx.textMuted(context),
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  if (state.loading)
                    const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: brandRed,
                      ),
                    )
                  else
                    OneIdAvatar(
                      oneId: store.user?.oneid ?? '',
                      authToken: store.auth.token,
                      name: userName,
                      size: 48,
                      fontSize: 18,
                      backgroundColor: brandRed,
                      foregroundColor: Colors.white,
                      showOnlineDot: true,
                      onlineDotBorderColor: Cx.isDark(context)
                          ? darkPanelElevated
                          : Colors.white,
                      boxShadow: [
                        BoxShadow(
                          color: brandRed.withValues(alpha: .28),
                          blurRadius: 12,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                ],
              ),
              const SizedBox(height: 20),
              Builder(
                builder: (context) {
                  const gap = 10.0;
                  const cardHeight = 118.0;
                  Widget cell(_MetricCard card) => Expanded(
                        child: SizedBox(height: cardHeight, child: card),
                      );
                  Widget row(_MetricCard left, _MetricCard right) => Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          cell(left),
                          const SizedBox(width: gap),
                          cell(right),
                        ],
                      );
                  return Column(
                    children: [
                      row(
                        _MetricCard(
                          title: 'Partners',
                          value: '${dash.total_partners.value.toInt()}',
                          detail:
                              '${dash.active_partners} active · ${dash.onboarding_partners} onboarding',
                          icon: Icons.groups_rounded,
                          color: Cx.blue,
                          soft: Cx.blueSoft,
                          onTap: () => onOpenTab(1),
                        ),
                        _MetricCard(
                          title: 'Pending orders',
                          value: '${dash.pending_orders.value.toInt()}',
                          detail: money(dash.orders_backlog_pkr.toDouble()),
                          icon: Icons.receipt_long_rounded,
                          color: Cx.orange,
                          soft: Cx.orangeSoft,
                          onTap: () => onOpenTab(2),
                        ),
                      ),
                      const SizedBox(height: gap),
                      row(
                        _MetricCard(
                          title: 'Open invoices',
                          value: '${dash.pending_invoices.value.toInt()}',
                          detail:
                              '${money(dash.invoices_outstanding_pkr.toDouble())} outstanding',
                          icon: Icons.account_balance_wallet_outlined,
                          color: Cx.green,
                          soft: Cx.greenSoft,
                          onTap: () => onOpenTab(2),
                        ),
                        _MetricCard(
                          title: 'Deliveries',
                          value: '${dash.deliveries_active}',
                          detail: 'Active deliveries',
                          icon: Icons.local_shipping_outlined,
                          color: Cx.purple,
                          soft: Cx.purpleSoft,
                          onTap: () =>
                              AppRouter.open_deliveries(context, store),
                        ),
                      ),
                    ],
                  );
                },
              ),
              const SizedBox(height: 18),
              _OrderPriorityPanel(
                items: priorityOrders,
                onViewAll: () => onOpenTab(2),
                onOpenItem: (item) =>
                    _openPriorityOrder(context, store, item),
              ),
              const SizedBox(height: 18),
              const _ActivityStream(),
            ],
          ),
        );
        },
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
    required this.color,
    required this.soft,
    this.onTap,
  });

  final String title;
  final String value;
  final String detail;
  final IconData icon;
  final Color color;
  final Color soft;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return PastelCardShell(
      accent: color,
      soft: soft,
      padding: 11,
      width: double.infinity,
      height: double.infinity,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AccentIconBox(icon: icon, color: color, soft: soft, size: 28),
              const Spacer(),
              SoftArrowButton(color: color, onTap: onTap, size: 24),
            ],
          ),
          const Spacer(flex: 2),
          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontWeight: FontWeight.w600,
              height: 1.15,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 22,
              color: Cx.text(context),
              letterSpacing: -0.3,
              height: 1.1,
            ),
          ),
          const SizedBox(height: 1),
          Text(
            detail,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 10,
              height: 1.15,
            ),
          ),
        ],
      ),
    );
  }
}

void _openPriorityOrder(
  BuildContext context,
  SalesStore store,
  Map<String, dynamic> item,
) {
  final id = '${item['id'] ?? ''}'.trim();
  final reference = '${item['reference'] ?? ''}'.trim();
  SalesOrder? existing;
  for (final order in store.state.orders) {
    if (order.mongo_id == id ||
        order.id == id ||
        order.id == reference ||
        order.mongo_id == reference) {
      existing = order;
      break;
    }
  }
  final order = existing ??
      SalesOrder.from_api({
        '_id': id,
        'order_number': reference.isNotEmpty ? reference : id,
        'partner_name': '${item['partner_name'] ?? ''}',
        'state': '${item['status'] ?? item['state'] ?? 'SENT_TO_FACTORY'}',
        'grand_total_pkr': item['amount_pkr'],
        'created_at': item['created_at'],
        'source': 'Sales Portal',
      });
  AppRouter.open_order_detail(context, store: store, order: order);
}

class _OrderPriorityPanel extends StatelessWidget {
  const _OrderPriorityPanel({
    required this.items,
    required this.onViewAll,
    required this.onOpenItem,
  });

  final List<Map<String, dynamic>> items;
  final VoidCallback onViewAll;
  final ValueChanged<Map<String, dynamic>> onOpenItem;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final border = dark
        ? Colors.white.withValues(alpha: .08)
        : const Color(0xFFE4E7EC);
    final panel = dark ? darkPanel : Colors.white;
    final taskCount = items.length;
    final taskLabel = '$taskCount Task${taskCount == 1 ? '' : 's'}';

    return Container(
      decoration: BoxDecoration(
        color: panel,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: border),
      ),
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: const BoxDecoration(
                  color: Color(0xFFF5A623),
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                'ORDER PRIORITY',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                  letterSpacing: 0.8,
                  color: Cx.textMuted(context),
                ),
              ),
              const SizedBox(width: 6),
              Tooltip(
                message:
                    'Open purchase orders that need attention appear here.',
                child: Icon(
                  Icons.info_outline_rounded,
                  size: 14,
                  color: Cx.textMuted(context),
                ),
              ),
              const Spacer(),
              GestureDetector(
                onTap: onViewAll,
                child: Text(
                  taskLabel,
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                    color: Cx.textMuted(context),
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (items.isEmpty)
            _PriorityEmptyState(onTap: onViewAll)
          else
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 320),
              child: ListView.separated(
                shrinkWrap: true,
                padding: EdgeInsets.zero,
                itemCount: items.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final item = items[index];
                  return _PriorityOrderCard(
                    item: item,
                    onTap: () => onOpenItem(item),
                  );
                },
              ),
            ),
        ],
      ),
    );
  }
}

class _PriorityEmptyState extends StatelessWidget {
  const _PriorityEmptyState({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
        decoration: BoxDecoration(
          color: Cx.isDark(context)
              ? Colors.white.withValues(alpha: .03)
              : const Color(0xFFF7F8FA),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: Cx.isDark(context)
                ? Colors.white.withValues(alpha: .06)
                : const Color(0xFFE8EBEE),
          ),
        ),
        child: Column(
          children: [
            Icon(
              Icons.assignment_outlined,
              size: 28,
              color: Cx.textMuted(context),
            ),
            const SizedBox(height: 10),
            Text(
              'Nothing in the queue',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 13,
                color: Cx.text(context),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Open purchase orders will appear here.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontWeight: FontWeight.w500,
                fontSize: 11.5,
                color: Cx.textMuted(context),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PriorityOrderCard extends StatelessWidget {
  const _PriorityOrderCard({required this.item, required this.onTap});

  final Map<String, dynamic> item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final kind = '${item['kind'] ?? 'ORDER'}'.trim().toUpperCase();
    final isKyc = kind == 'KYC';
    final reference = '${item['reference'] ?? item['id'] ?? 'Order'}'.trim();
    final partner = '${item['partner_name'] ?? '—'}'.trim();
    final statusRaw = '${item['status'] ?? item['state'] ?? ''}'.trim();
    final status = statusRaw.isEmpty
        ? '—'
        : statusRaw.replaceAll('_', ' ').toUpperCase();
    final amountRaw = item['amount_pkr'];
    final amount = amountRaw is num
        ? amountRaw.toDouble()
        : double.tryParse('$amountRaw');
    final lineRaw = item['line_count'];
    final lineCount = lineRaw is num
        ? lineRaw.toInt()
        : int.tryParse('$lineRaw');
    final metaParts = <String>[
      partner,
      if (amount != null) money(amount),
      if (lineCount != null && lineCount > 0)
        '$lineCount line${lineCount == 1 ? '' : 's'}',
    ];
    final primaryLabel = '${item['primary_label'] ?? 'View'}'.trim();
    final badgeLabel = isKyc ? 'KYC' : 'PO';
    final badgeBg = isKyc
        ? const Color(0xFFFFF4E5)
        : const Color(0xFFE8F3FF);
    final badgeFg = isKyc
        ? const Color(0xFFC47A12)
        : const Color(0xFF2F6FED);
    final cardBorder = dark
        ? Colors.white.withValues(alpha: .08)
        : const Color(0xFFE8EBEE);
    final cardBg = dark ? darkPanelElevated : Colors.white;

    return Material(
      color: cardBg,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: cardBorder),
            boxShadow: dark
                ? null
                : [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: .03),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 34,
                height: 34,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: dark ? badgeFg.withValues(alpha: .16) : badgeBg,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  badgeLabel,
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 10,
                    letterSpacing: 0.2,
                    color: dark ? badgeFg.withValues(alpha: .95) : badgeFg,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      reference,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 12.5,
                        color: Cx.text(context),
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      metaParts.join(' • '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontWeight: FontWeight.w500,
                        fontSize: 11,
                        color: Cx.textMuted(context),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: dark
                      ? Colors.white.withValues(alpha: .06)
                      : const Color(0xFFF1F3F5),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  status,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 9.5,
                    letterSpacing: 0.3,
                    color: Cx.textMuted(context),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Material(
                color: brandRed,
                borderRadius: BorderRadius.circular(8),
                child: InkWell(
                  onTap: onTap,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    child: Text(
                      primaryLabel.isEmpty ? 'View' : primaryLabel,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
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
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(filter),
                    selected: _filter == filter,
                    showCheckmark: false,
                    selectedColor: brandRed.withValues(
                      alpha: Cx.isDark(context) ? .22 : .12,
                    ),
                    backgroundColor: Cx.isDark(context)
                        ? darkPanelElevated
                        : null,
                    labelStyle: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                      color: _filter == filter
                          ? brandRed
                          : Cx.textMuted(context),
                    ),
                    side: BorderSide(
                      color: _filter == filter
                          ? brandRed.withValues(alpha: .35)
                          : (Cx.isDark(context)
                              ? darkEdge
                              : const Color(0xFFE4E7EC)),
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(22),
                    ),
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
                Text(
                  'No recent activity in this category.',
                  style: TextStyle(color: Cx.textMuted(context)),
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
            Text(
              detail,
              style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
            ),
          ],
        ),
      ),
      Text(
        time,
        style: TextStyle(color: Cx.textMuted(context), fontSize: 10),
      ),
    ],
  );
}


