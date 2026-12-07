import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../config/api_config.dart';
import '../models/api_response.dart';
import '../models/session_user.dart';
 
/// Result returned from the OAuth UI (native PKCE or web handoff paste).
class OauthLoginResult {
  const OauthLoginResult.pkce({
    required this.code,
    required this.state,
    required this.code_verifier,
  }) : handoff_url = null;

  const OauthLoginResult.handoff(this.handoff_url)
    : code = null,
      state = null,
      code_verifier = null;

  final String? code;
  final String? state;
  final String? code_verifier;
  final String? handoff_url;

  bool get is_pkce =>
      code != null &&
      code!.isNotEmpty &&
      state != null &&
      state!.isNotEmpty &&
      code_verifier != null &&
      code_verifier!.isNotEmpty;
}

/// PKCE values generated before opening OneID login.
class PkceSession {
  const PkceSession({
    required this.code_verifier,
    required this.code_challenge,
    required this.state,
  });

  final String code_verifier;
  final String code_challenge;
  final String state;
  
  String get login_url => ApiConfig.build_pkce_login_url(
    code_challenge: code_challenge,
    state: state,
  );
}

/// Persists OneID JWT. Uses secure storage on mobile; SharedPreferences on web.
class AuthService {
  AuthService({FlutterSecureStorage? storage, http.Client? http_client})
    : _storage = storage ?? const FlutterSecureStorage(),
      _http = http_client ?? http.Client();

  final FlutterSecureStorage _storage;
  final http.Client _http;
  SharedPreferences? _prefs;
        
  String? _token;
  SessionUser? _user;
  DateTime? _expires_at;

  String? get token => _token;
  SessionUser? get user => _user;
  bool get is_signed_in => _token != null && _token!.isNotEmpty;

  Future<SharedPreferences> _prefs_instance() async {
    return _prefs ??= await SharedPreferences.getInstance();
  }

  Future<void> _write(String key, String value) async {
    if (kIsWeb) {
      final prefs = await _prefs_instance();
      await prefs.setString(key, value);
      return;
    }
    await _storage.write(key: key, value: value);
  }

  Future<String?> _read(String key) async {
    if (kIsWeb) {
      final prefs = await _prefs_instance();
      return prefs.getString(key);
    }
    return _storage.read(key: key);
  }

  Future<void> _delete(String key) async {
    if (kIsWeb) {
      final prefs = await _prefs_instance();
      await prefs.remove(key);
      return;
    }
    await _storage.delete(key: key);
  }

  Future<void> load_session() async {
    _token = await _read(ApiConfig.token_storage_key);
    final user_raw = await _read(ApiConfig.user_storage_key);
    final expires_raw = await _read(ApiConfig.expires_storage_key);
    if (user_raw != null && user_raw.isNotEmpty) {
      try {
        _user = SessionUser.from_json(
          jsonDecode(user_raw) as Map<String, dynamic>,
        );
      } catch (_) {
        _user = null;
      }
    }
    // Prefer numeric OneID from the JWT (`user_id` / `oneid` / `sub`) so
    // `/dp/files/{id}` works even for sessions saved before that fix.
    if (_token != null && _token!.isNotEmpty) {
      final payload = decode_jwt_payload(_token!);
      if (payload != null) {
        final resolved = SessionUser.resolve_oneid(payload);
        final numeric = SessionUser.normalize_dp_user_id(resolved);
        if (numeric != null &&
            (_user == null ||
                SessionUser.normalize_dp_user_id(_user!.oneid) == null ||
                _user!.oneid != numeric)) {
          final current = _user;
          _user = SessionUser(
            oneid: numeric,
            name: current?.name ??
                '${payload['user_full_name'] ?? payload['name'] ?? payload['email'] ?? 'User'}',
            email: current?.email ??
                '${payload['email'] ?? payload['user_email'] ?? ''}',
            org_id: current?.org_id ?? payload['org_id'],
            role: current?.role ?? SessionUser.from_jwt_payload(payload).role,
            role_id: current?.role_id.isNotEmpty == true
                ? current!.role_id
                : '${payload['role_id'] ?? ''}',
          );
          await _write(ApiConfig.user_storage_key, jsonEncode(_user!.to_json()));
        }
      }
    }
    if (expires_raw != null) {
      final millis = int.tryParse(expires_raw);
      if (millis != null) {
        _expires_at = DateTime.fromMillisecondsSinceEpoch(millis);
      }
    }
  }
           
  Future<void> save_session({
    required String token,
    required SessionUser user,
    int expires_in = 0,
  }) async {
    _token = token;
    _user = user;
    if (expires_in > 0) {
      _expires_at = DateTime.now().add(Duration(seconds: expires_in));
    } else {
      _expires_at = null;
    }
    await _write(ApiConfig.token_storage_key, token);
    await _write(ApiConfig.user_storage_key, jsonEncode(user.to_json()));
    if (_expires_at != null) {
      await _write(
        ApiConfig.expires_storage_key,
        '${_expires_at!.millisecondsSinceEpoch}',
      );
    }
  }

  Future<void> clear_session() async {
    _token = null;
    _user = null;
    _expires_at = null;
    await _delete(ApiConfig.token_storage_key);
    await _delete(ApiConfig.user_storage_key);
    await _delete(ApiConfig.expires_storage_key);
  }

  /// Create Authorization Code + PKCE material for native OneID login.
  static PkceSession create_pkce_session() {
    final code_verifier = _random_url_safe(32);
    final code_challenge = base64Url
        .encode(sha256.convert(utf8.encode(code_verifier)).bytes)
        .replaceAll('=', '');
    final state = _random_url_safe(16);
    return PkceSession(
      code_verifier: code_verifier,
      code_challenge: code_challenge,
      state: state,
    );
  }

  static String _random_url_safe(int byte_length) {
    final random = Random.secure();
    final bytes = List<int>.generate(byte_length, (_) => random.nextInt(256));
    return base64Url.encode(bytes).replaceAll('=', '');
  }

  /// Decode JWT payload without verifying signature (display / session only).
  static Map<String, dynamic>? decode_jwt_payload(String token) {
    try {
      final segment = token.split('.')[1];
      final normalized = base64Url.normalize(segment);
      final decoded = utf8.decode(base64Url.decode(normalized));
      return jsonDecode(decoded) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  /// Parse token from OAuth handoff URL fragment or query (`token`, `expires_in`).
  static ({String token, int expires_in})? parse_handoff_url(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return null;
    final fragment = uri.fragment;
    final params = <String, String>{};
    if (fragment.isNotEmpty) {
      params.addAll(Uri.splitQueryString(fragment));
    }
    params.addAll(uri.queryParameters);
    final token = params['token'];
    if (token == null || token.isEmpty) return null;
    final expires_in = int.tryParse(params['expires_in'] ?? '') ?? 0;
    return (token: token, expires_in: expires_in);
  }

  /// Extract `code` / `state` from the app deep-link or registered HTTPS callback.
  static ({String code, String state})? parse_pkce_redirect(Uri uri) {
    final is_app = ApiConfig.is_oauth_redirect_uri(uri);
    final is_server = ApiConfig.is_server_oauth_callback_uri(uri);
    if (!is_app && !is_server) return null;
    final code = uri.queryParameters['code'];
    final state = uri.queryParameters['state'];
    if (code == null || code.isEmpty || state == null || state.isEmpty) {
      return null;
    }
    return (code: code, state: state);
  }
                                          
  Future<SessionUser> complete_handoff(String url) async {
    final parsed = parse_handoff_url(url);
    if (parsed == null) {
      throw StateError('Sign-in handoff did not include a token');
    }
    final payload = decode_jwt_payload(parsed.token) ?? {};
    final user = SessionUser.from_jwt_payload(payload);
    await save_session(
      token: parsed.token,
      user: user,
      expires_in: parsed.expires_in,
    );
    return user;
  }

  /// Exchange PKCE authorization code via `POST /auth/callback` (JSON JWT).
  Future<SessionUser> complete_pkce_login({
    required String code,
    required String state,
    required String code_verifier,
  }) async {
    final uri = Uri.parse('${ApiConfig.api_base_url}${ApiConfig.auth_callback_path}');
    final response = await _http
        .post(
          uri,
          headers: const {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          body: jsonEncode({
            'code': code,
            'state': state,
            'code_verifier': code_verifier,
          }),
        )
        .timeout(ApiConfig.connect_timeout);

    Map<String, dynamic> json_body;
    try {
      json_body = jsonDecode(response.body) as Map<String, dynamic>;
    } catch (_) {
      throw ApiException(
        message: 'OneID callback returned an invalid response',
        status_code: response.statusCode,
      );
    }

    final envelope = ApiResponse<Map<String, dynamic>>.from_json(
      json_body,
      (raw) => raw is Map<String, dynamic>
          ? raw
          : <String, dynamic>{},
    );
        
    if (!envelope.is_successful) {
      throw ApiException(
        message: envelope.error_description.isNotEmpty
            ? envelope.error_description
            : 'OneID mobile callback failed',
        error_code: envelope.error_code,
        error_filter: envelope.error_filter,
        status_code: response.statusCode,
      );
    }
               
    final data = envelope.db_data ?? {};
    final token =
        '${data['jwt_token'] ?? data['token'] ?? data['access_token'] ?? ''}';
    if (token.isEmpty) {
      throw ApiException(
        message: 'OneID callback did not return a JWT',
        status_code: response.statusCode,
      );
    }
    
    final expires_in = int.tryParse('${data['expires_in'] ?? 0}') ?? 0;
    SessionUser user;
    final user_raw = data['user'];
    if (user_raw is Map<String, dynamic>) {
      user = SessionUser.from_json(user_raw);
    } else {
      final payload = decode_jwt_payload(token) ?? {};
      user = SessionUser.from_jwt_payload(payload);
    }

    await save_session(token: token, user: user, expires_in: expires_in);
    return user;
  }

  Future<SessionUser> complete_oauth_result(OauthLoginResult result) async {
    if (result.is_pkce) {
      return complete_pkce_login(
        code: result.code!,
        state: result.state!,
        code_verifier: result.code_verifier!,
      );
    }
    final handoff = result.handoff_url;
    if (handoff == null || handoff.isEmpty) {
      throw StateError('OAuth result was empty');
    }
    return complete_handoff(handoff);
  }
}
