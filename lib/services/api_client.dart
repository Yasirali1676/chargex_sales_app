import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/api_config.dart';
import '../models/api_response.dart';

typedef TokenReader = Future<String?> Function();
typedef UnauthorizedHandler = Future<void> Function();

/// HTTP client that speaks the VT API envelope and attaches Bearer JWT.
class ApiClient {
  ApiClient({
    required this.read_token,
    this.on_unauthorized,
    http.Client? http_client,
  }) : _http = http_client ?? http.Client();

  final TokenReader read_token;
  final UnauthorizedHandler? on_unauthorized;
  final http.Client _http;

  Uri _uri(String path, [Map<String, String>? query]) {
    final normalized = path.startsWith('/') ? path : '/$path';
    return Uri.parse(
      '${ApiConfig.api_base_url}$normalized',
    ).replace(queryParameters: query);
  }

  Future<Map<String, String>> _headers({bool json_body = true}) async {
    final headers = <String, String>{
      'Accept': 'application/json',
      if (json_body) 'Content-Type': 'application/json',
    };
    final token = await read_token();
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    return headers;
  }

  Future<ApiResponse<T>> get<T>(
    String path, {
    Map<String, String>? query,
    T Function(dynamic raw)? parse,
  }) => _send<T>('GET', path, query: query, parse: parse);

  Future<ApiResponse<T>> post<T>(
    String path, {
    Object? body,
    T Function(dynamic raw)? parse,
  }) => _send<T>('POST', path, body: body, parse: parse);

  Future<ApiResponse<T>> put<T>(
    String path, {
    Object? body,
    T Function(dynamic raw)? parse,
  }) => _send<T>('PUT', path, body: body, parse: parse);

  Future<ApiResponse<T>> patch<T>(
    String path, {
    Object? body,
    T Function(dynamic raw)? parse,
  }) => _send<T>('PATCH', path, body: body, parse: parse);

  Future<ApiResponse<T>> delete<T>(
    String path, {
    T Function(dynamic raw)? parse,
  }) => _send<T>('DELETE', path, parse: parse);

  /// Multipart POST (e.g. KYC document upload). Do not set Content-Type manually.
  Future<ApiResponse<T>> post_multipart<T>(
    String path, {
    required Map<String, String> fields,
    required List<http.MultipartFile> files,
    T Function(dynamic raw)? parse,
  }) async {
    final uri = _uri(path);
    final headers = await _headers(json_body: false);
    final request = http.MultipartRequest('POST', uri)
      ..headers.addAll(headers)
      ..fields.addAll(fields)
      ..files.addAll(files);
    late http.StreamedResponse streamed;
    try {
      streamed = await _http
          .send(request)
          .timeout(ApiConfig.connect_timeout);
    } catch (error) {
      throw ApiException(message: 'Network error: $error');
    }
    final response = await http.Response.fromStream(streamed);
    Map<String, dynamic> json;
    try {
      json = jsonDecode(response.body) as Map<String, dynamic>;
    } catch (_) {
      throw ApiException(
        message: 'Unexpected response (${response.statusCode})',
        status_code: response.statusCode,
      );
    }
    final envelope = ApiResponse<T>.from_json(json, parse);
    if (response.statusCode == 401 ||
        envelope.error_filter == 'USER_NOT_AUTHENTICATED') {
      await on_unauthorized?.call();
      throw ApiException(
        message: envelope.error_description.isEmpty
            ? 'Authentication required'
            : envelope.error_description,
        error_code: envelope.error_code,
        error_filter: envelope.error_filter,
        status_code: response.statusCode,
      );
    }
    if (!envelope.is_successful) {
      throw ApiException(
        message: envelope.error_description.isEmpty
            ? 'Request failed'
            : envelope.error_description,
        error_code: envelope.error_code,
        error_filter: envelope.error_filter,
        status_code: response.statusCode,
      );
    }
    return envelope;
  }

  Future<ApiResponse<T>> _send<T>(
    String method,
    String path, {
    Map<String, String>? query,
    Object? body,
    T Function(dynamic raw)? parse,
  }) async {
    final uri = _uri(path, query);
    final headers = await _headers(json_body: body != null);
    late http.Response response;
    try {
      switch (method) {
        case 'GET':
          response = await _http
              .get(uri, headers: headers)
              .timeout(ApiConfig.connect_timeout);
        case 'POST':
          response = await _http
              .post(
                uri,
                headers: headers,
                body: body == null ? null : jsonEncode(body),
              )
              .timeout(ApiConfig.connect_timeout);
        case 'PUT':
          response = await _http
              .put(
                uri,
                headers: headers,
                body: body == null ? null : jsonEncode(body),
              )
              .timeout(ApiConfig.connect_timeout);
        case 'PATCH':
          response = await _http
              .patch(
                uri,
                headers: headers,
                body: body == null ? null : jsonEncode(body),
              )
              .timeout(ApiConfig.connect_timeout);
        case 'DELETE':
          response = await _http
              .delete(uri, headers: headers)
              .timeout(ApiConfig.connect_timeout);
        default:
          throw ApiException(message: 'Unsupported HTTP method: $method');
      }
    } catch (error) {
      if (error is ApiException) rethrow;
      throw ApiException(message: 'Network error: $error');
    }

    Map<String, dynamic> json;
    try {
      json = jsonDecode(response.body) as Map<String, dynamic>;
    } catch (_) {
      throw ApiException(
        message: 'Unexpected response (${response.statusCode})',
        status_code: response.statusCode,
      );
    }

    final envelope = ApiResponse<T>.from_json(json, parse);
    if (response.statusCode == 401 || envelope.error_filter == 'USER_NOT_AUTHENTICATED') {
      await on_unauthorized?.call();
      throw ApiException(
        message: envelope.error_description.isEmpty
            ? 'Authentication required'
            : envelope.error_description,
        error_code: envelope.error_code,
        error_filter: envelope.error_filter,
        status_code: response.statusCode,
      );
    }

    if (!envelope.is_successful) {
      throw ApiException(
        message: envelope.error_description.isEmpty
            ? 'Request failed'
            : envelope.error_description,
        error_code: envelope.error_code,
        error_filter: envelope.error_filter,
        status_code: response.statusCode,
      );
    }
    return envelope;
  }

  void dispose() => _http.close();
}
