/// ChargeX Sales Portal API configuration.
/// Matches the web portal `VITE_API_BASE_URL` (origin + `/api`).
class ApiConfig {
  ApiConfig._();

  static const String api_base_url = 'https://sales.chargex.pk/api';
  static const String portal_origin = 'https://sales.chargex.pk';

  /// OneID OAuth entry — same as sales portal web: `GET /auth/login`.
  static const String auth_login_path = '/auth/login';
  static const String auth_login_url = '$api_base_url$auth_login_path';
  static const String auth_callback_path = '/auth/callback';
  static const String auth_refresh_path = '/auth/refresh';
  static const String auth_logout_path = '/auth/logout';

  /// Deep-link reserved for a future PKCE flow (must also be registered in
  /// OneID admin before use). Mobile currently uses [auth_login_url] + handoff.
  static const String oauth_redirect_scheme = 'chargexsales';
  static const String oauth_redirect_host = 'auth';
  static const String oauth_redirect_path = '/callback';
  static const String oauth_redirect_uri =
      '$oauth_redirect_scheme://$oauth_redirect_host$oauth_redirect_path';

  /// Registered OneID callback (backend `app_callback_url`).
  static const String oauth_server_callback_uri =
      '$api_base_url$auth_callback_path';

  /// SPA handoff after successful web OAuth (`#token=` / `?token=`).
  static const String auth_handoff_path = '/auth/handoff';

  static const String dashboard_path = '/admin/sp/dashboard';
  static const String notifications_path = '/admin/sp/notifications';
  static const String retailers_path = '/admin/sp/retailers';
  static const String retailers_summary_path =
      '/admin/sp/retailers/directory-summary';
  static const String kyc_path = '/admin/sp/kyc';
  static const String orders_path = '/admin/sp/orders';
  static const String orders_stats_path = '/admin/sp/orders/stats';
  static const String orders_po_path = '/admin/sp/orders/po';
  static const String inventory_stock_path = '/admin/sp/inventory/stock';
  static const String register_oneid_path = '/admin/sp/partners/register-oneid';
  static const String register_lookup_path =
      '/admin/sp/partners/register-oneid/lookup';
  static const String register_schema_path =
      '/admin/sp/partners/register-oneid/schema';
  static const String customer_types_path =
      '/admin/sp/partners/register-oneid/customer-types';
  static const String geo_countries_path = '/admin/sp/geo/countries';

  static String geo_cities_path(String country_id) =>
      '/admin/sp/geo/countries/$country_id/cities';

  static const Duration connect_timeout = Duration(seconds: 30);
  static const String token_storage_key = 'sp_oneid_token';
  static const String user_storage_key = 'sp_oneid_user';
  static const String expires_storage_key = 'sp_oneid_expires_at';
  static const String theme_storage_key = 'sp_theme_dark';

  /// Builds the mobile PKCE login URL documented by `GET /auth/login`.
  static String build_pkce_login_url({
    required String code_challenge,
    required String state,
    String code_challenge_method = 'S256',
    String redirect_uri = oauth_redirect_uri,
  }) {
    return Uri.parse(auth_login_url).replace(
      queryParameters: <String, String>{
        'redirect_uri': redirect_uri,
        'code_challenge': code_challenge,
        'code_challenge_method': code_challenge_method,
        'state': state,
        'scope': 'profile',
      },
    ).toString();
  }

  static bool is_oauth_redirect_uri(Uri uri) {
    return uri.scheme == oauth_redirect_scheme &&
        uri.host == oauth_redirect_host &&
        (uri.path == oauth_redirect_path || uri.path.isEmpty);
  }

  /// HTTPS callback registered with OneID — WebView may land here before the
  /// backend bridges to the app deep-link.
  static bool is_server_oauth_callback_uri(Uri uri) {
    if (uri.scheme != 'https' && uri.scheme != 'http') return false;
    final path = uri.path.endsWith('/')
        ? uri.path.substring(0, uri.path.length - 1)
        : uri.path;
    return path.endsWith(auth_callback_path) ||
        path.endsWith("/api$auth_callback_path");
  }
}
