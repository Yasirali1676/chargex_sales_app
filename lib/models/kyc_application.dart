import 'model_labels.dart' as labels;
import 'partner.dart';

class KycApplication {
  const KycApplication({
    required this.id,
    required this.partner_name,
    required this.type,
    required this.state,
    required this.updated_at,
    this.partner_id = '',
    this.email = '',
    this.docs_uploaded = 0,
    this.docs_required = 0,
    this.raw = const {},
  });

  final String id;
  final String partner_name;
  final String type;
  final String state;
  final DateTime updated_at;
  final String partner_id;
  final String email;
  final int docs_uploaded;
  final int docs_required;
  final Map<String, dynamic> raw;

  int get docs_progress_pct {
    if (docs_required <= 0) return docs_uploaded > 0 ? 100 : 0;
    return ((docs_uploaded / docs_required) * 100).clamp(0, 100).round();
  }

  Partner as_partner() => Partner(
    id: id,
    name: partner_name,
    type: type.isEmpty ? 'Retailer' : type,
    phone: '${raw['phone'] ?? ''}',
    email: email,
    city: '${raw['city'] ?? ''}',
    status: 'Onboarding',
    kycState: state,
    company: '${raw['business_name'] ?? raw['company_name'] ?? ''}',
    ntn: '${raw['ntn_number'] ?? ''}',
    raw: raw,
  );

  factory KycApplication.from_api(Map<String, dynamic> json) {
    final docs = ((json['documents'] as List?) ?? const []).length;
    final required =
        (json['required_documents_count'] as num?)?.toInt() ??
        (json['documents_required'] as num?)?.toInt() ??
        0;
    return KycApplication(
      id: '${json['_id'] ?? ''}',
      partner_id: '${json['partner_id'] ?? ''}',
      partner_name:
          '${json['partner_name'] ?? json['company_name'] ?? json['full_name'] ?? 'Partner'}',
      type: labels.partner_type_label(
        '${json['partner_type'] ?? json['customer_type'] ?? ''}',
      ),
      state: labels.kyc_label('${json['state'] ?? json['status'] ?? 'APPLICATION'}'),
      email: '${json['partner_email'] ?? json['email'] ?? ''}',
      docs_uploaded:
          (json['documents_uploaded'] as num?)?.toInt() ?? docs,
      docs_required: required,
      updated_at:
          DateTime.tryParse(
            '${json['updated_at'] ?? json['created_at'] ?? ''}',
          )?.toLocal() ??
          DateTime.now(),
      raw: json,
    );
  }
}
