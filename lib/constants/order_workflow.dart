// Order workflow — parity with `sales_portal/src/constants/orderWorkflow.js`.
//
// Lifecycle: DRAFT → SENT_TO_FACTORY → IN_PROGRESS → COMPLETED → …
// Sales Portal creates start as SENT_TO_FACTORY (quantity WOs; serials later
// in Factory Pulse). Battery unit progress advances SENT_TO_FACTORY →
// IN_PROGRESS → COMPLETED.

import 'package:material_ui/material_ui.dart';

/// Human-readable order state labels (orders list / detail).
const order_state_labels = <String, String>{
  'DRAFT': 'Draft',
  'SENT_TO_FACTORY': 'Sent to factory',
  'IN_PROGRESS': 'In progress',
  'COMPLETED': 'Completed',
  'SUBMITTED': 'Submitted',
  'APPROVED': 'Approved',
  'ALLOCATED': 'Allocated',
  'INVOICED': 'Invoiced',
  'DISPATCHED': 'Dispatched',
  'DELIVERED': 'Delivered',
  'CLOSED': 'Closed',
  'CANCELLED': 'Cancelled',
  'ON_HOLD': 'On hold',
  'RETURNED': 'Returned',
};
                                        
String order_state_label(String? state) {
  final key = (state ?? '').trim().toUpperCase().replaceAll(' ', '_');
  if (key.isEmpty) return '—';
  return order_state_labels[key] ??
      key.replaceAll('_', ' ').toLowerCase().split(' ').map((part) {
        if (part.isEmpty) return part;
        return '${part[0].toUpperCase()}${part.substring(1)}';
      }).join(' ');
}

/// Short explanations for Settings / help copy.
const order_state_descriptions = <String, String>{
  'DRAFT': 'Order saved locally as a draft and not yet sent to factory.',
  'SENT_TO_FACTORY':
      'Purchase order created and work orders sent to Factory Pulse.',
  'IN_PROGRESS':
      'Factory has started production — some batteries are still in progress.',
  'COMPLETED':
      'All ordered batteries are complete. Invoice and delivery can follow.',
  'ON_HOLD': 'Order is paused and will not progress until released.',
  'DISPATCHED': 'Delivery has left the warehouse / is in transit.',
  'DELIVERED': 'Delivery confirmed as received by the partner.',
  'CLOSED': 'Order is fully closed — no further fulfillment actions.',
  'CANCELLED': 'Order was cancelled and will not be fulfilled.',
  'INVOICED': 'An invoice has been issued against this order.',
  'APPROVED': 'Order approved for fulfillment.',
  'ALLOCATED': 'Stock or serials allocated for this order.',
  'RETURNED': 'Order or units were returned after dispatch.',
  'SUBMITTED': 'Order submitted for review.',
};

String order_state_description(String? state) {
  final key = (state ?? '').trim().toUpperCase().replaceAll(' ', '_');
  return order_state_descriptions[key] ??
      'Status used by the Sales Portal order workflow.';
}

/// Payment type shown on order detail (FULL / CREDIT / PARTIAL).
String order_payment_type_label(String? raw) {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'FULL':
    case 'CASH':
      return 'Full payment (cash)';
    case 'CREDIT':
      return 'Credit';
    case 'PARTIAL':
      return 'Partial';
    case '':
      return '—';
    default:
      return (raw ?? '')
          .trim()
          .replaceAll('_', ' ')
          .toLowerCase()
          .split(' ')
          .map((part) {
            if (part.isEmpty) return part;
            return '${part[0].toUpperCase()}${part.substring(1)}';
          })
          .join(' ');
  }
}

Color order_state_accent(String? state) {
  switch ((state ?? '').trim().toUpperCase().replaceAll(' ', '_')) {
    case 'SENT_TO_FACTORY':
      return const Color(0xFF0EA5E9);
    case 'IN_PROGRESS':
    case 'SUBMITTED':
    case 'APPROVED':
    case 'ALLOCATED':
      return const Color(0xFF3B82F6);
    case 'COMPLETED':
    case 'DELIVERED':
    case 'CLOSED':
      return const Color(0xFF10B981);
    case 'ON_HOLD':
      return const Color(0xFFF59E0B);
    case 'DISPATCHED':
    case 'INVOICED':
      return const Color(0xFF6366F1);
    case 'CANCELLED':
    case 'RETURNED':
      return const Color(0xFFD52B32);
    case 'DRAFT':
      return const Color(0xFF64748B);
    default:
      return const Color(0xFF4A6FA5);
  }
}

/// Transitions exposed on the Orders page.
/// Web `ORDER_APPROVAL_TRANSITIONS` is empty — Sales Portal create starts at
/// SENT_TO_FACTORY, so no approval actions on that screen. Draft cancel is
/// handled separately via DELETE/Cancel → `CANCELLED`.
const order_approval_transitions = <String, List<String>>{};

/// States handled in Deliveries (post-approval fulfillment).
const fulfillment_order_states = <String>{
  'APPROVED',
  'ALLOCATED',
  'INVOICED',
  'DISPATCHED',
  'DELIVERED',
  'CLOSED',
  'RETURNED',
};

/// Stat / filter chips used on the web Orders page (same keys, mobile layout).
const order_list_stat_states = <String>[
  'SENT_TO_FACTORY',
  'IN_PROGRESS',
  'COMPLETED',
  'ON_HOLD',
  'DISPATCHED',
  'DELIVERED',
  'CLOSED',
];

List<String> approval_next_states(String api_state) {
  return order_approval_transitions[api_state.toUpperCase()] ?? const [];
}

bool is_fulfillment_phase(String api_state) {
  return fulfillment_order_states.contains(api_state.toUpperCase());
}

bool can_cancel_draft(String api_state) {
  return api_state.toUpperCase() == 'DRAFT';
}

/// States that show Factory Pulse production progress on order detail.
bool shows_factory_progress(String api_state) {
  switch (api_state.toUpperCase()) {
    case 'SENT_TO_FACTORY':
    case 'IN_PROGRESS':
    case 'COMPLETED':
      return true;
    default:
      return false;
  }
}

/// Button label for a target API state (kept for any remaining transition UI).
String order_transition_label(String api_state) {
  switch (api_state.toUpperCase()) {
    case 'SUBMITTED':
      return 'Submit';
    case 'CANCELLED':
      return 'Cancel';
    case 'APPROVED':
      return 'Approve';
    case 'ON_HOLD':
      return 'On hold';
    default:
      return order_state_label(api_state);
  }
}
