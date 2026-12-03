/**
 * Order workflow — approval (Orders module) vs fulfillment (Deliveries module).
 *
 * Lifecycle: DRAFT → SENT_TO_FACTORY → IN_PROGRESS → COMPLETED → …
 * Sales Portal creates start as SENT_TO_FACTORY (quantity WOs; serials later in Factory Pulse).
 * Battery unit progress advances SENT_TO_FACTORY → IN_PROGRESS → COMPLETED.
 */

/** Human-readable order state labels (orders list / partner panels). */
export const ORDER_STATE_LABELS = {
  DRAFT: 'Draft',
  SENT_TO_FACTORY: 'Sent to factory',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  ALLOCATED: 'Allocated',
  INVOICED: 'Invoiced',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
  ON_HOLD: 'On hold',
  RETURNED: 'Returned',
};

export function orderStateLabel(state) {
  const key = String(state || '').toUpperCase();
  return ORDER_STATE_LABELS[key] || String(state || '').replace(/_/g, ' ') || '—';
}

/**
 * Transitions exposed on the Orders page.
 * Sales Portal create starts at SENT_TO_FACTORY — no approval actions on that screen for now.
 */
export const ORDER_APPROVAL_TRANSITIONS = {};

/** States handled in Deliveries (post-approval fulfillment). */
export const FULFILLMENT_ORDER_STATES = [
  'APPROVED',
  'ALLOCATED',
  'INVOICED',
  'DISPATCHED',
  'DELIVERED',
];

export const FULFILLMENT_SCAN_STATES = ['ALLOCATED', 'INVOICED'];

export function isFulfillmentPhase(state) {
  return [
    'APPROVED',
    'ALLOCATED',
    'INVOICED',
    'DISPATCHED',
    'DELIVERED',
    'CLOSED',
    'RETURNED',
  ].includes(state);
}

export function canCancelInFulfillment(state) {
  return ['APPROVED', 'ALLOCATED', 'INVOICED'].includes(state);
}
