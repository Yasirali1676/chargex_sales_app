import 'model_labels.dart' as labels;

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
    this.full_name = '',
    this.ntn = '',
    this.address = '',
    this.region = '',
    this.orders = 0,
    this.phone_verified = false,
    this.oneid = '',
    this.oneid_username = '',
    this.credit_limit_pkr = 0,
    this.updated_at,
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
  final String full_name;
  final String ntn;
  final String address;
  final String region;
  final int orders;
  final bool phone_verified;
  final String oneid;
  final String oneid_username;
  final num credit_limit_pkr;
  final DateTime? updated_at;
  final double? latitude;
  final double? longitude;
  final Map<String, dynamic> raw;

  String get api_type => type.toUpperCase().replaceAll(' ', '_');

  bool get is_distributor => api_type == 'DISTRIBUTOR';

  bool get is_kyc_eligible =>
      api_type == 'RETAILER' ||
      api_type == 'DISTRIBUTOR' ||
      api_type == 'CORPORATE';

  List<Map<String, dynamic>> get shops =>
      ((raw['shops'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get warehouses =>
      ((raw['warehouses'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get coverage_areas =>
      ((raw['coverage_areas'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  Partner copyWith({
    String? kycState,
    bool? phone_verified,
    Map<String, dynamic>? raw,
  }) => Partner(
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
    full_name: full_name,
    ntn: ntn,
    address: address,
    region: region,
    orders: orders,
    phone_verified: phone_verified ?? this.phone_verified,
    oneid: oneid,
    oneid_username: oneid_username,
    credit_limit_pkr: credit_limit_pkr,
    updated_at: updated_at,
    latitude: latitude,
    longitude: longitude,
    raw: raw ?? this.raw,
  );

  factory Partner.from_api(Map<String, dynamic> json) {
    final pin = json['location_pin'] as Map<String, dynamic>?;
    final type_raw = '${json['customer_type'] ?? json['partner_type'] ?? 'RETAILER'}';
    final kyc_raw = '${json['kyc_status'] ?? 'NOT_SUBMITTED'}';
    final source_raw =
        '${json['source_label'] ?? json['source_key'] ?? json['source'] ?? ''}';
    return Partner(
      id: '${json['_id'] ?? json['partner_id'] ?? ''}',
      name:
          '${json['company_name'] ?? json['full_name'] ?? json['partner_name'] ?? 'Partner'}',
      type: labels.partner_type_label(type_raw),
      phone: '${json['phone'] ?? ''}',
      email: '${json['email'] ?? ''}',
      city: '${json['city'] ?? ''}',
      status: (json['is_active'] == true) ? 'Active' : 'Inactive',
      source: labels.partner_source_label(source_raw, json),
      kycState: labels.kyc_label(kyc_raw, is_done: json['is_kyc_done'] == true),
      company: '${json['company_name'] ?? ''}',
      full_name: '${json['full_name'] ?? ''}',
      ntn: '${json['ntn_number'] ?? ''}',
      address: '${json['address'] ?? ''}',
      region: '${json['region'] ?? json['province'] ?? ''}',
      orders: (json['order_count'] as num?)?.toInt() ?? 0,
      phone_verified: json['phone_verified'] == true,
      oneid: '${json['oneid'] ?? ''}',
      oneid_username: '${json['oneid_username'] ?? ''}',
      credit_limit_pkr: json['credit_limit_pkr'] as num? ?? 0,
      updated_at: DateTime.tryParse(
        '${json['updated_at'] ?? json['created_at'] ?? ''}',
      )?.toLocal(),
      latitude: (pin?['lat'] as num?)?.toDouble(),
      longitude: (pin?['lng'] as num?)?.toDouble(),
      raw: json,
    );
  }
}
