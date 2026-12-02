/**
 * Order origin — which portal created the PO.
 * Matches backend global_config/order_source.config.js.
 */

export const ORDER_SOURCE = {
  SALES_PORTAL:   'SALES_PORTAL',
  PARTNER_PORTAL: 'PARTNER_PORTAL',
};

export const ORDER_SOURCE_LABELS = {
  SALES_PORTAL:   'Sales Portal',
  PARTNER_PORTAL: 'Partner Portal',
};

export function resolveOrderSource(raw) {
  const value = String(raw || '').trim().toUpperCase();
  if (value === ORDER_SOURCE.PARTNER_PORTAL) return ORDER_SOURCE.PARTNER_PORTAL;
  return ORDER_SOURCE.SALES_PORTAL;
}

export function orderSourceLabel(raw) {
  return ORDER_SOURCE_LABELS[resolveOrderSource(raw)];
}
