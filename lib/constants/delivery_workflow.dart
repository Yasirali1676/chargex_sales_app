// Delivery / dispatch workflow — mirrors web `useDispatchViewModel`.

const delivery_state_labels = <String, String>{
  'PENDING': 'Pending',
  'PICKING': 'Preparing',
  'PACKED': 'Ready to dispatch',
  'GATE_PASSED': 'Gate passed',
  'IN_TRANSIT': 'Dispatched',
  'PARTIALLY_DELIVERED': 'Partially delivered',
  'DELIVERED': 'Completed',
  'RETURNED': 'Returned',
  'CANCELLED': 'Cancelled',
};

/// Primary next actions shown in the UI (no cancel/delete).
const delivery_next_actions = <String, List<({String state, String label})>>{
  'PENDING': [(state: 'PACKED', label: 'Mark ready to dispatch')],
  'PICKING': [(state: 'PACKED', label: 'Mark ready to dispatch')],
  'PACKED': [(state: 'IN_TRANSIT', label: 'Mark dispatched')],
  'GATE_PASSED': [(state: 'IN_TRANSIT', label: 'Mark dispatched')],
  'IN_TRANSIT': [(state: 'DELIVERED', label: 'Mark completed')],
  'PARTIALLY_DELIVERED': [(state: 'DELIVERED', label: 'Mark completed')],
  'DELIVERED': [],
  'RETURNED': [],
  'CANCELLED': [],
};

const delivery_filter_options = <({String value, String label})>[
  (value: '', label: 'All statuses'),
  (value: 'PENDING,PICKING', label: 'Pending'),
  (value: 'PACKED', label: 'Ready to dispatch'),
  (value: 'GATE_PASSED,IN_TRANSIT', label: 'Dispatched'),
  (value: 'DELIVERED,PARTIALLY_DELIVERED', label: 'Completed'),
];

String delivery_state_label(String? state) {
  final key = (state ?? '').trim().toUpperCase();
  if (key.isEmpty) return '—';
  return delivery_state_labels[key] ??
      key.replaceAll('_', ' ').toLowerCase().split(' ').map((part) {
        if (part.isEmpty) return part;
        return '${part[0].toUpperCase()}${part.substring(1)}';
      }).join(' ');
}

List<({String state, String label})> delivery_actions_for(String? state) {
  final key = (state ?? '').trim().toUpperCase();
  return delivery_next_actions[key] ?? const [];
}
