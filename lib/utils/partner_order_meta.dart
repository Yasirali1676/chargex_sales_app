// Partner KYC / credit / payment helpers — parity with web
// `partnerKyc.js`, `partnerCredit.js`, `paymentTermsOptions.js`,
// and New Order price/variant mapping in `useNewOrderViewModel.js`.

class PartnerKycMeta {
  const PartnerKycMeta({
    required this.status,
    required this.approved,
    required this.label,
  });

  final String status;
  final bool approved;
  final String label;
}

class PartnerCreditMeta {
  const PartnerCreditMeta({
    required this.status,
    required this.approved,
    required this.limit,
    required this.requested,
    required this.label,
  });

  final String status;
  final bool approved;
  final double limit;
  final double requested;
  final String label;
}

PartnerKycMeta resolve_partner_kyc(Map<String, dynamic>? partner) {
  if (partner == null) {
    return const PartnerKycMeta(
      status: 'NONE',
      approved: false,
      label: 'KYC not submitted',
    );
  }
  if (partner['is_kyc_done'] == true) {
    return const PartnerKycMeta(
      status: 'APPROVED',
      approved: true,
      label: 'KYC approved',
    );
  }
  final raw = '${partner['kyc_status'] ?? ''}'.trim().toUpperCase();
  if (raw == 'APPROVED' || raw == 'ACTIVE') {
    return const PartnerKycMeta(
      status: 'APPROVED',
      approved: true,
      label: 'KYC approved',
    );
  }
  if (raw == 'REJECTED') {
    return const PartnerKycMeta(
      status: 'REJECTED',
      approved: false,
      label: 'KYC rejected',
    );
  }
  if (raw == 'PENDING' ||
      raw == 'IN_PROGRESS' ||
      raw == 'SUBMITTED' ||
      raw == 'UNDER_REVIEW' ||
      raw == 'DOCUMENTS_UPLOADED' ||
      raw == 'APPLICATION') {
    return const PartnerKycMeta(
      status: 'PENDING',
      approved: false,
      label: 'KYC pending approval',
    );
  }
  if (raw.isEmpty || raw == 'NOT_SUBMITTED' || raw == 'NONE') {
    return const PartnerKycMeta(
      status: 'NONE',
      approved: false,
      label: 'KYC not submitted',
    );
  }
  return PartnerKycMeta(status: raw, approved: false, label: 'KYC $raw');
}

PartnerCreditMeta resolve_partner_credit(Map<String, dynamic>? partner) {
  if (partner == null) {
    return const PartnerCreditMeta(
      status: 'NONE',
      approved: false,
      limit: 0,
      requested: 0,
      label: 'No credit',
    );
  }
  final status_raw = '${partner['credit_status'] ?? ''}'.trim().toUpperCase();
  final limit = _non_neg(partner['credit_limit_pkr']);
  final requested = _non_neg(partner['credit_requested_pkr']);

  if (status_raw == 'PENDING') {
    return PartnerCreditMeta(
      status: 'PENDING',
      approved: false,
      limit: 0,
      requested: requested > 0 ? requested : limit,
      label: 'Credit not approved',
    );
  }
  if (status_raw == 'REJECTED') {
    return PartnerCreditMeta(
      status: 'REJECTED',
      approved: false,
      limit: 0,
      requested: requested,
      label: 'Credit rejected',
    );
  }
  if (status_raw == 'APPROVED') {
    return PartnerCreditMeta(
      status: 'APPROVED',
      approved: true,
      limit: limit,
      requested: requested,
      label: 'Approved',
    );
  }
  if (limit > 0) {
    return PartnerCreditMeta(
      status: 'APPROVED',
      approved: true,
      limit: limit,
      requested: 0,
      label: 'Approved',
    );
  }
  return const PartnerCreditMeta(
    status: 'NONE',
    approved: false,
    limit: 0,
    requested: 0,
    label: 'No credit',
  );
}

const _payment_terms_labels = <String, String>{
  'ADVANCE': 'Pay up front — before or on delivery',
  'NET_7': 'Pay within 7 days of invoice',
  'NET_15': 'Pay within 15 days of invoice',
  'NET_30': 'Pay within 30 days of invoice',
  'NET_60': 'Pay within 2 months of invoice',
  'NET_90': 'Pay within 3 months of invoice',
  'NET_120': 'Pay within 4 months of invoice',
  'NET_150': 'Pay within 5 months of invoice',
  'NET_180': 'Pay within 6 months of invoice',
  'CONSIGNMENT': 'Pay as sold — consignment stock',
};

String format_payment_terms_label(Object? raw) {
  final key = '$raw'.trim().toUpperCase();
  if (key.isEmpty) return '—';
  return _payment_terms_labels[key] ?? key.replaceAll('_', ' ');
}

String map_variant_key(Map<String, dynamic> product) {
  final hay =
      '${product['product_code'] ?? ''} ${product['name'] ?? ''} ${product['family'] ?? ''} ${product['sku_code'] ?? ''}'
          .toUpperCase();
  if (RegExp(r'\b14\s*K[WV]\b|\b14K[WV]\b|\bX\s*14\b|\bCX\s*[-_]?14\b|\b280\s*AH\b')
      .hasMatch(hay)) {
    return '14KW';
  }
  if (RegExp(r'\b7\s*K[WV]\b|\b7K[WV]\b|\bX\s*7\b|\bCX\s*[-_]?7\b|\b150\s*AH\b')
      .hasMatch(hay)) {
    return '7KW';
  }
  if (RegExp(r'\b5\s*K[WV]\b|\b5K[WV]\b|\bX\s*5\b|\bCX\s*[-_]?5\b|\b100\s*AH\b')
      .hasMatch(hay)) {
    return '5KW';
  }
  if (RegExp(
    r'\bX\s*8\b|\bCHX\s*8\b|\bCHX8\b|\bCHARGEX\s*8\b|\b168\s*AH\b|\b8\s*K[WV]\b|\b8K[WV]\b',
  ).hasMatch(hay)) {
    return 'X8';
  }
  final code = '${product['product_code'] ?? product['id'] ?? 'CUSTOM'}';
  return code.toUpperCase();
}

double? extract_product_price(Map<String, dynamic>? product) {
  if (product == null) return null;
  for (final key in const [
    'unit_price_pkr',
    'default_unit_price_pkr',
    'list_price_pkr',
    'selling_price_pkr',
    'price_pkr',
    'unit_price',
    'price',
  ]) {
    final raw = product[key];
    if (raw == null || '$raw'.isEmpty) continue;
    final n = raw is num ? raw.toDouble() : double.tryParse('$raw');
    if (n != null && n > 0) return n;
  }
  return null;
}

double calc_line_total(num qty, num unit_price, num discount_pct) {
  final base = qty.toDouble() * unit_price.toDouble();
  final disc = base * (discount_pct.toDouble()) / 100;
  return ((base - disc) * 100).round() / 100;
}

String plus_days_iso(int days) {
  final d = DateTime.now().add(Duration(days: days));
  final y = d.year.toString().padLeft(4, '0');
  final m = d.month.toString().padLeft(2, '0');
  final day = d.day.toString().padLeft(2, '0');
  return '$y-$m-$day';
}

String? to_date_only(Object? value, [String? fallback]) {
  if (value == null || '$value'.trim().isEmpty) return fallback;
  final raw = '$value'.trim();
  if (RegExp(r'^\d{4}-\d{2}-\d{2}').hasMatch(raw)) return raw.substring(0, 10);
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return fallback;
  final y = parsed.year.toString().padLeft(4, '0');
  final m = parsed.month.toString().padLeft(2, '0');
  final d = parsed.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

String partner_payment_terms(Map<String, dynamic>? partner) {
  if (partner == null) return '';
  final direct = '${partner['payment_terms'] ?? ''}'.trim();
  if (direct.isNotEmpty) return direct;
  final contractual = partner['contractual_terms'];
  if (contractual is Map) {
    return '${contractual['payment_terms'] ?? ''}'.trim();
  }
  return '';
}

double _non_neg(Object? raw) {
  final n = raw is num ? raw.toDouble() : double.tryParse('$raw') ?? 0;
  return n < 0 ? 0 : n;
}
