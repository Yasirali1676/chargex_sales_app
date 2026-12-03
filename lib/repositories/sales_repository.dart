import '../models/dashboard_data.dart';
import '../services/api_client.dart';
import '../services/sales_api.dart';

/// Data-access boundary over [SalesApi]. View models depend on this, not the API client.
class SalesRepository {
  SalesRepository(ApiClient client) : api = SalesApi(client);

  final SalesApi api;

  Future<DashboardData> fetch_dashboard() => api.fetch_dashboard();

  Future<DirectorySummary> fetch_directory_summary() =>
      api.fetch_directory_summary();

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
      fetch_retailers({
    int page = 1,
    int page_size = 50,
    String? search,
    String? customer_type,
    String? city,
    String? source,
    String? kyc_status,
    bool? is_active,
    bool? needs_kyc,
  }) =>
      api.fetch_retailers(
        page: page,
        page_size: page_size,
        search: search,
        customer_type: customer_type,
        city: city,
        source: source,
        kyc_status: kyc_status,
        is_active: is_active,
        needs_kyc: needs_kyc,
      );

  Future<Map<String, dynamic>> fetch_retailer(String id) =>
      api.fetch_retailer(id);

  Future<Map<String, dynamic>> update_retailer(
    String id,
    Map<String, dynamic> payload,
  ) =>
      api.update_retailer(id, payload);

  Future<void> delete_retailer(String id) => api.delete_retailer(id);

  Future<Map<String, dynamic>> register_partner(
    Map<String, dynamic> payload,
  ) =>
      api.register_partner(payload);

  Future<({List<Map<String, dynamic>> items, int total})> fetch_kyc({
    String? state,
    String? partner_type,
    String? search,
  }) =>
      api.fetch_kyc(state: state, partner_type: partner_type, search: search);

  Future<Map<String, dynamic>> create_kyc(Map<String, dynamic> payload) =>
      api.create_kyc(payload);

  Future<Map<String, dynamic>> update_kyc_profile(
    String id,
    Map<String, dynamic> payload,
  ) =>
      api.update_kyc_profile(id, payload);

  Future<Map<String, dynamic>> transition_kyc({
    required String id,
    required String new_state,
    required String notes,
    String? rejection_reason,
  }) =>
      api.transition_kyc(
        id: id,
        new_state: new_state,
        notes: notes,
        rejection_reason: rejection_reason,
      );

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
      fetch_orders({
    int page = 1,
    int page_size = 20,
    String? search,
    String? state,
    String? source,
    String? partner_id,
    String? partner_type,
    String sort_by = 'created_at',
    String sort_dir = 'desc',
  }) =>
      api.fetch_orders(
        page: page,
        page_size: page_size,
        search: search,
        state: state,
        source: source,
        partner_id: partner_id,
        partner_type: partner_type,
        sort_by: sort_by,
        sort_dir: sort_dir,
      );

  Future<Map<String, dynamic>> fetch_order(String id) => api.fetch_order(id);

  Future<Map<String, dynamic>?> fetch_order_stats() => api.fetch_order_stats();

  Future<Map<String, dynamic>> create_po(Map<String, dynamic> payload) =>
      api.create_po(payload);

  Future<Map<String, dynamic>> transition_order({
    required String id,
    required String new_state,
    String? notes,
  }) =>
      api.transition_order(id: id, new_state: new_state, notes: notes);

  Future<({List<Map<String, dynamic>> items, Map<String, dynamic> meta})>
      fetch_product_catalog({
    int page = 1,
    int page_size = 100,
    String? search,
    String? status,
  }) =>
      api.fetch_product_catalog(
        page: page,
        page_size: page_size,
        search: search,
        status: status,
      );

  Future<Map<String, dynamic>> fetch_order_catalog({String? partner_type}) =>
      api.fetch_order_catalog(partner_type: partner_type);

  Future<Map<String, dynamic>> fetch_stock_summary() =>
      api.fetch_stock_summary();

  Future<Map<String, dynamic>> create_work_order(
    Map<String, dynamic> payload,
  ) =>
      api.create_work_order(payload);

  Future<Map<String, dynamic>> attach_factory_work_orders({
    required String order_id,
    required List<Map<String, dynamic>> work_orders,
  }) =>
      api.attach_factory_work_orders(
        order_id: order_id,
        work_orders: work_orders,
      );

  Future<Map<String, dynamic>> fetch_work_order_batches(String work_order_id) =>
      api.fetch_work_order_batches(work_order_id);

  Future<List<Map<String, dynamic>>> fetch_stock() => api.fetch_stock();

  Future<({List<Map<String, dynamic>> items, int total, int total_pages})>
      fetch_prospects({
    int page = 1,
    int page_size = 20,
    String? search,
    String? status,
    String? prospect_type,
    String? city,
    String? follow_up,
  }) =>
      api.fetch_prospects(
        page: page,
        page_size: page_size,
        search: search,
        status: status,
        prospect_type: prospect_type,
        city: city,
        follow_up: follow_up,
      );

  Future<Map<String, dynamic>> fetch_prospect(String id) =>
      api.fetch_prospect(id);

  Future<Map<String, dynamic>> create_prospect(
    Map<String, dynamic> payload,
  ) =>
      api.create_prospect(payload);

  Future<Map<String, dynamic>> update_prospect(
    String id,
    Map<String, dynamic> payload,
  ) =>
      api.update_prospect(id, payload);

  Future<Map<String, dynamic>> update_prospect_status({
    required String id,
    required String status,
    String? notes,
  }) =>
      api.update_prospect_status(id: id, status: status, notes: notes);

  Future<void> delete_prospect(String id) => api.delete_prospect(id);
}
