import 'package:http/http.dart' as http;

import '../config/api_config.dart';
import '../models/api_response.dart';
import '../models/dashboard_data.dart';
import 'api_client.dart';

/// Sales Portal admin SP APIs used by the three mobile modules.
class SalesApi {
  SalesApi(this._client);

  final ApiClient _client;

  Future<DashboardData> fetch_dashboard() async {
    final response = await _client.get<DashboardData>(
      ApiConfig.dashboard_path,
      parse: (raw) => DashboardData.from_json(
        Map<String, dynamic>.from(raw as Map),
      ),
    );
    return response.db_data ?? DashboardData.empty();
  }

  Future<DirectorySummary> fetch_directory_summary() async {
    final response = await _client.get<DirectorySummary>(
      ApiConfig.retailers_summary_path,
      parse: (raw) => DirectorySummary.from_json(
        Map<String, dynamic>.from(raw as Map),
      ),
    );
    return response.db_data ?? DirectorySummary.empty();
  }

  /// Directory / order-picker retailers.
  /// Matches sales portal `fetchRetailers` / `entitySearchOptions.searchRetailers`.
  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_retailers({
    int page = 1,
    int page_size = 50,
    String? search,
    String? customer_type,
    String? city,
    String? source,
    String? kyc_status,
    bool? is_active,
    bool? needs_kyc,
  }) async {
    final query = <String, String>{
      'page': '$page',
      'page_size': '$page_size',
      if (search != null && search.isNotEmpty) 'search': search,
      if (customer_type != null &&
          customer_type.isNotEmpty &&
          customer_type != 'All')
        'customer_type': customer_type.toUpperCase().replaceAll(' ', '_'),
      if (city != null && city.isNotEmpty) 'city': city,
      if (source != null && source.isNotEmpty) 'source': source,
      if (kyc_status != null &&
          kyc_status.isNotEmpty &&
          kyc_status != 'All')
        'kyc_status': kyc_status.toUpperCase().replaceAll(' ', '_'),
      if (is_active != null) 'is_active': is_active ? 'true' : 'false',
      if (needs_kyc == true) 'needs_kyc': 'true',
    };
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.retailers_path,
      query: query,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  Future<Map<String, dynamic>> fetch_retailer(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.retailers_path}/$id',
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_retailer(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.put<Map<String, dynamic>>(
      '${ApiConfig.retailers_path}/$id',
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<void> delete_retailer(String id) async {
    await _client.delete('${ApiConfig.retailers_path}/$id');
  }

  Future<Map<String, dynamic>> fetch_credit_summary(String partner_id) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.retailer_credit_summary_path(partner_id),
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    // Some payloads nest the summary under a child key.
    for (final key in ['summary', 'credit', 'credit_summary', 'item', 'data']) {
      final nested = data[key];
      if (nested is Map) {
        return {
          ...data,
          ...Map<String, dynamic>.from(nested),
        };
      }
    }
    return data;
  }

  /// Approve / update credit limit — web `updateRetailer` with credit fields.
  Future<Map<String, dynamic>> update_partner_credit({
    required String partner_id,
    required num credit_limit_pkr,
    String? credit_limit_note,
  }) async {
    return update_retailer(partner_id, {
      'credit_limit_pkr': credit_limit_pkr,
      if (credit_limit_note != null && credit_limit_note.trim().isNotEmpty)
        'credit_limit_note': credit_limit_note.trim(),
    });
  }

  /// Manual credit usage / repayment — web `recordPartnerCreditUsage`.
  /// [kind]: `USAGE` or `RELEASE` (repayment / reduce used).
  Future<Map<String, dynamic>> record_partner_credit_usage({
    required String partner_id,
    required num amount_pkr,
    String kind = 'USAGE',
    String? note,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      '${ApiConfig.retailers_path}/$partner_id/credit-usage',
      body: {
        'amount_pkr': amount_pkr,
        'kind': kind,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> add_retailer_shop({
    required String retailer_id,
    required Map<String, dynamic> shop,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.retailer_shops_path(retailer_id),
      body: {'shop': shop},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_retailer_shop({
    required String retailer_id,
    required String shop_id,
    required Map<String, dynamic> shop,
  }) async {
    final response = await _client.put<Map<String, dynamic>>(
      '${ApiConfig.retailer_shops_path(retailer_id)}/${Uri.encodeComponent(shop_id)}',
      body: {'shop': shop},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<void> delete_retailer_shop({
    required String retailer_id,
    required String shop_id,
  }) async {
    await _client.delete(
      '${ApiConfig.retailer_shops_path(retailer_id)}/${Uri.encodeComponent(shop_id)}',
    );
  }

  Future<Map<String, dynamic>> add_distributor_warehouse({
    required String distributor_id,
    required Map<String, dynamic> warehouse,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.distributor_warehouses_path(distributor_id),
      body: {'warehouse': warehouse},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_distributor_warehouse({
    required String distributor_id,
    required String warehouse_id,
    required Map<String, dynamic> warehouse,
  }) async {
    final response = await _client.put<Map<String, dynamic>>(
      '${ApiConfig.distributor_warehouses_path(distributor_id)}/${Uri.encodeComponent(warehouse_id)}',
      body: {'warehouse': warehouse},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<void> delete_distributor_warehouse({
    required String distributor_id,
    required String warehouse_id,
  }) async {
    await _client.delete(
      '${ApiConfig.distributor_warehouses_path(distributor_id)}/${Uri.encodeComponent(warehouse_id)}',
    );
  }

  Future<Map<String, dynamic>> add_distributor_coverage({
    required String distributor_id,
    required Map<String, dynamic> coverage_area,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.distributor_coverage_path(distributor_id),
      body: {'coverage_area': coverage_area},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<void> delete_distributor_coverage({
    required String distributor_id,
    required String coverage_id,
  }) async {
    await _client.delete(
      '${ApiConfig.distributor_coverage_path(distributor_id)}/${Uri.encodeComponent(coverage_id)}',
    );
  }

  Future<Map<String, dynamic>> fetch_invoice(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.invoices_path}/${Uri.encodeComponent(id)}',
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    // Some endpoints wrap the invoice under a nested key.
    for (final key in ['invoice', 'item', 'data']) {
      final nested = data[key];
      if (nested is Map) return Map<String, dynamic>.from(nested);
    }
    return data;
  }

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_invoice_ledger({
    required String partner_id,
    int page = 1,
    int page_size = 30,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.invoices_path}/ledger/${Uri.encodeComponent(partner_id)}',
      query: {
        'page': '$page',
        'page_size': '$page_size',
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ??
            (data['entries'] as List?) ??
            const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_partner_ledger({
    required String partner_id,
    int page = 1,
    int page_size = 30,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.ledger_path}/partner/${Uri.encodeComponent(partner_id)}',
      query: {
        'page': '$page',
        'page_size': '$page_size',
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ??
            (data['entries'] as List?) ??
            const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  /// COMPLETED PO → invoice — web `createInvoiceFromCompletedOrder`.
  Future<Map<String, dynamic>> create_invoice_from_completed_order({
    required String order_id,
    num? amount_pkr,
    bool push_fincore = true,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      '${ApiConfig.invoices_path}/from-completed-order',
      body: {
        'order_id': order_id,
        'push_fincore': push_fincore,
        if (amount_pkr != null) 'amount_pkr': amount_pkr,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> send_partner_phone_otp(String partner_id) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.retailer_phone_otp_send_path(partner_id),
      body: const {},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> verify_partner_phone_otp({
    required String partner_id,
    required String challenge_id,
    required String otp,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.retailer_phone_otp_verify_path(partner_id),
      body: {'challenge_id': challenge_id, 'otp': otp},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> fetch_partner_balance(String partner_id) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.partner_balance_path(partner_id),
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_partner_invoices({
    required String partner_id,
    int page = 1,
    int page_size = 30,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.invoices_path,
      query: {
        'page': '$page',
        'page_size': '$page_size',
        'partner_id': partner_id,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  Future<Map<String, dynamic>> register_partner(
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.register_oneid_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Pre-registration lookup — tenant local + OneID by email/phone.
  /// Same as web `lookupPartnerBeforeRegister`.
  Future<Map<String, dynamic>> lookup_oneid({
    String? email,
    String? phone,
    String country_code = 'PK',
    String partner_type = 'RETAILER',
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.register_lookup_path,
      query: {
        'partner_type': partner_type.toUpperCase(),
        'country_code': country_code.toUpperCase(),
        if (email != null && email.trim().isNotEmpty)
          'email': email.trim().toLowerCase(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Dropdown catalogs for onboarding (business types, scales, shop formats…).
  Future<Map<String, dynamic>> fetch_customer_registration_types() async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.customer_types_path,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Registration phone OTP — path varies by partner type.
  Future<Map<String, dynamic>> send_registration_phone_otp({
    required String partner_type,
    required String phone,
    String country_code = 'PK',
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      _registration_otp_path(partner_type, verify: false),
      body: {
        'phone': phone.trim(),
        'country_code': country_code.toUpperCase(),
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> verify_registration_phone_otp({
    required String partner_type,
    required String phone,
    required String otp,
    required String challenge_id,
    String country_code = 'PK',
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      _registration_otp_path(partner_type, verify: true),
      body: {
        'phone': phone.trim(),
        'otp': otp.trim(),
        'challenge_id': challenge_id,
        'country_code': country_code.toUpperCase(),
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  String _registration_otp_path(String partner_type, {required bool verify}) {
    final key = partner_type.toUpperCase().replaceAll(' ', '_');
    // Distributor reuses retailer OTP endpoints (web modal fallback).
    final segment = switch (key) {
      'CORPORATE' => 'corporate',
      'INSTALLER' => 'installer-admin',
      'END_USER' => 'end-user',
      _ => 'retailer',
    };
    final action = verify ? 'verify' : 'send';
    return '${ApiConfig.register_oneid_path}/$segment/otp/$action';
  }

  Future<({List<Map<String, dynamic>> items, int total})> fetch_kyc({
    int page = 1,
    int limit = 50,
    String? state,
    String? partner_type,
    String? search,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.kyc_path,
      query: {
        'page': '$page',
        'limit': '$limit',
        if (state != null && state.isNotEmpty && state != 'All')
          'state': state.toUpperCase().replaceAll(' ', '_'),
        if (partner_type != null &&
            partner_type.isNotEmpty &&
            partner_type != 'All')
          'partner_type': partner_type.toUpperCase().replaceAll(' ', '_'),
        if (search != null && search.isNotEmpty) 'search': search,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final total = (data['total'] as num?)?.toInt() ?? items.length;
    return (items: items, total: total);
  }

  Future<Map<String, dynamic>> fetch_kyc_application(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.kyc_path}/$id',
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> create_kyc(Map<String, dynamic> payload) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.kyc_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_kyc_profile(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.patch<Map<String, dynamic>>(
      ApiConfig.kyc_profile_path(id),
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> transition_kyc({
    required String id,
    required String new_state,
    required String notes,
    String? rejection_reason,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.kyc_transition_path(id),
      body: {
        'new_state': new_state,
        'notes': notes,
        if (rejection_reason != null && rejection_reason.isNotEmpty)
          'rejection_reason': rejection_reason,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<List<Map<String, dynamic>>> fetch_kyc_document_types() async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.kyc_document_types_path,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    return ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<Map<String, dynamic>> upload_kyc_document({
    required String kyc_id,
    required String document_type,
    required String file_path,
    required String file_name,
  }) async {
    final file = await http.MultipartFile.fromPath(
      'file',
      file_path,
      filename: file_name,
    );
    final response = await _client.post_multipart<Map<String, dynamic>>(
      ApiConfig.kyc_document_upload_path(kyc_id),
      fields: {'document_type': document_type},
      files: [file],
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// List orders — same query contract as web `fetchOrders`.
  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_orders({
    int page = 1,
    int page_size = 20,
    String? search,
    String? state,
    String? source,
    String? partner_id,
    String? partner_type,
    String sort_by = 'created_at',
    String sort_dir = 'desc',
  }) async {
    final query = <String, String>{
      'page': '$page',
      'page_size': '$page_size',
      if (search != null && search.isNotEmpty) 'search': search,
      if (state != null && state.isNotEmpty && state != 'All')
        'state': state.toUpperCase().replaceAll(' ', '_'),
      if (source != null && source.isNotEmpty)
        'source': source.toUpperCase().replaceAll(' ', '_'),
      if (partner_id != null && partner_id.isNotEmpty) 'partner_id': partner_id,
      if (partner_type != null &&
          partner_type.isNotEmpty &&
          partner_type != 'All')
        'partner_type': partner_type.toUpperCase().replaceAll(' ', '_'),
      if (sort_by.isNotEmpty) 'sort_by': sort_by,
      if (sort_dir.isNotEmpty) 'sort_dir': sort_dir,
    };
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.orders_path,
      query: query,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  Future<Map<String, dynamic>> fetch_order(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      '${ApiConfig.orders_path}/$id',
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>?> fetch_order_stats() async {
    try {
      final response = await _client.get<Map<String, dynamic>>(
        ApiConfig.orders_stats_path,
        parse: (raw) => Map<String, dynamic>.from(raw as Map),
      );
      return response.db_data;
    } on ApiException {
      return null;
    }
  }

  Future<Map<String, dynamic>> create_po(Map<String, dynamic> payload) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.orders_po_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> transition_order({
    required String id,
    required String new_state,
    String? notes,
  }) async {
    final response = await _client.patch<Map<String, dynamic>>(
      '${ApiConfig.orders_path}/$id/transition',
      body: {
        'new_state': new_state,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Create delivery (sp_dispatch) — web `createDispatch`.
  Future<Map<String, dynamic>> create_dispatch(
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.dispatch_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// List deliveries — web `fetchDispatches`.
  Future<
      ({
        List<Map<String, dynamic>> items,
        Map<String, dynamic> meta,
        Map<String, dynamic> stats,
      })> fetch_dispatches({
    int page = 1,
    int page_size = 20,
    String? state,
    String? search,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.dispatch_path,
      query: {
        'page': '$page',
        'page_size': '$page_size',
        if (state != null && state.isNotEmpty) 'state': state,
        if (search != null && search.isNotEmpty) 'search': search,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ??
          {
            'page': data['page'] ?? page,
            'page_size': data['limit'] ?? page_size,
            'total_count': data['total'] ?? items.length,
          },
    );
    final stats = Map<String, dynamic>.from(
      (data['stats'] as Map?) ?? const {},
    );
    return (items: items, meta: meta, stats: stats);
  }

  /// Single delivery — web `fetchDispatch`.
  Future<Map<String, dynamic>> fetch_dispatch(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.dispatch_item_path(id),
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    for (final key in ['dispatch', 'delivery', 'item', 'data']) {
      final nested = data[key];
      if (nested is Map) return Map<String, dynamic>.from(nested);
    }
    return data;
  }

  /// Delivery stats — web `fetchFulfillmentStats`.
  Future<Map<String, dynamic>> fetch_dispatch_stats() async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.dispatch_stats_path,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Transition delivery state — web `transitionDispatch`.
  Future<Map<String, dynamic>> transition_dispatch({
    required String id,
    required String new_state,
    String? notes,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.dispatch_transition_path(id),
      body: {
        'new_state': new_state,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// MES product catalogue — web `fetchProductCatalog`.
  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_product_catalog({
    int page = 1,
    int page_size = 100,
    String? search,
    String? status,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.product_catalog_products_path,
      query: {
        'page': '$page',
        'page_size': '$page_size',
        if (search != null && search.isNotEmpty) 'search': search,
        if (status != null && status.isNotEmpty) 'status': status,
      },
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = Map<String, dynamic>.from(
      (data['meta'] as Map?) ?? const {},
    );
    return (items: items, meta: meta);
  }

  /// Live order price catalog — web `fetchOrderCatalog`.
  Future<Map<String, dynamic>> fetch_order_catalog({
    String? partner_type,
  }) async {
    try {
      final response = await _client.get<Map<String, dynamic>>(
        ApiConfig.price_lists_catalog_path,
        query: {
          if (partner_type != null && partner_type.isNotEmpty)
            'partner_type': partner_type.toUpperCase(),
        },
        parse: (raw) => Map<String, dynamic>.from(raw as Map),
      );
      return response.db_data ?? {};
    } on ApiException {
      return {};
    }
  }

  /// Inventory valuation prices — web `fetchStockSummary`.
  Future<Map<String, dynamic>> fetch_stock_summary() async {
    try {
      final response = await _client.get<Map<String, dynamic>>(
        ApiConfig.inventory_stock_summary_path,
        parse: (raw) => Map<String, dynamic>.from(raw as Map),
      );
      return response.db_data ?? {};
    } on ApiException {
      return {};
    }
  }

  /// Create Factory Pulse WO — web `createWorkOrder`.
  Future<Map<String, dynamic>> create_work_order(
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.work_orders_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Persist WO refs on PO — web `attachFactoryWorkOrders`.
  Future<Map<String, dynamic>> attach_factory_work_orders({
    required String order_id,
    required List<Map<String, dynamic>> work_orders,
  }) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.orders_factory_work_orders_path(order_id),
      body: {'work_orders': work_orders},
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  /// Live Factory Pulse batches — web `fetchWorkOrderBatches`.
  Future<Map<String, dynamic>> fetch_work_order_batches(
    String work_order_id,
  ) async {
    final id = work_order_id.trim();
    if (id.isEmpty) {
      return {'work_order_id': '', 'items': <dynamic>[], 'source': 'MES_S2S'};
    }
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.work_order_batches_path(id),
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = data['items'];
    if (items is! List) {
      return {
        'work_order_id': id,
        'items': <dynamic>[],
        'source': data['source'] ?? 'MES_S2S',
      };
    }
    return data;
  }

  Future<List<Map<String, dynamic>>> fetch_stock() async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.inventory_stock_path,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    return ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  /// OneID geo countries — `[{ country_id|id, country_name, iso_code }]`.
  Future<List<Map<String, dynamic>>> fetch_geo_countries() async {
    final response = await _client.get<dynamic>(
      ApiConfig.geo_countries_path,
      parse: (raw) => raw,
    );
    final raw = response.db_data;
    if (raw is List) {
      return raw
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    if (raw is Map && raw['items'] is List) {
      return (raw['items'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  /// Prospects / leads list — web `fetchProspects`.
  Future<({List<Map<String, dynamic>> items, int total, int total_pages})>
  fetch_prospects({
    int page = 1,
    int page_size = 20,
    String? search,
    String? status,
    String? prospect_type,
    String? city,
    String? follow_up,
  }) async {
    final query = <String, String>{
      'page': '$page',
      'page_size': '$page_size',
      if (search != null && search.isNotEmpty) 'search': search,
      if (status != null && status.isNotEmpty) 'status': status.toUpperCase(),
      if (prospect_type != null && prospect_type.isNotEmpty)
        'prospect_type': prospect_type.toUpperCase(),
      if (city != null && city.isNotEmpty) 'city': city,
      if (follow_up != null && follow_up.isNotEmpty)
        'follow_up': follow_up.toUpperCase(),
    };
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.prospects_path,
      query: query,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    final data = response.db_data ?? {};
    final items = ((data['items'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final meta = data['meta'] is Map
        ? Map<String, dynamic>.from(data['meta'] as Map)
        : const <String, dynamic>{};
    final total = (data['total'] as num?)?.toInt() ??
        (meta['total'] as num?)?.toInt() ??
        (meta['total_count'] as num?)?.toInt() ??
        items.length;
    final total_pages = (data['total_pages'] as num?)?.toInt() ??
        (meta['total_pages'] as num?)?.toInt() ??
        (page_size > 0 ? ((total + page_size - 1) ~/ page_size) : 1);
    return (
      items: items,
      total: total,
      total_pages: total_pages < 1 ? 1 : total_pages,
    );
  }

  Future<Map<String, dynamic>> fetch_prospect(String id) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.prospect_path(id),
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> create_prospect(
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.prospects_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_prospect(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final response = await _client.put<Map<String, dynamic>>(
      ApiConfig.prospect_path(id),
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<Map<String, dynamic>> update_prospect_status({
    required String id,
    required String status,
    String? notes,
  }) async {
    final body = <String, dynamic>{
      'status': status.toUpperCase(),
      'notes': ?notes,
    };
    final response = await _client.patch<Map<String, dynamic>>(
      ApiConfig.prospect_status_path(id),
      body: body,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<void> delete_prospect(String id) async {
    await _client.delete(ApiConfig.prospect_path(id));
  }

  /// OneID cities for a country — `[{ city_id|id, city_name }]`.
  Future<List<Map<String, dynamic>>> fetch_geo_cities(String country_id) async {
    if (country_id.isEmpty) return const [];
    final response = await _client.get<dynamic>(
      ApiConfig.geo_cities_path(country_id),
      parse: (raw) => raw,
    );
    final raw = response.db_data;
    if (raw is List) {
      return raw
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    if (raw is Map && raw['items'] is List) {
      return (raw['items'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }
}
