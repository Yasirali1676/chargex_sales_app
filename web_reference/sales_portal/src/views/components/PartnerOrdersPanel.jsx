import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchOrders } from '../../models/orderModel';
import { createInvoiceFromCompletedOrder } from '../../models/invoiceModel';
import { ORDER_SOURCE, orderSourceLabel, resolveOrderSource } from '../../constants/orderSource';
import { orderStateLabel } from '../../constants/orderWorkflow';
import { formatPkrAmount } from '../../lib/formValidation';
import EmptyState from './EmptyState';
import Icon from './Icon';
import TablePagination from './TablePagination';
import DarkSelect from './DarkSelect';
import SuccessToast from './SuccessToast';
import { usePermissions } from '../../hooks/usePermissions';

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 148;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

const STATE_STYLES = {
  DRAFT:            'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-700/60 dark:text-slate-300 dark:border-surface-600/50',
  SENT_TO_FACTORY:  'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  IN_PROGRESS:      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  COMPLETED:        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  SUBMITTED:        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30',
  APPROVED:         'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30',
  ON_HOLD:          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30',
  ALLOCATED:        'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-400 dark:border-violet-500/30',
  INVOICED:         'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-400 dark:border-cyan-500/30',
  DISPATCHED:       'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  DELIVERED:        'bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30',
  CLOSED:           'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-600/30 dark:text-slate-400 dark:border-slate-600/40',
  CANCELLED:        'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30',
  RETURNED:         'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-400 dark:border-orange-500/30',
};

const STATE_FILTER_OPTIONS = [
  { value: '', label: 'All States' },
  ...Object.keys(STATE_STYLES).map((s) => ({ value: s, label: orderStateLabel(s) })),
];

/** Create Invoice while COMPLETED and remaining-to-invoice > 0 (chunk billing). */
function order_can_create_invoice(order) {
  if (String(order?.state || '').toUpperCase() !== 'COMPLETED') return false;
  if (order?.can_create_invoice === true) return true;
  if (order?.can_create_invoice === false) return false;
  const remaining = Number(order?.payment_remaining_to_invoice_pkr);
  if (Number.isFinite(remaining)) return remaining > 0;
  return !order?.invoice_id && !order?.invoice_number;
}

function prompt_invoice_chunk_amount(order) {
  const remaining = Number(order?.payment_remaining_to_invoice_pkr);
  const max = Number.isFinite(remaining) && remaining > 0
    ? remaining
    : Math.max(0, Number(order?.payment_total_pkr ?? order?.grand_total_pkr) || 0);
  if (!(max > 0)) return null;
  const default_str = String(Math.round(max * 100) / 100);
  const raw = window.prompt(
    `Invoice amount in PKR (max ${default_str}). Use a smaller amount for a partial/chunk invoice.`,
    default_str,
  );
  if (raw == null) return null;
  const amount = Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(amount) || amount <= 0) {
    window.alert('Enter a valid amount greater than 0.');
    return null;
  }
  if (amount > max + 1e-9) {
    window.alert(`Amount cannot exceed remaining to invoice (PKR ${default_str}).`);
    return null;
  }
  return { amount_pkr: Math.round(amount * 100) / 100 };
}

function OrderRowActions({
  onView,
  canCreateInvoice = false,
  hasInvoice = false,
  invoiceBusy = false,
  onCreateInvoice,
  onViewInvoice,
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const show_create_invoice = canCreateInvoice && typeof onCreateInvoice === 'function';
  const show_view_invoice = hasInvoice && typeof onViewInvoice === 'function';

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return undefined;

    function position_menu() {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const menu_height = menu?.offsetHeight || 48;
      const menu_width = Math.max(menu?.offsetWidth || 0, ROW_MENU_MIN_WIDTH_PX);
      const space_below = window.innerHeight - rect.bottom - ROW_MENU_VIEWPORT_PAD_PX;
      const space_above = rect.top - ROW_MENU_VIEWPORT_PAD_PX;
      const open_upward = space_below < menu_height && space_above > space_below;

      let top = open_upward ? rect.top - menu_height - 4 : rect.bottom + 4;
      top = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(top, window.innerHeight - menu_height - ROW_MENU_VIEWPORT_PAD_PX),
      );

      let left = rect.right - menu_width;
      left = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(left, window.innerWidth - menu_width - ROW_MENU_VIEWPORT_PAD_PX),
      );

      setMenuStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        minWidth: `${ROW_MENU_MIN_WIDTH_PX}px`,
        zIndex: 90,
      });
    }

    position_menu();
    const frame = requestAnimationFrame(position_menu);
    window.addEventListener('resize', position_menu);
    window.addEventListener('scroll', position_menu, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', position_menu);
      window.removeEventListener('scroll', position_menu, true);
    };
  }, [open, show_create_invoice, show_view_invoice]);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      const in_trigger = rootRef.current?.contains(e.target);
      const in_menu = menuRef.current?.contains(e.target);
      if (!in_trigger && !in_menu) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function close_and(action) {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={rootRef} className="relative inline-flex items-center justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Row actions"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={ROW_MENU_TRIGGER_CLASS}
      >
        <Icon name="moreVertical" className="w-4 h-4" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={menuStyle || { position: 'fixed', visibility: 'hidden' }}
          className={ROW_MENU_PANEL_CLASS}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => close_and(onView)}
            className={ROW_MENU_ITEM_CLASS}
          >
            <Icon name="eye" className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            View
          </button>
          {show_create_invoice ? (
            <button
              type="button"
              role="menuitem"
              disabled={invoiceBusy}
              onClick={() => close_and(onCreateInvoice)}
              className={`${ROW_MENU_ITEM_CLASS} text-emerald-700 dark:text-emerald-300 disabled:opacity-50`}
            >
              <Icon name="fileText" className="w-3.5 h-3.5 shrink-0" />
              {invoiceBusy
                ? 'Creating…'
                : (hasInvoice ? 'Invoice Remaining' : 'Create Invoice')}
            </button>
          ) : null}
          {show_view_invoice ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onViewInvoice)}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="creditCard" className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              View Invoice
            </button>
          ) : null}
        </div>,
        document.body,
      )}
    </div>
  );
}

function format_compact_pkr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const millions = amount / 1_000_000;
    return `PKR ${millions.toLocaleString('en-PK', { maximumFractionDigits: millions >= 10 ? 0 : 1 })}M`;
  }
  if (abs >= 1_000) {
    const thousands = amount / 1_000;
    return `PKR ${thousands.toLocaleString('en-PK', { maximumFractionDigits: thousands >= 10 ? 0 : 1 })}K`;
  }
  const formatted = formatPkrAmount(amount);
  return formatted == null ? '—' : `PKR ${formatted}`;
}

function format_when(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-PK', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function order_amount(order) {
  return Number(order?.grand_total_pkr ?? order?.total_amount ?? 0);
}

/** Pull shop / warehouse / office labels written into New Order notes. */
function extract_sites_from_notes(notes) {
  const text = String(notes || '');
  const matches = [...text.matchAll(
    /(?:Shop|Warehouse|Office|Site):\s*([^\n\[]+?)(?:\s*\[id=|\s*$)/gi,
  )];
  const names = matches
    .map((m) => String(m[1] || '').replace(/\s+\([^)]*\)\s*$/, '').trim())
    .filter(Boolean);
  return [...new Set(names)];
}

function site_group_key(order, partner_type) {
  const sites = extract_sites_from_notes(order?.notes);
  if (sites.length === 1) return sites[0];
  if (sites.length > 1) return '__multi__';
  const t = String(partner_type || '').toUpperCase();
  if (t === 'RETAILER') return '__unassigned_shop__';
  if (t === 'DISTRIBUTOR') return '__unassigned_warehouse__';
  if (t === 'CORPORATE') return '__unassigned_office__';
  return '__all__';
}

function group_label(key, partner_type) {
  if (key === '__multi__') {
    const t = String(partner_type || '').toUpperCase();
    if (t === 'RETAILER') return 'Multiple shops';
    if (t === 'DISTRIBUTOR') return 'Multiple warehouses';
    if (t === 'CORPORATE') return 'Multiple offices';
    return 'Multiple sites';
  }
  if (key === '__unassigned_shop__') return 'No shop tagged';
  if (key === '__unassigned_warehouse__') return 'No warehouse tagged';
  if (key === '__unassigned_office__') return 'No office tagged';
  if (key === '__all__') return 'Orders';
  return key;
}

function should_group(partner_type) {
  const t = String(partner_type || '').toUpperCase();
  return t === 'RETAILER' || t === 'DISTRIBUTOR' || t === 'CORPORATE';
}

function empty_copy(partner_type) {
  const t = String(partner_type || '').toUpperCase();
  if (t === 'RETAILER') {
    return {
      title: 'No orders yet',
      description: 'Orders for this retailer will appear here, grouped by shop when tagged.',
    };
  }
  if (t === 'DISTRIBUTOR') {
    return {
      title: 'No orders yet',
      description: 'Orders for this distributor will appear here, grouped by warehouse when tagged.',
    };
  }
  if (t === 'CORPORATE') {
    return {
      title: 'No orders yet',
      description: 'Orders for this corporate partner will appear here, grouped by office when tagged.',
    };
  }
  if (t === 'INSTALLER') {
    return {
      title: 'No orders yet',
      description: 'Orders placed for this installer will be listed here.',
    };
  }
  if (t === 'END_USER') {
    return {
      title: 'No orders yet',
      description: 'Orders placed for this end user will be listed here.',
    };
  }
  return {
    title: 'No orders yet',
    description: 'Orders for this partner will be listed here.',
  };
}

function StateBadge({ state }) {
  const cls = STATE_STYLES[state] || STATE_STYLES.DRAFT;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls}`}>
      {orderStateLabel(state)}
    </span>
  );
}

function SourceBadge({ source }) {
  const resolved = resolveOrderSource(source);
  const isPartner = resolved === ORDER_SOURCE.PARTNER_PORTAL;
  const cls = isPartner
    ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-400 dark:border-sky-500/30'
    : 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-400 dark:border-violet-500/30';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls}`}>
      {orderSourceLabel(resolved)}
    </span>
  );
}

function OrdersTable({
  orders,
  onView,
  canCreateInvoice = false,
  invoiceBusyOrderId = null,
  onCreateInvoice,
  onViewInvoice,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-default bg-surface-800/60 text-[10px] font-bold tracking-wider uppercase text-content-subtle font-mono">
            <th className="py-2.5 px-3">Order #</th>
            <th className="py-2.5 px-3">Source</th>
            <th className="py-2.5 px-3">Type</th>
            <th className="py-2.5 px-3">Amount</th>
            <th className="py-2.5 px-3">State</th>
            <th className="py-2.5 px-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-default/70">
          {orders.map((order) => {
            const sites = extract_sites_from_notes(order.notes);
            const has_invoice = Boolean(order.invoice_id || order.invoice_number);
            return (
              <tr key={order._id} className="hover:bg-brand-500/5 transition-colors">
                <td className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => onView?.(order)}
                    className="font-mono text-red-600 dark:text-red-400 font-bold hover:underline text-left"
                  >
                    {order.order_number || '—'}
                  </button>
                  <div className="text-[10px] text-content-subtle font-mono mt-0.5">
                    {format_when(order.created_at)}
                  </div>
                  {sites.length > 0 ? (
                    <div className="text-[10px] text-content-muted mt-0.5 truncate max-w-[16rem]" title={sites.join(', ')}>
                      {sites.join(' · ')}
                    </div>
                  ) : null}
                </td>
                <td className="py-2.5 px-3">
                  <SourceBadge source={order.source} />
                </td>
                <td className="py-2.5 px-3 text-content-muted">
                  {order.order_type ? String(order.order_type).replace(/_/g, ' ') : '—'}
                </td>
                <td className="py-2.5 px-3 font-mono font-semibold text-content tabular-nums">
                  {format_compact_pkr(order_amount(order))}
                </td>
                <td className="py-2.5 px-3">
                  <StateBadge state={order.state} />
                </td>
                <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <OrderRowActions
                    onView={() => onView?.(order)}
                    canCreateInvoice={canCreateInvoice && order_can_create_invoice(order)}
                    hasInvoice={has_invoice}
                    invoiceBusy={
                      Boolean(invoiceBusyOrderId)
                      && String(invoiceBusyOrderId) === String(order._id)
                    }
                    onCreateInvoice={() => onCreateInvoice?.(order)}
                    onViewInvoice={() => onViewInvoice?.(order)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Partner detail → Orders tab.
 * Lists real POs for any partner type (retailer / distributor / corporate / installer / end user).
 */
function new_order_href(partnerId, partnerType) {
  const params = new URLSearchParams();
  if (partnerId) params.set('partner_id', String(partnerId));
  if (partnerType) params.set('type', String(partnerType).toUpperCase());
  params.set('from', 'partner');
  const qs = params.toString();
  return qs ? `/orders/new?${qs}` : '/orders/new';
}

export default function PartnerOrdersPanel({
  partnerId,
  partnerType,
  partnerName,
  canRead = true,
  canWrite = false,
  enabled = true,
  onViewInvoices,
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can_write } = usePermissions();
  const canCreateInvoice = canWrite || can_write('INVOICES') || can_write('LEDGER');
  const [page, setPage] = useState(1);
  const [state, setState] = useState('');
  const [toast, setToast] = useState(null);
  const page_size = 20;
  const create_href = new_order_href(partnerId, partnerType);

  function open_order(order) {
    if (!order?._id) return;
    navigate(`/orders?order_id=${encodeURIComponent(order._id)}`);
  }

  function open_partner_invoices() {
    if (typeof onViewInvoices === 'function') {
      onViewInvoices();
      return;
    }
    navigate({ search: '?tab=invoices' });
  }

  const create_invoice_mut = useMutation({
    mutationFn: ({ order_id, amount_pkr } = {}) => createInvoiceFromCompletedOrder({
      order_id,
      amount_pkr,
      metadata: {
        source_system: 'sales_portal',
        trigger: amount_pkr != null ? 'order_partial_invoice' : 'order_completed_invoice',
      },
    }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      qc.invalidateQueries({ queryKey: ['sp', 'invoices'] });
      qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
      qc.invalidateQueries({ queryKey: ['sp', 'partners', 'credit-summary'] });
      setToast({
        variant: 'success',
        title: 'Invoice created',
        message: data?.invoice_number
          ? `${data.invoice_number} created and pushed to Finance.`
          : 'Invoice created and pushed to Finance.',
      });
    },
    onError: (err) => {
      setToast({
        variant: 'error',
        title: 'Invoice failed',
        message: err?.response?.data?.ERROR_DESCRIPTION
          || err?.message
          || 'Failed to create invoice.',
      });
    },
  });

  function handle_create_invoice(order) {
    if (!order?._id || create_invoice_mut.isPending) return;
    if (!order_can_create_invoice(order)) return;
    const chunk = prompt_invoice_chunk_amount(order);
    if (!chunk) return;
    create_invoice_mut.mutate({ order_id: order._id, amount_pkr: chunk.amount_pkr });
  }

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['sp', 'orders', 'partner', partnerId, page, page_size, state],
    queryFn: () => fetchOrders({
      page,
      page_size,
      partner_id: partnerId,
      state: state || undefined,
      sort_by: 'created_at',
      sort_dir: 'desc',
    }),
    enabled: Boolean(partnerId) && canRead && enabled,
    staleTime: 15000,
    keepPreviousData: true,
  });

  const items = data?.items || [];
  const meta = data?.meta || { page: 1, page_size, total_count: 0, total_pages: 1 };
  const copy = empty_copy(partnerType);
  const group = should_group(partnerType);
  const invoice_busy_order_id = create_invoice_mut.isPending
    ? create_invoice_mut.variables?.order_id
    : null;

  const table_props = {
    onView: open_order,
    canCreateInvoice,
    invoiceBusyOrderId: invoice_busy_order_id,
    onCreateInvoice: handle_create_invoice,
    onViewInvoice: open_partner_invoices,
  };

  const grouped = useMemo(() => {
    if (!group) return null;
    const map = new Map();
    items.forEach((order) => {
      const key = site_group_key(order, partnerType);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(order);
    });
    // Named sites first, then multi, then unassigned.
    const rank = (key) => {
      if (key.startsWith('__')) {
        if (key === '__multi__') return 1;
        return 2;
      }
      return 0;
    };
    return [...map.entries()].sort((a, b) => {
      const rd = rank(a[0]) - rank(b[0]);
      if (rd !== 0) return rd;
      return String(a[0]).localeCompare(String(b[0]));
    });
  }, [items, group, partnerType]);

  if (!canRead) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-6">
        <EmptyState
          icon="lock"
          title="Orders access required"
          description="You need Orders read permission to view this partner’s orders."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast?.message ? (
        <SuccessToast
          title={toast.title}
          message={toast.message}
          variant={toast.variant || 'success'}
          onClose={() => setToast(null)}
        />
      ) : null}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-content">Orders</h2>
          <p className="text-xs text-content-muted mt-0.5">
            {partnerName
              ? `Purchase orders for ${partnerName}.`
              : 'Purchase orders for this partner.'}
            {group
              ? ` Grouped by ${String(partnerType).toUpperCase() === 'DISTRIBUTOR' ? 'warehouse' : String(partnerType).toUpperCase() === 'CORPORATE' ? 'office' : 'shop'} when tagged on the order.`
              : ''}
          </p>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          <div className="min-w-[140px] w-[140px]">
            <DarkSelect
              size="sm"
              value={state}
              onChange={(next) => {
                setState(next || '');
                setPage(1);
              }}
              options={STATE_FILTER_OPTIONS}
              placeholder="All States"
              isSearchable={false}
              isClearable={Boolean(state)}
            />
          </div>
          {canWrite ? (
            <Link
              to={create_href}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 border border-red-500/40"
            >
              <Icon name="plus" className="w-3.5 h-3.5" />
              New Order
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-surface-850 border border-default text-content-muted hover:text-content hover:border-brand-500/40 transition disabled:opacity-50"
            title="Refresh"
          >
            <Icon name="refresh" className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-default bg-surface-850 p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 skeleton rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-4">
          <p className="text-sm text-red-600 dark:text-red-400">
            {error?.response?.data?.ERROR_DESCRIPTION || error?.message || 'Failed to load orders.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-default bg-surface-850 p-6">
          <EmptyState
            icon="package"
            title={copy.title}
            description={copy.description}
          />
          {canWrite ? (
            <div className="flex justify-center mt-4">
              <Link
                to={create_href}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-red-600 to-red-500 border border-red-500/40"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                Create first order
              </Link>
            </div>
          ) : null}
        </div>
      ) : group && grouped ? (
        <div className="space-y-5">
          {grouped.map(([key, rows]) => (
            <div key={key} className="space-y-2">
              <div className="flex items-center gap-2">
                <Icon
                  name={String(partnerType).toUpperCase() === 'DISTRIBUTOR' ? 'building' : 'store'}
                  className="w-3.5 h-3.5 text-content-subtle"
                />
                <h3 className="text-xs font-semibold text-content tracking-tight">
                  {group_label(key, partnerType)}
                </h3>
                <span className="text-[10px] font-mono text-content-subtle px-1.5 py-0.5 rounded border border-default bg-surface-850">
                  {rows.length}
                </span>
              </div>
              <div className="rounded-xl border border-default overflow-hidden bg-surface-850">
                <OrdersTable orders={rows} {...table_props} />
              </div>
            </div>
          ))}
          <div className="rounded-xl border border-default overflow-hidden bg-surface-850">
            <TablePagination
              page={meta.page || page}
              page_size={meta.page_size || page_size}
              total_pages={meta.total_pages || 1}
              total_count={meta.total_count || items.length}
              on_page_change={setPage}
              is_fetching={isFetching}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-default overflow-hidden bg-surface-850">
          <OrdersTable orders={items} {...table_props} />
          <TablePagination
            page={meta.page || page}
            page_size={meta.page_size || page_size}
            total_pages={meta.total_pages || 1}
            total_count={meta.total_count || items.length}
            on_page_change={setPage}
            is_fetching={isFetching}
          />
        </div>
      )}
    </div>
  );
}

/** Lightweight count for the Orders tab badge. */
export function usePartnerOrdersCount(partnerId, enabled = true) {
  const { data } = useQuery({
    queryKey: ['sp', 'orders', 'partner-count', partnerId],
    queryFn: () => fetchOrders({
      page: 1,
      page_size: 1,
      partner_id: partnerId,
      sort_by: 'created_at',
      sort_dir: 'desc',
    }),
    enabled: Boolean(partnerId) && enabled,
    staleTime: 30000,
    retry: false,
  });
  return Number(data?.meta?.total_count) || 0;
}
