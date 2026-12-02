/**
 * First-login tours. Completion is stored per OneID user + tour id in localStorage
 * so Skip / Done only runs once on this browser. No API — live backend is unchanged.
 *
 * Tours are page-level only (Partners, Orders, …). Sidebar links are not highlighted.
 * LAYOUT_TOUR_ID is kept so older localStorage keys still parse.
 */

export const ONBOARDING_GUIDE_VERSION = 'v1';
export const LAYOUT_TOUR_ID = 'layout';
const STORAGE_PREFIX = `sp_onboarding_guide_${ONBOARDING_GUIDE_VERSION}_`;

export const ONBOARDING_TOURS = {
  dashboard: [
    {
      id: 'dashboard-order',
      title: 'New Quick Order',
      body: 'Create a Sales Portal purchase order from here. After you approve it, fulfillment continues in Deliveries.',
    },
    {
      id: 'dashboard-metrics',
      title: 'Dashboard',
      body: 'Your home view — live partner, order, and invoice metrics plus recent activity.',
    },
    {
      id: 'dashboard-actions',
      title: 'Quick actions',
      body: 'Shortcuts into KYC, orders, inventory, deliveries, invoices, and partner onboarding.',
    },
    {
      id: 'dashboard-queue',
      title: 'Priority queue',
      body: 'Open purchase orders and in-progress KYC applications that need action today.',
    },
    {
      id: 'dashboard-activity',
      title: 'Operational stream',
      body: 'Order, payment, KYC, and dispatch alerts land here as they happen.',
    },
  ],
  partners: [
    {
      id: 'partners-tabs',
      title: 'Directory and KYC',
      body: 'Directory is the partner list. KYC is where you review onboarding applications.',
    },
    {
      id: 'partners-onboard',
      title: 'Onboard a partner',
      body: 'Register a Retailer, End User, Corporate, or Installer. Retailers and corporates get a portal login.',
    },
    {
      id: 'partners-search',
      title: 'Find partners',
      body: 'Search by name, then filter by type (retailer, corporate, …) and source.',
    },
    {
      id: 'partners-kyc',
      title: 'Start KYC',
      body: 'Open a KYC workflow for a retailer when you need documents and credit review.',
    },
  ],
  orders: [
    {
      id: 'orders-create',
      title: 'New purchase order',
      body: 'Create a Sales Portal PO for a retailer. After you approve it, fulfillment continues in Deliveries.',
    },
    {
      id: 'orders-stats',
      title: 'Order pipeline',
      body: 'Counts and value by state — submitted POs wait here until you approve them.',
    },
    {
      id: 'orders-filters',
      title: 'Find an order',
      body: 'Search by order number or partner, then filter by state or source. Open a row to review and approve.',
    },
  ],
  inventory: [
    {
      id: 'inventory-stats',
      title: 'Stock by state',
      body: 'Available, reserved, dispatched, and more. Click a card to filter the stock list.',
    },
    {
      id: 'inventory-tabs',
      title: 'Stock, warehouses, movements',
      body: 'Stock Position is the live list. Warehouses hold locations. Movements is the audit trail.',
    },
  ],
  deliveries: [
    {
      id: 'deliveries-state',
      title: 'Fulfillment stage',
      body: 'Approved orders start here. Move through allocated → invoiced → dispatched → delivered.',
    },
    {
      id: 'deliveries-list',
      title: 'Open a delivery',
      body: 'Open a row to scan battery serials and dispatch. Push to Factory Pulse if stock is short.',
    },
  ],
  invoices: [
    {
      id: 'invoices-kpis',
      title: 'Finance snapshot',
      body: 'Totals for invoices sent to Finance, plus paid and outstanding amounts mirrored from Finance.',
    },
    {
      id: 'invoices-tabs',
      title: 'Invoices and ledger',
      body: 'Invoices tracks documents pushed from completed orders. Ledger shows the partner running balance.',
    },
    {
      id: 'invoices-filters',
      title: 'Find invoices',
      body: 'Search by invoice # or customer, then filter by partner, status, and dates. Use ⋯ to view or download — payments are approved in Finance.',
    },
  ],
};

function user_storage_id(user) {
  return String(user?.oneid || user?.email || '').trim();
}

function storage_key(user, tour_id = LAYOUT_TOUR_ID) {
  const id = user_storage_id(user);
  if (tour_id === LAYOUT_TOUR_ID) return `${STORAGE_PREFIX}${id}`;
  return `${STORAGE_PREFIX}${id}__${tour_id}`;
}

export function is_onboarding_complete(user, tour_id = LAYOUT_TOUR_ID) {
  const id = user_storage_id(user);
  if (!id) return true;
  try {
    return localStorage.getItem(storage_key(user, tour_id)) === 'done';
  } catch {
    return true;
  }
}

export function mark_onboarding_complete(user, tour_id = LAYOUT_TOUR_ID) {
  const id = user_storage_id(user);
  if (!id) return;
  try {
    localStorage.setItem(storage_key(user, tour_id), 'done');
  } catch {
    /* storage blocked — do not retry the tour every render */
  }
}

export function onboarding_selector(step_id) {
  return `[data-onboarding="${step_id}"]`;
}

export function visible_onboarding_steps(tour_id = LAYOUT_TOUR_ID) {
  const steps = ONBOARDING_TOURS[tour_id] || [];
  return steps.filter((step) => document.querySelector(onboarding_selector(step.id)));
}
