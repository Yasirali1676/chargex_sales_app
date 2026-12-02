import 'package:flutter/foundation.dart';

import 'config/api_config.dart';
import 'models/api_response.dart';
import 'models/dashboard_data.dart';
import 'models/session_user.dart';
import 'services/api_client.dart';
import 'services/auth_service.dart';
import 'services/sales_api.dart';

class Partner {
  const Partner({
    required this.id,
    required this.name,
    required this.type,
    required this.phone,
    required this.email,
    required this.city,
    required this.status,
    this.source = 'Sales Portal',
    this.kycState = 'Application',
    this.company = '',
    this.ntn = '',
    this.address = '',
    this.orders = 0,
    this.latitude,
    this.longitude,
    this.raw = const {},
  });

  final String id;
  final String name;
  final String type;
  final String phone;
  final String email;
  final String city;
  final String status;
  final String source;
  final String kycState;
  final String company;
  final String ntn;
  final String address;
  final int orders;
  final double? latitude;
  final double? longitude;
  final Map<String, dynamic> raw;

  Partner copyWith({String? kycState}) => Partner(
    id: id,
    name: name,
    type: type,
    phone: phone,
    email: email,
    city: city,
    status: status,
    source: source,
    kycState: kycState ?? this.kycState,
    company: company,
    ntn: ntn,
    address: address,
    orders: orders,
    latitude: latitude,
    longitude: longitude,
    raw: raw,
  );

  factory Partner.from_api(Map<String, dynamic> json) {
    final pin = json['location_pin'] as Map<String, dynamic>?;
    final type_raw = '${json['customer_type'] ?? 'RETAILER'}';
    final kyc_raw = '${json['kyc_status'] ?? 'NOT_SUBMITTED'}';
    return Partner(
      id: '${json['_id'] ?? json['partner_id'] ?? ''}',
      name:
          '${json['company_name'] ?? json['full_name'] ?? json['partner_name'] ?? 'Partner'}',
      type: _title_case(type_raw),
      phone: '${json['phone'] ?? ''}',
      email: '${json['email'] ?? ''}',
      city: '${json['city'] ?? ''}',
      status: (json['is_active'] == true) ? 'Active' : 'Onboarding',
      source: '${json['source_label'] ?? json['source_key'] ?? 'Sales Portal'}',
      kycState: _kyc_label(kyc_raw),
      company: '${json['company_name'] ?? ''}',
      ntn: '${json['ntn_number'] ?? ''}',
      address: '${json['address'] ?? ''}',
      orders: (json['order_count'] as num?)?.toInt() ?? 0,
      latitude: (pin?['lat'] as num?)?.toDouble(),
      longitude: (pin?['lng'] as num?)?.toDouble(),
      raw: json,
    );
  }
}

class OrderLine {
  const OrderLine({
    required this.sku,
    required this.variant,
    required this.quantity,
    required this.price,
  });

  final String sku;
  final String variant;
  final int quantity;
  final double price;

  double get total => quantity * price;
}

class SalesOrder {
  const SalesOrder({
    required this.id,
    required this.partnerName,
    required this.date,
    required this.state,
    required this.lines,
    required this.source,
    this.notes = '',
    this.mongo_id = '',
    this.raw = const {},
  });

  final String id;
  final String partnerName;
  final DateTime date;
  final String state;
  final List<OrderLine> lines;
  final String source;
  final String notes;
  final String mongo_id;
  final Map<String, dynamic> raw;

  double get total => lines.fold(0, (sum, line) => sum + line.total);

  /// Backend state code (`DRAFT`, `SUBMITTED`, …). Display [state] is title case.
  String get api_state {
    final raw_state = '${raw['state'] ?? ''}';
    if (raw_state.isNotEmpty) return raw_state.toUpperCase();
    return state.toUpperCase().replaceAll(' ', '_');
  }

  String get transition_id => mongo_id.isNotEmpty ? mongo_id : id;

  factory SalesOrder.from_api(Map<String, dynamic> json) {
    final lines_raw = ((json['lines'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    return SalesOrder(
      id: '${json['order_number'] ?? json['_id'] ?? ''}',
      mongo_id: '${json['_id'] ?? ''}',
      partnerName: '${json['partner_name'] ?? ''}',
      date:
          DateTime.tryParse('${json['created_at'] ?? ''}')?.toLocal() ??
          DateTime.now(),
      state: _title_case('${json['state'] ?? 'DRAFT'}'),
      source: _source_label('${json['source'] ?? ''}'),
      notes: '${json['notes'] ?? ''}',
      lines: lines_raw
          .map(
            (line) => OrderLine(
              sku: '${line['sku_code'] ?? ''}',
              variant: '${line['variant_key'] ?? line['product_name'] ?? ''}',
              quantity: (line['quantity'] as num?)?.toInt() ?? 0,
              price: (line['unit_price_pkr'] as num?)?.toDouble() ?? 0,
            ),
          )
          .toList(),
      raw: json,
    );
  }
}

class KycApplication {
  const KycApplication({
    required this.id,
    required this.partner_name,
    required this.type,
    required this.state,
    required this.updated_at,
    this.email = '',
    this.raw = const {},
  });

  final String id;
  final String partner_name;
  final String type;
  final String state;
  final DateTime updated_at;
  final String email;
  final Map<String, dynamic> raw;

  factory KycApplication.from_api(Map<String, dynamic> json) {
    return KycApplication(
      id: '${json['_id'] ?? ''}',
      partner_name:
          '${json['partner_name'] ?? json['company_name'] ?? json['full_name'] ?? 'Partner'}',
      type: _title_case('${json['partner_type'] ?? json['customer_type'] ?? ''}'),
      state: _kyc_label('${json['state'] ?? json['status'] ?? 'APPLICATION'}'),
      email: '${json['email'] ?? ''}',
      updated_at:
          DateTime.tryParse(
            '${json['updated_at'] ?? json['created_at'] ?? ''}',
          )?.toLocal() ??
          DateTime.now(),
      raw: json,
    );
  }
}

String _title_case(String value) {
  final cleaned = value.replaceAll('_', ' ').trim().toLowerCase();
  if (cleaned.isEmpty) return value;
  return cleaned
      .split(' ')
      .where((part) => part.isNotEmpty)
      .map((part) => '${part[0].toUpperCase()}${part.substring(1)}')
      .join(' ');
}

String _kyc_label(String raw) {
  switch (raw.toUpperCase()) {
    case 'UNDER_REVIEW':
      return 'Under Review';
    case 'NOT_SUBMITTED':
    case 'NOT_STARTED':
      return 'Not started';
    case 'APPLICATION':
      return 'Application';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return _title_case(raw);
  }
}

String _source_label(String raw) {
  switch (raw.toUpperCase()) {
    case 'PARTNER_PORTAL':
      return 'Partner Portal';
    case 'SALES_PORTAL':
      return 'Sales Portal';
    default:
      return raw.isEmpty ? 'Sales Portal' : _title_case(raw);
  }
}

class SalesStore extends ChangeNotifier {
  SalesStore({AuthService? auth_service})
    : auth = auth_service ?? AuthService() {
    _api_client = ApiClient(
      read_token: () async => auth.token,
      on_unauthorized: () async {
        await auth.clear_session();
        signed_in = false;
        notifyListeners();
      },
    );
    api = SalesApi(_api_client);
  }

  final AuthService auth;
  late final ApiClient _api_client;
  late final SalesApi api;

  bool bootstrapping = true;
  bool signed_in = false;
  bool loading = false;
  String? error_message;

  DashboardData dashboard = DashboardData.empty();
  DirectorySummary directory_summary = DirectorySummary.empty();
  List<Partner> partners = [];
  List<SalesOrder> orders = [];
  List<KycApplication> kyc_applications = [];
  List<Map<String, dynamic>> stock_items = [];

  SessionUser? get user => auth.user;

  Future<void> bootstrap() async {
    bootstrapping = true;
    notifyListeners();
    await auth.load_session();
    signed_in = auth.is_signed_in;
    bootstrapping = false;
    notifyListeners();
    if (signed_in) {
      await refresh_all();
    }
  }

  Future<void> complete_login_from_handoff(String url) async {
    await auth.complete_handoff(url);
    signed_in = true;
    notifyListeners();
    await refresh_all();
  }

  Future<void> complete_oauth_login(OauthLoginResult result) async {
    await auth.complete_oauth_result(result);
    signed_in = true;
    notifyListeners();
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
    kyc_applications = [];
    dashboard = DashboardData.empty();
    notifyListeners();
  }

  Future<void> refresh_all() async {
    loading = true;
    error_message = null;
    notifyListeners();
    try {
      await Future.wait([
        refresh_dashboard(),
        refresh_partners(),
        refresh_orders(),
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
      notifyListeners();
    }
  }

  Future<void> refresh_dashboard() async {
    dashboard = await api.fetch_dashboard();
    directory_summary = await api.fetch_directory_summary();
    notifyListeners();
  }

  Future<void> refresh_partners({String? search, String? type}) async {
    final result = await api.fetch_retailers(
      search: search,
      customer_type: type,
      page_size: 100,
    );
    partners = result.items.map(Partner.from_api).toList();
    notifyListeners();
  }

  /// Order / invoice retailer picker — same contract as web PartnerSelect:
  /// active partners, server search, page_size 30 (excludes Installers by default).
  Future<List<Partner>> search_order_retailers({String search = ''}) async {
    final result = await api.fetch_retailers(
      page: 1,
      page_size: 30,
      search: search.trim().isEmpty ? null : search.trim(),
      is_active: true,
    );
    return result.items.map(Partner.from_api).toList();
  }

  Future<void> refresh_orders({
    String? search,
    String? state,
    String? source,
  }) async {
    final result = await api.fetch_orders(
      search: search,
      state: state,
      source: source,
    );
    orders = result.items.map(SalesOrder.from_api).toList();
    notifyListeners();
  }

  Future<void> refresh_kyc({String? state}) async {
    final result = await api.fetch_kyc(state: state);
    kyc_applications = result.items.map(KycApplication.from_api).toList();
    notifyListeners();
  }

  Future<void> refresh_stock() async {
    stock_items = await api.fetch_stock();
    notifyListeners();
  }

  Future<Map<String, dynamic>> register_partner(
    Map<String, dynamic> payload,
  ) async {
    final created = await api.register_partner(payload);
    await refresh_partners();
    await refresh_dashboard();
    return created;
  }

  Future<SalesOrder> create_purchase_order({
    required String partner_id,
    required List<Map<String, dynamic>> lines,
    String notes = '',
    String order_type = 'STANDARD',
  }) async {
    final created = await api.create_po({
      'partner_id': partner_id,
      'partner_type': 'RETAILER',
      'order_type': order_type,
      if (notes.isNotEmpty) 'notes': notes,
      'lines': lines,
    });
    await refresh_orders();
    await refresh_dashboard();
    if (created.isNotEmpty) {
      return SalesOrder.from_api(created);
    }
    return orders.isNotEmpty
        ? orders.first
        : SalesOrder(
            id: 'PO',
            partnerName: '',
            date: DateTime.now(),
            state: 'Draft',
            lines: const [],
            source: 'Sales Portal',
          );
  }

  /// PATCH `/admin/sp/orders/:id/transition` — same call as the web order modal.
  Future<SalesOrder> transition_order_state(
    SalesOrder order, {
    required String new_state,
    String? notes,
  }) async {
    final id = order.transition_id;
    if (id.isEmpty) {
      throw ApiException(message: 'This order has no id, so its status cannot be changed.');
    }
    final updated = await api.transition_order(
      id: id,
      new_state: new_state,
      notes: notes,
    );
    try {
      await refresh_orders();
      await refresh_dashboard();
    } catch (_) {
      // The transition already succeeded. Keep the PATCH body if refresh fails.
    }
    if (updated.isNotEmpty) {
      final parsed = SalesOrder.from_api(updated);
      _replace_order(parsed);
      notifyListeners();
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

  Future<void> cancel_draft(SalesOrder order) async {
    if (order.api_state != 'DRAFT') return;
    await transition_order_state(
      order,
      new_state: 'CANCELLED',
      notes: 'Cancelled from mobile',
    );
  }

  void updatePartnerKyc(Partner partner, String state) {
    final index = partners.indexWhere((item) => item.id == partner.id);
    if (index == -1) return;
    partners[index] = partner.copyWith(kycState: state);
    notifyListeners();
  }

  Future<void> start_kyc_for_retailer(Partner partner) async {
    // KYC create requires partner_type, partner_id, partner_name (backend KYC002).
    await api.create_kyc({
      'partner_id': partner.id,
      'partner_type': partner.type.toUpperCase().replaceAll(' ', '_'),
      'partner_name': partner.name,
      if (partner.email.isNotEmpty) 'partner_email': partner.email,
    });
    await refresh_kyc();
    await refresh_partners();
  }

  @override
  void dispose() {
    _api_client.dispose();
    super.dispose();
  }
}
