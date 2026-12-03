/// Partner onboarding catalogs and lookup copy — mirrors sales portal UX.
library;

const lookupAutoAdvanceMs = 1500;

const lookupToastOneId = {
  'A': 'OneID account not found. Please complete the registration details.',
  'B': 'OneID account found. Your profile details have been retrieved.',
  'C':
      'OneID account found. This user is already registered in your organization. You can register them as another partner type if required.',
};

const lookupToastLocal = {
  'A':
      'No matching partner found in your organization. Please complete the registration details.',
  'C':
      'This user is already registered in your organization. You can register them as another partner type if required.',
};

const sameTypeConflictMessage =
    'This user is already registered in your organization with this partner type.';

const paymentTermsFallback = <({String key, String label})>[
  (key: 'ADVANCE', label: 'Pay up front — before or on delivery'),
  (key: 'NET_7', label: 'Pay within 7 days of invoice'),
  (key: 'NET_15', label: 'Pay within 15 days of invoice'),
  (key: 'NET_30', label: 'Pay within 30 days of invoice'),
  (key: 'NET_60', label: 'Pay within 2 months of invoice'),
  (key: 'NET_90', label: 'Pay within 3 months of invoice'),
  (key: 'NET_120', label: 'Pay within 4 months of invoice'),
  (key: 'NET_150', label: 'Pay within 5 months of invoice'),
  (key: 'NET_180', label: 'Pay within 6 months of invoice'),
  (key: 'CONSIGNMENT', label: 'Pay as sold — consignment stock'),
];

const businessTypesFallback = <({String key, String label})>[
  (key: 'SOLE_PROPRIETOR', label: 'Sole proprietor'),
  (key: 'PARTNERSHIP', label: 'Partnership'),
  (key: 'PRIVATE_LIMITED', label: 'Private limited'),
  (key: 'OTHER', label: 'Other'),
];

const retailerScalesFallback = <({String key, String label})>[
  (key: 'SINGLE_SHOP', label: 'Single shop'),
  (key: 'MULTI_SHOP_CHAIN', label: 'Multi-shop chain'),
  (key: 'ENTERPRISE', label: 'Enterprise'),
];

const shopFormatsFallback = <({String key, String label})>[
  (key: 'SMALL_COUNTER', label: 'Small counter'),
  (key: 'STANDARD', label: 'Standard'),
  (key: 'LARGE_SHOWROOM', label: 'Large showroom'),
];

const productCategoriesFallback = <({String key, String label})>[
  (key: 'BATTERIES', label: 'Batteries'),
  (key: 'INVERTERS', label: 'Inverters'),
  (key: 'SOLAR_PANELS', label: 'Solar panels'),
  (key: 'ACCESSORIES', label: 'Accessories'),
];

const businessCategoriesFallback = <({String key, String label})>[
  (key: 'Electronics Retailer', label: 'Electronics Retailer'),
  (
    key: 'Electrical Equipment & Components Retailer',
    label: 'Electrical Equipment & Components Retailer',
  ),
  (key: 'Home Appliances Retailer', label: 'Home Appliances Retailer'),
  (
    key: 'Automotive & Auto Parts Retailer',
    label: 'Automotive & Auto Parts Retailer',
  ),
  (
    key: 'Glass, Mirror & Aluminum Products Retailer',
    label: 'Glass, Mirror & Aluminum Products Retailer',
  ),
  (key: 'Furniture & Interior Retailer', label: 'Furniture & Interior Retailer'),
  (
    key: 'Industrial Equipment & Hardware Retailer',
    label: 'Industrial Equipment & Hardware Retailer',
  ),
  (key: 'OTHER_CUSTOM', label: 'Other / Custom'),
];

const taxRegistrationTypes = <({String key, String label})>[
  (key: 'NTN', label: 'NTN'),
  (key: 'FTN', label: 'FTN'),
  (key: 'NOT_REGISTERED', label: 'Not Registered'),
];

const coverageScopeOptions = <({String key, String label})>[
  (key: 'ENTIRE_CITY', label: 'Entire city'),
  (key: 'SPECIFIC_AREAS', label: 'Specific areas'),
];

const storageCapacityUnits = <({String key, String label})>[
  (key: 'BATTERY_UNITS', label: 'Battery units'),
  (key: 'SQ_FT', label: 'Square feet'),
  (key: 'PALLETS', label: 'Pallets'),
];

const deliveryFleetOptions = <({String key, String label})>[
  (key: 'OWNS_VEHICLES', label: 'Owns vehicles'),
  (key: 'THIRD_PARTY', label: 'Third-party logistics'),
  (key: 'NONE', label: 'No delivery fleet'),
];

List<({String key, String label})> catalogFromApi(
  dynamic raw, {
  required List<({String key, String label})> fallback,
}) {
  if (raw is! List || raw.isEmpty) return fallback;
  final items = <({String key, String label})>[];
  for (final row in raw) {
    if (row is! Map) continue;
    final key = '${row['key'] ?? row['value'] ?? row['id'] ?? ''}'.trim();
    final label =
        '${row['label'] ?? row['name'] ?? row['title'] ?? key}'.trim();
    if (key.isEmpty) continue;
    items.add((key: key, label: label.isEmpty ? key : label));
  }
  return items.isEmpty ? fallback : items;
}

String? lookupToastForScenario(
  String scenario, {
  required bool localOnly,
}) {
  if (localOnly) {
    if (scenario == 'C') return lookupToastLocal['C'];
    if (scenario == 'A') return lookupToastLocal['A'];
    return null;
  }
  return lookupToastOneId[scenario];
}

String classifyLookupOutcome(Map<String, dynamic> data) {
  if (data['has_same_type_conflict'] == true) return 'D';
  if (data['has_other_type_registration'] == true) return 'C';
  if (data['lookup_mode'] == 'local_only') return 'A';
  if (data['has_oneid_account'] == true) return 'B';
  return 'A';
}

Map<String, dynamic>? pickLookupAutofillMatch(
  Map<String, dynamic> data, {
  required bool localOnly,
}) {
  List<Map<String, dynamic>> asMaps(dynamic raw) => ((raw as List?) ?? const [])
      .whereType<Map>()
      .map((e) => Map<String, dynamic>.from(e))
      .toList();

  if (localOnly) {
    final other = asMaps(data['other_type_matches']);
    return other.isEmpty ? null : other.first;
  }
  final oneid = asMaps(data['oneid_matches']);
  if (oneid.isNotEmpty) return oneid.first;
  final other = asMaps(data['other_type_matches']);
  return other.isEmpty ? null : other.first;
}
