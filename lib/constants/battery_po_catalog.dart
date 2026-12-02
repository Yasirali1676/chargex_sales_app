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

Map<String, dynamic> to_po_line_payload({
  required String variant_key,
  required int quantity,
  String uom = 'PCS',
}) => {
  'variant_key': variant_key,
  'quantity': quantity,
  'uom': uom,
};
