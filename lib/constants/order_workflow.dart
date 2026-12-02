/// Order approval transitions shown on the sales portal order modal.
/// Matches `sales_portal/src/constants/orderWorkflow.js` `ORDER_APPROVAL_TRANSITIONS`.
///
/// Fulfillment after approval (allocate, scan, dispatch, deliver) stays on the
/// portal Deliveries screen — those states are not offered here.
const order_approval_transitions = <String, List<String>>{
  'DRAFT': ['SUBMITTED', 'CANCELLED'],
  'SUBMITTED': ['APPROVED', 'CANCELLED', 'ON_HOLD'],
  'ON_HOLD': ['APPROVED', 'CANCELLED'],
};

const fulfillment_order_states = <String>{
  'APPROVED',
  'ALLOCATED',
  'INVOICED',
  'DISPATCHED',
  'DELIVERED',
  'CLOSED',
  'RETURNED',
};

List<String> approval_next_states(String api_state) {
  return order_approval_transitions[api_state.toUpperCase()] ?? const [];
}

bool is_fulfillment_phase(String api_state) {
  return fulfillment_order_states.contains(api_state.toUpperCase());
}

/// Button label for a target API state. Draft actions are Submit and Cancel.
String order_transition_label(String api_state) {
  switch (api_state.toUpperCase()) {
    case 'SUBMITTED':
      return 'Submitted';
    case 'CANCELLED':
      return 'Cancel';
    case 'APPROVED':
      return 'Approved';
    case 'ON_HOLD':
      return 'On hold';
    default:
      return api_state.replaceAll('_', ' ');
  }
}
