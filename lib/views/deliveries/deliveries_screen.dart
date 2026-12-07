import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../constants/delivery_workflow.dart';
import '../../models/api_response.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';

class DeliveriesScreen extends StatefulWidget {
  const DeliveriesScreen({super.key, required this.store});

  final SalesStore store;

  @override
  State<DeliveriesScreen> createState() => _DeliveriesScreenState();
}

class _DeliveriesScreenState extends State<DeliveriesScreen> {
  final _search = TextEditingController();
  Timer? _search_debounce;
  String _filter_state = '';
  bool _loading = false;
  String? _error;
  List<Map<String, dynamic>> _items = const [];
  Map<String, dynamic> _stats = const {};
  int _reload_token = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _reload());
  }

  @override
  void dispose() {
    _search_debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> _reload() async {
    final token = ++_reload_token;
    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final result = await widget.store.api.fetch_dispatches(
        search: _search.text.trim(),
        state: _filter_state.isEmpty ? null : _filter_state,
      );
      Map<String, dynamic> stats = result.stats;
      if (stats.isEmpty) {
        try {
          stats = await widget.store.api.fetch_dispatch_stats();
        } catch (_) {}
      }
      if (!mounted || token != _reload_token) return;
      setState(() {
        _items = result.items;
        _stats = stats;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted || token != _reload_token) return;
      setState(() {
        _loading = false;
        _error = e.message;
      });
    } catch (e) {
      if (!mounted || token != _reload_token) return;
      setState(() {
        _loading = false;
        _error = '$e';
      });
    }
  }

  void _on_search_changed(String _) {
    _search_debounce?.cancel();
    _search_debounce = Timer(const Duration(milliseconds: 320), _reload);
  }

  int _stat_count(String bucket) {
    final byBucket = _stats['by_bucket'];
    if (byBucket is Map && bucket.isNotEmpty) {
      final row = byBucket[bucket];
      if (row is Map && row['count'] != null) {
        return (row['count'] as num?)?.toInt() ?? 0;
      }
      if (row is num) return row.toInt();
    }
    if (bucket.isEmpty) {
      return (_stats['total_count'] as num?)?.toInt() ?? _items.length;
    }
    const buckets = <String, List<String>>{
      'PENDING': ['PENDING', 'PICKING'],
      'PACKED': ['PACKED'],
      'IN_TRANSIT': ['GATE_PASSED', 'IN_TRANSIT'],
      'DELIVERED': ['DELIVERED', 'PARTIALLY_DELIVERED'],
    };
    final states = buckets[bucket] ?? [bucket];
    final byState = _stats['by_state'];
    if (byState is! Map) return 0;
    var sum = 0;
    for (final state in states) {
      final row = byState[state];
      if (row is Map) {
        sum += (row['count'] as num?)?.toInt() ?? 0;
      } else if (row is num) {
        sum += row.toInt();
      }
    }
    return sum;
  }

  Future<void> _open_detail(Map<String, dynamic> item) async {
    final id = '${item['_id'] ?? item['id'] ?? item['dispatch_id'] ?? ''}'.trim();
    if (id.isEmpty) {
      CxToast.error(
        context,
        title: 'Missing delivery',
        message: 'This delivery has no id.',
      );
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _DeliveryDetailScreen(
          store: widget.store,
          deliveryId: id,
          preview: item,
        ),
      ),
    );
    if (mounted) await _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: const CxAppBar(
        title: 'Deliveries',
        subtitle: 'Track dispatch and fulfillment',
      ),
      body: SoftPageBackground(
        child: RefreshIndicator(
          color: brandRed,
          onRefresh: _reload,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
            children: [
              SizedBox(
                height: 78,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    _StatChip(
                      label: 'All',
                      count: _stat_count(''),
                      selected: _filter_state.isEmpty,
                      onTap: () {
                        if (_filter_state.isEmpty) return;
                        setState(() => _filter_state = '');
                        _reload();
                      },
                    ),
                    _StatChip(
                      label: 'Pending',
                      count: _stat_count('PENDING'),
                      selected: _filter_state == 'PENDING,PICKING',
                      onTap: () {
                        setState(() => _filter_state = 'PENDING,PICKING');
                        _reload();
                      },
                    ),
                    _StatChip(
                      label: 'Ready',
                      count: _stat_count('PACKED'),
                      selected: _filter_state == 'PACKED',
                      onTap: () {
                        setState(() => _filter_state = 'PACKED');
                        _reload();
                      },
                    ),
                    _StatChip(
                      label: 'Dispatched',
                      count: _stat_count('IN_TRANSIT'),
                      selected: _filter_state == 'GATE_PASSED,IN_TRANSIT',
                      onTap: () {
                        setState(
                          () => _filter_state = 'GATE_PASSED,IN_TRANSIT',
                        );
                        _reload();
                      },
                    ),
                    _StatChip(
                      label: 'Completed',
                      count: _stat_count('DELIVERED'),
                      selected:
                          _filter_state == 'DELIVERED,PARTIALLY_DELIVERED',
                      onTap: () {
                        setState(
                          () =>
                              _filter_state = 'DELIVERED,PARTIALLY_DELIVERED',
                        );
                        _reload();
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _search,
                onChanged: _on_search_changed,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: Cx.text(context),
                ),
                decoration: Cx.fieldDecoration(
                  context,
                  hint: 'Search delivery, order, or partner',
                ).copyWith(
                  prefixIcon: Icon(
                    Icons.search_rounded,
                    color: Cx.textMuted(context),
                    size: 20,
                  ),
                ),
              ),
              if (_loading) ...[
                const SizedBox(height: 10),
                const LinearProgressIndicator(color: brandRed, minHeight: 2),
              ],
              if (_error != null) ...[
                const SizedBox(height: 12),
                OrderSurfaceCard(
                  accent: brandRed,
                  child: Text(
                    _error!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ),
              ],
              const SizedBox(height: 14),
              if (!_loading && _items.isEmpty)
                OrderSurfaceCard(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 18),
                    child: Column(
                      children: [
                        Icon(
                          Icons.local_shipping_outlined,
                          size: 36,
                          color: Cx.textMuted(context),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          'No deliveries yet',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: Cx.text(context),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Start a delivery from a completed order with an approved invoice.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 12,
                            color: Cx.textMuted(context),
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              else
                for (final item in _items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: _DeliveryCard(
                      item: item,
                      onTap: () => _open_detail(item),
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatChip extends StatelessWidget {
  const _StatChip({
    required this.label,
    required this.count,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: Material(
        color: selected
            ? (dark
                ? brandRed.withValues(alpha: .22)
                : brandRed.withValues(alpha: .10))
            : (dark ? darkPanelElevated : Colors.white),
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Container(
            constraints: const BoxConstraints(minWidth: 88),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: selected
                    ? brandRed.withValues(alpha: .45)
                    : (dark ? darkEdge : const Color(0xFFE6E9EF)),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$count',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                    color: selected ? brandRed : Cx.text(context),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: Cx.textMuted(context),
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

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({required this.item, required this.onTap});

  final Map<String, dynamic> item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final number =
        '${item['dispatch_number'] ?? item['delivery_number'] ?? item['number'] ?? 'Delivery'}';
    final order =
        '${item['order_number'] ?? item['po_number'] ?? item['order_id'] ?? '—'}';
    final partner =
        '${item['partner_name'] ?? item['retailer_name'] ?? item['customer_name'] ?? 'Partner'}';
    final state = '${item['state'] ?? item['status'] ?? ''}';
    final city = '${item['destination_city'] ?? item['city'] ?? ''}'.trim();

    return OrderSurfaceCard(
      onTap: onTap,
      padding: 14,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  number,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  partner,
                  style: TextStyle(
                    fontSize: 12,
                    color: Cx.textMuted(context),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  [
                    'Order $order',
                    if (city.isNotEmpty) city,
                  ].join(' · '),
                  style: TextStyle(
                    fontSize: 11,
                    color: Cx.textMuted(context),
                  ),
                ),
              ],
            ),
          ),
          StatusPill(delivery_state_label(state)),
        ],
      ),
    );
  }
}

class _DeliveryDetailScreen extends StatefulWidget {
  const _DeliveryDetailScreen({
    required this.store,
    required this.deliveryId,
    required this.preview,
  });

  final SalesStore store;
  final String deliveryId;
  final Map<String, dynamic> preview;

  @override
  State<_DeliveryDetailScreen> createState() => _DeliveryDetailScreenState();
}

class _DeliveryDetailScreenState extends State<_DeliveryDetailScreen> {
  Map<String, dynamic> _detail = const {};
  bool _loading = true;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _detail = Map<String, dynamic>.from(widget.preview);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final detail = await widget.store.api.fetch_dispatch(widget.deliveryId);
      if (!mounted) return;
      setState(() {
        _detail = detail.isEmpty ? _detail : detail;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.message;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '$e';
      });
    }
  }

  Future<void> _transition(String newState, String label) async {
    if (_busy) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(label),
        content: Text('Update this delivery to “${delivery_state_label(newState)}”?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await widget.store.api.transition_dispatch(
        id: widget.deliveryId,
        new_state: newState,
      );
      if (!mounted) return;
      await _load();
      if (!mounted) return;
      CxToast.success(
        context,
        title: 'Delivery updated',
        message: 'Marked as ${delivery_state_label(newState)}.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Update failed', message: e.message);
    } catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Update failed', message: '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _value(List<String> keys, {String fallback = '—'}) {
    for (final key in keys) {
      final value = '${_detail[key] ?? ''}'.trim();
      if (value.isNotEmpty) return value;
    }
    return fallback;
  }

  @override
  Widget build(BuildContext context) {
    final state = _value(['state', 'status'], fallback: '');
    final actions = delivery_actions_for(state);
    final number = _value([
      'dispatch_number',
      'delivery_number',
      'number',
    ], fallback: 'Delivery');

    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: CxAppBar(
        title: number,
        subtitle: 'Delivery detail',
      ),
      body: SoftPageBackground(
        child: RefreshIndicator(
          color: brandRed,
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            children: [
              if (_loading)
                const LinearProgressIndicator(color: brandRed, minHeight: 2),
              if (_error != null) ...[
                const SizedBox(height: 10),
                OrderSurfaceCard(
                  accent: brandRed,
                  child: Text(
                    _error!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ),
              ],
              const SizedBox(height: 12),
              OrderSurfaceCard(
                padding: 14,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            number,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 16,
                            ),
                          ),
                        ),
                        StatusPill(delivery_state_label(state)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    _DetailRow(
                      label: 'Partner',
                      value: _value([
                        'partner_name',
                        'retailer_name',
                        'customer_name',
                      ]),
                    ),
                    _DetailRow(
                      label: 'Order',
                      value: _value([
                        'order_number',
                        'po_number',
                        'order_id',
                      ]),
                    ),
                    _DetailRow(
                      label: 'Logistics',
                      value: _value([
                        'logistics_type',
                        'logistics_provider',
                      ]),
                    ),
                    _DetailRow(
                      label: 'Driver / courier',
                      value: _value([
                        'driver_name',
                        'courier_name',
                      ]),
                    ),
                    _DetailRow(
                      label: 'Phone',
                      value: _value([
                        'driver_phone',
                        'courier_phone',
                      ]),
                    ),
                    _DetailRow(
                      label: 'Vehicle',
                      value: _value(['vehicle_number']),
                    ),
                    _DetailRow(
                      label: 'Destination',
                      value: [
                        _value(['destination_address', 'address'], fallback: ''),
                        _value(['destination_city', 'city'], fallback: ''),
                      ].where((e) => e.isNotEmpty).join(', ').ifEmpty('—'),
                    ),
                    if ('${_detail['notes'] ?? ''}'.trim().isNotEmpty)
                      _DetailRow(
                        label: 'Notes',
                        value: '${_detail['notes']}'.trim(),
                      ),
                  ],
                ),
              ),
              if (actions.isNotEmpty) ...[
                const SizedBox(height: 18),
                const SectionHeading('Actions'),
                const SizedBox(height: 8),
                for (final action in actions) ...[
                  PrimaryButton(
                    label: _busy ? 'Updating…' : action.label,
                    icon: Icons.local_shipping_outlined,
                    enabled: !_busy,
                    onPressed: () => _transition(action.state, action.label),
                  ),
                  const SizedBox(height: 8),
                ],
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: TextStyle(
                fontSize: 12,
                color: Cx.textMuted(context),
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Cx.text(context),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

extension on String {
  String ifEmpty(String fallback) => trim().isEmpty ? fallback : this;
}
