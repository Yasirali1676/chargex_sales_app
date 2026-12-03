import '../constants/order_workflow.dart';
import 'order_line.dart';

class SalesOrder {
  const SalesOrder({
    required this.id,
    required this.partnerName,
    required this.date,
    required this.state,
    required this.lines,
    required this.source,
    this.notes = '',
    this.mongo_id = '',
    this.partner_id = '',
    this.partner_type = '',
    this.order_type = 'STANDARD',
    this.currency = 'PKR',
    this.grand_total_pkr,
    this.subtotal_pkr,
    this.invoice_status,
    this.invoice_number,
    this.payment_status,
    this.payment_paid_pkr,
    this.payment_remaining_to_pay_pkr,
    this.payment_remaining_to_invoice_pkr,
    this.factory_work_orders = const [],
    this.raw = const {},
  });

  final String id;
  final String partnerName;
  final DateTime date;
  final String state;
  final List<OrderLine> lines;
  final String source;
  final String notes;
  final String mongo_id;
  final String partner_id;
  final String partner_type;
  final String order_type;
  final String currency;
  final double? grand_total_pkr;
  final double? subtotal_pkr;
  final String? invoice_status;
  final String? invoice_number;
  final String? payment_status;
  final double? payment_paid_pkr;
  final double? payment_remaining_to_pay_pkr;
  final double? payment_remaining_to_invoice_pkr;
  final List<FactoryWorkOrder> factory_work_orders;
  final Map<String, dynamic> raw;

  /// Prefer API `grand_total_pkr` / `total_amount` (list payloads often omit lines).
  double get total {
    if (grand_total_pkr != null) return grand_total_pkr!;
    final raw_total = raw['grand_total_pkr'] ?? raw['total_amount'] ?? raw['total_pkr'];
    if (raw_total is num) return raw_total.toDouble();
    final parsed = double.tryParse('$raw_total');
    if (parsed != null) return parsed;
    return lines.fold(0.0, (sum, line) => sum + line.total);
  }

  double get line_subtotal {
    if (subtotal_pkr != null) return subtotal_pkr!;
    return lines.fold(0.0, (sum, line) => sum + line.total);
  }

  /// Backend state code (`DRAFT`, `SENT_TO_FACTORY`, …).
  String get api_state {
    final raw_state = '${raw['state'] ?? ''}';
    if (raw_state.isNotEmpty) {
      return raw_state.toUpperCase().replaceAll(' ', '_');
    }
    return state.toUpperCase().replaceAll(' ', '_');
  }

  String get transition_id => mongo_id.isNotEmpty ? mongo_id : id;

  String get partner_type_label {
    final raw_type = partner_type.trim();
    if (raw_type.isEmpty) return '';
    return raw_type.replaceAll('_', ' ');
  }

  String get order_type_label {
    switch (order_type.toUpperCase()) {
      case 'URGENT':
        return 'URGENT';
      case 'STANDARD':
        return 'STANDARD';
      default:
        return order_type.replaceAll('_', ' ');
    }
  }

  factory SalesOrder.from_api(Map<String, dynamic> json) {
    final lines_raw = ((json['lines'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final state_raw = '${json['state'] ?? 'DRAFT'}';
    final grand = json['grand_total_pkr'] ?? json['total_amount'] ?? json['total_pkr'];
    final sub = json['subtotal_pkr'];
    final wos_raw = json['factory_work_orders'] ??
        json['work_orders'] ??
        json['factory_pulse_work_orders'];
    final wos = ((wos_raw as List?) ?? const [])
        .whereType<Map>()
        .map((e) => FactoryWorkOrder.from_api(Map<String, dynamic>.from(e)))
        .toList();
    return SalesOrder(
      id: '${json['order_number'] ?? json['po_number'] ?? json['po_code'] ?? json['_id'] ?? ''}',
      mongo_id: '${json['_id'] ?? ''}',
      partnerName: '${json['partner_name'] ?? ''}',
      partner_id: '${json['partner_id'] ?? ''}',
      partner_type: '${json['partner_type'] ?? ''}'.toUpperCase(),
      order_type: '${json['order_type'] ?? 'STANDARD'}'.toUpperCase(),
      currency: '${json['currency'] ?? 'PKR'}',
      date:
          DateTime.tryParse('${json['created_at'] ?? ''}')?.toLocal() ??
          DateTime.now(),
      state: order_state_label(state_raw),
      source: _source_label('${json['source'] ?? ''}'),
      notes: '${json['notes'] ?? ''}',
      grand_total_pkr: _as_double(grand),
      subtotal_pkr: _as_double(sub),
      invoice_status: _nullable_string(json['invoice_status']),
      invoice_number: _nullable_string(json['invoice_number']),
      payment_status: _nullable_string(json['payment_status']),
      payment_paid_pkr: _as_double(json['payment_paid_pkr']),
      payment_remaining_to_pay_pkr: _as_double(
        json['payment_remaining_to_pay_pkr'],
      ),
      payment_remaining_to_invoice_pkr: _as_double(
        json['payment_remaining_to_invoice_pkr'],
      ),
      factory_work_orders: wos,
      lines: lines_raw.map((line) => OrderLine.from_api(line)).toList(),
      raw: json,
    );
  }

  static double? _as_double(dynamic value) {
    if (value == null) return null;
    if (value is num) return value.toDouble();
    return double.tryParse('$value');
  }

  static int _as_int(dynamic value) {
    if (value is num) return value.toInt();
    return int.tryParse('$value'.trim()) ?? 0;
  }

  static String? _nullable_string(dynamic value) {
    final text = '${value ?? ''}'.trim();
    return text.isEmpty ? null : text;
  }

  static String _source_label(String raw) {
    switch (raw.toUpperCase()) {
      case 'PARTNER_PORTAL':
        return 'Partner Portal';
      case 'SALES_PORTAL':
      case 'UI':
      case '':
        return 'Sales Portal';
      default:
        return raw.replaceAll('_', ' ');
    }
  }
}

class FactoryWorkOrder {
  const FactoryWorkOrder({
    required this.work_order_id,
    required this.work_order_number,
    required this.product_name,
    required this.product_code,
    required this.quantity_ordered,
    this.due_date = '',
    this.barcode = '',
    this.status = '',
    this.site_name = '',
    this.units = const [],
    this.raw = const {},
  });

  final String work_order_id;
  final String work_order_number;
  final String product_name;
  final String product_code;
  final int quantity_ordered;
  final String due_date;
  final String barcode;
  final String status;
  final String site_name;
  final List<FactoryWorkUnit> units;
  final Map<String, dynamic> raw;

  String get display_number {
    if (work_order_number.isNotEmpty) return work_order_number;
    if (barcode.isNotEmpty) return barcode;
    if (work_order_id.isNotEmpty) return work_order_id;
    return 'Work order';
  }

  String get expansion_key =>
      work_order_id.isNotEmpty ? work_order_id : display_number;

  factory FactoryWorkOrder.from_api(Map<String, dynamic> json) {
    final units_raw = ((json['units'] as List?) ?? const [])
        .whereType<Map>()
        .map((e) => FactoryWorkUnit.from_api(Map<String, dynamic>.from(e)))
        .toList();
    return FactoryWorkOrder(
      work_order_id: '${json['work_order_id'] ?? ''}'.trim(),
      work_order_number: '${json['work_order_number'] ?? ''}'.trim(),
      barcode: '${json['barcode'] ?? ''}'.trim(),
      status: '${json['status'] ?? ''}'.trim(),
      product_name: '${json['product_name'] ?? ''}'.trim(),
      product_code: '${json['product_code'] ?? ''}'.trim(),
      quantity_ordered: SalesOrder._as_int(json['quantity_ordered']),
      due_date: '${json['due_date'] ?? ''}'.trim(),
      site_name: '${json['site_name'] ?? ''}'.trim(),
      units: units_raw,
      raw: json,
    );
  }
}

class FactoryWorkUnit {
  const FactoryWorkUnit({
    required this.unit_index,
    required this.unit_key,
    required this.status,
    this.serial_number,
    this.batch_id,
    this.batch_number,
    this.station_name,
    this.progress_label,
  });

  final int unit_index;
  final String unit_key;
  final String status;
  final String? serial_number;
  final String? batch_id;
  final String? batch_number;
  final String? station_name;
  final String? progress_label;

  bool get is_completed => status.toUpperCase() == 'COMPLETED';
  bool get is_in_progress => status.toUpperCase() == 'IN_PROGRESS';

  factory FactoryWorkUnit.from_api(Map<String, dynamic> json) =>
      FactoryWorkUnit(
        unit_index: (json['unit_index'] as num?)?.toInt() ?? 0,
        unit_key: '${json['unit_key'] ?? ''}',
        status: '${json['status'] ?? 'PENDING'}',
        serial_number: _empty_to_null(json['serial_number']),
        batch_id: _empty_to_null(json['batch_id']),
        batch_number: _empty_to_null(json['batch_number']),
        station_name: _empty_to_null(json['station_name']),
        progress_label: _empty_to_null(json['progress_label']),
      );

  static String? _empty_to_null(dynamic value) {
    final text = '${value ?? ''}'.trim();
    return text.isEmpty ? null : text;
  }
}
