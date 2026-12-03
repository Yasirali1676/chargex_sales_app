class SessionUser {
  const SessionUser({
    required this.oneid,
    required this.name,
    required this.email,
    this.org_id,
    this.role = 'Sales',
    this.role_id = '',
  });

  final String oneid;
  final String name;
  final String email;
  final dynamic org_id;
  final String role;
  final String role_id;

  Map<String, dynamic> to_json() => {
    'oneid': oneid,
    'name': name,
    'email': email,
    'org_id': org_id,
    'role': role,
    'role_id': role_id,
  };

  factory SessionUser.from_json(Map<String, dynamic> json) => SessionUser(
    oneid: resolve_oneid(json),
    name:
        '${json['name'] ?? json['user_full_name'] ?? json['email'] ?? 'User'}',
    email: '${json['email'] ?? json['user_email'] ?? ''}',
    org_id: json['org_id'],
    role: '${json['role'] ?? json['scope'] ?? 'Sales'}',
    role_id: '${json['role_id'] ?? ''}',
  );

  factory SessionUser.from_jwt_payload(Map<String, dynamic> payload) {
    final role = _role_label(payload);
    return SessionUser(
      oneid: resolve_oneid(payload),
      name:
          '${payload['user_full_name'] ?? payload['name'] ?? payload['email'] ?? 'User'}',
      email: '${payload['email'] ?? payload['user_email'] ?? ''}',
      org_id: payload['org_id'],
      role: role,
      role_id: '${payload['role_id'] ?? ''}',
    );
  }

  /// OneID DP API requires a positive integer user id.
  /// Prefer `user_id`, then numeric `oneid` / `sub` (skip usernames / UUIDs).
  static String resolve_oneid(Map<String, dynamic> claims) {
    for (final key in const ['user_id', 'oneid', 'sub']) {
      final normalized = normalize_dp_user_id(claims[key]);
      if (normalized != null) return normalized;
    }
    // Last resort: keep raw oneid/sub for display even if non-numeric.
    final raw = '${claims['oneid'] ?? claims['sub'] ?? ''}'.trim();
    return raw;
  }

  /// Returns a positive-integer string suitable for `/dp/files/{id}`, or null.
  static String? normalize_dp_user_id(dynamic value) {
    if (value == null) return null;
    if (value is num) {
      final as_int = value.round();
      if (as_int > 0 && as_int == value) return '$as_int';
      return null;
    }
    final raw = '$value'.trim();
    if (raw.isEmpty) return null;
    if (RegExp(r'^[1-9]\d*$').hasMatch(raw)) return raw;
    return null;
  }

  static String _role_label(Map<String, dynamic> payload) {
    final role_id = '${payload['role_id'] ?? ''}'.toLowerCase();
    final role_name = '${payload['role_name'] ?? payload['role'] ?? ''}'
        .toLowerCase();
    if (role_id.contains('admin') || role_name.contains('admin')) {
      return 'Admin';
    }
    if (role_name.isNotEmpty) {
      return role_name[0].toUpperCase() + role_name.substring(1);
    }
    return 'Sales';
  }
}
