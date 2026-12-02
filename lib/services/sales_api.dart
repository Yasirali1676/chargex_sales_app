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
  /// Matches sales portal `fetchRetailers` / `entitySearchOptions.searchRetailers`:
  /// `is_active: true`, optional `search`, default excludes Installers server-side.
  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_retailers({
    int page = 1,
    int page_size = 50,
    String? search,
    String? customer_type,
    bool? is_active,
  }) async {
    final query = <String, String>{
      'page': '$page',
      'page_size': '$page_size',
      if (search != null && search.isNotEmpty) 'search': search,
      if (customer_type != null &&
          customer_type.isNotEmpty &&
          customer_type != 'All')
        'customer_type': customer_type.toUpperCase().replaceAll(' ', '_'),
      if (is_active != null) 'is_active': is_active ? 'true' : 'false',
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

  Future<({List<Map<String, dynamic>> items, int total})> fetch_kyc({
    int page = 1,
    int limit = 50,
    String? state,
  }) async {
    final response = await _client.get<Map<String, dynamic>>(
      ApiConfig.kyc_path,
      query: {
        'page': '$page',
        'limit': '$limit',
        if (state != null && state.isNotEmpty && state != 'All')
          'state': state.toUpperCase().replaceAll(' ', '_'),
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

  Future<Map<String, dynamic>> create_kyc(Map<String, dynamic> payload) async {
    final response = await _client.post<Map<String, dynamic>>(
      ApiConfig.kyc_path,
      body: payload,
      parse: (raw) => Map<String, dynamic>.from(raw as Map),
    );
    return response.db_data ?? {};
  }

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
  fetch_orders({
    int page = 1,
    int page_size = 50,
    String? search,
    String? state,
    String? source,
  }) async {
    final query = <String, String>{
      'page': '$page',
      'page_size': '$page_size',
      if (search != null && search.isNotEmpty) 'search': search,
      if (state != null && state.isNotEmpty && state != 'All')
        'state': state.toUpperCase().replaceAll(' ', '_'),
      if (source != null && source.isNotEmpty)
        'source': source.toUpperCase().replaceAll(' ', '_'),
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
