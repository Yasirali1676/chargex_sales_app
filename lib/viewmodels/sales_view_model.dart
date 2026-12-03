import 'package:flutter_bloc/flutter_bloc.dart';

import '../config/api_config.dart';
import '../constants/battery_po_catalog.dart';
import '../models/api_response.dart';
import '../models/dashboard_data.dart';
import '../models/kyc_application.dart';
import '../models/partner.dart';
import '../models/prospect.dart';
import '../models/sales_order.dart';
import '../models/session_user.dart';
import '../repositories/auth_repository.dart';
import '../repositories/sales_repository.dart';
import '../services/api_client.dart';
import '../services/auth_service.dart';
import '../services/sales_api.dart';
import '../utils/partner_order_meta.dart';
import 'sales_state.dart';

/// App-wide sales portal view model, implemented as a Cubit.
///
/// Kept as [SalesStore] for call-site compatibility. Business methods and
/// repository wiring are unchanged from the prior ChangeNotifier ViewModel;
/// only reactive delivery is via [emit] / [SalesState].
///
/// Mutable working fields mirror the previous notifier so concurrent refreshes
/// (e.g. [refresh_all]'s `Future.wait`) cannot clobber each other on emit.
class SalesStore extends Cubit<SalesState> {
  SalesStore({AuthService? auth_service})
      : auth_repo = AuthRepository(auth_service: auth_service),
        super(SalesState.initial()) {
    _api_client = ApiClient(
      read_token: () async => auth.token,
      on_unauthorized: () async {
        await auth.clear_session();
        signed_in = false;
        _emit();
      },
    );
    sales_repo = SalesRepository(_api_client);
  }

  final AuthRepository auth_repo;
  late final ApiClient _api_client;
  late final SalesRepository sales_repo;

  /// Legacy accessors used across screens.
  AuthService get auth => auth_repo.service;
  SalesApi get api => sales_repo.api;

  bool bootstrapping = true;
  bool signed_in = false;
  bool loading = false;
  String? error_message;

  DashboardData dashboard = DashboardData.empty();
  DirectorySummary directory_summary = DirectorySummary.empty();
  List<Partner> partners = [];
  List<SalesOrder> orders = [];
  Map<String, dynamic> order_stats = const {};
  List<KycApplication> kyc_applications = [];
  List<Map<String, dynamic>> stock_items = [];

  /// Last list query — reused after create/transition so filters stay applied.
  String? _orders_search;
  String? _orders_state;
  String? _orders_source;
  String? _orders_partner_id;
  String? _orders_partner_type;

  SessionUser? get user => auth.user;

  /// Count for a state chip from `/orders/stats` (falls back to cached list).
  int order_stat_count(String api_state) {
    final key = api_state.trim().toUpperCase().replaceAll(' ', '_');
    final by_state = order_stats['by_state'];
    if (by_state is Map) {
      final entry = by_state[key];
      if (entry is Map && entry['count'] is num) {
        return (entry['count'] as num).toInt();
      }
      if (entry is num) return entry.toInt();
    }
    return orders.where((o) => o.api_state == key).length;
  }

  int get order_stats_total {
    final total = order_stats['total_count'];
    if (total is num) return total.toInt();
    final by_state = order_stats['by_state'];
    if (by_state is Map) {
      var sum = 0;
      for (final entry in by_state.values) {
        if (entry is Map && entry['count'] is num) {
          sum += (entry['count'] as num).toInt();
        } else if (entry is num) {
          sum += entry.toInt();
        }
      }
      if (sum > 0) return sum;
    }
    return orders.length;
  }

  void _emit() {
    if (isClosed) return;
    emit(
      SalesState(
        bootstrapping: bootstrapping,
        signed_in: signed_in,
        loading: loading,
        error_message: error_message,
        dashboard: dashboard,
        directory_summary: directory_summary,
        partners: List<Partner>.unmodifiable(partners),
        orders: List<SalesOrder>.unmodifiable(orders),
        order_stats: Map<String, dynamic>.unmodifiable(order_stats),
        kyc_applications: List<KycApplication>.unmodifiable(kyc_applications),
        stock_items: List<Map<String, dynamic>>.unmodifiable(stock_items),
      ),
    );
  }

  Future<void> bootstrap() async {
    bootstrapping = true;
    _emit();
    await auth.load_session();
    signed_in = auth.is_signed_in;
    bootstrapping = false;
    _emit();
    if (signed_in) {
      await refresh_all();
    }
  }

  Future<void> complete_login_from_handoff(String url) async {
    await auth.complete_handoff(url);
    signed_in = true;
    _emit();
    await refresh_all();
  }

  Future<void> complete_oauth_login(OauthLoginResult result) async {
    await auth.complete_oauth_result(result);
    signed_in = true;
    _emit();
    await refresh_all();
  }

  Future<void> logout() async {
    try {
      await _api_client.post(ApiConfig.auth_logout_path);
    } catch (_) {
      // Local clear still required even if remote logout fails.
    }
    await auth.clear_session();
    signed_in = false;
    partners = [];
    orders = [];
    order_stats = const {};
    kyc_applications = [];
    dashboard = DashboardData.empty();
    _emit();
  }

  Future<void> refresh_all() async {
    loading = true;
    error_message = null;
    _emit();
    try {
      await Future.wait([
        refresh_dashboard(),
        refresh_partners(),
        refresh_orders(),
        refresh_order_stats(),
        refresh_kyc(),
        refresh_stock(),
      ]);
    } on ApiException catch (error) {
      error_message = error.message;
      if (error.is_unauthorized) {
        signed_in = false;
      }
    } catch (error) {
      error_message = '$error';
    } finally {
      loading = false;
      _emit();
    }
  }

  Future<void> refresh_dashboard() async {
    dashboard = await sales_repo.fetch_dashboard();
    directory_summary = await sales_repo.fetch_directory_summary();
    _emit();
  }

  Future<void> refresh_partners({
    String? search,
    String? type,
    String? city,
    String? source,
    String? kyc_status,
    bool? is_active,
  }) async {
    final result = await sales_repo.fetch_retailers(
      search: search,
      customer_type: type,
      city: city,
      source: source,
      kyc_status: kyc_status,
      is_active: is_active,
      page_size: 100,
    );
    partners = result.items.map(Partner.from_api).toList();
    _emit();
  }

  Future<Partner> fetch_partner_detail(String id) async {
    final raw = await sales_repo.fetch_retailer(id);
    final partner = Partner.from_api(raw.isEmpty ? {'_id': id} : raw);
    final index = partners.indexWhere((item) => item.id == id);
    if (index != -1) {
      partners[index] = partner;
      _emit();
    }
    return partner;
  }

  /// Order / invoice retailer picker — same contract as web PartnerSelect:
  /// active partners, server search, page_size 30 (excludes Installers by default).
  Future<List<Partner>> search_order_retailers({String search = ''}) async {
    final result = await sales_repo.fetch_retailers(
      page: 1,
      page_size: 30,
      search: search.trim().isEmpty ? null : search.trim(),
      is_active: true,
    );
    return result.items.map(Partner.from_api).toList();
  }

  /// New Order partner picker — web `searchPartners` / PartnerSelect (`customer_type=ALL`).
  Future<List<Partner>> search_order_partners({String search = ''}) async {
    final result = await sales_repo.fetch_retailers(
      page: 1,
      page_size: 30,
      search: search.trim().isEmpty ? null : search.trim(),
      customer_type: 'ALL',
      is_active: true,
    );
    return result.items.map(Partner.from_api).toList();
  }

  /// Partner detail + ledger balance for New Order summary / credit checks.
  Future<({Partner partner, Map<String, dynamic> balance})>
  fetch_order_partner_context(String partner_id) async {
    final partner = await fetch_partner_detail(partner_id);
    Map<String, dynamic> balance = const {};
    try {
      balance = await sales_repo.api.fetch_partner_balance(partner_id);
    } catch (_) {
      balance = const {};
    }
    return (partner: partner, balance: balance);
  }

  /// Product catalogue + price list + inventory prices for New Order.
  Future<
      ({
        List<Map<String, dynamic>> products,
        List<Map<String, dynamic>> price_variants,
        Map<String, double> inventory_by_sku,
        Map<String, double> inventory_by_name,
      })> fetch_new_order_catalog({String partner_type = 'RETAILER'}) async {
    List<Map<String, dynamic>> catalog_items = const [];
    try {
      final catalog = await sales_repo.fetch_product_catalog(
        page: 1,
        page_size: 100,
        status: 'active',
      );
      catalog_items = catalog.items
          .where(
            (p) =>
                '${p['status'] ?? ''}'.toLowerCase() != 'draft',
          )
          .toList();
    } catch (_) {
      catalog_items = const [];
    }

    List<Map<String, dynamic>> price_variants = const [];
    try {
      final order_catalog =
          await sales_repo.fetch_order_catalog(partner_type: partner_type);
      final variants = order_catalog['variants'];
      if (variants is List) {
        price_variants = variants
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    } catch (_) {
      price_variants = const [];
    }
    if (price_variants.isEmpty) {
      price_variants = battery_po_variants
          .map(
            (v) => {
              'variant_key': v.variant_key,
              'label': v.label,
              'product_name': v.product_name,
              'sku_code': v.sku_code,
              'uom': v.uom,
              'default_unit_price_pkr': v.default_unit_price_pkr,
            },
          )
          .toList();
    }

    final inventory_by_sku = <String, double>{};
    final inventory_by_name = <String, double>{};
    try {
      final summary = await sales_repo.fetch_stock_summary();
      final rows = summary['sku_position'];
      if (rows is List) {
        for (final row in rows.whereType<Map>()) {
          final price = (row['unit_price_pkr'] as num?)?.toDouble() ?? 0;
          if (price <= 0) continue;
          final sku = '${row['sku_code'] ?? ''}'.trim().toUpperCase();
          final name = '${row['name'] ?? ''}'.trim().toUpperCase();
          if (sku.isNotEmpty) inventory_by_sku[sku] = price;
          if (name.isNotEmpty) inventory_by_name[name] = price;
        }
      }
    } catch (_) {
      // Catalogue / static fallback still works.
    }

    double resolve_price(Map<String, dynamic> product_like) {
      final own = extract_product_price(product_like);
      if (own != null) return own;
      final variant_key =
          '${product_like['variant_key'] ?? map_variant_key(product_like)}';
      for (final v in price_variants) {
        if ('${v['variant_key']}' == variant_key) {
          final n = (v['default_unit_price_pkr'] as num?)?.toDouble() ??
              (v['unit_price_pkr'] as num?)?.toDouble() ??
              0;
          if (n > 0) return n;
        }
      }
      final code =
          '${product_like['product_code'] ?? product_like['sku_code'] ?? ''}'
              .toUpperCase();
      for (final v in price_variants) {
        if ('${v['sku_code'] ?? ''}'.toUpperCase() == code) {
          final n = (v['default_unit_price_pkr'] as num?)?.toDouble() ??
              (v['unit_price_pkr'] as num?)?.toDouble() ??
              0;
          if (n > 0) return n;
        }
      }
      if (code.isNotEmpty && inventory_by_sku.containsKey(code)) {
        return inventory_by_sku[code]!;
      }
      final name =
          '${product_like['name'] ?? product_like['product_name'] ?? ''}'
              .trim()
              .toUpperCase();
      if (name.isNotEmpty && inventory_by_name.containsKey(name)) {
        return inventory_by_name[name]!;
      }
      if (variant_key.isNotEmpty &&
          variant_key != 'CUSTOM' &&
          variant_key != 'X8') {
        final inv_sku = 'CX-BATT-$variant_key';
        if (inventory_by_sku.containsKey(inv_sku)) {
          return inventory_by_sku[inv_sku]!;
        }
      }
      return 0;
    }

    final products = <Map<String, dynamic>>[];
    if (catalog_items.isNotEmpty) {
      for (final p in catalog_items) {
        final variant_key = map_variant_key(p);
        final mapped = {...p, 'variant_key': variant_key};
        products.add({
          'key': '${p['product_code'] ?? p['id'] ?? ''}',
          'product_code': p['product_code'],
          'name': p['name'] ?? p['product_code'],
          'family': p['family'] ?? '',
          'category': p['category'] ?? '',
          'variant_key': variant_key,
          'id': p['id'],
          'product_id': p['id'],
          'unit_price_pkr': resolve_price(mapped),
        });
      }
    } else {
      for (final v in price_variants) {
        products.add({
          'key': '${v['sku_code'] ?? v['variant_key']}',
          'product_code': v['sku_code'],
          'name': v['product_name'] ?? v['label'],
          'family': '',
          'category': 'battery',
          'variant_key': v['variant_key'],
          'id': v['variant_key'],
          'product_id': null,
          'unit_price_pkr':
              (v['default_unit_price_pkr'] as num?)?.toDouble() ??
                  (v['unit_price_pkr'] as num?)?.toDouble() ??
                  0,
        });
      }
    }

    return (
      products: products,
      price_variants: price_variants,
      inventory_by_sku: inventory_by_sku,
      inventory_by_name: inventory_by_name,
    );
  }

  /// Normalize `/orders/stats` like web `normalize_order_stats`.
  Map<String, dynamic> _normalize_order_stats(Map<String, dynamic>? raw) {
    if (raw == null || raw.isEmpty) return const {};
    final by_state = <String, Map<String, num>>{};
    var total_count = 0;
    var total_pkr = 0.0;
    raw.forEach((state, val) {
      if (val is Map && val.containsKey('count')) {
        final count = (val['count'] as num?)?.toInt() ?? 0;
        final pkr = (val['total_pkr'] as num?)?.toDouble() ?? 0;
        by_state[state.toUpperCase()] = {'count': count, 'total_pkr': pkr};
        total_count += count;
        total_pkr += pkr;
      } else if (val is num) {
        by_state[state.toUpperCase()] = {'count': val, 'total_pkr': 0};
        total_count += val.toInt();
      }
    });
    return {
      'by_state': by_state,
      'total_count': total_count,
      'total_pkr': total_pkr,
    };
  }

  Future<void> refresh_order_stats() async {
    final raw = await sales_repo.fetch_order_stats();
    order_stats = _normalize_order_stats(raw);
    _emit();
  }

  /// List orders — same filters as web `useOrdersViewModel` query params.
  Future<void> refresh_orders({
    String? search,
    String? state,
    String? source,
    String? partner_id,
    String? partner_type,
    int page = 1,
    int page_size = 20,
    bool remember_filters = true,
  }) async {
    if (remember_filters) {
      _orders_search = search;
      _orders_state = state;
      _orders_source = source;
      _orders_partner_id = partner_id;
      _orders_partner_type = partner_type;
    }
    final result = await sales_repo.fetch_orders(
      page: page,
      page_size: page_size,
      search: search,
      state: state,
      source: source,
      partner_id: partner_id,
      partner_type: partner_type,
    );
    orders = result.items.map(SalesOrder.from_api).toList();
    _emit();
  }

  Future<void> _refresh_orders_with_last_filters() async {
    await Future.wait([
      refresh_orders(
        search: _orders_search,
        state: _orders_state,
        source: _orders_source,
        partner_id: _orders_partner_id,
        partner_type: _orders_partner_type,
      ),
      refresh_order_stats(),
    ]);
  }

  /// Live detail — same as web `fetchOrderById`.
  Future<SalesOrder> fetch_order_detail(String id) async {
    final raw = await sales_repo.fetch_order(id);
    final parsed = SalesOrder.from_api(raw.isEmpty ? {'_id': id} : raw);
    _replace_order(parsed);
    _emit();
    return parsed;
  }

  /// Factory Pulse batches for a WO — web `fetchWorkOrderBatches`.
  Future<Map<String, dynamic>> fetch_work_order_batches(
    String work_order_id,
  ) =>
      sales_repo.fetch_work_order_batches(work_order_id);

  Future<void> refresh_kyc({
    String? state,
    String? partner_type,
    String? search,
  }) async {
    final result = await sales_repo.fetch_kyc(
      state: state,
      partner_type: partner_type,
      search: search,
    );
    kyc_applications = result.items.map(KycApplication.from_api).toList();
    _emit();
  }

  Future<void> refresh_stock() async {
    stock_items = await sales_repo.fetch_stock();
    _emit();
  }

  Future<Map<String, dynamic>> register_partner(
    Map<String, dynamic> payload,
  ) async {
    final created = await sales_repo.register_partner(payload);
    await refresh_partners();
    await refresh_dashboard();
    return created;
  }

  /// Create PO — same endpoint as web `createPO` (`POST /admin/sp/orders/po`).
  Future<SalesOrder> create_purchase_order({
    required String partner_id,
    required List<Map<String, dynamic>> lines,
    String partner_type = 'RETAILER',
    String notes = '',
    String order_type = 'STANDARD',
    String payment_type = 'FULL',
    String currency = 'PKR',
    String? payment_terms,
    double? advance_payment_pkr,
  }) async {
    final pay = payment_type.toUpperCase();
    final created = await sales_repo.create_po({
      'partner_id': partner_id,
      'partner_type': partner_type.toUpperCase().replaceAll(' ', '_'),
      'order_type': order_type.toUpperCase(),
      'currency': currency,
      'payment_type': pay,
      if (pay == 'CREDIT' || pay == 'PARTIAL') 'payment_terms': payment_terms,
      if (pay == 'PARTIAL' && advance_payment_pkr != null)
        'advance_payment_pkr': advance_payment_pkr,
      'notes': notes.isNotEmpty ? notes : null,
      'lines': lines,
    });
    try {
      await _refresh_orders_with_last_filters();
      await refresh_dashboard();
    } catch (_) {
      // Create succeeded; list refresh is best-effort.
    }
    if (created.isNotEmpty) {
      final parsed = SalesOrder.from_api(created);
      _replace_order(parsed);
      _emit();
      return parsed;
    }
    return orders.isNotEmpty
        ? orders.first
        : SalesOrder(
            id: 'PO',
            partnerName: '',
            date: DateTime.now(),
            state: 'Sent to factory',
            lines: const [],
            source: 'Sales Portal',
          );
  }

  /// Full New Order submit — web `useNewOrderViewModel` create mutation:
  /// `POST /orders/po` → create Factory Pulse WOs → attach on PO.
  Future<
      ({
        SalesOrder order,
        List<Map<String, dynamic>> work_orders,
        List<Map<String, dynamic>> wo_errors,
      })> create_new_order({
    required String partner_id,
    required String partner_type,
    required List<Map<String, dynamic>> lines,
    required List<Map<String, dynamic>> wo_lines,
    String payment_type = 'FULL',
    String? payment_terms,
    double? advance_payment_pkr,
  }) async {
    final pay = payment_type.toUpperCase();
    final po_payload = <String, dynamic>{
      'partner_id': partner_id,
      'partner_type': partner_type.toUpperCase().replaceAll(' ', '_'),
      'order_type': 'STANDARD',
      'currency': 'PKR',
      'payment_type': pay,
      'payment_terms':
          (pay == 'CREDIT' || pay == 'PARTIAL') ? payment_terms : null,
      if (pay == 'PARTIAL' && advance_payment_pkr != null)
        'advance_payment_pkr': advance_payment_pkr,
      'notes': null,
      'lines': lines,
    };
    final created = await sales_repo.create_po(po_payload);
    final order = created.isNotEmpty
        ? SalesOrder.from_api(created)
        : SalesOrder(
            id: 'PO',
            partnerName: '',
            date: DateTime.now(),
            state: 'Sent to factory',
            lines: const [],
            source: 'Sales Portal',
            mongo_id: '${created['_id'] ?? ''}',
            raw: created,
          );
    final order_id = order.transition_id;
    final po_ref = order.id.isNotEmpty
        ? order.id
        : (order_id.isNotEmpty ? 'PO-$order_id' : 'PO-${DateTime.now().millisecondsSinceEpoch}');

    final default_wo_due = plus_days_iso(14);
    final work_orders = <Map<String, dynamic>>[];
    final wo_errors = <Map<String, dynamic>>[];

    for (final line in wo_lines) {
      final manufacture_qty =
          (line['manufacture_qty'] as num?)?.toInt() ??
              (line['quantity'] as num?)?.toInt() ??
              0;
      final product_id = '${line['product_id'] ?? ''}'.trim();
      if (manufacture_qty <= 0 || product_id.isEmpty) continue;
      final product_name = '${line['product_name'] ?? line['sku_code'] ?? 'product'}';
      final site_name = '${line['site_name'] ?? ''}';
      try {
        final auto_notes = [
          'Sales Portal · $product_name',
          if (site_name.isNotEmpty) 'Shop: $site_name',
          'Work order qty $manufacture_qty',
          'Ref $po_ref',
        ].join(' · ');
        final wo = await sales_repo.create_work_order({
          'product_id': product_id,
          'quantity_ordered': manufacture_qty,
          'priority': 'high',
          'due_date': default_wo_due,
          'customer_reference': po_ref,
          'is_stock_wo': false,
          'source': 'sales_portal',
          'notes': auto_notes,
        });
        final wo_doc = wo['work_order'] is Map
            ? Map<String, dynamic>.from(wo['work_order'] as Map)
            : wo;
        final wo_id = '${wo_doc['id'] ?? wo_doc['work_order_id'] ?? ''}'.trim();
        final wo_number =
            '${wo_doc['order_number'] ?? wo_doc['work_order_number'] ?? ''}'
                .trim();
        if (wo_id.isEmpty && wo_number.isEmpty) {
          wo_errors.add({
            'kind': 'create',
            'label': product_name,
            'message': 'Factory Pulse WO for $product_name returned no id.',
          });
          continue;
        }
        work_orders.add({
          'id': wo_id.isEmpty ? null : wo_id,
          'work_order_id': wo_id.isEmpty ? null : wo_id,
          'order_number': wo_number.isEmpty ? null : wo_number,
          'work_order_number': wo_number.isEmpty ? null : wo_number,
          'barcode': wo_doc['barcode'] ?? (wo_number.isEmpty ? null : wo_number),
          'status': wo_doc['status'],
          'priority': wo_doc['priority'] ?? 'high',
          'product_id': wo_doc['product_id'] ?? product_id,
          'product_code':
              wo_doc['product_code'] ?? line['sku_code'],
          'product_name': line['product_name'] ?? wo_doc['product_name'],
          'quantity_ordered':
              (wo_doc['quantity_ordered'] as num?)?.toInt() ?? manufacture_qty,
          'due_date': to_date_only(wo_doc['due_date'], default_wo_due),
          'customer_reference':
              wo_doc['customer_reference'] ?? po_ref,
          'source': wo_doc['source'] ?? 'sales_portal',
          'is_stock_wo': false,
          'site_name': site_name.isEmpty ? null : site_name,
        });
      } catch (err) {
        final message = err is ApiException
            ? err.message
            : '$err';
        wo_errors.add({
          'kind': 'create',
          'label': product_name,
          'message': message.isEmpty ? 'Work order create failed' : message,
        });
      }
    }

    if (order_id.isNotEmpty && work_orders.isNotEmpty) {
      try {
        await sales_repo.attach_factory_work_orders(
          order_id: order_id,
          work_orders: work_orders,
        );
      } catch (err) {
        final message = err is ApiException ? err.message : '$err';
        wo_errors.add({
          'kind': 'attach',
          'label': 'attach',
          'message': message.isEmpty
              ? 'Failed to save work orders on order'
              : message,
        });
      }
    }

    try {
      await _refresh_orders_with_last_filters();
      await refresh_dashboard();
    } catch (_) {
      // Create succeeded; refresh is best-effort.
    }
    _replace_order(order);
    _emit();
    return (order: order, work_orders: work_orders, wo_errors: wo_errors);
  }

  /// PATCH `/admin/sp/orders/:id/transition` — same call as web Orders.
  Future<SalesOrder> transition_order_state(
    SalesOrder order, {
    required String new_state,
    String? notes,
  }) async {
    final id = order.transition_id;
    if (id.isEmpty) {
      throw ApiException(
        message: 'This order has no id, so its status cannot be changed.',
      );
    }
    final updated = await sales_repo.transition_order(
      id: id,
      new_state: new_state,
      notes: notes,
    );
    try {
      await _refresh_orders_with_last_filters();
      await refresh_dashboard();
    } catch (_) {
      // The transition already succeeded. Keep the PATCH body if refresh fails.
    }
    if (updated.isNotEmpty) {
      final parsed = SalesOrder.from_api(updated);
      _replace_order(parsed);
      _emit();
      return parsed;
    }
    for (final item in orders) {
      if (item.transition_id == id || item.id == order.id) return item;
    }
    return order;
  }

  void _replace_order(SalesOrder parsed) {
    final index = orders.indexWhere(
      (item) =>
          item.transition_id == parsed.transition_id || item.id == parsed.id,
    );
    if (index == -1) {
      orders.insert(0, parsed);
      return;
    }
    orders[index] = parsed;
  }

  /// Cancel a draft — web Orders list/detail `delete` → transition CANCELLED.
  Future<SalesOrder> cancel_draft(SalesOrder order) async {
    if (order.api_state != 'DRAFT') {
      throw ApiException(message: 'Only draft orders can be cancelled.');
    }
    return transition_order_state(
      order,
      new_state: 'CANCELLED',
      notes: 'Cancelled from orders list.',
    );
  }

  void updatePartnerKyc(Partner partner, String state) {
    final index = partners.indexWhere((item) => item.id == partner.id);
    if (index == -1) return;
    partners[index] = partner.copyWith(kycState: state);
    _emit();
  }

  /// Creates a KYC application (web KYC002) and returns the created record.
  Future<KycApplication> start_kyc_for_retailer(Partner partner) async {
    final created = await sales_repo.create_kyc({
      'partner_id': partner.id,
      'partner_type': partner.api_type,
      'partner_name': partner.name,
      if (partner.email.isNotEmpty) 'partner_email': partner.email,
      if (partner.ntn.isNotEmpty) 'ntn_number': partner.ntn,
      if (partner.company.isNotEmpty) 'business_name': partner.company,
      if (partner.city.isNotEmpty) 'city': partner.city,
    });
    await refresh_kyc();
    await refresh_partners();
    if (created.isNotEmpty) {
      return KycApplication.from_api(created);
    }
    final match = kyc_applications.where(
      (app) => app.partner_id == partner.id || app.partner_name == partner.name,
    );
    if (match.isNotEmpty) return match.first;
    return KycApplication(
      id: '',
      partner_name: partner.name,
      type: partner.type,
      state: 'Application',
      updated_at: DateTime.now(),
      partner_id: partner.id,
      email: partner.email,
    );
  }

  Future<Map<String, dynamic>> submit_kyc_profile({
    required String kyc_id,
    required Map<String, dynamic> form_responses,
    String? form_version_id,
  }) async {
    final updated = await sales_repo.update_kyc_profile(kyc_id, {
      'form_responses': form_responses,
      if (form_version_id != null && form_version_id.isNotEmpty)
        'form_version_id': form_version_id,
    });
    await refresh_kyc();
    return updated;
  }

  Future<Map<String, dynamic>> transition_kyc_state({
    required String kyc_id,
    required String new_state,
    required String notes,
    String? rejection_reason,
  }) async {
    final updated = await sales_repo.transition_kyc(
      id: kyc_id,
      new_state: new_state,
      notes: notes,
      rejection_reason: rejection_reason,
    );
    await refresh_kyc();
    await refresh_partners();
    return updated;
  }

  Future<Partner> update_partner_profile(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final updated = await sales_repo.update_retailer(id, payload);
    final partner = Partner.from_api(updated.isEmpty ? {'_id': id} : updated);
    final index = partners.indexWhere((item) => item.id == id);
    if (index != -1) {
      partners[index] = partner;
    } else {
      partners.insert(0, partner);
    }
    _emit();
    return partner;
  }

  Future<void> delete_partner(String id) async {
    await sales_repo.delete_retailer(id);
    partners.removeWhere((item) => item.id == id);
    _emit();
    await refresh_dashboard();
  }

  /// Prospects / leads — local to Leads screens (not shell-wide state).
  Future<({List<Prospect> items, int total, int total_pages})> fetch_prospects({
    int page = 1,
    int page_size = 20,
    String? search,
    String? status,
    String? prospect_type,
    String? city,
    String? follow_up,
  }) async {
    final result = await sales_repo.fetch_prospects(
      page: page,
      page_size: page_size,
      search: search,
      status: status,
      prospect_type: prospect_type,
      city: city,
      follow_up: follow_up,
    );
    return (
      items: result.items.map(Prospect.from_api).toList(),
      total: result.total,
      total_pages: result.total_pages,
    );
  }

  Future<Prospect> fetch_prospect(String id) async {
    final raw = await sales_repo.fetch_prospect(id);
    return Prospect.from_api(raw.isEmpty ? {'_id': id} : raw);
  }

  Future<Prospect> create_prospect(Map<String, dynamic> payload) async {
    final raw = await sales_repo.create_prospect(payload);
    return Prospect.from_api(raw);
  }

  Future<Prospect> update_prospect(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final raw = await sales_repo.update_prospect(id, payload);
    return Prospect.from_api(raw.isEmpty ? {'_id': id, ...payload} : raw);
  }

  Future<Prospect> update_prospect_status({
    required String id,
    required String status,
    String? notes,
  }) async {
    final raw = await sales_repo.update_prospect_status(
      id: id,
      status: status,
      notes: notes,
    );
    return Prospect.from_api(
      raw.isEmpty ? {'_id': id, 'status': status} : raw,
    );
  }

  Future<void> delete_prospect(String id) async {
    await sales_repo.delete_prospect(id);
  }

  @override
  Future<void> close() {
    _api_client.dispose();
    return super.close();
  }
}
