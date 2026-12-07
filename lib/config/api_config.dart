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
  static const String retailers_export_path = '/admin/sp/retailers/export';
  static const String kyc_path = '/admin/sp/kyc';
  static const String kyc_document_types_path = '/admin/sp/kyc/document-types';
  static const String onboarding_forms_active_path =
      '/admin/sp/onboarding-forms/active';
  static const String invoices_path = '/admin/sp/invoices';
  static const String ledger_path = '/admin/sp/ledger';
  static const String orders_path = '/admin/sp/orders';
  static const String orders_stats_path = '/admin/sp/orders/stats';
  static const String orders_po_path = '/admin/sp/orders/po';
  static const String dispatch_path = '/admin/sp/dispatch';
  static const String dispatch_stats_path = '/admin/sp/dispatch/stats';
  static const String dispatch_fulfillment_path = '/admin/sp/dispatch/fulfillment';

  static String dispatch_item_path(String id) =>
      '$dispatch_path/${Uri.encodeComponent(id)}';

  static String dispatch_transition_path(String id) =>
      '${dispatch_item_path(id)}/transition';
  static const String inventory_stock_path = '/admin/sp/inventory/stock';
  static const String inventory_stock_summary_path =
      '/admin/sp/inventory/stock/summary';
  static const String product_catalog_products_path =
      '/admin/sp/product-catalog/products';
  static const String price_lists_catalog_path = '/admin/sp/price-lists/catalog';
  static const String work_orders_path = '/admin/sp/work-orders';
  static const String prospects_path = '/admin/sp/prospects';

  static String prospect_path(String id) =>
      '$prospects_path/${Uri.encodeComponent(id)}';

  static String prospect_status_path(String id) =>
      '${prospect_path(id)}/status';

  static String orders_factory_work_orders_path(String order_id) =>
      '$orders_path/$order_id/factory-work-orders';

  /// Factory Pulse batches for a MES work order — web `fetchWorkOrderBatches`.
  static String work_order_batches_path(String work_order_id) =>
      '$work_orders_path/${Uri.encodeComponent(work_order_id)}/batches';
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

  static String retailer_credit_summary_path(String id) =>
      '$retailers_path/$id/credit-summary';

  static String retailer_phone_otp_send_path(String id) =>
      '$retailers_path/$id/phone/otp/send';

  static String retailer_phone_otp_verify_path(String id) =>
      '$retailers_path/$id/phone/otp/verify';

  static String partner_balance_path(String id) =>
      '$ledger_path/partner/$id/balance';

  static String kyc_profile_path(String id) => '$kyc_path/$id/profile';

  static String kyc_transition_path(String id) => '$kyc_path/$id/transition';

  static String kyc_document_upload_path(String id) =>
      '$kyc_path/$id/documents/upload';

  static String retailer_shops_path(String retailer_id) =>
      '$register_oneid_path/retailer/$retailer_id/shops';

  static String retailer_shop_path(String retailer_id, String shop_id) =>
      '${retailer_shops_path(retailer_id)}/${Uri.encodeComponent(shop_id)}';

  static String distributor_warehouses_path(String distributor_id) =>
      '$register_oneid_path/distributor/$distributor_id/warehouses';

  static String distributor_warehouse_path(
    String distributor_id,
    String warehouse_id,
  ) =>
      '${distributor_warehouses_path(distributor_id)}/${Uri.encodeComponent(warehouse_id)}';

  static String distributor_coverage_path(String distributor_id) =>
      '$register_oneid_path/distributor/$distributor_id/coverage-areas';

  static String distributor_coverage_item_path(
    String distributor_id,
    String coverage_id,
  ) =>
      '${distributor_coverage_path(distributor_id)}/${Uri.encodeComponent(coverage_id)}';

  static String retailer_credit_usage_path(String id) =>
      '$retailers_path/$id/credit-usage';

  static String invoice_path(String id) =>
      '$invoices_path/${Uri.encodeComponent(id)}';

  static String invoice_ledger_path(String partner_id) =>
      '$invoices_path/ledger/${Uri.encodeComponent(partner_id)}';

  static String invoice_from_completed_order_path =
      '$invoices_path/from-completed-order';

  static String partner_ledger_path(String partner_id) =>
      '$ledger_path/partner/${Uri.encodeComponent(partner_id)}';

  static const Duration connect_timeout = Duration(seconds: 30);
  static const String token_storage_key = 'sp_oneid_token';
  static const String user_storage_key = 'sp_oneid_user';
  static const String expires_storage_key = 'sp_oneid_expires_at';
  static const String theme_storage_key = 'sp_theme_dark';

  /// OneID display-picture CDN — `GET /dp/files/{oneId}`.
  /// Response is JPEG/PNG when a photo exists, otherwise `image/svg+xml`.
  static const String oneid_dp_base_url =
      'https://oneid-bk.veevotech.com/dp/files';

  /// Builds the DP URL. [oneId] must be a positive integer (or legacy slug).
  static String oneid_profile_image_url(String oneId) {
    final id = oneId.trim();
    // Digits stay unencoded; legacy slugs keep safe path encoding.
    final segment = RegExp(r'^[1-9]\d*$').hasMatch(id)
        ? id
        : Uri.encodeComponent(id);
    return '$oneid_dp_base_url/$segment';
  }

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
