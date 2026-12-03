import '../models/dashboard_data.dart';
import '../models/kyc_application.dart';
import '../models/partner.dart';
import '../models/sales_order.dart';

/// Immutable snapshot of app-wide sales portal UI state.
///
/// Emitted by [SalesStore] (Cubit / ViewModel). Fields mirror the previous
/// ChangeNotifier properties so screens keep the same data shape.
class SalesState {
  const SalesState({
    required this.bootstrapping,
    required this.signed_in,
    required this.loading,
    required this.error_message,
    required this.dashboard,
    required this.directory_summary,
    required this.partners,
    required this.orders,
    required this.order_stats,
    required this.kyc_applications,
    required this.stock_items,
  });

  final bool bootstrapping;
  final bool signed_in;
  final bool loading;
  final String? error_message;
  final DashboardData dashboard;
  final DirectorySummary directory_summary;
  final List<Partner> partners;
  final List<SalesOrder> orders;

  /// Normalized `/orders/stats` — `{ by_state, total_count, total_pkr }`.
  final Map<String, dynamic> order_stats;
  final List<KycApplication> kyc_applications;
  final List<Map<String, dynamic>> stock_items;

  factory SalesState.initial() => SalesState(
        bootstrapping: true,
        signed_in: false,
        loading: false,
        error_message: null,
        dashboard: DashboardData.empty(),
        directory_summary: DirectorySummary.empty(),
        partners: const [],
        orders: const [],
        order_stats: const {},
        kyc_applications: const [],
        stock_items: const [],
      );

  SalesState copyWith({
    bool? bootstrapping,
    bool? signed_in,
    bool? loading,
    Object? error_message = _unset,
    DashboardData? dashboard,
    DirectorySummary? directory_summary,
    List<Partner>? partners,
    List<SalesOrder>? orders,
    Map<String, dynamic>? order_stats,
    List<KycApplication>? kyc_applications,
    List<Map<String, dynamic>>? stock_items,
  }) {
    return SalesState(
      bootstrapping: bootstrapping ?? this.bootstrapping,
      signed_in: signed_in ?? this.signed_in,
      loading: loading ?? this.loading,
      error_message: identical(error_message, _unset)
          ? this.error_message
          : error_message as String?,
      dashboard: dashboard ?? this.dashboard,
      directory_summary: directory_summary ?? this.directory_summary,
      partners: partners ?? this.partners,
      orders: orders ?? this.orders,
      order_stats: order_stats ?? this.order_stats,
      kyc_applications: kyc_applications ?? this.kyc_applications,
      stock_items: stock_items ?? this.stock_items,
    );
  }
}

const Object _unset = Object();
