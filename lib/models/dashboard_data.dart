class MetricTrend {
  const MetricTrend({
    required this.value,
    this.current_value,
    this.previous_value,
    this.change = 0,
    this.change_pct = 0,
    this.trend = 'flat',
    this.comparison_label = '',
  });

  final num value;
  final num? current_value;
  final num? previous_value;
  final num change;
  final num change_pct;
  final String trend;
  final String comparison_label;

  factory MetricTrend.from_json(Map<String, dynamic>? json) {
    if (json == null) return const MetricTrend(value: 0);
    return MetricTrend(
      value: json['value'] as num? ?? 0,
      current_value: json['current_value'] as num?,
      previous_value: json['previous_value'] as num?,
      change: json['change'] as num? ?? 0,
      change_pct: json['change_pct'] as num? ?? 0,
      trend: '${json['trend'] ?? 'flat'}',
      comparison_label: '${json['comparison_label'] ?? ''}',
    );
  }
}

class DashboardData {
  const DashboardData({
    required this.total_partners,
    required this.pending_orders,
    required this.pending_invoices,
    required this.pending_kyc,
    required this.active_partners,
    required this.onboarding_partners,
    required this.orders_pipeline_count,
    required this.orders_backlog_pkr,
    required this.invoices_outstanding_pkr,
    required this.deliveries_active,
    required this.priority_queue,
    required this.stock_snapshot,
    this.generated_at,
  });

  final MetricTrend total_partners;
  final MetricTrend pending_orders;
  final MetricTrend pending_invoices;
  final MetricTrend pending_kyc;
  final int active_partners;
  final int onboarding_partners;
  final int orders_pipeline_count;
  final num orders_backlog_pkr;
  final num invoices_outstanding_pkr;
  final int deliveries_active;
  final List<Map<String, dynamic>> priority_queue;
  final List<Map<String, dynamic>> stock_snapshot;
  final DateTime? generated_at;

  factory DashboardData.from_json(Map<String, dynamic> json) {
    final partners_ops = json['partners_ops'] as Map<String, dynamic>? ?? {};
    final orders_ops = json['orders_ops'] as Map<String, dynamic>? ?? {};
    final invoices_ops = json['invoices_ops'] as Map<String, dynamic>? ?? {};
    final deliveries_ops =
        json['deliveries_ops'] as Map<String, dynamic>? ?? {};
    return DashboardData(
      total_partners: MetricTrend.from_json(
        json['total_partners'] as Map<String, dynamic>?,
      ),
      pending_orders: MetricTrend.from_json(
        json['pending_orders'] as Map<String, dynamic>?,
      ),
      pending_invoices: MetricTrend.from_json(
        json['pending_invoices'] as Map<String, dynamic>?,
      ),
      pending_kyc: MetricTrend.from_json(
        json['pending_kyc'] as Map<String, dynamic>?,
      ),
      active_partners: (partners_ops['active'] as num?)?.toInt() ?? 0,
      onboarding_partners: (partners_ops['onboarding'] as num?)?.toInt() ?? 0,
      orders_pipeline_count:
          (orders_ops['pipeline_count'] as num?)?.toInt() ?? 0,
      orders_backlog_pkr: orders_ops['backlog_pkr'] as num? ?? 0,
      invoices_outstanding_pkr: invoices_ops['outstanding_pkr'] as num? ?? 0,
      deliveries_active: (deliveries_ops['active_count'] as num?)?.toInt() ?? 0,
      priority_queue: ((json['priority_queue'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList(),
      stock_snapshot: ((json['stock_snapshot'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList(),
      generated_at: DateTime.tryParse('${json['generated_at'] ?? ''}'),
    );
  }

  static DashboardData empty() => DashboardData(
    total_partners: const MetricTrend(value: 0),
    pending_orders: const MetricTrend(value: 0),
    pending_invoices: const MetricTrend(value: 0),
    pending_kyc: const MetricTrend(value: 0),
    active_partners: 0,
    onboarding_partners: 0,
    orders_pipeline_count: 0,
    orders_backlog_pkr: 0,
    invoices_outstanding_pkr: 0,
    deliveries_active: 0,
    priority_queue: const [],
    stock_snapshot: const [],
  );
}

class DirectorySummary {
  const DirectorySummary({
    required this.total_partners,
    required this.by_type,
    required this.pending_kyc,
    required this.cities,
    this.invoiced_pkr = 0,
  });

  final int total_partners;
  final Map<String, int> by_type;
  final int pending_kyc;
  final List<String> cities;
  final num invoiced_pkr;

  factory DirectorySummary.from_json(Map<String, dynamic> json) {
    final raw_types = json['by_type'] as Map<String, dynamic>? ?? {};
    return DirectorySummary(
      total_partners: (json['total_partners'] as num?)?.toInt() ?? 0,
      by_type: raw_types.map(
        (key, value) => MapEntry(key, (value as num?)?.toInt() ?? 0),
      ),
      pending_kyc: (json['pending_kyc'] as num?)?.toInt() ?? 0,
      cities: ((json['cities'] as List?) ?? const [])
          .map((e) => '$e')
          .toList(),
      invoiced_pkr: json['invoiced_pkr'] as num? ?? 0,
    );
  }

  static DirectorySummary empty() => const DirectorySummary(
    total_partners: 0,
    by_type: {},
    pending_kyc: 0,
    cities: [],
  );
}
