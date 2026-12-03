String title_case(String value) {
  final cleaned = value.replaceAll('_', ' ').trim().toLowerCase();
  if (cleaned.isEmpty) return value;
  return cleaned
      .split(' ')
      .where((part) => part.isNotEmpty)
      .map((part) => '${part[0].toUpperCase()}${part.substring(1)}')
      .join(' ');
}

String partner_type_label(String raw) {
  switch (raw.trim().toUpperCase()) {
    case 'RETAILER':
      return 'Retailer';
    case 'DISTRIBUTOR':
      return 'Distributor';
    case 'END_USER':
      return 'End User';
    case 'CORPORATE':
      return 'Corporate';
    case 'INSTALLER':
      return 'Installer';
    default:
      return title_case(raw);
  }
}

String kyc_label(String raw, {bool is_done = false}) {
  if (is_done) return 'Approved';
  switch (raw.toUpperCase()) {
    case 'UNDER_REVIEW':
    case 'PENDING':
    case 'IN_PROGRESS':
      return 'Under Review';
    case 'NOT_SUBMITTED':
    case 'NOT_STARTED':
      return 'Not started';
    case 'APPLICATION':
      return 'Application';
    case 'SUBMITTED':
      return 'Submitted';
    case 'APPROVED':
    case 'ACTIVE':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return title_case(raw);
  }
}

String source_label(String raw) {
  switch (raw.toUpperCase()) {
    case 'PARTNER_PORTAL':
      return 'Partner Portal';
    case 'SALES_PORTAL':
    case 'UI':
      return 'Sales Portal';
    case 'CHARGEX_WEBSITE':
      return 'ChargeX Website';
    case 'S2S':
      return 'S2S API';
    default:
      return raw.isEmpty ? 'Sales Portal' : title_case(raw);
  }
}

String partner_source_label(String raw, Map<String, dynamic> json) {
  if (raw.trim().isNotEmpty) return source_label(raw);
  final extra = json['extra_fields'];
  if (extra is Map) {
    final meta = extra['metadata'];
    if (meta is Map && '${meta['source_system'] ?? ''}'.isNotEmpty) {
      return source_label('${meta['source_system']}');
    }
    if ('${extra['registration_source'] ?? ''}'.isNotEmpty) {
      return source_label('${extra['registration_source']}');
    }
  }
  return 'Sales Portal';
}
