const INVOICE_NUMBER_RE = /\bINV-\d{4}-\d+\b/i;
const KNOWN_APP_PREFIXES = [
  '/invoices', '/orders', '/deliveries', '/partners', '/warranty',
  '/schemes', '/dashboard', '/inventory', '/settings',
];

export const NOTIFICATION_CATEGORY_ICON = {
  ORDER: 'clipboard', PAYMENT: 'creditCard', DISPATCH: 'truck', WARRANTY: 'wrench',
  KYC: 'fileText', SCHEME: 'gift', CREDIT: 'warning', DUNNING: 'bell', SYSTEM: 'info',
};

export const NOTIFICATION_CATEGORY_TONE = {
  ORDER: 'red', PAYMENT: 'sky', DISPATCH: 'emerald', WARRANTY: 'amber',
  KYC: 'amber', SCHEME: 'pink', CREDIT: 'orange', DUNNING: 'amber', SYSTEM: 'slate',
};

export function rewrite_dead_path(path) {
  if (!path || typeof path !== 'string') return null;
  if (path === '/payments' || path.startsWith('/payments?')) {
    return path.replace(/^\/payments/, '/invoices');
  }
  return path;
}

function first_invoice_number(...texts) {
  for (const text of texts) {
    const match = String(text || '').match(INVOICE_NUMBER_RE);
    if (match) return match[0].toUpperCase();
  }
  return null;
}

function is_invoice_notification(n) {
  if (!n) return false;
  if (
    n.reference_type === 'invoice'
    || n.reference_type === 'payment'
    || n.reference_type === 'dunning'
    || n.category === 'PAYMENT'
    || n.category === 'DUNNING'
  ) return true;
  return Boolean(first_invoice_number(n.title, n.body, n.link_path));
}

/**
 * Invoice ObjectId or invoice_number for the in-place view modal. Null when
 * the notification is not an invoice record.
 */
export function notification_invoice_key(n) {
  if (!is_invoice_notification(n)) return null;
  const link = rewrite_dead_path(n.link_path);
  const id = n.reference_id ? String(n.reference_id).trim() : '';
  const invoice_number = first_invoice_number(n.title, n.body, link);
  const usable_id = id && (/^[a-fA-F0-9]{24}$/.test(id) || /^INV-\d{4}-\d+$/i.test(id));
  if (usable_id) return id;
  return invoice_number || null;
}

function is_known_app_path(path) {
  if (!path) return false;
  return KNOWN_APP_PREFIXES.some((prefix) => (
    path === prefix || path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}/`)
  ));
}

/**
 * Resolve the in-app route for a notification click.
 */
export function notification_href(n) {
  const link = rewrite_dead_path(n.link_path);
  const id = n.reference_id ? String(n.reference_id).trim() : '';
  const invoice_number = first_invoice_number(n.title, n.body, link);
  const is_invoice_event = n.reference_type === 'invoice'
    || n.reference_type === 'payment'
    || n.reference_type === 'dunning'
    || n.category === 'PAYMENT'
    || n.category === 'DUNNING';

  if (is_invoice_event) {
    const usable_id = id && (/^[a-fA-F0-9]{24}$/.test(id) || /^INV-\d{4}-\d+$/i.test(id));
    if (usable_id) return `/invoices?invoice_id=${encodeURIComponent(id)}`;
    if (invoice_number) return `/invoices?invoice_id=${encodeURIComponent(invoice_number)}`;
    if (link && link.startsWith('/invoices')) return link;
    return '/invoices';
  }

  if ((n.reference_type === 'order' || n.category === 'ORDER') && id) {
    return `/orders?order_id=${encodeURIComponent(id)}`;
  }
  if (n.reference_type === 'kyc') return link || '/partners/kyc';
  if (n.reference_type === 'dispatch' || n.category === 'DISPATCH') {
    return link || '/deliveries';
  }
  if (n.reference_type === 'order' || n.category === 'ORDER') {
    return link || '/orders';
  }
  if (n.reference_type === 'rma') return link || '/warranty';
  if (n.reference_type === 'scheme') return link || '/schemes';
  if (is_known_app_path(link)) return link;
  return link || null;
}

export function format_relative_time(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' });
}

export function notification_activity_type(category) {
  if (category === 'PAYMENT' || category === 'KYC') return 'success';
  if (category === 'CREDIT' || category === 'DUNNING' || category === 'WARRANTY') return 'warning';
  if (category === 'ORDER') return 'brand';
  return 'info';
}
