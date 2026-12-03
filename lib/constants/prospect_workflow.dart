// Lead / prospect workflow — mirrors web ProspectStatusSelect + filters.

const prospect_pipeline_statuses = <String>[
  'NEW',
  'CONTACTED',
  'MEETING_SCHEDULED',
  'MEETING_COMPLETED',
  'INTERESTED',
  'NEGOTIATION',
  'QUALIFIED',
];

const prospect_side_outcomes = <String>[
  'ON_HOLD',
  'NOT_INTERESTED',
  'LOST',
];

const prospect_all_statuses = <String>[
  ...prospect_pipeline_statuses,
  ...prospect_side_outcomes,
];

const prospect_type_options = <({String value, String label})>[
  (value: 'RETAILER', label: 'Retailer'),
  (value: 'DISTRIBUTOR', label: 'Distributor'),
  (value: 'CORPORATE', label: 'Corporate'),
  (value: 'INSTALLER', label: 'Installer'),
  (value: 'END_USER', label: 'End User'),
];

const prospect_follow_up_options = <({String value, String label})>[
  (value: 'OVERDUE', label: 'Overdue'),
  (value: 'UPCOMING', label: 'Upcoming'),
  (value: 'ANY', label: 'Any follow-up'),
];

String prospect_status_label(String? status) {
  final key = (status ?? '').trim().toUpperCase();
  return switch (key) {
    'NEW' => 'New',
    'CONTACTED' => 'Contacted',
    'MEETING_SCHEDULED' => 'Meeting Scheduled',
    'MEETING_COMPLETED' => 'Meeting Completed',
    'INTERESTED' => 'Interested',
    'NEGOTIATION' => 'Negotiation',
    'QUALIFIED' => 'Qualified',
    'ON_HOLD' => 'On Hold',
    'NOT_INTERESTED' => 'Not Interested',
    'LOST' => 'Lost',
    '' => '—',
    _ => key.replaceAll('_', ' '),
  };
}

String prospect_type_label(String? type) {
  final key = (type ?? '').trim().toUpperCase();
  for (final opt in prospect_type_options) {
    if (opt.value == key) return opt.label;
  }
  if (key.isEmpty) return '—';
  return key.replaceAll('_', ' ');
}

List<String> _next_and_sides(String from) {
  final idx = prospect_pipeline_statuses.indexOf(from);
  if (idx < 0) return List<String>.from(prospect_side_outcomes);
  final next = <String>[];
  if (idx < prospect_pipeline_statuses.length - 1) {
    next.add(prospect_pipeline_statuses[idx + 1]);
  }
  return [...next, ...prospect_side_outcomes];
}

/// Allowed next statuses — mirrors web `VALID_TRANSITIONS`.
Map<String, List<String>> get prospect_valid_transitions => {
      'NEW': _next_and_sides('NEW'),
      'CONTACTED': _next_and_sides('CONTACTED'),
      'MEETING_SCHEDULED': _next_and_sides('MEETING_SCHEDULED'),
      'MEETING_COMPLETED': _next_and_sides('MEETING_COMPLETED'),
      'INTERESTED': _next_and_sides('INTERESTED'),
      'NEGOTIATION': _next_and_sides('NEGOTIATION'),
      'QUALIFIED': const ['ON_HOLD', 'LOST'],
      'ON_HOLD': const [
        'CONTACTED',
        'MEETING_SCHEDULED',
        'MEETING_COMPLETED',
        'INTERESTED',
        'NEGOTIATION',
        'QUALIFIED',
        'NOT_INTERESTED',
        'LOST',
      ],
      'NOT_INTERESTED': const [],
      'LOST': const [],
    };

List<String> prospect_allowed_transitions(String? current_status) {
  final key = (current_status ?? '').trim().toUpperCase();
  final next = prospect_valid_transitions[key];
  if (next == null) return const [];
  return next.where((s) => s.isNotEmpty && s != key).toList();
}
