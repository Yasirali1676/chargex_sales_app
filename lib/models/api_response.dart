/// VT NodeJS standard API envelope:
/// `{ STATUS, ERROR_CODE, ERROR_FILTER, ERROR_DESCRIPTION, DB_DATA }`
class ApiResponse<T> {
  const ApiResponse({
    required this.status,
    required this.error_code,
    required this.error_filter,
    required this.error_description,
    this.db_data,
  });

  final String status;
  final String error_code;
  final String error_filter;
  final String error_description;
  final T? db_data;

  bool get is_successful => status.toUpperCase() == 'SUCCESSFUL';

  factory ApiResponse.from_json(
    Map<String, dynamic> json,
    T Function(dynamic raw)? parse_db_data,
  ) {
    final raw = json['DB_DATA'];
    return ApiResponse<T>(
      status: '${json['STATUS'] ?? ''}',
      error_code: '${json['ERROR_CODE'] ?? ''}',
      error_filter: '${json['ERROR_FILTER'] ?? ''}',
      error_description: '${json['ERROR_DESCRIPTION'] ?? ''}',
      db_data: raw == null || parse_db_data == null
          ? raw as T?
          : parse_db_data(raw),
    );
  }
}

class ApiException implements Exception {
  ApiException({
    required this.message,
    this.error_code = '',
    this.error_filter = '',
    this.status_code,
  });

  final String message;
  final String error_code;
  final String error_filter;
  final int? status_code;

  bool get is_unauthorized =>
      status_code == 401 ||
      error_filter == 'USER_NOT_AUTHENTICATED' ||
      error_code.startsWith('ONEID-');

  @override
  String toString() => message;
}
