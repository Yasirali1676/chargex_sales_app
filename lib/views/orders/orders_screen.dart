import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import '../../constants/order_workflow.dart';
import '../../models/partner.dart';
import '../../models/sales_order.dart';
import '../../viewmodels/sales_state.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'order_shared_widgets.dart';
import 'create_order_screen.dart';
import 'order_detail_screen.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

enum _DatePreset { all, today, weekly, monthly, yearly, custom }

class _OrdersScreenState extends State<OrdersScreen> {
  final _search = TextEditingController();
  /// API state key, or `All` for no state filter (matches web empty string).
  String _state = 'All';
  String? _source;
  String? _partner_id;
  _DatePreset _date_preset = _DatePreset.all;
  DateTimeRange? _custom_range;
  bool _loading = false;
  Timer? _search_debounce;

  /// Chip / filter labels — same keys as web Orders `STAT_CARDS` + All.
  static const _filter_states = ['All', ...order_list_stat_states];

  static String _date_preset_label(_DatePreset preset) {
    switch (preset) {
      case _DatePreset.all:
        return 'All dates';
      case _DatePreset.today:
        return 'Today';
      case _DatePreset.weekly:
        return 'This week';
      case _DatePreset.monthly:
        return 'This month';
      case _DatePreset.yearly:
        return 'This year';
      case _DatePreset.custom:
        return 'Custom range';
    }
  }

  DateTimeRange? get _active_date_range {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    switch (_date_preset) {
      case _DatePreset.all:
        return null;
      case _DatePreset.today:
        return DateTimeRange(
          start: today,
          end: today.add(const Duration(days: 1)).subtract(
                const Duration(milliseconds: 1),
              ),
        );
      case _DatePreset.weekly:
        final start = today.subtract(Duration(days: today.weekday - 1));
        return DateTimeRange(
          start: start,
          end: start.add(const Duration(days: 7)).subtract(
                const Duration(milliseconds: 1),
              ),
        );
      case _DatePreset.monthly:
        final start = DateTime(now.year, now.month, 1);
        final end = DateTime(now.year, now.month + 1, 1).subtract(
          const Duration(milliseconds: 1),
        );
        return DateTimeRange(start: start, end: end);
      case _DatePreset.yearly:
        final start = DateTime(now.year, 1, 1);
        final end = DateTime(now.year + 1, 1, 1).subtract(
          const Duration(milliseconds: 1),
        );
        return DateTimeRange(start: start, end: end);
      case _DatePreset.custom:
        return _custom_range;
    }
  }

  List<SalesOrder> _apply_date_filter(List<SalesOrder> orders) {
    final range = _active_date_range;
    if (range == null) return orders;
    return orders.where((order) {
      final date = order.date;
      return !date.isBefore(range.start) && !date.isAfter(range.end);
    }).toList();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _reload(with_stats: true);
    });
  }

  @override
  void dispose() {
    _search_debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  String? get _api_state =>
      _state == 'All' ? null : _state.toUpperCase().replaceAll(' ', '_');

  String? get _api_source {
    if (_source == null || _source!.isEmpty) return null;
    return _source!.toUpperCase().replaceAll(' ', '_');
  }

  int _reload_token = 0;

  Future<void> _reload({bool with_stats = false}) async {
    final token = ++_reload_token;
    if (mounted) setState(() => _loading = true);
    try {
      final futures = <Future<void>>[
        widget.store.refresh_orders(
          search: _search.text.trim(),
          state: _api_state,
          source: _api_source,
          partner_id: _partner_id,
        ),
      ];
      if (with_stats) {
        futures.add(widget.store.refresh_order_stats());
      }
      await Future.wait(futures);
    } catch (_) {
      // Pull-to-refresh / filter apply: keep prior list on failure.
    } finally {
      if (mounted && token == _reload_token) {
        setState(() => _loading = false);
      }
    }
  }

  void _on_search_changed(String _) {
    setState(() {});
    _search_debounce?.cancel();
    _search_debounce = Timer(const Duration(milliseconds: 320), () {
      _reload();
    });
  }

  Future<void> _select_state(String state) async {
    if (_state == state) return;
    setState(() => _state = state);
    await _reload();
  }

  @override
  Widget build(BuildContext context) => SafeArea(
    child: BlocBuilder<SalesStore, SalesState>(
      bloc: widget.store,
      builder: (context, _) {
        final orders = _apply_date_filter(widget.store.orders);
        return RefreshIndicator(
          color: brandRed,
          onRefresh: () => _reload(with_stats: true),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 26),
            children: [
              PageTitle(
                title: 'Purchase orders',
                subtitle: 'Create and track retailer orders',
                action: Material(
                  color: Cx.isDark(context)
                      ? brandRed.withValues(alpha: .22)
                      : Cx.pinkSoft,
                  borderRadius: Cx.brMd,
                  child: InkWell(
                    onTap: _createOrder,
                    borderRadius: Cx.brMd,
                    child: const SizedBox(
                      width: 42,
                      height: 42,
                      child: Icon(
                        Icons.add_shopping_cart_rounded,
                        color: brandRed,
                        size: 22,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              const LiveApiNotice(),
              const SizedBox(height: 12),
              SizedBox(
                height: 85,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    for (final state in order_list_stat_states)
                      _StateCount(
                        stateKey: state,
                        label: order_state_label(state),
                        count: widget.store.order_stat_count(state),
                        selected: _state == state,
                        onTap: () => _select_state(state),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    
                    child: TextField(
                      controller: _search,
                      onChanged: _on_search_changed,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: Cx.text(context),
                      ),
                      decoration: Cx.fieldDecoration(
                        context,
                        hint: 'Search order or retailer',
                      ).copyWith(
                        prefixIcon: Icon(
                          Icons.search_rounded,
                          color: Cx.textMuted(context),
                          size: 20,
                        ),
                      ),
                    ),
                  ),
                  
                  const SizedBox(width: 8),
                  Material(
                    color: Cx.isDark(context)
                        ? darkPanelElevated
                        : const Color(0xFFF1F3F7),
                    borderRadius: Cx.brMd,
                    child: InkWell(
                      onTap: _filters,
                      borderRadius: Cx.brMd,
                      child: Container(
                        width: 48,
                        height: 48,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          borderRadius: Cx.brMd,
                          border: Border.all(
                            color: Cx.isDark(context)
                                ? darkEdge
                                : const Color(0xFFE6E9EF),
                          ),
                        ),
                        child: Icon(
                          Icons.tune_rounded,
                          color: Cx.isDark(context)
                              ? darkMuted
                              : const Color(0xFF5B6574),
                          size: 22,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final state in _filter_states)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: FilterChip(
                          label: Text(
                            state == 'All'
                                ? 'All'
                                : order_state_label(state),
                          ),
                          selected: _state == state,
                          showCheckmark: false,
                          selectedColor: const Color(0xFF4A6FA5).withValues(
                            alpha: Cx.isDark(context) ? .28 : .14,
                          ),
                          backgroundColor: Cx.isDark(context)
                              ? darkPanelElevated
                              : Colors.white,
                          labelStyle: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 12,
                            color: _state == state
                                ? (Cx.isDark(context)
                                    ? const Color(0xFF9BB7E8)
                                    : const Color(0xFF2F4F7A))
                                : Cx.textMuted(context),
                          ),
                          side: BorderSide(
                            color: _state == state
                                ? const Color(0xFF4A6FA5).withValues(alpha: .45)
                                : (Cx.isDark(context)
                                    ? darkEdge
                                    : const Color(0xFFE6E9EF)),
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                          ),
                          onSelected: (_) => _select_state(state),
                        ),
                      ),
                  ],
                ),
              ),
              if (_loading) ...[
                const SizedBox(height: 8),
                const LinearProgressIndicator(
                  color: brandRed,
                  minHeight: 2,
                ),
              ],
              const SizedBox(height: 13),
              if (orders.isEmpty)
                const OrderEmpty()
              else
                for (final order in orders)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: _OrderCard(
                      order: order,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => OrderDetailScreen(
                            store: widget.store,
                            order: order,
                          ),
                        ),
                      ),
                    ),
                  ),
            ],
          ),
        );
      },
    ),
  );

  Future<void> _filters() async {
    // Prefer live active partners for the retailer filter (web partner_id query).
    List<Partner> retailers = widget.store.partners
        .where((partner) => partner.type == 'Retailer')
        .toList();
    try {
      final live = await widget.store.search_order_retailers();
      if (live.isNotEmpty) retailers = live;
    } catch (_) {
      // Fall back to cached partners.
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) => StatefulBuilder(
        builder: (context, setSheetState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 4, 22, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Filter orders',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                CxSelectField<String?>(
                  label: 'Retailer',
                  value: _partner_id,
                  items: [
                    const CxSelectOption(
                      value: null,
                      label: 'All retailers',
                      icon: Icons.storefront_outlined,
                    ),
                    ...retailers.map(
                      (partner) => CxSelectOption(
                        value: partner.id,
                        label: partner.name,
                        icon: Icons.store_outlined,
                      ),
                    ),
                  ],
                  onChanged: (value) =>
                      setSheetState(() => _partner_id = value),
                ),
                const SizedBox(height: 12),
                CxSelectField<String?>(
                  label: 'Source',
                  value: _source,
                  items: const [
                    CxSelectOption(
                      value: null,
                      label: 'All sources',
                      icon: Icons.filter_alt_outlined,
                    ),
                    CxSelectOption(
                      value: 'Sales Portal',
                      label: 'Sales Portal',
                      icon: Icons.desktop_windows_outlined,
                    ),
                    CxSelectOption(
                      value: 'Partner Portal',
                      label: 'Partner Portal',
                      icon: Icons.handshake_outlined,
                    ),
                  ],
                  onChanged: (value) => setSheetState(() => _source = value),
                ),
                const SizedBox(height: 12),
                CxSelectField<_DatePreset>(
                  label: 'Date',
                  value: _date_preset,
                  items: [
                    for (final preset in _DatePreset.values)
                      CxSelectOption(
                        value: preset,
                        label: _date_preset_label(preset),
                        icon: Icons.calendar_today_outlined,
                      ),
                  ],
                  onChanged: (value) async {
                    if (value == null) return;
                    if (value == _DatePreset.custom) {
                      final picked = await showDateRangePicker(
                        context: context,
                        firstDate: DateTime(2020),
                        lastDate: DateTime.now().add(const Duration(days: 1)),
                        initialDateRange: _custom_range ??
                            DateTimeRange(
                              start: DateTime.now().subtract(
                                const Duration(days: 7),
                              ),
                              end: DateTime.now(),
                            ),
                      );
                      if (picked != null) {
                        setSheetState(() {
                          _date_preset = _DatePreset.custom;
                          _custom_range = picked;
                        });
                      }
                      return;
                    }
                    setSheetState(() {
                      _date_preset = value;
                      if (value != _DatePreset.custom) {
                        _custom_range = null;
                      }
                    });
                  },
                ),
                if (_date_preset == _DatePreset.custom &&
                    _custom_range != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    '${shortDate(_custom_range!.start)} → ${shortDate(_custom_range!.end)}',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                Row(
                  children: [
                    TextButton(
                      onPressed: () => setSheetState(() {
                        _partner_id = null;
                        _source = null;
                        _date_preset = _DatePreset.all;
                        _custom_range = null;
                      }),
                      child: const Text('Clear'),
                    ),
                    const Spacer(),
                    FilledButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Apply filters'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (!mounted) return;
    setState(() {});
    await _reload();
  }

  Future<void> _createOrder() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => CreateOrderScreen(store: widget.store)),
    );
    if (!mounted) return;
    await _reload(with_stats: true);
  }
}

class _StateCount extends StatelessWidget {
  const _StateCount({
    required this.stateKey,
    required this.label,
    required this.count,
    required this.onTap,
    this.selected = false,
  });

  final String stateKey;
  final String label;
  final int count;
  final VoidCallback onTap;
  final bool selected;

  /// Per-state accents aligned with web Orders `STAT_CARDS` tones.
  static Color _accentFor(String state) {
    switch (state.toUpperCase()) {
      case 'SENT_TO_FACTORY':
        return const Color(0xFF0EA5E9); // sky
      case 'IN_PROGRESS':
        return const Color(0xFF3B82F6); // blue
      case 'COMPLETED':
        return const Color(0xFF10B981); // emerald
      case 'ON_HOLD':
        return const Color(0xFFF59E0B); // amber
      case 'DISPATCHED':
        return const Color(0xFF6366F1); // indigo
      case 'DELIVERED':
        return const Color(0xFF22C55E); // green
      case 'CLOSED':
        return const Color(0xFF64748B); // slate
      default:
        return const Color(0xFF4A6FA5);
    }
  }

  static Color _softFor(Color accent, bool dark) =>
      Color.lerp(accent, dark ? Colors.white : Colors.black, dark ? .28 : .18)!;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final accent = _accentFor(stateKey);
    final soft = _softFor(accent, dark);
    final deep = Color.lerp(accent, Colors.black, .22)!;

    final countColor = selected
        ? (dark ? soft : deep)
        : Color.lerp(accent, Cx.text(context), dark ? .15 : .35)!;
    final labelColor = selected
        ? (dark ? soft : accent)
        : Color.lerp(accent, Cx.textMuted(context), dark ? .25 : .4)!;

    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: SizedBox(
        width: 104,
        child: OrderCardShell(
          accent: accent,
          padding: 0,
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 11),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '$count',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 20,
                          height: 1.1,
                          letterSpacing: -0.3,
                          color: countColor,
                        ),
                      ),
                    ),
                    Container(
                      width: selected ? 7 : 6,
                      height: selected ? 7 : 6,
                      decoration: BoxDecoration(
                        color: selected
                            ? accent
                            : accent.withValues(alpha: dark ? .55 : .4),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: labelColor,
                    fontSize: 11,
                    height: 1.2,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    letterSpacing: 0.1,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
       
class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});
  final SalesOrder order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => OrderSurfaceCard(
        padding: 13,
        accent: const Color(0xFF4A6FA5),
        onTap: onTap,
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    order.id,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontFamily: 'monospace',
                    ),
                  ),
                ),
                StatusPill(order.state),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Icon(Icons.storefront_outlined, size: 17, color: Cx.textMuted(context)),
                const SizedBox(width: 7),
                Expanded(
                  child: Text(
                    order.partnerName,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
                Text(
                  money(order.total),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 7),
            Row(
              children: [
                Text(
                  '${shortDate(order.date)} · ${order.date.hour.toString().padLeft(2, '0')}:${order.date.minute.toString().padLeft(2, '0')}',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                ),
                const SizedBox(width: 8),
                Text(
                  '· ${order.source}',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                ),
                const Spacer(),
                Text(
                  order.lines.isEmpty
                      ? order.order_type_label
                      : '${order.lines.length} line${order.lines.length == 1 ? '' : 's'}',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                ),
              ],
            ),
          ],
        ),
      );
}
