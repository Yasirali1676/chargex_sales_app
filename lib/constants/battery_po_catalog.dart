/// Static ChargeX battery options for Sales Portal PO lines (parity with web).
class BatteryVariant {
  const BatteryVariant({
    required this.variant_key,
    required this.label,
    required this.product_name,
    required this.sku_code,
    required this.default_unit_price_pkr,
    this.uom = 'PCS',
  });

  final String variant_key;
  final String label;
  final String product_name;
  final String sku_code;
  final double default_unit_price_pkr;
  final String uom;
}

const battery_po_variants = <BatteryVariant>[
  BatteryVariant(
    variant_key: '5KW',
    label: '5 kW',
    product_name: 'ChargeX Battery — 5 kW',
    sku_code: 'CX-BATT-5KW',
    default_unit_price_pkr: 450000,
  ),
  BatteryVariant(
    variant_key: '7KW',
    label: '7 kW',
    product_name: 'ChargeX Battery — 7 kW',
    sku_code: 'CX-BATT-7KW',
    default_unit_price_pkr: 630000,
  ),
  BatteryVariant(
    variant_key: '14KW',
    label: '14 kW',
    product_name: 'ChargeX Battery — 14 kW',
    sku_code: 'CX-BATT-14KW',
    default_unit_price_pkr: 1190000,
  ),
];

BatteryVariant? battery_variant_by_key(String variant_key) {
  final key = variant_key.trim().toUpperCase();
  for (final variant in battery_po_variants) {
    if (variant.variant_key == key) return variant;
  }
  return null;
}

/// Matches web `validateBatteryLine` in `useOrdersViewModel.js`.
Map<String, String> validate_battery_line({
  required String? variant_key,
  required int quantity,
}) {
  final errors = <String, String>{};
  if (variant_key == null || variant_key.trim().isEmpty) {
    errors['variant_key'] = 'Select a battery variant';
  }
  if (quantity < 1) {
    errors['quantity'] = 'Quantity must be at least 1';
  }
  return errors;
}

bool is_battery_line_valid({
  required String? variant_key,
  required int quantity,
}) =>
    validate_battery_line(variant_key: variant_key, quantity: quantity)
        .isEmpty;

/// PO payload lines — variant + qty only; backend fills names/prices.
/// Matches web `toPoLinePayload`.
Map<String, dynamic> to_po_line_payload({
  required String variant_key,
  required int quantity,
  String uom = 'PCS',
}) =>
    {
      'variant_key': variant_key,
      'quantity': quantity,
      'uom': uom,
    };

/// Richer New Order line shape (prices / names included).
Map<String, dynamic> to_new_order_line_payload({
  required String variant_key,
  required int quantity,
  double discount_pct = 0,
  String? product_name,
  String? sku_code,
  double? unit_price_pkr,
  String uom = 'PCS',
}) {
  final variant = battery_variant_by_key(variant_key);
  return {
    'variant_key': variant_key,
    'product_name': product_name ?? variant?.product_name ?? variant_key,
    'sku_code': sku_code ?? variant?.sku_code ?? '',
    'quantity': quantity,
    'uom': uom,
    'unit_price_pkr':
        unit_price_pkr ?? variant?.default_unit_price_pkr ?? 0,
    'discount_pct': discount_pct,
    'tax_pct': 0,
  };
}
