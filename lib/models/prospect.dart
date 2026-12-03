/// Pre-partner lead — `/admin/sp/prospects` (web Prospects module).
class Prospect {
  const Prospect({
    required this.id,
    required this.business_name,
    required this.prospect_type,
    required this.status,
    this.contact_person = '',
    this.phone = '',
    this.email = '',
    this.city = '',
    this.area = '',
    this.address = '',
    this.notes = '',
    this.next_follow_up_at,
    this.created_at,
    this.updated_at,
    this.status_history = const [],
    this.raw = const {},
  });

  final String id;
  final String business_name;
  final String prospect_type;
  final String status;
  final String contact_person;
  final String phone;
  final String email;
  final String city;
  final String area;
  final String address;
  final String notes;
  final DateTime? next_follow_up_at;
  final DateTime? created_at;
  final DateTime? updated_at;
  final List<ProspectStatusHistoryEntry> status_history;
  final Map<String, dynamic> raw;

  factory Prospect.from_api(Map<String, dynamic> json) {
    final history = ((json['status_history'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => ProspectStatusHistoryEntry.from_api(
              Map<String, dynamic>.from(e),
            ))
        .toList();

    return Prospect(
      id: '${json['_id'] ?? json['id'] ?? ''}',
      business_name: '${json['business_name'] ?? ''}'.trim(),
      prospect_type:
          '${json['prospect_type'] ?? ''}'.trim().toUpperCase(),
      status: '${json['status'] ?? 'NEW'}'.trim().toUpperCase(),
      contact_person: '${json['contact_person'] ?? ''}'.trim(),
      phone: '${json['phone'] ?? ''}'.trim(),
      email: '${json['email'] ?? ''}'.trim(),
      city: '${json['city'] ?? ''}'.trim(),
      area: '${json['area'] ?? ''}'.trim(),
      address: '${json['address'] ?? ''}'.trim(),
      notes: '${json['notes'] ?? ''}'.trim(),
      next_follow_up_at: _parse_dt(json['next_follow_up_at']),
      created_at: _parse_dt(json['created_at']),
      updated_at: _parse_dt(json['updated_at']),
      status_history: history,
      raw: Map<String, dynamic>.from(json),
    );
  }

  Prospect copy_with({
    String? business_name,
    String? prospect_type,
    String? status,
    String? contact_person,
    String? phone,
    String? email,
    String? city,
    String? area,
    String? address,
    String? notes,
    DateTime? next_follow_up_at,
    bool clear_follow_up = false,
    DateTime? created_at,
    DateTime? updated_at,
    List<ProspectStatusHistoryEntry>? status_history,
    Map<String, dynamic>? raw,
  }) {
    return Prospect(
      id: id,
      business_name: business_name ?? this.business_name,
      prospect_type: prospect_type ?? this.prospect_type,
      status: status ?? this.status,
      contact_person: contact_person ?? this.contact_person,
      phone: phone ?? this.phone,
      email: email ?? this.email,
      city: city ?? this.city,
      area: area ?? this.area,
      address: address ?? this.address,
      notes: notes ?? this.notes,
      next_follow_up_at:
          clear_follow_up ? null : (next_follow_up_at ?? this.next_follow_up_at),
      created_at: created_at ?? this.created_at,
      updated_at: updated_at ?? this.updated_at,
      status_history: status_history ?? this.status_history,
      raw: raw ?? this.raw,
    );
  }

  static DateTime? _parse_dt(dynamic value) {
    if (value == null) return null;
    return DateTime.tryParse('$value');
  }
}

class ProspectStatusHistoryEntry {
  const ProspectStatusHistoryEntry({
    this.id = '',
    this.from_status,
    required this.to_status,
    this.actor_name = '',
    this.notes = '',
    this.timestamp,
  });

  final String id;
  final String? from_status;
  final String to_status;
  final String actor_name;
  final String notes;
  final DateTime? timestamp;

  factory ProspectStatusHistoryEntry.from_api(Map<String, dynamic> json) {
    final from = '${json['from_status'] ?? ''}'.trim().toUpperCase();
    return ProspectStatusHistoryEntry(
      id: '${json['_id'] ?? json['id'] ?? ''}',
      from_status: from.isEmpty ? null : from,
      to_status: '${json['to_status'] ?? ''}'.trim().toUpperCase(),
      actor_name: '${json['actor_name'] ?? ''}'.trim(),
      notes: '${json['notes'] ?? ''}'.trim(),
      timestamp: Prospect._parse_dt(json['timestamp'] ?? json['created_at']),
    );
  }
}
