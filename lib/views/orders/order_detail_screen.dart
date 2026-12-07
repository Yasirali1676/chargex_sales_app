import 'package:material_ui/material_ui.dart';

import '../../constants/order_workflow.dart';
import '../../models/api_response.dart';
import '../../models/order_line.dart';
import '../../models/sales_order.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'order_shared_widgets.dart';

class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({
    super.key,
    required this.store,
    required this.order,
  });
  final SalesStore store;
  final SalesOrder order;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  late SalesOrder _order;
  bool _busy = false;
  bool _loading_detail = false;
  String? _detail_error;

  String? _expanded_wo_key;
  bool _batches_loading = false;
  String? _batches_error;
  List<FactoryWorkUnit> _batch_units = const [];

  /// Progress dropdown: `'all'` or a battery `unit_key`.
  String _battery_view = 'all';
  static const _viewAll = 'all';

  /// Live invoice status from `fetch_invoice` (order payload can lag).
  String? _fetched_invoice_status;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    WidgetsBinding.instance.addPostFrameCallback((_) => _load_detail());
  }

  bool get _show_factory_section =>
      shows_factory_progress(_order.api_state) ||
      _order.factory_work_orders.isNotEmpty;

  bool get _has_invoice {
    if (_order.invoice_number != null && _order.invoice_number!.isNotEmpty) {
      return true;
    }
    final invoice_id = '${_order.raw['invoice_id'] ?? ''}'.trim();
    return invoice_id.isNotEmpty;
  }

  String? get _invoice_ref {
    final id = '${_order.raw['invoice_id'] ?? ''}'.trim();
    if (id.isNotEmpty) return id;
    return _order.invoice_number;
  }

  bool get _can_create_invoice {
    final state = _order.api_state;
    if (state != 'COMPLETED' && state != 'DELIVERED') return false;
    if (_order.raw['can_create_invoice'] == true) return true;
    if (_order.raw['can_create_invoice'] == false) return false;
    final remaining = _order.payment_remaining_to_invoice_pkr;
    if (remaining != null) return remaining > 0;
    return !_has_invoice;
  }

  bool get _show_invoice_actions => _can_create_invoice || _has_invoice;

  String get _payment_type_label {
    final raw = '${_order.raw['payment_type'] ?? _order.raw['payment_mode'] ?? ''}';
    return order_payment_type_label(raw);
  }

  bool get _invoice_approved_or_paid {
    if (_order.raw['has_paid_invoice'] == true) return true;
    final status = (_fetched_invoice_status ?? _order.invoice_status ?? '')
        .trim()
        .toUpperCase();
    return status == 'PAID' || status == 'APPROVED';
  }

  bool get _can_start_delivery {
    if (_order.api_state != 'COMPLETED') return false;
    final delivery_id = '${_order.raw['delivery_id'] ?? ''}'.trim();
    if (delivery_id.isNotEmpty) return false;
    return _invoice_approved_or_paid;
  }

  Future<void> _load_detail() async {
    final id = _order.transition_id;
    if (id.isEmpty) {
      setState(() => _detail_error = 'Missing order id — cannot load detail.');
      return;
    }
    setState(() {
      _loading_detail = true;
      _detail_error = null;
    });
    try {
      final detail = await widget.store.fetch_order_detail(id);
      if (!mounted) return;
      setState(() {
        _order = detail;
        _detail_error = null;
        if (detail.factory_work_orders.isNotEmpty) {
          _expanded_wo_key = detail.factory_work_orders.first.expansion_key;
        }
      });
      await _refresh_invoice_status();
      if (_expanded_wo_key != null) {
        await _load_batches_for_expanded();
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _detail_error = error is ApiException
            ? error.message
            : 'Could not refresh order detail.';
      });
    } finally {
      if (mounted) setState(() => _loading_detail = false);
    }
  }

  Future<void> _refresh_invoice_status() async {
    final ref = _invoice_ref;
    if (ref == null || ref.isEmpty) {
      if (_fetched_invoice_status != null && mounted) {
        setState(() => _fetched_invoice_status = null);
      }
      return;
    }
    try {
      final invoice = await widget.store.api.fetch_invoice(ref);
      if (!mounted) return;
      final status =
          '${invoice['status'] ?? invoice['state'] ?? ''}'.trim().toUpperCase();
      final paid = invoice['amount_paid_pkr'] ??
          invoice['paid_pkr'] ??
          invoice['amount_paid'];
      final paidNum = paid is num
          ? paid.toDouble()
          : double.tryParse('$paid') ?? 0;
      setState(() {
        _fetched_invoice_status = status.isNotEmpty
            ? status
            : (paidNum > 0 ? 'PAID' : _fetched_invoice_status);
      });
    } catch (_) {
      // Keep order-level invoice_status if live fetch fails.
    }
  }

  FactoryWorkOrder? get _expanded_wo {
    final key = _expanded_wo_key;
    if (key == null) return null;
    for (final wo in _order.factory_work_orders) {
      if (wo.expansion_key == key) return wo;
    }
    return null;
  }

  Future<void> _toggle_wo(FactoryWorkOrder wo) async {
    final key = wo.expansion_key;
    if (_expanded_wo_key == key) {
      setState(() {
        _expanded_wo_key = null;
        _batch_units = const [];
        _batches_error = null;
        _batches_loading = false;
      });
      return;
    }
    setState(() {
      _expanded_wo_key = key;
      _batch_units = const [];
      _batches_error = null;
    });
    await _load_batches_for_expanded();
  }

  Future<void> _load_batches_for_expanded() async {
    final wo = _expanded_wo;
    final wo_id = wo?.work_order_id.trim() ?? '';
    if (wo == null || wo_id.isEmpty) {
      setState(() {
        _batch_units = const [];
        _batches_loading = false;
        _batches_error = null;
      });
      return;
    }
    final token = wo_id;
    setState(() {
      _batches_loading = true;
      _batches_error = null;
    });
    try {
      final data = await widget.store.fetch_work_order_batches(wo_id);
      if (!mounted || _expanded_wo?.work_order_id != token) return;
      final items = ((data['items'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      setState(() {
        _batch_units = _map_mes_batches_to_units(items);
        _batches_loading = false;
      });
    } catch (error) {
      if (!mounted || _expanded_wo?.work_order_id != token) return;
      setState(() {
        _batches_loading = false;
        _batches_error = error is ApiException
            ? error.message
            : 'Could not load batches from Factory Pulse.';
        _batch_units = const [];
      });
    }
  }

  List<FactoryWorkUnit> _progress_units_for(FactoryWorkOrder wo) {
    final open = _expanded_wo_key == wo.expansion_key;
    if (open && wo.work_order_id.isNotEmpty && _batch_units.isNotEmpty) {
      return _batch_units;
    }
    if (open && wo.work_order_id.isNotEmpty && !_batches_loading) {
      // Live batches empty — still use stored units for progress denominator.
      return _resolve_wo_units(wo);
    }
    return _resolve_wo_units(wo);
  }

  @override
  Widget build(BuildContext context) {
    final can_cancel = can_cancel_draft(_order.api_state);
    final dark = Cx.isDark(context);
    final divider = dark ? darkEdge : const Color(0xFFE8EAEF);

    return Scaffold(
      backgroundColor: Cx.page(context),
      appBar: CxAppBar(
        title: 'Order ${_order.id}',
        subtitle: 'Purchase order detail',
      ),
      body: SoftPageBackground(
        child: RefreshIndicator(
          color: brandRed,
          onRefresh: _load_detail,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            children: [
              if (_loading_detail) ...[
                const LinearProgressIndicator(color: brandRed, minHeight: 2),
                const SizedBox(height: 12),
              ],
              if (_detail_error != null) ...[
                OrderSurfaceCard(
                  accent: brandRed,
                  child: Text(
                    _detail_error!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              _metaCard(context, divider),
              const SizedBox(height: 18),
              _lineItemsSection(context, divider),
              if (_show_factory_section) ...[
                const SizedBox(height: 18),
                _factorySection(context, divider),
              ],
              if (_order.notes.isNotEmpty) ...[
                const SizedBox(height: 18),
                OrderSurfaceCard(
                  padding: 14,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Notes',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _order.notes,
                        style: TextStyle(color: Cx.textMuted(context)),
                      ),
                    ],
                  ),
                ),
              ],
              if (_show_invoice_actions) ...[
                const SizedBox(height: 18),
                const SectionHeading('Invoice'),
                const SizedBox(height: 8),
                if (_can_create_invoice)
                  PrimaryButton(
                    label: _busy ? 'Creating invoice…' : 'Create invoice',
                    icon: Icons.receipt_long_outlined,
                    enabled: !_busy,
                    onPressed: _create_invoice,
                  ),
                if (_can_create_invoice && _has_invoice)
                  const SizedBox(height: 8),
                if (_has_invoice)
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _view_invoice,
                    icon: const Icon(Icons.open_in_new_rounded),
                    label: const Text('View invoice'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                    ),
                  ),
                if (_has_invoice && _can_start_delivery) ...[
                  const SizedBox(height: 8),
                  PrimaryButton(
                    label: _busy ? 'Starting…' : 'Start Delivery',
                    icon: Icons.local_shipping_outlined,
                    enabled: !_busy,
                    onPressed: _start_delivery,
                  ),
                ],
              ],
              if (_can_start_delivery && !_has_invoice) ...[
                const SizedBox(height: 18),
                const SectionHeading('Delivery'),
                const SizedBox(height: 8),
                PrimaryButton(
                  label: _busy ? 'Starting…' : 'Start Delivery',
                  icon: Icons.local_shipping_outlined,
                  enabled: !_busy,
                  onPressed: _start_delivery,
                ),
              ],
              if (can_cancel) ...[
                const SizedBox(height: 18),
                const SectionHeading('Actions'),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _confirm_cancel,
                  icon: const Icon(Icons.close_rounded),
                  label: _busy
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Cancel draft'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: brandRed,
                    minimumSize: const Size.fromHeight(48),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _metaCard(BuildContext context, Color divider) {
    final invoice_label = () {
      final status = _order.invoice_status;
      final number = _order.invoice_number;
      if (status == null && number == null) return '—';
      if (number != null && status != null) return '$status · $number';
      return status ?? number ?? '—';
    }();

    return OrderSurfaceCard(
      padding: 14,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 16,
            runSpacing: 14,
            children: [
              _metaCell(
                context,
                label: 'Partner',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _order.partnerName.isEmpty ? '—' : _order.partnerName,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: Cx.text(context),
                        fontSize: 13,
                      ),
                    ),
                    if (_order.partner_type_label.isNotEmpty)
                      Text(
                        _order.partner_type_label,
                        style: TextStyle(
                          color: Cx.textMuted(context),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                ),
              ),
              _metaCell(
                context,
                label: 'Source',
                child: OrderSourceBadge(_order.source),
              ),
              _metaCell(
                context,
                label: 'Type',
                child: Text(
                  _order.order_type_label,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: Cx.text(context),
                    fontSize: 13,
                  ),
                ),
              ),
              _metaCell(
                context,
                label: 'State',
                child: OrderStateBadge(_order.state),
              ),
              _metaCell(
                context,
                label: 'Payment type',
                child: Text(
                  _payment_type_label,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: Cx.text(context),
                    fontSize: 13,
                  ),
                ),
              ),
              _metaCell(
                context,
                label: 'Invoice / payment',
                child: Text(
                  invoice_label,
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              _metaCell(
                context,
                label: 'Total',
                child: Text(
                  money(_order.total),
                  style: const TextStyle(
                    color: brandRed,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Divider(height: 1, color: divider),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Created ${_format_order_when(_order.date)}',
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 11,
                  ),
                ),
              ),
              Text(
                _order.currency.isEmpty ? 'PKR' : _order.currency,
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _metaCell(
    BuildContext context, {
    required String label,
    required Widget child,
  }) {
    return SizedBox(
      width: 140,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 10,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.6,
            ),
          ),
          const SizedBox(height: 4),
          child,
        ],
      ),
    );
  }

  Widget _lineItemsSection(BuildContext context, Color divider) {
    final lines = _order.lines;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Line items',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
              ),
            ),
            Text(
              '${lines.length} line${lines.length == 1 ? '' : 's'}',
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 11,
                fontFamily: 'monospace',
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        OrderSurfaceCard(
          padding: 0,
          child: Column(
            children: [
              if (lines.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    'No line items on this order.',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 12,
                    ),
                  ),
                )
              else ...[
                for (var i = 0; i < lines.length; i++) ...[
                  if (i > 0) Divider(height: 1, color: divider),
                  _lineItemTile(context, lines[i]),
                ],
                Divider(height: 1, color: divider),
                _totalsFooter(context),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _lineItemTile(BuildContext context, OrderLine line) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(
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
                      line.display_name,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: Cx.text(context),
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      line.sku_or_variant,
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 11,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                money(line.total),
                style: const TextStyle(
                  color: brandRed,
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 14,
            runSpacing: 6,
            children: [
              _miniStat(context, 'Qty', '${line.quantity} ${line.uom}'),
              _miniStat(context, 'Price', money(line.price)),
              _miniStat(
                context,
                'Disc',
                line.discount_pct == 0 ? '—' : '${line.discount_pct}%',
              ),
            ],
          ),
        ],
      ),
    );
  }
                                                           
  Widget _miniStat(BuildContext context, String label, String value) {
    return RichText(
      text: TextSpan(
        children: [
          TextSpan(
            text: '$label ',
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontWeight: FontWeight.w600,
            ),
          ),
          TextSpan(
            text: value,
            style: TextStyle(
              color: Cx.text(context),
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
              
  Widget _totalsFooter(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Subtotal',
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 16),
              SizedBox(
                width: 110,
                child: Text(
                  money(_order.line_subtotal),
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    color: Cx.text(context),
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Order total',
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 16),
              SizedBox(
                width: 110,
                child: Text(
                  money(_order.total),
                  textAlign: TextAlign.right,
                  style: const TextStyle(
                    color: brandRed,
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
                                  
  /// All battery units across WOs (or synthesized from line qty when no WOs).
  List<FactoryWorkUnit> get _all_battery_units {
    final wos = _order.factory_work_orders;
    if (wos.isNotEmpty) {
      final units = <FactoryWorkUnit>[];
      for (final wo in wos) {
        units.addAll(_progress_units_for(wo));
      }
      if (units.isNotEmpty) return units;
    }
    final qty = _order.lines.fold<int>(0, (sum, line) => sum + line.quantity);
    final total = qty > 0 ? qty : 1;
    return List.generate(
      total,
      (i) => FactoryWorkUnit(
        unit_index: i + 1,
        unit_key: 'order-U${(i + 1).toString().padLeft(3, '0')}',
        status: 'PENDING',
      ),
    );
  }

  Widget _factorySection(BuildContext context, Color divider) {
    final wos = _order.factory_work_orders;
    final batteries = _all_battery_units;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Factory Pulse work orders',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
              ),
            ),
            Text(
              '${wos.length} WO${wos.length == 1 ? '' : 's'}',
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 11,
                fontFamily: 'monospace',
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          'Battery rows load live from Factory Pulse using the stored work order id (Partner Portal JWT → MES S2S batches). Order state stays separate.',
          style: TextStyle(
            color: Cx.textMuted(context),
            fontSize: 11,
            height: 1.35,
            fontStyle: FontStyle.italic,
          ),
        ),
        const SizedBox(height: 12),
        // Screenshot graph + multi-battery dropdown (All / Battery #N).
        FactoryPulseCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'ORDER PRODUCTION PROGRESS',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 0.6,
                      ),
                    ),
                  ),
                  _multiBatteryDropdown(context, batteries),
                ],
              ),
              const SizedBox(height: 12),
              _progressForBatteryView(context, batteries),
            ],
          ),
        ),
        const SizedBox(height: 10),
        if (wos.isEmpty)
          FactoryPulseCard(
            child: Text(
              'No Factory Pulse work orders are attached to this purchase order yet. Production progress uses ordered battery quantity until work orders are linked.',
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 12,
                height: 1.35,
              ),
            ),
          )
        else
          for (final wo in wos) ...[
            _woAccordion(context, wo, divider),
            const SizedBox(height: 10),
          ],
      ],
    );
  }

  /// Dropdown: All batteries | Battery #1 | Battery #2 | …
  Widget _multiBatteryDropdown(
    BuildContext context,
    List<FactoryWorkUnit> batteries,
  ) {
    final dark = Cx.isDark(context);
    final valid = _battery_view == _viewAll ||
        batteries.any((u) => u.unit_key == _battery_view);
    final value = valid ? _battery_view : _viewAll;

    return Container(
      height: 32,
      constraints: const BoxConstraints(minWidth: 128, maxWidth: 200),
      padding: const EdgeInsets.only(left: 10, right: 4),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: dark ? darkEdge : const Color(0xFFE5E7EB),
        ),
        color: dark ? darkPanel : const Color(0xFFF9FAFB),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value,
          isDense: true,
          isExpanded: true,
          borderRadius: BorderRadius.circular(10),
          icon: Icon(
            Icons.keyboard_arrow_down_rounded,
            size: 18,
            color: Cx.textMuted(context),
          ),
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: Cx.text(context),
          ),
          dropdownColor: dark ? darkPanelElevated : Colors.white,
          items: [
            DropdownMenuItem(
              value: _viewAll,
              child: Text(
                'All batteries (${batteries.isEmpty ? 1 : batteries.length})',
                overflow: TextOverflow.ellipsis,
              ),
            ),
            for (final unit in batteries)
              DropdownMenuItem(
                value: unit.unit_key,
                child: Text(
                  _batteryDropdownLabel(unit),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: (next) {
            if (next == null) return;
            setState(() => _battery_view = next);
          },
        ),
      ),
    );
  }

  String _batteryDropdownLabel(FactoryWorkUnit unit) {
    if (unit.serial_number != null && unit.serial_number!.isNotEmpty) {
      return 'Battery #${unit.unit_index} · ${unit.serial_number}';
    }
    return 'Battery #${unit.unit_index}';
  }

  Widget _progressForBatteryView(
    BuildContext context,
    List<FactoryWorkUnit> batteries,
  ) {
    final divider =
        Cx.isDark(context) ? darkEdge : const Color(0xFFE5E7EB);
    final showAll = _battery_view == _viewAll ||
        !batteries.any((u) => u.unit_key == _battery_view);

    // All batteries → aggregate + every battery graph listed under the dropdown.
    if (showAll || batteries.isEmpty) {
      final done = batteries.where((u) => u.is_completed).length;
      final total = batteries.isEmpty ? 1 : batteries.length;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          WoBatteryProgress(completed: done, total: total),
          if (batteries.length > 1) ...[
            const SizedBox(height: 12),
            for (var i = 0; i < batteries.length; i++) ...[
              if (i > 0) const SizedBox(height: 8),
              _batteryUnitRow(context, batteries[i], divider),
            ],
          ],
        ],
      );
    }

    // Single battery from dropdown → that unit’s graph only.
    final unit = batteries.firstWhere((u) => u.unit_key == _battery_view);
    return _batteryUnitRow(context, unit, divider);
  }

  /// Expandable WO “dropdown” matching the web screenshot accordion.
  Widget _woAccordion(
    BuildContext context,
    FactoryWorkOrder wo,
    Color divider,
  ) {
    final open = _expanded_wo_key == wo.expansion_key;
    final qty = wo.quantity_ordered < 0 ? 0 : wo.quantity_ordered;
    final progress_units = _progress_units_for(wo);
    final completed = progress_units.where((u) => u.is_completed).length;
    final in_progress = progress_units.where((u) => u.is_in_progress).length;
    final product = wo.product_name.isNotEmpty
        ? wo.product_name
        : (wo.product_code.isNotEmpty ? wo.product_code : 'Product');
    final dark = Cx.isDark(context);
    // Screenshot: whole WO card is soft grey when expanded; header always muted.
    final cardBg = dark
        ? darkPanelElevated.withValues(alpha: .9)
        : const Color(0xFFF7F7F9);

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: dark ? darkEdge : const Color(0xFFE5E7EB),
        ),
        color: cardBg,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: () => _toggle_wo(wo),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            wo.display_number,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontFamily: 'monospace',
                              color: Cx.text(context),
                              fontSize: 13,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            '$product × $qty ordered'
                            '${wo.site_name.isNotEmpty ? '  ·  ${wo.site_name}' : ''}'
                            '${in_progress > 0 ? '  ·  $in_progress in progress' : ''}'
                            '${open && _batches_loading ? '  ·  Loading S2S batches…' : ''}',
                            style: TextStyle(
                              color: Cx.textMuted(context),
                              fontSize: 11,
                            ),
                          ),
                          if (qty > 0) ...[
                            const SizedBox(height: 10),
                            // Compact graph: short bar under label (screenshot).
                            WoBatteryProgress(
                              completed: completed,
                              total: qty,
                              compact: true,
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 6),
                    Icon(
                      open
                          ? Icons.keyboard_arrow_up_rounded
                          : Icons.keyboard_arrow_down_rounded,
                      color: Cx.textMuted(context),
                      size: 22,
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (open) ...[
            Divider(
              height: 1,
              color: dark ? darkEdge : const Color(0xFFE5E7EB),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: _woMeta(
                          context,
                          'WO ID',
                          wo.work_order_id.isEmpty ? '—' : wo.work_order_id,
                          mono: true,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _woMeta(
                          context,
                          'Due',
                          wo.due_date.isEmpty ? '—' : wo.due_date,
                        ),
                      ),
                    ],
                  ),
                  if (qty > 0) ...[
                    const SizedBox(height: 12),
                    // Nested full-width graph card (screenshot expanded).
                    FactoryPulseCard(
                      padding: 12,
                      child: WoBatteryProgress(
                        completed: completed,
                        total: qty,
                      ),
                    ),
                  ],
                  if (progress_units.length > 1) ...[
                    const SizedBox(height: 12),
                    for (var i = 0; i < progress_units.length; i++) ...[
                      if (i > 0) const SizedBox(height: 8),
                      _batteryUnitRow(context, progress_units[i], divider),
                    ],
                  ],
                  const SizedBox(height: 12),
                  if (wo.work_order_id.isEmpty)
                    Text(
                      'Missing Factory Pulse work order id on this PO — cannot load batches.',
                      style: TextStyle(color: Cx.orange, fontSize: 12),
                    )
                  else if (_batches_loading)
                    Text(
                      'Loading batteries from Factory Pulse…',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 12,
                      ),
                    )
                  else if (_batches_error != null)
                    Text(
                      'Could not load batches from Factory Pulse: $_batches_error',
                      style: TextStyle(color: Cx.orange, fontSize: 12),
                    )
                  else if (_batch_units.isEmpty)
                    Text(
                      'No batches returned yet for this work order from Factory Pulse.',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 12,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _batteryUnitRow(
    BuildContext context,
    FactoryWorkUnit unit,
    Color divider,
  ) {
    final completed = unit.is_completed ? 1 : 0;
    final partial = unit.is_in_progress && !unit.is_completed;
    final title = unit.serial_number != null && unit.serial_number!.isNotEmpty
        ? 'Battery #${unit.unit_index} · ${unit.serial_number}'
        : 'Battery #${unit.unit_index}';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: divider),
        color: Cx.isDark(context)
            ? darkPanelElevated.withValues(alpha: .35)
            : const Color(0xFFF8FAFC),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                    color: Cx.text(context),
                  ),
                ),
              ),
              _unitStatusPill(context, unit.status),
            ],
          ),
          const SizedBox(height: 10),
          WoBatteryProgress(
            completed: completed,
            total: 1,
            progressOverride: partial ? 0.35 : null,
            label: completed == 1 ? '1/1 batteries' : '0/1 batteries',
            trailingLabel: completed == 1 ? '100% complete' : '0% complete',
          ),
        ],
      ),
    );
  }

  Widget _woMeta(
    BuildContext context,
    String label,
    String value, {
    bool mono = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label.toUpperCase(),
          style: TextStyle(
            color: Cx.textMuted(context),
            fontSize: 10,
            fontWeight: FontWeight.w700,
            letterSpacing: 0.5,
          ),
        ),
        const SizedBox(height: 3),
        Text(
          value,
          style: TextStyle(
            color: Cx.text(context),
            fontSize: 11,
            fontFamily: mono ? 'monospace' : null,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  Widget _unitStatusPill(BuildContext context, String status) {
    final key = status.toUpperCase();
    final label = switch (key) {
      'IN_PROGRESS' => 'In progress',
      'COMPLETED' => 'Completed',
      'FAILED' => 'Failed',
      'CANCELLED' => 'Cancelled',
      'CREATED' => 'Created',
      _ => 'Pending',
    };
    final color = switch (key) {
      'COMPLETED' => Cx.green,
      'IN_PROGRESS' || 'CREATED' => Cx.blue,
      'FAILED' || 'CANCELLED' => brandRed,
      _ => const Color(0xFF64748B),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: .25)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Future<void> _start_delivery() async {
    if (_busy || !_can_start_delivery) return;
    final order_id = _order.transition_id;
    if (order_id.isEmpty) {
      CxToast.error(
        context,
        title: 'Missing order',
        message: 'Cannot start delivery without an order id.',
      );
      return;
    }

    final logisticsCtrl = TextEditingController(text: 'OWN_FLEET');
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController(
      text: '${_order.raw['partner_phone'] ?? ''}',
    );
    final vehicleCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    var logistics = 'OWN_FLEET';

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            final bottom = MediaQuery.viewInsetsOf(sheetContext).bottom;
            return Padding(
              padding: EdgeInsets.fromLTRB(20, 4, 20, bottom + 20),
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Start Delivery',
                      style: Theme.of(sheetContext).textTheme.titleLarge
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Creates a delivery for ${_order.id} after completed production and an approved/paid invoice.',
                      style: TextStyle(
                        color: Cx.textMuted(sheetContext),
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 14),
                    CxSelectField<String>(
                      label: 'Logistics',
                      value: logistics,
                      items: const [
                        CxSelectOption(
                          value: 'OWN_FLEET',
                          label: 'Own fleet',
                          icon: Icons.local_shipping_outlined,
                        ),
                        CxSelectOption(
                          value: 'COURIER',
                          label: 'Courier',
                          icon: Icons.delivery_dining_outlined,
                        ),
                      ],
                      onChanged: (value) {
                        if (value == null) return;
                        setSheetState(() {
                          logistics = value;
                          logisticsCtrl.text = value;
                        });
                      },
                    ),
                    const SizedBox(height: 10),
                    AppField(
                      label: logistics == 'OWN_FLEET'
                          ? 'Driver name *'
                          : 'Courier name *',
                      controller: nameCtrl,
                    ),
                    const SizedBox(height: 10),
                    AppField(
                      label: logistics == 'OWN_FLEET'
                          ? 'Driver phone *'
                          : 'Courier phone *',
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                    ),
                    if (logistics == 'OWN_FLEET') ...[
                      const SizedBox(height: 10),
                      AppField(
                        label: 'Vehicle number',
                        controller: vehicleCtrl,
                      ),
                    ],
                    const SizedBox(height: 10),
                    AppField(
                      label: 'Notes',
                      controller: notesCtrl,
                    ),
                    const SizedBox(height: 16),
                    PrimaryButton(
                      label: 'Create delivery',
                      icon: Icons.local_shipping_outlined,
                      onPressed: () {
                        if (nameCtrl.text.trim().isEmpty ||
                            phoneCtrl.text.trim().isEmpty) {
                          CxToast.error(
                            sheetContext,
                            title: 'Missing details',
                            message: 'Name and phone are required.',
                          );
                          return;
                        }
                        Navigator.pop(sheetContext, true);
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );

    final shouldSubmit = confirmed == true;
    final logisticsType = logisticsCtrl.text;
    final name = nameCtrl.text.trim();
    final phone = phoneCtrl.text.trim();
    final vehicle = vehicleCtrl.text.trim();
    final notes = notesCtrl.text.trim();
    logisticsCtrl.dispose();
    nameCtrl.dispose();
    phoneCtrl.dispose();
    vehicleCtrl.dispose();
    notesCtrl.dispose();
    if (!shouldSubmit || !mounted) return;

    setState(() => _busy = true);
    try {
      final isOwnFleet = logisticsType == 'OWN_FLEET';
      await widget.store.api.create_dispatch({
        'order_id': order_id,
        'logistics_type': logisticsType,
        'logistics_provider': isOwnFleet ? 'Own fleet' : name,
        if (isOwnFleet && vehicle.isNotEmpty) 'vehicle_number': vehicle,
        if (isOwnFleet) 'driver_name': name,
        if (isOwnFleet) 'driver_phone': phone,
        if (!isOwnFleet) 'courier_name': name,
        if (!isOwnFleet) 'courier_phone': phone,
        'delivery_poc': {
          'fullname': name,
          'phone': phone,
        },
        if (notes.isNotEmpty) 'notes': notes,
        'delivery_priority': 'NORMAL',
      });
      if (!mounted) return;
      await _load_detail();
      if (!mounted) return;
      CxToast.success(
        context,
        title: 'Delivery started',
        message: 'Delivery was created for ${_order.id}.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Delivery failed', message: e.message);
    } catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Delivery failed', message: '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _create_invoice() async {
    if (_busy || !_can_create_invoice) return;
    setState(() => _busy = true);
    try {
      await widget.store.api.create_invoice_from_completed_order(
        order_id: _order.transition_id,
      );
      if (!mounted) return;
      await _load_detail();
      if (!mounted) return;
      CxToast.success(
        context,
        title: 'Invoice created',
        message: 'Invoice was created for ${_order.id}.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Invoice failed', message: e.message);
    } catch (e) {
      if (!mounted) return;
      CxToast.error(context, title: 'Invoice failed', message: '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _view_invoice() async {
    final ref = _invoice_ref;
    if (ref == null || ref.isEmpty) {
      CxToast.error(
        context,
        title: 'No invoice',
        message: 'This order has no linked invoice id.',
      );
      return;
    }
    setState(() => _busy = true);
    Map<String, dynamic> invoice;
    try {
      invoice = await widget.store.api.fetch_invoice(ref);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      CxToast.error(context, title: 'Could not load invoice', message: e.message);
      return;
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      CxToast.error(context, title: 'Could not load invoice', message: '$e');
      return;
    }
    if (!mounted) return;
    setState(() => _busy = false);
    final number =
        '${invoice['invoice_number'] ?? invoice['number'] ?? ref}';
    final status = '${invoice['status'] ?? invoice['state'] ?? '—'}';
    final amount = invoice['grand_total_pkr'] ??
        invoice['total_pkr'] ??
        invoice['amount_pkr'];
    final paid = invoice['amount_paid_pkr'] ?? invoice['paid_pkr'];
    final remaining = invoice['outstanding_amount_pkr'] ??
        invoice['balance_due_pkr'] ??
        invoice['remaining_pkr'];
    final amountNum = _as_num_or_null(amount);
    final paidNum = _as_num_or_null(paid) ?? 0;
    final remainingNum = _as_num_or_null(remaining) ??
        (amountNum == null ? null : amountNum - paidNum);
    final orderNumber =
        '${invoice['order_number'] ?? _order.id}'.trim();
    final issuedAt = invoice['invoice_date'] ??
        invoice['issued_at'] ??
        invoice['created_at'];
    final dueAt = invoice['due_date'];
    final lines = ((invoice['lines'] as List?) ??
            (invoice['line_items'] as List?) ??
            const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final payments = ((invoice['payments'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .where((p) => '${p['status'] ?? ''}'.toUpperCase() != 'FAILED')
        .toList();

    const paidGreen = Color(0xFF1B7A4A);
    const remainingAmber = Color(0xFFB45309);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        final edge = Cx.isDark(ctx) ? darkEdge : const Color(0xFFE6E8EE);
        final muted = Cx.textMuted(ctx);
        final issuedLabel = _format_invoice_date(issuedAt);
        final dueLabel = _format_invoice_date(dueAt);
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              4,
              16,
              MediaQuery.viewInsetsOf(ctx).bottom + 20,
            ),
            child: SingleChildScrollView(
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
                              number,
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 16,
                                fontFamily: 'monospace',
                                color: Cx.text(ctx),
                                height: 1.25,
                              ),
                            ),
                            if (orderNumber.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text(
                                'Order $orderNumber',
                                style: TextStyle(
                                  color: muted,
                                  fontSize: 12,
                                  height: 1.3,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      _OrderInvoiceStatusBadge(_title_case(status)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text(
                    [
                      if (issuedLabel != null) issuedLabel,
                      if (dueLabel != null) 'Due $dueLabel',
                    ].join(' · '),
                    style: TextStyle(
                      color: muted,
                      fontSize: 12,
                      height: 1.35,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: edge),
                      color: Cx.isDark(ctx)
                          ? darkPanelElevated
                          : const Color(0xFFF8F9FB),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _OrderInvoiceMiniStat(
                            label: 'Invoice Total',
                            value: amountNum == null
                                ? '—'
                                : money(amountNum),
                          ),
                        ),
                        Expanded(
                          child: _OrderInvoiceMiniStat(
                            label: 'Paid',
                            value: money(paidNum),
                            valueColor: paidGreen,
                          ),
                        ),
                        Expanded(
                          child: _OrderInvoiceMiniStat(
                            label: 'Remaining',
                            value: remainingNum == null
                                ? '—'
                                : money(remainingNum),
                            valueColor: (remainingNum ?? 0) > 0
                                ? remainingAmber
                                : paidGreen,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'PRODUCTS ON THIS INVOICE',
                    style: TextStyle(
                      color: muted,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (lines.isEmpty)
                    Text(
                      'No product lines on this invoice.',
                      style: TextStyle(color: muted, fontSize: 12, height: 1.35),
                    )
                  else
                    Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: edge),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        children: [
                          for (var i = 0; i < lines.length; i++) ...[
                            if (i > 0) Divider(height: 1, color: edge),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${lines[i]['product_name'] ?? lines[i]['description'] ?? 'Product'}',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w600,
                                            fontSize: 12,
                                            height: 1.3,
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          '${lines[i]['sku'] ?? lines[i]['sku_code'] ?? '—'}',
                                          style: TextStyle(
                                            color: muted,
                                            fontSize: 11,
                                            fontFamily: 'monospace',
                                            height: 1.3,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Text(
                                    '× ${lines[i]['quantity'] ?? '—'}',
                                    style: TextStyle(
                                      color: muted,
                                      fontSize: 12,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Text(
                                    money(
                                      _as_num(
                                        lines[i]['line_total'] ??
                                            lines[i]['line_total_pkr'],
                                      ),
                                    ),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  const SizedBox(height: 8),
                  Text(
                    'Payments reduce the remaining balance on the invoice.',
                    style: TextStyle(color: muted, fontSize: 10, height: 1.35),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'PAYMENTS ON THIS INVOICE',
                    style: TextStyle(
                      color: muted,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (payments.isEmpty)
                    Text(
                      'No payments recorded yet for this invoice.',
                      style: TextStyle(color: muted, fontSize: 12, height: 1.35),
                    )
                  else
                    for (final payment in payments)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${payment['payment_number'] ?? payment['transaction_reference'] ?? 'Payment'}',
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 12,
                                  color: brandRed,
                                  fontWeight: FontWeight.w600,
                                  height: 1.3,
                                ),
                              ),
                            ),
                            Text(
                              money(
                                _as_num(
                                  payment['amount_pkr'] ?? payment['amount'],
                                ),
                              ),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 12,
                                color: paidGreen,
                                height: 1.3,
                              ),
                            ),
                          ],
                        ),
                      ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  double _as_num(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse('$value') ?? 0;
  }

  double? _as_num_or_null(dynamic value) {
    if (value == null) return null;
    if (value is num) return value.toDouble();
    final parsed = double.tryParse('$value');
    return parsed;
  }

  String? _format_invoice_date(dynamic value) {
    if (value == null) return null;
    final when = DateTime.tryParse('$value')?.toLocal();
    if (when == null) return null;
    return shortDate(when);
  }

  String _title_case(String value) {
    final cleaned = value.replaceAll('_', ' ').trim().toLowerCase();
    if (cleaned.isEmpty) return value;
    return cleaned
        .split(' ')
        .where((p) => p.isNotEmpty)
        .map((p) => '${p[0].toUpperCase()}${p.substring(1)}')
        .join(' ');
  }

  Future<void> _confirm_cancel() async {
    if (_busy) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel this order?'),
        content: Text(
          '${_order.id} will be marked cancelled on the sales portal. It will leave the active draft list and cannot be approved afterward.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(backgroundColor: brandRed),
            child: const Text('Cancel order'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final updated = await widget.store.cancel_draft(_order);
      if (!mounted) return;
      setState(() => _order = updated);
      CxToast.success(
        context,
        title: 'Order cancelled',
        message: '${_order.id} was cancelled.',
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      CxToast.error(
        context,
        title: 'Cancel failed',
        message: error.message,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}

List<FactoryWorkUnit> _resolve_wo_units(FactoryWorkOrder wo) {
  final qty = wo.quantity_ordered < 0 ? 0 : wo.quantity_ordered;
  if (wo.units.isNotEmpty) {
    final sorted = [...wo.units]
      ..sort((a, b) => a.unit_index.compareTo(b.unit_index));
    if (qty > 0 && sorted.length > qty) return sorted.sublist(0, qty);
    return sorted;
  }
  final ref = wo.work_order_id.isNotEmpty
      ? wo.work_order_id
      : (wo.work_order_number.isNotEmpty ? wo.work_order_number : 'wo');
  return List.generate(
    qty,
    (i) => FactoryWorkUnit(
      unit_index: i + 1,
      unit_key: '$ref-U${(i + 1).toString().padLeft(3, '0')}',
      status: 'PENDING',
    ),
  );
}

List<FactoryWorkUnit> _map_mes_batches_to_units(List<Map<String, dynamic>> batches) {
  return [
    for (var i = 0; i < batches.length; i++)
      FactoryWorkUnit(
        unit_index: i + 1,
        unit_key:
            '${batches[i]['batch_id'] ?? batches[i]['serial_number'] ?? 'batch-${i + 1}'}',
        status: '${batches[i]['status'] ?? 'PENDING'}',
        serial_number: _null_if_empty(batches[i]['serial_number']),
        batch_id: _null_if_empty(batches[i]['batch_id']),
        station_name: _null_if_empty(batches[i]['station_name']),
        progress_label: _null_if_empty(batches[i]['progress_label']),
      ),
  ];
}

class _OrderInvoiceMiniStat extends StatelessWidget {
  const _OrderInvoiceMiniStat({
    required this.label,
    required this.value,
    this.valueColor,
  });

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 10,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.5,
              height: 1.2,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 13,
              height: 1.25,
              color: valueColor ?? Cx.text(context),
            ),
          ),
        ],
      );
}

class _OrderInvoiceStatusBadge extends StatelessWidget {
  const _OrderInvoiceStatusBadge(this.label);
  final String label;

  @override
  Widget build(BuildContext context) {
    final raw = label.trim().toUpperCase();
    late final Color fg;
    late final Color bg;
    late final Color border;
    switch (raw) {
      case 'PAID':
        fg = const Color(0xFF1B7A4A);
        bg = const Color(0xFFE6F5ED);
        border = const Color(0xFFA7D7BC);
      case 'ISSUED':
      case 'SENT':
        fg = const Color(0xFF1D4ED8);
        bg = const Color(0xFFE8F0FE);
        border = const Color(0xFFB6CFFF);
      case 'OVERDUE':
      case 'PARTIALLY PAID':
      case 'PARTIALLY_PAID':
        fg = const Color(0xFFB45309);
        bg = const Color(0xFFFFF3E0);
        border = const Color(0xFFF5C98A);
      default:
        fg = mutedInk;
        bg = const Color(0xFFF1F3F6);
        border = const Color(0xFFD5DAE3);
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: border),
      ),
      child: Text(
        raw.isEmpty ? '—' : raw,
        style: TextStyle(
          color: fg,
          fontSize: 10,
          fontWeight: FontWeight.w700,
          height: 1.2,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

String? _null_if_empty(dynamic value) {
  final text = '${value ?? ''}'.trim();
  return text.isEmpty ? null : text;
}

String _format_order_when(DateTime date) {
  final hour = date.hour % 12 == 0 ? 12 : date.hour % 12;
  final minute = date.minute.toString().padLeft(2, '0');
  final ampm = date.hour >= 12 ? 'pm' : 'am';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return '${date.day} ${months[date.month - 1]} ${date.year}, $hour:$minute $ampm';
}
