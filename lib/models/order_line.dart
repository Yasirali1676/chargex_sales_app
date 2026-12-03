class OrderLine {
  const OrderLine({
    required this.sku,
    required this.variant,
    required this.quantity,
    required this.price,
    this.product_name = '',
    this.uom = 'PCS',
    this.discount_pct = 0,
    this.line_total_pkr,
  });

  final String sku;
  final String variant;
  final int quantity;
  final double price;
  final String product_name;
  final String uom;
  final double discount_pct;
  final double? line_total_pkr;

  String get display_name {
    if (product_name.trim().isNotEmpty) return product_name.trim();
    if (variant.trim().isNotEmpty) return variant.trim();
    if (sku.trim().isNotEmpty) return sku.trim();
    return '—';
  }

  String get sku_or_variant {
    if (sku.trim().isNotEmpty) return sku.trim();
    if (variant.trim().isNotEmpty) return variant.trim();
    return '—';
  }

  double get total {
    if (line_total_pkr != null) return line_total_pkr!;
    final base = quantity * price;
    if (discount_pct == 0) return base;
    return ((base - (base * discount_pct / 100)) * 100).roundToDouble() / 100;
  }

  factory OrderLine.from_api(Map<String, dynamic> line) {
    final line_total = line['line_total_pkr'];
    final uom_raw = '${line['uom'] ?? 'PCS'}'.trim();
    return OrderLine(
      sku: '${line['sku_code'] ?? ''}',
      variant: '${line['variant_key'] ?? line['product_name'] ?? ''}',
      product_name: '${line['product_name'] ?? ''}',
      quantity: (line['quantity'] as num?)?.toInt() ?? 0,
      price: (line['unit_price_pkr'] as num?)?.toDouble() ?? 0,
      uom: uom_raw.isEmpty ? 'PCS' : uom_raw,
      discount_pct: (line['discount_pct'] as num?)?.toDouble() ?? 0,
      line_total_pkr: line_total is num
          ? line_total.toDouble()
          : double.tryParse('$line_total'),
    );
  }
}
