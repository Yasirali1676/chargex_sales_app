/**
 * Human-readable payment terms for partner onboarding.
 * Values (keys) stay API-stable; only labels/helpers are UX copy.
 */

export const PAYMENT_TERMS_FALLBACK = [
  {
    key: 'ADVANCE',
    label: 'Pay up front — before or on delivery',
    short: 'Advance',
  },
  {
    key: 'NET_7',
    label: 'Pay within 7 days of invoice',
    short: 'Net 7',
  },
  {
    key: 'NET_15',
    label: 'Pay within 15 days of invoice',
    short: 'Net 15',
  },
  {
    key: 'NET_30',
    label: 'Pay within 30 days of invoice',
    short: 'Net 30',
  },
  {
    key: 'NET_60',
    label: 'Pay within 2 months of invoice',
    short: 'Net 60',
  },
  {
    key: 'NET_90',
    label: 'Pay within 3 months of invoice',
    short: 'Net 90',
  },
  {
    key: 'NET_120',
    label: 'Pay within 4 months of invoice',
    short: 'Net 120',
  },
  {
    key: 'NET_150',
    label: 'Pay within 5 months of invoice',
    short: 'Net 150',
  },
  {
    key: 'NET_180',
    label: 'Pay within 6 months of invoice',
    short: 'Net 180',
  },
  {
    key: 'CONSIGNMENT',
    label: 'Pay as sold — consignment stock',
    short: 'Consignment',
  },
];

const LABEL_BY_KEY = Object.fromEntries(
  PAYMENT_TERMS_FALLBACK.map((row) => [row.key, row.label]),
);

/**
 * Map API or fallback term rows into DarkSelect options with clear labels.
 */
export function toPaymentTermsSelectOptions(raw) {
  const list = Array.isArray(raw) && raw.length ? raw : PAYMENT_TERMS_FALLBACK;
  return list.map((row) => {
    const key = String(row.key || row.value || '').trim().toUpperCase();
    const apiLabel = String(row.label || '').trim();
    const clear = LABEL_BY_KEY[key];
    return {
      value: key || row.key || row.value,
      label: clear || apiLabel || key,
    };
  }).filter((o) => o.value);
}

export const PAYMENT_TERMS_FIELD_HELPER =
  'When this partner settles invoices with ChargeX. This is their default agreement — you can still pick different terms on each order.';

export const PAYMENT_TERMS_FIELD_LABEL = 'How they pay for stock';

/** Display label for a stored payment_terms key (partner profile, etc.). */
export function formatPaymentTermsLabel(raw) {
  const key = String(raw || '').trim().toUpperCase();
  if (!key) return '—';
  return LABEL_BY_KEY[key] || key.replace(/_/g, ' ');
}
