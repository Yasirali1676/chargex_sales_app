import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../models/api_response.dart';
import '../../models/partner.dart';
import '../../utils/partner_order_meta.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'order_shared_widgets.dart';
                                                
class CreateOrderScreen extends StatefulWidget {
  const CreateOrderScreen({
    super.key,
    required this.store,
    this.initialPartner,
  });
  final SalesStore store;
  final Partner? initialPartner;

  @override
  State<CreateOrderScreen> createState() => _CreateOrderScreenState();
}

class _OrderLineDraft {
  _OrderLineDraft({
    required this.id,
    required this.product_key,
    required this.product_id,
    required this.variant_key,
    required this.product_name,
    required this.sku_code,
    required this.quantity,
    required this.unit_price_pkr,
    required this.discount_pct,
    required this.manufacture_qty,
    required this.site_id,
    required this.site_name,
    required this.line_total_pkr,
  });

  final String id;
  final String product_key;
  final String? product_id;
  final String variant_key;
  final String product_name;
  final String sku_code;
  final int quantity;
  final double unit_price_pkr;
  final double discount_pct;
  final int manufacture_qty;
  final String site_id;
  final String site_name;
  final double line_total_pkr;
}

class _SiteOption {
  const _SiteOption({
    required this.id,
    required this.name,
    required this.city,
    required this.is_primary,
    required this.kind,
  });

  final String id;
  final String name;
  final String city;
  final bool is_primary;
  final String kind;
}

class _CreateOrderScreenState extends State<CreateOrderScreen> {
  final _partnerField = TextEditingController();
  final _advanceField = TextEditingController();

  Partner? _partner;
  Map<String, dynamic> _partner_balance = const {};
  List<Partner> _partner_options = [];
  bool _loading_partners = false;
  bool _loading_catalog = false;
  bool _busy = false;
  bool _show_validation = false;
  String? _form_error;

  String _site_id = '';
  List<String> _enabled_shop_ids = [];
  List<Map<String, dynamic>> _catalog_products = [];
  String? _draft_product_key;
  int _draft_quantity = 1;
  double _discount_pct = 0;
  final List<_OrderLineDraft> _order_lines = [];
  String _payment_type = 'FULL';

  static const _site_mandatory = {'RETAILER', 'DISTRIBUTOR', 'CORPORATE'};

  @override
  void initState() {
    super.initState();
    final seed = widget.initialPartner;
    if (seed != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        await _select_partner(seed);
      });
    } else {
      _load_partners();
      _load_catalog();
    }
  }

  @override
  void dispose() {
    _partnerField.dispose();
    _advanceField.dispose();
    super.dispose();
  }

  String get _partner_type =>
      (_partner?.api_type.isNotEmpty == true ? _partner!.api_type : 'RETAILER')
          .toUpperCase();

  bool get _is_retailer =>
      _partner != null && _partner_type == 'RETAILER';

  bool get _is_installer =>
      _partner != null && _partner_type == 'INSTALLER';

  String get _site_kind {
    switch (_partner_type) {
      case 'DISTRIBUTOR':
        return 'warehouse';
      case 'CORPORATE':
        return 'office';
      case 'RETAILER':
        return 'shop';
      default:
        return 'site';
    }
  }

  String get _site_label {
    switch (_site_kind) {
      case 'warehouse':
        return 'Warehouse';
      case 'office':
        return 'Office';
      case 'shop':
        return 'Shop';
      default:
        return 'Site';
    }
  }

  List<_SiteOption> get _site_options {
    final partner = _partner;
    if (partner == null) return const [];
    if (_partner_type == 'DISTRIBUTOR') {
      return [
        for (var i = 0; i < partner.warehouses.length; i++)
          _SiteOption(
            id: '${partner.warehouses[i]['_id'] ?? partner.warehouses[i]['id'] ?? 'wh-$i'}',
            name:
                '${partner.warehouses[i]['warehouse_name'] ?? partner.warehouses[i]['name'] ?? 'Warehouse ${i + 1}'}',
            city: '${partner.warehouses[i]['city'] ?? ''}',
            is_primary: partner.warehouses[i]['is_primary'] == true,
            kind: 'warehouse',
          ),
      ];
    }
    final list = partner.shops;
    final noun = _partner_type == 'CORPORATE' ? 'Office' : 'Shop';
    final kind = _partner_type == 'CORPORATE'
        ? 'office'
        : (_partner_type == 'RETAILER' ? 'shop' : 'site');
    return [
      for (var i = 0; i < list.length; i++)
        _SiteOption(
          id: '${list[i]['_id'] ?? list[i]['id'] ?? 'shop-$i'}',
          name: '${list[i]['shop_name'] ?? list[i]['name'] ?? '$noun ${i + 1}'}',
          city: '${list[i]['city'] ?? ''}',
          is_primary: list[i]['is_primary'] == true,
          kind: kind,
        ),
    ];
  }

  bool get _site_mandatory_type =>
      _partner != null && _site_mandatory.contains(_partner_type);

  bool get _missing_required_site =>
      _site_mandatory_type && _site_options.isEmpty;

  bool get _site_required =>
      _site_mandatory_type && _site_options.isNotEmpty;

  _SiteOption? get _selected_site {
    for (final site in _site_options) {
      if (site.id == _site_id) return site;
    }
    return null;
  }

  Map<String, dynamic>? get _draft_product {
    if (_draft_product_key == null) return null;
    for (final p in _catalog_products) {
      if ('${p['key']}' == _draft_product_key) return p;
    }
    return null;
  }

  double get _draft_unit_price {
    final product = _draft_product;
    if (product == null) return 0;
    return (product['unit_price_pkr'] as num?)?.toDouble() ?? 0;
  }

  double get _line_subtotal => _order_lines.fold(
        0,
        (sum, line) => sum + (line.quantity * line.unit_price_pkr),
      );

  double get _discount_amount => _order_lines.fold(0, (sum, line) {
        final base = line.quantity * line.unit_price_pkr;
        return sum + (base * line.discount_pct / 100);
      });

  double get _grand_total =>
      ((_line_subtotal - _discount_amount) * 100).round() / 100;

  List<_OrderLineDraft> get _work_order_stubs =>
      _order_lines.where((l) => l.manufacture_qty > 0).toList();

  PartnerKycMeta get _kyc => resolve_partner_kyc(_partner?.raw);

  PartnerCreditMeta get _credit => resolve_partner_credit(_partner?.raw);

  double get _credit_used {
    final ledger = (_partner_balance['balance_due_pkr'] ??
            _partner_balance['balance_pkr']) as num?;
    final manual =
        (_partner?.raw['credit_manual_used_pkr'] as num?)?.toDouble() ?? 0;
    if (ledger != null) return ledger.toDouble().clamp(0, double.infinity) + manual;
    return manual < 0 ? 0 : manual;
  }

  double get _credit_available {
    if (!_credit.approved) return 0;
    final avail = _credit.limit - _credit_used;
    return avail < 0 ? 0 : avail;
  }

  double get _min_advance {
    final min = _grand_total - _credit_available;
    return min < 0 ? 0 : ((min * 100).round() / 100);
  }

  String get _subtitle {
    if (_partner == null) {
      return 'Pick partner and site, set quantities, then send to Factory Pulse.';
    }
    if (_is_retailer) {
      return 'Choose shops, set quantities, and send work orders to Factory Pulse. Serials attach later as batteries complete.';
    }
    return 'Choose ${_site_label.toLowerCase()}, set quantities, and send work orders to Factory Pulse. Serials attach later as batteries complete.';
  }

  Future<void> _load_partners({String search = ''}) async {
    setState(() => _loading_partners = true);
    try {
      final items = await widget.store.search_order_partners(search: search);
      if (!mounted) return;
      setState(() => _partner_options = items);
    } catch (_) {
      if (!mounted) return;
    } finally {
      if (mounted) setState(() => _loading_partners = false);
    }
  }

  Future<void> _load_catalog() async {
    setState(() => _loading_catalog = true);
    try {
      final result = await widget.store.fetch_new_order_catalog(
        partner_type: _partner_type,
      );
      if (!mounted) return;
      setState(() => _catalog_products = result.products);
    } catch (_) {
      if (!mounted) return;
    } finally {
      if (mounted) setState(() => _loading_catalog = false);
    }
  }

  Future<void> _select_partner(Partner partner) async {
    setState(() {
      _partner = partner;
      _partnerField.text = partner.name;
      _site_id = '';
      _enabled_shop_ids = [];
      _order_lines.clear();
      _draft_product_key = null;
      _draft_quantity = 1;
      _discount_pct = 0;
      _payment_type = 'FULL';
      _advanceField.clear();
      _form_error = null;
      _partner_balance = const {};
    });
    try {
      final ctx = await widget.store.fetch_order_partner_context(partner.id);
      if (!mounted) return;
      setState(() {
        _partner = ctx.partner;
        _partnerField.text = ctx.partner.name;
        _partner_balance = ctx.balance;
        _sync_sites();
      });
      await _load_catalog();
    } catch (error) {
      if (!mounted) return;
      _message(
        error is ApiException ? error.message : '$error',
        title: 'Could not load partner',
        error: true,
      );
    }
  }

  void _sync_sites() {
    final sites = _site_options;
    if (sites.isEmpty) {
      _site_id = '';
      _enabled_shop_ids = [];
      return;
    }
    if (!sites.any((s) => s.id == _site_id)) {
      final primary = sites.where((s) => s.is_primary).firstOrNull ?? sites.first;
      _site_id = primary.id;
    }
    if (_is_retailer) {
      final ids = sites.map((s) => s.id).toList();
      if (_enabled_shop_ids.isEmpty) {
        _enabled_shop_ids = ids;
      } else {
        final kept = ids.where(_enabled_shop_ids.contains).toList();
        _enabled_shop_ids = kept.isEmpty ? ids : kept;
      }
    } else {
      _enabled_shop_ids = [];
    }
  }

  void _clear_partner() {
    setState(() {
      _partner = null;
      _partnerField.clear();
      _partner_balance = const {};
      _site_id = '';
      _enabled_shop_ids = [];
      _order_lines.clear();
      _draft_product_key = null;
      _form_error = null;
    });
  }

  void _toggle_shop(String shop_id) {
    setState(() {
      if (_enabled_shop_ids.contains(shop_id)) {
        _enabled_shop_ids = _enabled_shop_ids.where((id) => id != shop_id).toList();
        _order_lines.removeWhere((l) => l.site_id == shop_id);
      } else {
        _enabled_shop_ids = [..._enabled_shop_ids, shop_id];
      }
    });
  }

  void _add_non_retailer_line() {
    setState(() => _form_error = null);
    if (_partner == null) {
      _flash('Select a partner first.');
      return;
    }
    if (_site_required && _site_id.isEmpty) {
      _flash('Select a ${_site_label.toLowerCase()} first.');
      return;
    }
    final product = _draft_product;
    if (product == null) {
      _flash('Select a product from the dropdown.');
      return;
    }
    if (_draft_quantity < 1) {
      _flash('Quantity must be at least 1.');
      return;
    }
    if (_order_lines.any((l) => l.product_key == '${product['key']}')) {
      _flash(
        'That product is already on the order. Remove it first or change quantity on the line.',
      );
      return;
    }
    final disc = _discount_pct.clamp(0, 100).toDouble();
    final price = _draft_unit_price;
    final site = _selected_site;
    final qty = _draft_quantity;
    final name = '${product['name']}';
    setState(() {
      _order_lines.add(
        _OrderLineDraft(
          id: '${product['key']}-${DateTime.now().millisecondsSinceEpoch}',
          product_key: '${product['key']}',
          product_id: '${product['product_id'] ?? product['id'] ?? ''}'.trim().isEmpty
              ? null
              : '${product['product_id'] ?? product['id']}',
          variant_key: '${product['variant_key'] ?? ''}',
          product_name: name,
          sku_code: '${product['product_code'] ?? ''}',
          quantity: qty,
          unit_price_pkr: price,
          discount_pct: disc,
          manufacture_qty: qty,
          site_id: site?.id ?? '',
          site_name: site?.name ?? '',
          line_total_pkr: calc_line_total(qty, price, disc),
        ),
      );
      _draft_product_key = null;
      _draft_quantity = 1;
      _discount_pct = 0;
    });
    _message(
      '$name × $qty added (work order for $qty).',
      title: 'Item added',
    );
  }

  bool _add_shop_line({
    required _SiteOption site,
    required Map<String, dynamic> product,
    required int quantity,
    required double discount_pct,
    String? replace_line_id,
  }) {
    setState(() => _form_error = null);
    if (_partner == null) {
      _flash('Select a partner first.');
      return false;
    }
    if (quantity < 1) {
      _flash('Quantity must be at least 1.');
      return false;
    }
    if (_order_lines.any(
      (l) =>
          l.product_key == '${product['key']}' &&
          l.site_id == site.id &&
          l.id != replace_line_id,
    )) {
      _flash('That product is already on this shop. Remove it first.');
      return false;
    }
    final price = (product['unit_price_pkr'] as num?)?.toDouble() ?? 0;
    final disc = discount_pct.clamp(0, 100).toDouble();
    final next = _OrderLineDraft(
      id: replace_line_id ??
          '${site.id}-${product['key']}-${DateTime.now().millisecondsSinceEpoch}',
      product_key: '${product['key']}',
      product_id: '${product['product_id'] ?? product['id'] ?? ''}'.trim().isEmpty
          ? null
          : '${product['product_id'] ?? product['id']}',
      variant_key: '${product['variant_key'] ?? ''}',
      product_name: '${product['name']}',
      sku_code: '${product['product_code'] ?? ''}',
      quantity: quantity,
      unit_price_pkr: price,
      discount_pct: disc,
      manufacture_qty: quantity,
      site_id: site.id,
      site_name: site.name,
      line_total_pkr: calc_line_total(quantity, price, disc),
    );
    setState(() {
      if (replace_line_id != null) {
        final idx = _order_lines.indexWhere((l) => l.id == replace_line_id);
        if (idx >= 0) {
          _order_lines[idx] = next;
        } else {
          _order_lines.removeWhere((l) => l.id == replace_line_id);
          _order_lines.add(next);
        }
      } else {
        _order_lines.add(next);
      }
    });
    return true;
  }

  void _remove_line(String id) {
    setState(() => _order_lines.removeWhere((l) => l.id == id));
  }

  void _flash(String message, {String title = 'Check required fields'}) {
    setState(() => _form_error = message);
    CxToast.error(context, title: title, message: message);
  }

  void _message(
    String message, {
    String title = 'Success',
    bool error = false,
  }) {
    if (error) {
      CxToast.error(context, title: title, message: message);
    } else {
      CxToast.success(context, title: title, message: message);
    }
  }

  Future<void> _submit() async {
    setState(() {
      _show_validation = true;
      _form_error = null;
    });
    if (_partner == null) {
      _flash('Select a partner.');
      return;
    }
    if (_missing_required_site) {
      _flash(
        'This ${_partner_type.toLowerCase()} needs at least one ${_site_label.toLowerCase()} before you can place an order.',
      );
      return;
    }
    if (_is_retailer) {
      if (_site_options.isNotEmpty && _enabled_shop_ids.isEmpty) {
        _flash('Include at least one shop in this order.');
        return;
      }
    } else if (_site_required && _selected_site == null) {
      _flash('Select a ${_site_label.toLowerCase()}.');
      return;
    }
    if (_order_lines.isEmpty) {
      _flash('Add at least one product line to the order.');
      return;
    }
    if (_is_retailer &&
        _site_options.isNotEmpty &&
        _order_lines.any((l) => l.site_id.isEmpty)) {
      _flash('Every product line must be assigned to a shop.');
      return;
    }

    final pay = ['FULL', 'CREDIT', 'PARTIAL'].contains(_payment_type)
        ? _payment_type
        : 'FULL';
    final partner_terms = partner_payment_terms(_partner?.raw);
    double? advance_to_send;

    if (!_is_installer && (pay == 'CREDIT' || pay == 'PARTIAL')) {
      if (!_kyc.approved) {
        _flash(
          _kyc.status == 'PENDING'
              ? 'Partner KYC is not approved yet. Switch to full payment, or wait for an admin to approve KYC.'
              : 'Partner KYC is required for credit orders. Switch to full payment, or complete and approve KYC first.',
          title: 'KYC not approved',
        );
        return;
      }
      if (!_credit.approved) {
        _flash(
          _credit.status == 'PENDING'
              ? 'Partner credit is not approved yet. Switch to full payment, or wait for an admin to approve credit.'
              : 'Partner has no approved credit. Switch to full payment, or request/approve a credit limit first.',
          title: 'Credit not approved',
        );
        return;
      }
      if (pay == 'CREDIT') {
        if (_grand_total > _credit_available) {
          final over = ((_grand_total - _credit_available) * 100).round() / 100;
          _flash(
            'Order total ${money(_grand_total)} exceeds available credit ${money(_credit_available)} by ${money(over)}. Decrease quantity, use Partial with advance, or update the credit limit.',
            title: 'Amount exceeds available credit',
          );
          return;
        }
      } else {
        final advance_raw = double.tryParse(_advanceField.text.trim());
        if (advance_raw == null || advance_raw < 0) {
          _flash(
            'Enter how much to pay now (advance payment) for partial payment.',
            title: 'Advance payment required',
          );
          return;
        }
        final advance =
            (advance_raw.clamp(0, _grand_total) * 100).round() / 100;
        if (advance < _min_advance) {
          _flash(
            'Available credit is ${money(_credit_available)}. Pay at least ${money(_min_advance)} as advance.',
            title: 'Advance payment too low',
          );
          return;
        }
        final credit_applied =
            ((_grand_total - advance) * 100).round() / 100;
        if (credit_applied <= 0) {
          _flash(
            'Partial payment must leave a credit remainder. Use Full payment if paying the entire order now.',
            title: 'Use full payment',
          );
          return;
        }
        if (credit_applied > _credit_available) {
          _flash(
            'Credit portion ${money(credit_applied)} exceeds available credit ${money(_credit_available)}.',
            title: 'Amount exceeds available credit',
          );
          return;
        }
        advance_to_send = advance;
      }
    }

    final missing_product_id = _order_lines
        .where(
          (l) =>
              l.manufacture_qty > 0 &&
              (l.product_id == null || l.product_id!.isEmpty),
        )
        .toList();
    if (missing_product_id.isNotEmpty) {
      _flash(
        'Missing catalogue product id for: ${missing_product_id.map((l) => l.product_name).join(', ')}. Re-select those products from the catalogue.',
        title: 'Work order blocked',
      );
      return;
    }

    setState(() => _busy = true);
    try {
      final result = await widget.store.create_new_order(
        partner_id: _partner!.id,
        partner_type: _partner_type,
        payment_type: pay,
        payment_terms: partner_terms.isEmpty ? null : partner_terms,
        advance_payment_pkr: advance_to_send,
        lines: [
          for (final line in _order_lines)
            {
              'variant_key': line.variant_key,
              'product_name': line.product_name +
                  (line.site_name.isNotEmpty ? ' · ${line.site_name}' : ''),
              'sku_code': line.sku_code,
              'quantity': line.quantity,
              'uom': 'PCS',
              'unit_price_pkr': line.unit_price_pkr,
              'discount_pct': line.discount_pct,
              'tax_pct': 0,
            },
        ],
        wo_lines: [
          for (final line in _order_lines)
            if (line.manufacture_qty > 0)
              {
                'product_id': line.product_id,
                'product_name': line.product_name,
                'sku_code': line.sku_code,
                'quantity': line.quantity,
                'manufacture_qty': line.manufacture_qty,
                'site_name': line.site_name,
              },
        ],
      );
      if (!mounted) return;
      final wo_count = result.work_orders.length;
      final wo_fail = result.wo_errors.length;
      final short_po = result.order.id;
      final attach_fail = result.wo_errors.any((e) => e['kind'] == 'attach');
      String title = 'Order sent to factory';
      String message = '$short_po created.';
      var is_error = false;
      if (wo_count > 0 && wo_fail == 0) {
        title = 'Sent to factory';
        message =
            '$short_po · $wo_count work order${wo_count == 1 ? '' : 's'}.';
      } else if (wo_count > 0 && wo_fail > 0) {
        title = attach_fail
            ? 'Order created — WO not saved on PO'
            : 'Order created — work order failed';
        final detail = result.wo_errors
            .map((e) => '${e['message'] ?? ''}')
            .where((m) => m.isNotEmpty)
            .take(2)
            .join(' · ');
        message = detail.isNotEmpty
            ? detail
            : '$short_po · $wo_count work order${wo_count == 1 ? '' : 's'} ok, $wo_fail failed.';
        is_error = true;
      } else if (wo_fail > 0) {
        title = 'Order created — work order failed';
        final detail = result.wo_errors
            .map((e) => '${e['message'] ?? ''}')
            .where((m) => m.isNotEmpty)
            .take(2)
            .join(' · ');
        message = detail.isNotEmpty
            ? detail
            : '$short_po created, but work order creation failed.';
        is_error = true;
      }
      _message(message, title: title, error: is_error);
      Navigator.pop(context);
    } on ApiException catch (error) {
      _flash(error.message, title: 'Order failed');
    } catch (error) {
      _flash('$error', title: 'Order failed');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final partner_name = _partner?.name;
    return Scaffold(
      appBar: CxAppBar(
        title: partner_name == null ? 'New order' : 'New order · $partner_name',
        subtitle: _subtitle,
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const LiveApiNotice(),
          const SizedBox(height: 12),
          if (_form_error != null) ...[
            _AmberBanner(text: _form_error!, tone: _AmberTone.error),
            const SizedBox(height: 12),
          ],
          _SectionCard(
            title: 'Partner *',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (_loading_partners)
                  const Padding(
                    padding: EdgeInsets.only(bottom: 8),
                    child: LinearProgressIndicator(
                      color: brandRed,
                      minHeight: 2,
                    ),
                  ),
                AppField(
                  label: 'Partner *',
                  controller: _partnerField,
                  readOnly: true,
                  hint: 'Search by name, email, or number…',
                  suffix: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_partner != null)
                        IconButton(
                          tooltip: 'Clear',
                          onPressed: _clear_partner,
                          icon: const Icon(Icons.close_rounded, size: 18),
                        ),
                      const Icon(Icons.arrow_drop_down),
                    ],
                  ),
                  onTap: _pick_partner,
                ),
                if (_show_validation && _partner == null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      'Select a partner to continue.',
                      style: TextStyle(
                        color: brandRed.withValues(alpha: .9),
                        fontSize: 11,
                      ),
                    ),
                  ),
                if (!_is_retailer &&
                    _partner != null &&
                    _site_options.isNotEmpty) ...[
                  Text(
                    '${_site_label.toUpperCase()} *',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: .4,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Order lines will be assigned to the selected ${_site_label.toLowerCase()}.',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final site in _site_options)
                        ChoiceChip(
                          label: Text(
                            '${site.name}${site.city.isNotEmpty ? ' — ${site.city}' : ''}${site.is_primary ? ' (primary)' : ''}',
                          ),
                          selected: _site_id == site.id,
                          onSelected: (_) =>
                              setState(() => _site_id = site.id),
                        ),
                    ],
                  ),
                  if (_show_validation && _site_required && _site_id.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        'Select a ${_site_label.toLowerCase()}.',
                        style: TextStyle(
                          color: brandRed.withValues(alpha: .9),
                          fontSize: 11,
                        ),
                      ),
                    ),
                ],
                if (!_is_retailer && _missing_required_site) ...[
                  const SizedBox(height: 8),
                  _AmberBanner(
                    text:
                        '$_site_label required. This ${_partner_type.toLowerCase()} needs at least one ${_site_label.toLowerCase()} before you can place an order. Add one on the partner profile, then return here.',
                  ),
                ],
              ],
            ),
          ),
          if (_partner != null) ...[
            const SizedBox(height: 14),
            _PartnerSummaryCard(
              partner: _partner!,
              kyc: _kyc,
              credit: _credit,
              credit_used: _credit.approved ? _credit_used : null,
              credit_available: _credit.approved ? _credit_available : null,
              is_installer: _is_installer,
            ),
          ],
          const SizedBox(height: 14),
          _SectionCard(
            title: _is_retailer ? 'Shops & products' : 'Products',
            child: _is_retailer
                ? _RetailerShopsSection(
                    sites: _site_options,
                    enabled_ids: _enabled_shop_ids,
                    catalog: _catalog_products,
                    loading: _loading_catalog,
                    lines: _order_lines,
                    onToggle: _toggle_shop,
                    onAdd: _add_shop_line,
                    onRemove: _remove_line,
                    missing_site: _missing_required_site,
                    partner_selected: _partner != null,
                    site_label: _site_label,
                  )
                : _NonRetailerProductsSection(
                    partner_selected: _partner != null,
                    missing_site: _missing_required_site,
                    site_label: _site_label,
                    catalog: _catalog_products,
                    loading: _loading_catalog,
                    draft_key: _draft_product_key,
                    draft_qty: _draft_quantity,
                    discount_pct: _discount_pct,
                    draft_product: _draft_product,
                    draft_unit_price: _draft_unit_price,
                    lines: _order_lines,
                    onSelectProduct: (key) => setState(() {
                      _draft_product_key = key;
                      _draft_quantity = 1;
                    }),
                    onQty: (qty) =>
                        setState(() => _draft_quantity = qty < 1 ? 1 : qty),
                    onDiscount: (value) => setState(
                      () => _discount_pct = value.clamp(0, 100),
                    ),
                    onAdd: _add_non_retailer_line,
                    onRemove: _remove_line,
                  ),
          ),
          if (_work_order_stubs.isNotEmpty) ...[
            const SizedBox(height: 14),
            _SectionCard(
              title: 'Factory Pulse work orders',
              trailing: Text(
                '${_work_order_stubs.length} work order${_work_order_stubs.length == 1 ? '' : 's'} on submit',
                style: TextStyle(
                  color: Cx.blue,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF1FF),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF3D6DD8).withValues(alpha: .25),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final wo in _work_order_stubs) ...[
                      Text.rich(
                        TextSpan(
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF315C9E),
                          ),
                          children: [
                            const TextSpan(text: 'Will create: '),
                            TextSpan(
                              text: '${wo.manufacture_qty} × ${wo.product_name}',
                              style:
                                  const TextStyle(fontWeight: FontWeight.w700),
                            ),
                            if (wo.sku_code.isNotEmpty)
                              TextSpan(
                                text: ' (${wo.sku_code})',
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 11,
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 4),
                    ],
                    const SizedBox(height: 4),
                    const Text(
                      'Order status starts as Sent to factory. Serials attach as each battery completes in Factory Pulse. Invoice is created later — not with this order.',
                      style: TextStyle(
                        fontSize: 11,
                        color: Color(0xFF315C9E),
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (!_is_installer) ...[
            const SizedBox(height: 14),
            _SectionCard(
              title: 'Payment',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CxSelectField<String>(
                    label: 'Payment type',
                    value: _payment_type,
                    helperText:
                        'Full skips credit. Credit uses the full order on partner credit. Partial = pay advance now + remainder on credit.',
                    items: const [
                      CxSelectOption(
                        value: 'FULL',
                        label: 'Full payment',
                        icon: Icons.payments_outlined,
                        subtitle: 'One invoice for the full amount',
                      ),
                      CxSelectOption(
                        value: 'CREDIT',
                        label: 'Credit',
                        icon: Icons.account_balance_wallet_outlined,
                        subtitle: 'Full order on partner credit',
                      ),
                      CxSelectOption(
                        value: 'PARTIAL',
                        label: 'Partial',
                        icon: Icons.pie_chart_outline_rounded,
                        subtitle: 'Advance now + remainder on credit',
                      ),
                    ],
                    onChanged: (value) {
                      if (value == null) return;
                      setState(() {
                        _payment_type = value;
                        if (value == 'PARTIAL') {
                          _advanceField.text = _min_advance.toStringAsFixed(0);
                        } else {
                          _advanceField.clear();
                        }
                      });
                    },
                  ),
                  if (_payment_type == 'PARTIAL') ...[
                    const SizedBox(height: 12),
                    AppField(
                      label: 'Pay now (advance)',
                      controller: _advanceField,
                      keyboardType: TextInputType.number,
                      hint: '0',
                    ),
                    Text(
                      'Cash / advance paid now. Remainder is applied to partner credit.',
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 11,
                      ),
                    ),
                    const SizedBox(height: 8),
                    OrderSurfaceCard(
                      padding: 12,
                      child: Column(
                        children: [
                          _SummaryRow(
                            label: 'Order total',
                            value: money(_grand_total),
                          ),
                          _SummaryRow(
                            label: 'Available credit',
                            value: money(_credit_available),
                          ),
                          _SummaryRow(
                            label: 'Advance payment required',
                            value: money(
                              double.tryParse(_advanceField.text) != null
                                  ? (double.parse(_advanceField.text)
                                          .clamp(_min_advance, _grand_total))
                                      .toDouble()
                                  : _min_advance,
                            ),
                            bold: true,
                          ),
                        ],
                      ),
                    ),
                  ],
                  if ((_payment_type == 'CREDIT' ||
                          _payment_type == 'PARTIAL') &&
                      !_kyc.approved) ...[
                    const SizedBox(height: 10),
                    const _AmberBanner(
                      text:
                          'Credit / Partial needs approved KYC. Switch to full payment, or ask an admin to approve KYC.',
                    ),
                  ],
                  if ((_payment_type == 'CREDIT' ||
                          _payment_type == 'PARTIAL') &&
                      _kyc.approved &&
                      !_credit.approved) ...[
                    const SizedBox(height: 10),
                    const _AmberBanner(
                      text:
                          'Credit / Partial needs approved credit. Switch to full payment, or ask an admin to approve credit on the partner profile.',
                    ),
                  ],
                  if (_payment_type == 'CREDIT' &&
                      _kyc.approved &&
                      _credit.approved) ...[
                    const SizedBox(height: 10),
                    OrderNote(
                      text:
                          'Full order ${money(_grand_total)} will use partner credit and be deducted from available credit (${money(_credit_available)}) when created.',
                    ),
                  ],
                  if (_payment_type == 'FULL') ...[
                    const SizedBox(height: 10),
                    OrderNote(
                      text:
                          'Full payment — one invoice for ${money(_grand_total)} when the order is complete · no credit used.',
                    ),
                  ],
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          _SectionCard(
            title: 'Order summary',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (!_is_retailer && _selected_site != null) ...[
                  Text(
                    '$_site_label: ${_selected_site!.name}${_selected_site!.city.isNotEmpty ? ' — ${_selected_site!.city}' : ''}',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
                if (_order_lines.isEmpty)
                  Text(
                    'No product lines yet.',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 12,
                    ),
                  )
                else
                  for (final line in _order_lines)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${line.quantity} × ${line.product_name}'
                              '${line.site_name.isNotEmpty ? ' · ${line.site_name}' : ''}'
                              ' · WO ${line.manufacture_qty}',
                              style: const TextStyle(fontSize: 13),
                            ),
                          ),
                          Text(
                            money(line.line_total_pkr),
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontFamily: 'monospace',
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                _SummaryRow(
                  label: 'Discount',
                  value: '− ${money(_discount_amount)}',
                ),
                if (_work_order_stubs.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const OrderNote(
                    text:
                        'Status after create: Sent to factory',
                  ),
                ],
                const SizedBox(height: 10),
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Grand total',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                        ),
                      ),
                    ),
                    Text(
                      money(_grand_total),
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed:
                            _busy ? null : () => Navigator.pop(context),
                        child: const Text('Cancel'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: PrimaryButton(
                        label: _busy ? 'Sending…' : 'Send to factory',
                        icon: Icons.factory_outlined,
                        enabled: !_busy && !_missing_required_site,
                        onPressed: _submit,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _pick_partner() async {
    if (_partner_options.isEmpty && !_loading_partners) {
      await _load_partners();
    }
    if (!mounted) return;
    final selected = await showModalBottomSheet<Partner>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) {
        var results = List<Partner>.from(_partner_options);
        var searching = false;
        Timer? debounce;
        final height = MediaQuery.of(context).size.height * 0.75;
        return StatefulBuilder(
          builder: (context, setSheetState) {
            Future<void> run_search(String value) async {
              setSheetState(() => searching = true);
              try {
                final items =
                    await widget.store.search_order_partners(search: value);
                if (!context.mounted) return;
                setSheetState(() {
                  results = items;
                  searching = false;
                });
              } catch (_) {
                if (!context.mounted) return;
                setSheetState(() => searching = false);
              }
            }

            return SizedBox(
              height: height,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Padding(
                    padding: EdgeInsets.fromLTRB(20, 4, 20, 8),
                    child: Text(
                      'Select partner',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: TextField(
                      autofocus: true,
                      decoration: InputDecoration(
                        hintText: 'Search by name, email, or number…',
                        prefixIcon: const Icon(Icons.search),
                        suffixIcon: searching
                            ? const Padding(
                                padding: EdgeInsets.all(12),
                                child: SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: brandRed,
                                  ),
                                ),
                              )
                            : null,
                        isDense: true,
                      ),
                      onChanged: (value) {
                        debounce?.cancel();
                        debounce = Timer(
                          const Duration(milliseconds: 320),
                          () => run_search(value),
                        );
                      },
                    ),
                  ),
                  Expanded(
                    child: results.isEmpty
                        ? Center(
                            child: Text(
                              searching || _loading_partners
                                  ? 'Searching…'
                                  : 'No active partners found',
                            ),
                          )
                        : ListView.separated(
                            itemCount: results.length,
                            separatorBuilder: (_, _) =>
                                const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final partner = results[index];
                              final detail = [
                                if (partner.email.isNotEmpty) partner.email,
                                if (partner.phone.isNotEmpty) partner.phone,
                                if (partner.city.isNotEmpty) partner.city,
                              ].join(' · ');
                              return ListTile(
                                leading: CircleAvatar(
                                  backgroundColor:
                                      brandRed.withValues(alpha: .12),
                                  child: Text(
                                    partner.name.isEmpty
                                        ? '?'
                                        : partner.name[0].toUpperCase(),
                                    style: const TextStyle(
                                      color: brandRed,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                title: Text(
                                  partner.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                subtitle: Text(
                                  detail.isEmpty
                                      ? partner.type
                                      : '$detail · ${partner.type}',
                                ),
                                onTap: () =>
                                    Navigator.pop(context, partner),
                              );
                            },
                          ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
    if (selected != null && mounted) {
      await _select_partner(selected);
    }
  }
}

enum _AmberTone { warn, error }

class _AmberBanner extends StatelessWidget {
  const _AmberBanner({required this.text, this.tone = _AmberTone.warn});
  final String text;
  final _AmberTone tone;

  @override
  Widget build(BuildContext context) {
    final error = tone == _AmberTone.error;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: error
            ? brandRed.withValues(alpha: .08)
            : const Color(0xFFFFF6E8),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: error
              ? brandRed.withValues(alpha: .35)
              : const Color(0xFFE8B86D),
        ),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: error ? brandRed : const Color(0xFF8A5A12),
          fontSize: 12,
          height: 1.35,
        ),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.title,
    required this.child,
    this.trailing,
  });
  final String title;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => OrderSurfaceCard(
        padding: 14,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                  ),
                ),
                ?trailing,
              ],
            ),
            const SizedBox(height: 12),
            child,
          ],
        ),
      );
}

class _SummaryRow extends StatelessWidget {
  const _SummaryRow({
    required this.label,
    required this.value,
    this.bold = false,
  });
  final String label;
  final String value;
  final bool bold;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 12,
                  fontWeight: bold ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
            Text(
              value,
              style: TextStyle(
                fontFamily: 'monospace',
                fontSize: 12,
                fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
          ],
        ),
      );
}

class _PartnerSummaryCard extends StatelessWidget {
  const _PartnerSummaryCard({
    required this.partner,
    required this.kyc,
    required this.credit,
    required this.credit_used,
    required this.credit_available,
    required this.is_installer,
  });

  final Partner partner;
  final PartnerKycMeta kyc;
  final PartnerCreditMeta credit;
  final double? credit_used;
  final double? credit_available;
  final bool is_installer;

  @override
  Widget build(BuildContext context) {
    final initials = partner.name
        .split(RegExp(r'\s+'))
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0].toUpperCase())
        .join();
    return OrderSurfaceCard(
      padding: 14,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                backgroundColor: brandRed.withValues(alpha: .12),
                child: Text(
                  initials.isEmpty ? 'P' : initials,
                  style: const TextStyle(
                    color: brandRed,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          partner.name,
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                          ),
                        ),
                        StatusPill(partner.type),
                        StatusPill(partner.status),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      [
                        if (partner.phone.isNotEmpty) partner.phone,
                        if (partner.email.isNotEmpty) partner.email,
                        if (partner.city.isNotEmpty) partner.city,
                      ].join(' · '),
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (!is_installer) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                StatusPill(kyc.label),
                StatusPill(credit.label),
              ],
            ),
            if (!kyc.approved) ...[
              const SizedBox(height: 8),
              const _AmberBanner(
                text:
                    'KYC not approved yet. Full payment orders are allowed; Credit and Partial stay blocked until an admin approves KYC.',
              ),
            ],
            if (!credit.approved) ...[
              const SizedBox(height: 8),
              const _AmberBanner(
                text:
                    'Credit not approved yet. Full payment orders are allowed; Credit and Partial stay blocked until an admin approves credit on the partner profile.',
              ),
            ] else ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _CreditStat(
                      label: 'Credit limit',
                      value: money(credit.limit),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _CreditStat(
                      label: 'Credit used',
                      value: credit_used == null ? '—' : money(credit_used!),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _CreditStat(
                      label: 'Available',
                      value: credit_available == null
                          ? '—'
                          : money(credit_available!),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _CreditStat extends StatelessWidget {
  const _CreditStat({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: Cx.isDark(context)
              ? darkPanelElevated
              : const Color(0xFFF7F8FA),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: Cx.isDark(context) ? darkEdge : const Color(0xFFE6E9EF),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label.toUpperCase(),
              style: TextStyle(
                color: Cx.textMuted(context),
                fontSize: 9,
                fontWeight: FontWeight.w700,
                letterSpacing: .4,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 12,
              ),
            ),
          ],
        ),
      );
}

class _NonRetailerProductsSection extends StatelessWidget {
  const _NonRetailerProductsSection({
    required this.partner_selected,
    required this.missing_site,
    required this.site_label,
    required this.catalog,
    required this.loading,
    required this.draft_key,
    required this.draft_qty,
    required this.discount_pct,
    required this.draft_product,
    required this.draft_unit_price,
    required this.lines,
    required this.onSelectProduct,
    required this.onQty,
    required this.onDiscount,
    required this.onAdd,
    required this.onRemove,
  });

  final bool partner_selected;
  final bool missing_site;
  final String site_label;
  final List<Map<String, dynamic>> catalog;
  final bool loading;
  final String? draft_key;
  final int draft_qty;
  final double discount_pct;
  final Map<String, dynamic>? draft_product;
  final double draft_unit_price;
  final List<_OrderLineDraft> lines;
  final ValueChanged<String?> onSelectProduct;
  final ValueChanged<int> onQty;
  final ValueChanged<double> onDiscount;
  final VoidCallback onAdd;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) {
    if (!partner_selected) {
      return Text(
        'Select a partner first.',
        style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
      );
    }
    if (missing_site) {
      return Text(
        'Add a ${site_label.toLowerCase()} for this partner first, then return to build the order.',
        style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CxSelectField<String>(
          label: 'Product',
          value: draft_key,
          hint: loading ? 'Loading products…' : 'Select product…',
          enabled: !loading && catalog.isNotEmpty,
          items: [
            for (final p in catalog)
              CxSelectOption(
                value: '${p['key']}',
                label: '${p['name']}',
                icon: Icons.battery_charging_full_rounded,
                subtitle: '${p['product_code'] ?? p['variant_key'] ?? ''}',
              ),
          ],
          onChanged: loading ? null : onSelectProduct,
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            _QtyStepper(
              value: draft_qty,
              enabled: draft_product != null,
              onChanged: onQty,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TextFormField(
                initialValue:
                    discount_pct == 0 ? '0' : discount_pct.toStringAsFixed(0),
                keyboardType: TextInputType.number,
                enabled: draft_product != null,
                decoration: const InputDecoration(labelText: 'Discount %'),
                onChanged: (raw) {
                  if (raw.trim().isEmpty) {
                    onDiscount(0);
                    return;
                  }
                  final n = double.tryParse(raw);
                  if (n != null) onDiscount(n);
                },
              ),
            ),
          ],
        ),
        if (draft_product != null) ...[
          const SizedBox(height: 12),
          OrderSurfaceCard(
            padding: 12,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${draft_product!['name']}',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                Text(
                  '${draft_product!['product_code'] ?? draft_product!['variant_key'] ?? '—'}'
                  ' · ${draft_unit_price > 0 ? '${money(draft_unit_price)} / unit' : 'Catalogue price not set'}',
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 11,
                    fontFamily: 'monospace',
                  ),
                ),
                if (draft_unit_price > 0) ...[
                  const SizedBox(height: 10),
                  Text(
                    'Unit price (PKR)',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                    ),
                  ),
                  Text(
                    money(draft_unit_price).replaceFirst('PKR ', ''),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    'From inventory / catalogue',
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 10,
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                const OrderNote(
                  text:
                      'Full quantity becomes a Factory Pulse work order. Serials are assigned later as each battery is completed.',
                ),
                const SizedBox(height: 10),
                PrimaryButton(
                  label: 'Add to order',
                  icon: Icons.add_rounded,
                  onPressed: onAdd,
                ),
              ],
            ),
          ),
        ] else
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              loading
                  ? 'Loading products…'
                  : 'Choose a product to set quantity for the work order.',
              style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
            ),
          ),
        if (lines.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(
            'ORDER LINES',
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: .4,
            ),
          ),
          const SizedBox(height: 8),
          for (final line in lines)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _OrderLineTile(line: line, onRemove: onRemove),
            ),
          Text(
            'Select another product above to add more lines.',
            style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
          ),
        ],
      ],
    );
  }
}

class _RetailerShopsSection extends StatelessWidget {
  const _RetailerShopsSection({
    required this.sites,
    required this.enabled_ids,
    required this.catalog,
    required this.loading,
    required this.lines,
    required this.onToggle,
    required this.onAdd,
    required this.onRemove,
    required this.missing_site,
    required this.partner_selected,
    required this.site_label,
  });

  final List<_SiteOption> sites;
  final List<String> enabled_ids;
  final List<Map<String, dynamic>> catalog;
  final bool loading;
  final List<_OrderLineDraft> lines;
  final ValueChanged<String> onToggle;
  final bool Function({
    required _SiteOption site,
    required Map<String, dynamic> product,
    required int quantity,
    required double discount_pct,
    String? replace_line_id,
  }) onAdd;
  final ValueChanged<String> onRemove;
  final bool missing_site;
  final bool partner_selected;
  final String site_label;

  @override
  Widget build(BuildContext context) {
    if (!partner_selected) {
      return Text(
        'Select a partner first.',
        style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
      );
    }
    if (missing_site || sites.isEmpty) {
      return Text(
        'This retailer needs at least one ${site_label.toLowerCase()} before you can place an order. Add one on the partner profile, then return here.',
        style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
      );
    }
    return Column(
      children: [
        for (final site in sites)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _ShopCard(
              site: site,
              enabled: enabled_ids.contains(site.id),
              catalog: catalog,
              loading: loading,
              lines: lines.where((l) => l.site_id == site.id).toList(),
              onToggle: () => onToggle(site.id),
              onAdd: onAdd,
              onRemove: onRemove,
            ),
          ),
      ],
    );
  }
}

class _ShopCard extends StatefulWidget {
  const _ShopCard({
    required this.site,
    required this.enabled,
    required this.catalog,
    required this.loading,
    required this.lines,
    required this.onToggle,
    required this.onAdd,
    required this.onRemove,
  });

  final _SiteOption site;
  final bool enabled;
  final List<Map<String, dynamic>> catalog;
  final bool loading;
  final List<_OrderLineDraft> lines;
  final VoidCallback onToggle;
  final bool Function({
    required _SiteOption site,
    required Map<String, dynamic> product,
    required int quantity,
    required double discount_pct,
    String? replace_line_id,
  }) onAdd;
  final ValueChanged<String> onRemove;

  @override
  State<_ShopCard> createState() => _ShopCardState();
}

class _ShopCardState extends State<_ShopCard> {
  String? _product_key;
  int _qty = 1;
  double _discount = 0;
  String? _editing_line_id;

  Map<String, dynamic>? get _product {
    if (_product_key == null) return null;
    for (final p in widget.catalog) {
      if ('${p['key']}' == _product_key) return p;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final price = (_product?['unit_price_pkr'] as num?)?.toDouble() ?? 0;
    return OrderSurfaceCard(
      padding: 12,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Checkbox(
                value: widget.enabled,
                onChanged: (_) => widget.onToggle(),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${widget.site.name}${widget.site.city.isNotEmpty ? ' — ${widget.site.city}' : ''}',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    Text(
                      widget.site.is_primary
                          ? 'Primary shop'
                          : (widget.site.city.isEmpty
                              ? 'Shop'
                              : widget.site.city),
                      style: TextStyle(
                        color: Cx.textMuted(context),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.lines.isNotEmpty)
                Text(
                  '${widget.lines.length} line${widget.lines.length == 1 ? '' : 's'}',
                  style: TextStyle(
                    color: Cx.textMuted(context),
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                  ),
                ),
            ],
          ),
          if (!widget.enabled)
            Padding(
              padding: const EdgeInsets.only(left: 40, top: 4),
              child: Text(
                'Not included in this order.',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                ),
              ),
            )
          else ...[
            const SizedBox(height: 8),
            if (widget.loading)
              Text(
                'Loading products…',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                ),
              )
            else if (widget.catalog.isEmpty)
              Text(
                'No catalogue products available.',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                ),
              )
            else
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final p in widget.catalog)
                    Builder(
                      builder: (context) {
                        final already = widget.lines.any(
                          (l) =>
                              l.product_key == '${p['key']}' &&
                              l.id != _editing_line_id,
                        );
                        final selected = _product_key == '${p['key']}';
                        return FilterChip(
                          label: Text(
                            '${p['name']}'.length <= 22
                                ? '${p['name']}'
                                : '${'${p['name']}'.substring(0, 20)}…',
                          ),
                          selected: selected,
                          onSelected: already
                              ? null
                              : (_) => setState(() {
                                    _product_key = '${p['key']}';
                                    _qty = 1;
                                    _discount = 0;
                                    _editing_line_id = null;
                                  }),
                        );
                      },
                    ),
                ],
              ),
            if (_product != null) ...[
              const SizedBox(height: 10),
              Text(
                '${_product!['name']}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              Text(
                '${_product!['product_code'] ?? _product!['variant_key'] ?? '—'}'
                ' · ${price > 0 ? '${money(price)} / unit' : 'No catalogue price — discount only'}',
                style: TextStyle(
                  color: Cx.textMuted(context),
                  fontSize: 11,
                  fontFamily: 'monospace',
                ),
              ),
              const SizedBox(height: 8),
              const OrderNote(
                text:
                    'Serials are assigned later in Factory Pulse as each battery is completed.',
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  _QtyStepper(
                    value: _qty,
                    enabled: true,
                    onChanged: (v) => setState(() => _qty = v),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      key: ValueKey('disc-$_product_key-$_editing_line_id'),
                      initialValue: _discount.toStringAsFixed(0),
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Discount %'),
                      onChanged: (raw) {
                        final n = double.tryParse(raw);
                        if (n != null) {
                          setState(() => _discount = n.clamp(0, 100));
                        }
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              PrimaryButton(
                label: _editing_line_id == null ? 'Add to shop' : 'Update line',
                icon: Icons.add_rounded,
                onPressed: () {
                  final ok = widget.onAdd(
                    site: widget.site,
                    product: _product!,
                    quantity: _qty,
                    discount_pct: _discount,
                    replace_line_id: _editing_line_id,
                  );
                  if (ok) {
                    setState(() {
                      _product_key = null;
                      _qty = 1;
                      _discount = 0;
                      _editing_line_id = null;
                    });
                  }
                },
              ),
            ],
            if (widget.lines.isNotEmpty) ...[
              const SizedBox(height: 10),
              for (final line in widget.lines)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _OrderLineTile(
                    line: line,
                    onRemove: widget.onRemove,
                    onEdit: () => setState(() {
                      _editing_line_id = line.id;
                      _product_key = line.product_key;
                      _qty = line.quantity;
                      _discount = line.discount_pct;
                    }),
                  ),
                ),
            ],
          ],
        ],
      ),
    );
  }
}

class _OrderLineTile extends StatelessWidget {
  const _OrderLineTile({
    required this.line,
    required this.onRemove,
    this.onEdit,
  });

  final _OrderLineDraft line;
  final ValueChanged<String> onRemove;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) => OrderSurfaceCard(
        padding: 12,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    line.product_name,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  Text(
                    line.sku_code.isEmpty ? line.variant_key : line.sku_code,
                    style: TextStyle(
                      color: Cx.textMuted(context),
                      fontSize: 11,
                      fontFamily: 'monospace',
                    ),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    children: [
                      Text('Qty ${line.quantity}',
                          style: const TextStyle(fontSize: 12)),
                      Text(
                        line.discount_pct > 0
                            ? '−${line.discount_pct.toStringAsFixed(0)}%'
                            : 'Disc —',
                        style: TextStyle(
                          fontSize: 12,
                          color: Cx.textMuted(context),
                        ),
                      ),
                      Text(
                        money(line.line_total_pkr),
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEAF1FF),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color:
                                const Color(0xFF3D6DD8).withValues(alpha: .3),
                          ),
                        ),
                        child: Text(
                          'WO ${line.manufacture_qty}',
                          style: const TextStyle(
                            color: Color(0xFF315C9E),
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (onEdit != null)
              IconButton(
                tooltip: 'Edit',
                onPressed: onEdit,
                icon: const Icon(Icons.edit_outlined, size: 18),
              ),
            IconButton(
              tooltip: 'Remove',
              onPressed: () => onRemove(line.id),
              icon: const Icon(Icons.close_rounded, color: brandRed, size: 18),
            ),
          ],
        ),
      );
}

class _QtyStepper extends StatelessWidget {
  const _QtyStepper({
    required this.value,
    required this.enabled,
    required this.onChanged,
  });

  final int value;
  final bool enabled;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _stepBtn(
            context,
            icon: Icons.remove,
            onTap: !enabled || value <= 1 ? null : () => onChanged(value - 1),
          ),
          Container(
            width: 48,
            height: 40,
            alignment: Alignment.center,
            margin: const EdgeInsets.symmetric(horizontal: 4),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: Cx.isDark(context) ? darkEdge : const Color(0xFFE6E9EF),
              ),
            ),
            child: Text(
              '$value',
              style: const TextStyle(
                fontFamily: 'monospace',
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          _stepBtn(
            context,
            icon: Icons.add,
            onTap: !enabled ? null : () => onChanged(value + 1),
          ),
        ],
      );

  Widget _stepBtn(
    BuildContext context, {
    required IconData icon,
    required VoidCallback? onTap,
  }) =>
      Material(
        color: Cx.isDark(context) ? darkPanelElevated : const Color(0xFFF1F3F7),
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: SizedBox(
            width: 40,
            height: 40,
            child: Icon(icon, size: 18, color: Cx.text(context)),
          ),
        ),
      );
}
