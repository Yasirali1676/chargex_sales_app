import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrdersViewModel } from '../../viewmodels/useOrdersViewModel';
import Modal from '../components/Modal';
import TablePagination from '../components/TablePagination';
import EmptyState from '../components/EmptyState';
import OnboardingGuide from '../components/OnboardingGuide';
import Icon from '../components/Icon';
import SuccessToast from '../components/SuccessToast';
import DarkSelect from '../components/DarkSelect';
import { FormError } from '../components/forms';
import { StatusBadge as InvoiceStatusBadge, FinanceInvoiceMeta } from '../components/InvoiceDetailModals';
import CreateDeliveryModal from '../components/orders/CreateDeliveryModal';
import { isFulfillmentPhase, orderStateLabel } from '../../constants/orderWorkflow';
import { ORDER_SOURCE, orderSourceLabel, resolveOrderSource } from '../../constants/orderSource';
import { usePermissions } from '../../hooks/usePermissions';
import { getSessionUser } from '../../lib/apiClient';
import { formatPkrAmount } from '../../lib/formValidation';
import { fetchWorkOrderBatches } from '../../models/workOrderModel';

const STATE_STYLES = {
  DRAFT:            { bg: 'bg-slate-100 dark:bg-surface-700/60', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-200 dark:border-surface-600/50' },
  SENT_TO_FACTORY:  { bg: 'bg-sky-50 dark:bg-sky-500/15', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-200 dark:border-sky-500/30' },
  IN_PROGRESS:      { bg: 'bg-blue-50 dark:bg-blue-500/15', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-500/30' },
  COMPLETED:        { bg: 'bg-emerald-50 dark:bg-emerald-500/15', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-500/30' },
  SUBMITTED:        { bg: 'bg-blue-50 dark:bg-blue-500/15', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-500/30' },
  APPROVED:         { bg: 'bg-emerald-50 dark:bg-emerald-500/15', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-500/30' },
  ON_HOLD:          { bg: 'bg-amber-50 dark:bg-amber-500/15', text: 'text-amber-800 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-500/30' },
  ALLOCATED:        { bg: 'bg-violet-50 dark:bg-violet-500/15', text: 'text-violet-700 dark:text-violet-400', border: 'border-violet-200 dark:border-violet-500/30' },
  INVOICED:         { bg: 'bg-cyan-50 dark:bg-cyan-500/15', text: 'text-cyan-700 dark:text-cyan-400', border: 'border-cyan-200 dark:border-cyan-500/30' },
  DISPATCHED:       { bg: 'bg-indigo-50 dark:bg-indigo-500/15', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-200 dark:border-indigo-500/30' },
  DELIVERED:        { bg: 'bg-green-50 dark:bg-green-500/15', text: 'text-green-700 dark:text-green-400', border: 'border-green-200 dark:border-green-500/30' },
  CLOSED:           { bg: 'bg-slate-100 dark:bg-slate-600/30', text: 'text-slate-600 dark:text-slate-400', border: 'border-slate-200 dark:border-slate-600/40' },
  CANCELLED:        { bg: 'bg-red-50 dark:bg-red-500/15', text: 'text-red-700 dark:text-red-400', border: 'border-red-200 dark:border-red-500/30' },
  RETURNED:         { bg: 'bg-orange-50 dark:bg-orange-500/15', text: 'text-orange-700 dark:text-orange-400', border: 'border-orange-200 dark:border-orange-500/30' },
};

const SKELETON_ROWS = Array(5).fill(null);
const TABLE_ROW_CLASS = 'hover:bg-brand-500/5 dark:hover:bg-brand-500/10 transition-colors cursor-pointer';

const STATE_FILTER_OPTIONS = [
  { value: '', label: 'All States' },
  ...Object.keys(STATE_STYLES).map((s) => ({
    value: s,
    label: orderStateLabel(s),
  })),
];

const PARTNER_TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All Partners' },
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'CORPORATE', label: 'Corporate' },
  { value: 'INSTALLER', label: 'Installer' },
  { value: 'END_USER', label: 'End user' },
];

const STAT_CARDS = [
  { key: '', label: 'Total Orders', tone: 'white' },
  { key: 'SENT_TO_FACTORY', label: 'Sent to factory', tone: 'sky' },
  { key: 'IN_PROGRESS', label: 'In progress', tone: 'sky' },
  { key: 'COMPLETED', label: 'Completed', tone: 'emerald' },
  { key: 'ON_HOLD', label: 'On Hold', tone: 'amber' },
  { key: 'DISPATCHED', label: 'Dispatched', tone: 'indigo' },
  { key: 'DELIVERED', label: 'Delivered', tone: 'green' },
  { key: 'CLOSED', label: 'Closed', tone: 'slate' },
];

const TONE_COUNT = {
  white: 'text-content',
  slate: 'text-slate-600 dark:text-slate-300',
  sky: 'text-sky-600 dark:text-sky-400',
  amber: 'text-amber-600 dark:text-amber-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  indigo: 'text-indigo-600 dark:text-indigo-300',
  green: 'text-green-600 dark:text-green-400',
};

const TONE_DOT = {
  white: 'bg-slate-400',
  slate: 'bg-slate-500',
  sky: 'bg-sky-400',
  amber: 'bg-amber-400',
  emerald: 'bg-emerald-400',
  indigo: 'bg-indigo-400',
  green: 'bg-green-400',
};

const WO_UNIT_STATUS_STYLES = {
  PENDING:     'bg-slate-500/15 text-slate-300 border-slate-500/35',
  CREATED:     'bg-slate-500/15 text-slate-300 border-slate-500/35',
  IN_PROGRESS: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  COMPLETED:   'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  FAILED:      'bg-red-500/15 text-red-300 border-red-500/35',
  CANCELLED:   'bg-orange-500/15 text-orange-300 border-orange-500/35',
};

function wo_unit_status_label(status) {
  const key = String(status || 'PENDING').toUpperCase();
  if (key === 'IN_PROGRESS') return 'In progress';
  if (key === 'COMPLETED') return 'Completed';
  if (key === 'FAILED') return 'Failed';
  if (key === 'CANCELLED') return 'Cancelled';
  if (key === 'CREATED') return 'Created';
  return 'Pending';
}

function map_mes_batches_to_units(batches) {
  const items = Array.isArray(batches) ? batches : [];
  return items.map((b, i) => ({
    unit_index: i + 1,
    unit_key: b.batch_id || b.serial_number || `batch-${i + 1}`,
    status: b.status || 'PENDING',
    serial_number: b.serial_number || null,
    batch_id: b.batch_id || null,
    progress_label: b.progress_label || null,
    station_name: b.station_name || null,
  }));
}

function count_completed_units(units) {
  return (Array.isArray(units) ? units : []).filter(
    (u) => String(u.status || '').toUpperCase() === 'COMPLETED',
  ).length;
}

/** Circle + bar: full length = ordered battery qty on the WO / order line. */
function WoBatteryProgress({ completed, total, compact = false }) {
  const tot = Math.max(0, Number(total) || 0);
  const done = Math.min(tot, Math.max(0, Number(completed) || 0));
  const pct = tot > 0 ? Math.round((done / tot) * 100) : 0;
  const r = compact ? 11 : 14;
  const stroke = compact ? 2.5 : 3;
  const size = (r + stroke) * 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const ring_class = pct >= 100
    ? 'stroke-emerald-400'
    : pct > 0
      ? 'stroke-sky-400'
      : 'stroke-slate-600';
  const bar_class = pct >= 100
    ? 'bg-emerald-500'
    : pct > 0
      ? 'bg-sky-500'
      : 'bg-slate-600';

  return (
    <div className={`flex items-center gap-2.5 min-w-0 ${compact ? '' : 'w-full'}`}>
      <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            className="stroke-slate-700/80"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            className={`${ring_class} transition-[stroke-dashoffset] duration-500`}
            style={{ strokeDasharray: circ, strokeDashoffset: offset }}
          />
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center font-mono tabular-nums ${
          compact ? 'text-[8px]' : 'text-[10px]'
        } ${pct >= 100 ? 'text-emerald-300' : 'text-content-muted'}`}>
          {pct}%
        </span>
      </div>
      <div className={`min-w-0 ${compact ? 'w-24' : 'flex-1'}`}>
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className={`tabular-nums font-medium ${
            compact ? 'text-[10px] text-content-muted' : 'text-xs text-content'
          }`}>
            {done}/{tot} batteries
          </span>
          {!compact ? (
            <span className="text-[10px] text-content-subtle tabular-nums">{pct}% complete</span>
          ) : null}
        </div>
        <div className={`w-full rounded-full bg-slate-700/70 overflow-hidden ${compact ? 'h-1.5' : 'h-2'}`}>
          <div
            className={`h-full rounded-full transition-all duration-500 ${bar_class}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/** Prefer stored units; otherwise synthesize one PENDING row per ordered qty. */
function resolve_wo_units(wo) {
  const qty = Math.max(0, Number(wo?.quantity_ordered) || 0);
  const stored = Array.isArray(wo?.units) ? wo.units : [];
  if (stored.length > 0) {
    return [...stored]
      .sort((a, b) => (Number(a.unit_index) || 0) - (Number(b.unit_index) || 0))
      .slice(0, qty || stored.length);
  }
  const ref = wo?.work_order_id || wo?.work_order_number || 'wo';
  return Array.from({ length: qty }, (_, i) => ({
    unit_index: i + 1,
    unit_key: `${ref}-U${String(i + 1).padStart(3, '0')}`,
    status: 'PENDING',
    serial_number: null,
    batch_id: null,
    batch_number: null,
  }));
}

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 168;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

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

function format_full_pkr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return amount.toLocaleString('en-PK', { style: 'currency', currency: 'PKR' });
}

function format_order_when(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-PK', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stat_bucket(stats, key) {
  if (!stats) return { count: 0, total_pkr: 0 };
  if (!key) return { count: Number(stats.total_count) || 0, total_pkr: Number(stats.total_pkr) || 0 };
  return stats.by_state?.[key] || { count: 0, total_pkr: 0 };
}

function orderAmount(order) {
  return Number(order?.grand_total_pkr ?? order?.total_amount ?? 0);
}

function line_total(line) {
  const qty = Number(line?.quantity) || 0;
  const price = Number(line?.unit_price_pkr) || 0;
  const disc = Number(line?.discount_pct) || 0;
  const base = qty * price;
  return Math.round((base - (base * disc / 100)) * 100) / 100;
}

function SourceBadge({ source }) {
  const resolved = resolveOrderSource(source);
  const isPartner = resolved === ORDER_SOURCE.PARTNER_PORTAL;
  const style = isPartner
    ? { bg: 'bg-sky-50 dark:bg-sky-500/15', text: 'text-sky-700 dark:text-sky-400', border: 'border-sky-200 dark:border-sky-500/30' }
    : { bg: 'bg-violet-50 dark:bg-violet-500/15', text: 'text-violet-700 dark:text-violet-400', border: 'border-violet-200 dark:border-violet-500/30' };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${style.bg} ${style.text} border ${style.border}`}>
      {orderSourceLabel(resolved)}
    </span>
  );
}

function StateBadge({ state }) {
  const style = STATE_STYLES[state] || STATE_STYLES.DRAFT;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${style.bg} ${style.text} border ${style.border}`}>
      {orderStateLabel(state)}
    </span>
  );
}

const DELIVERY_STATE_STYLES = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700/40',
  PICKING: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-700/40',
  PACKED: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-700/40',
  GATE_PASSED: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700/40',
  IN_TRANSIT: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/40 dark:text-violet-300 dark:border-violet-700/40',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700/40',
  PARTIALLY_DELIVERED: 'bg-lime-50 text-lime-800 border-lime-200 dark:bg-lime-900/40 dark:text-lime-300 dark:border-lime-700/40',
  RETURNED: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/40 dark:text-orange-300 dark:border-orange-700/40',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-600/40 dark:text-slate-400 dark:border-slate-500/30',
};

function DeliveryStatusBadge({ state }) {
  if (!state) return null;
  const key = String(state).toUpperCase();
  const cls = DELIVERY_STATE_STYLES[key] || DELIVERY_STATE_STYLES.PENDING;
  const label = key === 'PENDING' ? 'Delivery pending' : String(state).replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

function order_has_paid_invoice(order) {
  if (order?.has_paid_invoice === true) return true;
  return String(order?.invoice_status || '').toUpperCase() === 'PAID';
}

function can_create_delivery_for_order(order) {
  // Completed + at least one paid invoice; order total may still be partial.
  // Once any delivery exists, Create Delivery is hidden.
  return String(order?.state || '').toUpperCase() === 'COMPLETED'
    && order_has_paid_invoice(order)
    && !order?.delivery_id;
}

/** Create Invoice while COMPLETED and remaining-to-invoice > 0 (chunk billing). */
function order_can_create_invoice(order) {
  if (String(order?.state || '').toUpperCase() !== 'COMPLETED') return false;
  if (order?.can_create_invoice === true) return true;
  if (order?.can_create_invoice === false) return false;
  const remaining = Number(order?.payment_remaining_to_invoice_pkr);
  if (Number.isFinite(remaining)) return remaining > 0;
  // Enrich missing: allow first invoice only.
  return !order?.invoice_id && !order?.invoice_number;
}

/**
 * Prompt for chunk amount (defaults to remaining-to-invoice).
 * Returns { amount_pkr } or null if cancelled / invalid.
 */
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

function PaymentProgress({ order, showRemaining = false }) {
  const total = Number(order?.payment_total_pkr ?? order?.grand_total_pkr) || 0;
  let paid = Number(order?.payment_paid_pkr) || 0;
  const remaining_to_pay = Number.isFinite(Number(order?.payment_remaining_to_pay_pkr))
    ? Math.max(0, Number(order.payment_remaining_to_pay_pkr))
    : Math.max(0, total - paid);
  const remaining_to_invoice = Number.isFinite(Number(order?.payment_remaining_to_invoice_pkr))
    ? Math.max(0, Number(order.payment_remaining_to_invoice_pkr))
    : null;
  let pct = Number.isFinite(Number(order?.payment_progress_pct))
    ? Math.max(0, Math.min(100, Number(order.payment_progress_pct)))
    : (total > 0 ? Math.min(100, Math.round((paid / total) * 1000) / 10) : 0);
  const invoiceStatus = String(order?.invoice_status || '').toUpperCase();
  let status = String(order?.payment_status || '').toUpperCase();
  // Prefer invoice PAID when payment_status was not enriched yet —
  // but only treat as fully paid when order paid covers total (or total is 0).
  if ((!status || status === 'UNPAID') && invoiceStatus === 'PAID') {
    if (total > 0 && paid + 1e-9 < total) {
      status = paid > 0 ? 'PARTIAL' : 'UNPAID';
      if (paid <= 0 && Number(order?.payment_invoiced_pkr) > 0) {
        // Invoice exists but nothing allocated to order paid yet — show unpaid bar.
        status = 'UNPAID';
      }
    } else {
      status = 'PAID';
      if (paid <= 0 && total > 0) paid = total;
      pct = 100;
    }
  }
  if (!invoiceStatus && !order?.invoice_id && paid <= 0 && status !== 'PAID' && status !== 'PARTIAL') {
    return null;
  }

  const barTone = status === 'PAID'
    ? 'bg-emerald-500'
    : status === 'PARTIAL'
      ? 'bg-amber-500'
      : 'bg-slate-400';
  const label = status === 'PAID'
    ? 'Paid'
    : status === 'PARTIAL'
      ? `${pct}% paid`
      : 'Unpaid';
  const tip = [
    `Paid ${format_compact_pkr(paid)} of ${format_compact_pkr(total)}`,
    remaining_to_pay > 0 ? `Remaining ${format_compact_pkr(remaining_to_pay)}` : null,
    remaining_to_invoice != null && remaining_to_invoice > 0
      ? `Still to invoice ${format_compact_pkr(remaining_to_invoice)}`
      : null,
  ].filter(Boolean).join(' · ');

  return (
    <div className={`w-full ${showRemaining ? 'min-w-[7rem] max-w-[12rem]' : 'min-w-[5.5rem] max-w-[9rem]'} mt-0.5`} title={tip}>
      {status !== 'PAID' ? (
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <span className={`text-[9px] font-semibold uppercase tracking-wide ${
            status === 'PARTIAL'
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-content-subtle'
          }`}
          >
            {label}
          </span>
        </div>
      ) : null}
      <div className="h-1 rounded-full bg-surface-700/80 dark:bg-surface-700 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${barTone}`}
          style={{ width: `${status === 'PAID' ? 100 : pct}%` }}
        />
      </div>
      {showRemaining && remaining_to_pay > 0 ? (
        <p className="text-[9px] text-amber-700 dark:text-amber-400 mt-0.5 tabular-nums">
          Remaining {format_compact_pkr(remaining_to_pay)}
        </p>
      ) : null}
      {showRemaining && remaining_to_invoice != null && remaining_to_invoice > 0 ? (
        <p className="text-[9px] text-content-subtle mt-0.5 tabular-nums">
          To invoice {format_compact_pkr(remaining_to_invoice)}
        </p>
      ) : null}
    </div>
  );
}

function StatCard({ label, count, total_pkr, tone = 'white', active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-surface-850 border rounded-xl p-3 flex flex-col justify-between transition ${
        active
          ? 'border-red-500/50 shadow-sm shadow-red-950/10'
          : 'border-default hover:border-brand-500/30'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-wider uppercase text-content-subtle">{label}</span>
        <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[tone] || TONE_DOT.white}`} />
      </div>
      <div className="my-1.5">
        <div className={`text-xl font-bold tracking-tight tabular-nums ${TONE_COUNT[tone] || TONE_COUNT.white}`}>
          {count ?? 0}
        </div>
        <div className="text-[11px] font-mono text-content-subtle font-medium">{format_compact_pkr(total_pkr)}</div>
      </div>
    </button>
  );
}

function OrderRowActions({
  canDelete,
  canCreateInvoice = false,
  hasInvoice = false,
  invoiceBusy = false,
  canCreateDelivery = false,
  hasDelivery = false,
  onView,
  onDelete,
  onCreateInvoice,
  onViewInvoice,
  onCreateDelivery,
  onViewDelivery,
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const show_create_invoice = canCreateInvoice && typeof onCreateInvoice === 'function';
  const show_view_invoice = hasInvoice && typeof onViewInvoice === 'function';
  const show_create_delivery = canCreateDelivery && typeof onCreateDelivery === 'function';
  const show_view_delivery = hasDelivery && typeof onViewDelivery === 'function';

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return undefined;

    function position_menu() {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const menu_height = menu?.offsetHeight || 96;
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
  }, [open, canDelete, show_create_invoice, show_view_invoice, show_create_delivery, show_view_delivery]);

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
          {show_create_delivery ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onCreateDelivery)}
              className={`${ROW_MENU_ITEM_CLASS} text-indigo-700 dark:text-indigo-300`}
            >
              <Icon name="truck" className="w-3.5 h-3.5 shrink-0" />
              Create Delivery
            </button>
          ) : null}
          {show_view_delivery ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onViewDelivery)}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="truck" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              View Delivery
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onDelete)}
              className={`${ROW_MENU_ITEM_CLASS} text-red-600 dark:text-red-400`}
            >
              <Icon name="trash" className="w-3.5 h-3.5 shrink-0" />
              Delete
            </button>
          ) : null}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function OrdersPage() {
  const vm = useOrdersViewModel();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { can_write } = usePermissions();
  const user = getSessionUser();
  const canWriteOrders = can_write('ORDERS');
  const canCreateInvoice = canWriteOrders || can_write('INVOICES') || can_write('LEDGER');
  const canWriteDispatch = can_write('DISPATCH') || canWriteOrders;
  const [searchParams, setSearchParams] = useSearchParams();
  const [mounted, setMounted] = useState(false);
  const [toast, setToast] = useState(null);
  const [delete_target, setDeleteTarget] = useState(null);
  const [expanded_wo_id, setExpandedWoId] = useState(null);
  const [delivery_order, setDeliveryOrder] = useState(null);

  const {
    items, meta, page, search, isLoading,
    stats, modal, form_error,
    filter_state, filter_partner_type,
    order_detail, detail_loading,
    is_busy, is_exporting, export_error,
  } = vm;

  const line_subtotal = useMemo(
    () => (order_detail?.lines || []).reduce((sum, line) => sum + line_total(line), 0),
    [order_detail],
  );

  const expanded_wo = useMemo(() => {
    const wos = order_detail?.factory_work_orders;
    if (!Array.isArray(wos) || !expanded_wo_id) return null;
    return wos.find((wo, idx) => String(wo.work_order_id || wo.work_order_number || idx) === String(expanded_wo_id))
      || null;
  }, [order_detail?.factory_work_orders, expanded_wo_id]);

  const expanded_mes_wo_id = expanded_wo?.work_order_id
    ? String(expanded_wo.work_order_id).trim()
    : '';

  const {
    data: wo_batches_data,
    isLoading: wo_batches_loading,
    isError: wo_batches_error,
    error: wo_batches_err,
    refetch: refetch_wo_batches,
  } = useQuery({
    queryKey: ['sp', 'work-orders', 'batches', expanded_mes_wo_id],
    queryFn: () => fetchWorkOrderBatches(expanded_mes_wo_id),
    enabled: Boolean(expanded_mes_wo_id),
    staleTime: 15_000,
    retry: 1,
  });

  const wo_batches_error_msg = wo_batches_err?.response?.data?.ERROR_DESCRIPTION
    || wo_batches_err?.message
    || null;

  // Batches GET may advance PO SENT_TO_FACTORY → IN_PROGRESS → COMPLETED — refresh badge.
  useEffect(() => {
    if (!wo_batches_data?.order_state || !order_detail?._id) return;
    if (String(wo_batches_data.order_state) === String(order_detail.state)) return;
    qc.invalidateQueries({ queryKey: ['sp', 'orders', 'detail', order_detail._id] });
    qc.invalidateQueries({ queryKey: ['sp', 'orders', 'stats'] });
    qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
  }, [wo_batches_data?.order_state, order_detail?._id, order_detail?.state, qc]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const wos = order_detail?.factory_work_orders;
    if (!Array.isArray(wos) || wos.length === 0) return;
    const first = wos[0];
    setExpandedWoId(String(first.work_order_id || first.work_order_number || 0));
  }, [order_detail?._id]);

  useEffect(() => {
    const incoming = location.state?.toast;
    if (!incoming?.message) return;
    setToast({
      title: incoming.title || 'Success',
      message: incoming.message,
      variant: incoming.variant || 'success',
    });
    navigate(location.pathname + location.search, { replace: true, state: {} });
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    const order_id = searchParams.get('order_id');
    if (!order_id) return;
    if (modal?.type === 'view' && String(modal.id) === String(order_id)) return;
    vm.open_view({ _id: order_id });
  }, [searchParams, modal?.type, modal?.id]);

  function closeModal() {
    setExpandedWoId(null);
    vm.close_modal();
    if (searchParams.has('order_id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('order_id');
      setSearchParams(next, { replace: true });
    }
  }

  function open_row(order) {
    vm.open_view(order);
    if (order?._id) {
      const next = new URLSearchParams(searchParams);
      next.set('order_id', order._id);
      setSearchParams(next, { replace: true });
    }
  }

  function request_delete(order) {
    setDeleteTarget(order);
  }

  function confirm_delete() {
    if (!delete_target?._id) return;
    const cancelled = delete_target;
    vm.delete(cancelled._id, {
      onSuccess: () => {
        setDeleteTarget(null);
        if (modal?.type === 'view' && String(modal.id) === String(cancelled._id)) {
          closeModal();
        }
        setToast({
          title: 'Order cancelled',
          message: `${cancelled.order_number || 'Draft order'} was cancelled.`,
          variant: 'success',
        });
      },
      onError: (err) => {
        setToast({
          title: 'Cancel failed',
          message: err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to cancel order.',
          variant: 'error',
        });
      },
    });
  }

  return (
    <div className="flex flex-col min-h-full bg-surface-900">
      {toast?.message ? (
        <SuccessToast
          title={toast.title}
          message={toast.message}
          variant={toast.variant || 'success'}
          onClose={() => setToast(null)}
        />
      ) : null}

      <header className="w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-8 py-3.5 border-b border-default bg-surface-900/80 backdrop-blur-md sticky top-0 z-20">
        <div>
          <div className="flex items-center flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
              ORDERS
            </span>
            <span className="text-content-subtle">/</span>
            <span className="text-content-muted font-mono text-[11px]">{window.location.host}</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-content mt-0.5">Orders</h1>
          <p className="text-xs text-content-subtle mt-0.5">
            Orders start as Sent to factory. Open a row for lines and Factory Pulse work orders.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg border border-default bg-surface-850 text-[11px] font-mono font-semibold text-content">
            PKR
          </span>
          <button
            type="button"
            onClick={() => vm.exportCsv()}
            disabled={is_exporting}
            title="Download filtered orders as CSV"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-850 hover:bg-surface-800 text-content border border-default rounded-lg text-xs font-semibold disabled:opacity-50 transition"
          >
            <Icon name="download" className="w-3.5 h-3.5 text-content-muted" />
            {is_exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          {canWriteOrders && (
            <button
              type="button"
              onClick={() => navigate('/orders/new')}
              data-onboarding="orders-create"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/30 border border-red-500/40"
            >
              <Icon name="plus" className="w-3.5 h-3.5" />
              New Order
            </button>
          )}
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <p className="text-xs text-content-subtle">
            Filter by state or partner type. Open a row to see line items and Factory Pulse work orders.
          </p>
          {stats && (
            <div className="px-2.5 py-1 rounded-lg bg-surface-850 border border-default text-xs font-mono text-content-muted self-start md:self-auto">
              <span className="text-content-subtle">Book:</span>{' '}
              <span className="font-bold text-content">{format_compact_pkr(stats.total_pkr)}</span>
            </div>
          )}
        </div>

        <FormError message={export_error} />

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-8 gap-3" data-onboarding="orders-stats">
            {STAT_CARDS.map((card) => {
              const bucket = stat_bucket(stats, card.key);
              return (
                <StatCard
                  key={card.label}
                  label={card.label}
                  count={bucket.count}
                  total_pkr={bucket.total_pkr}
                  tone={card.tone}
                  active={filter_state === card.key}
                  onClick={() => vm.set_filter_state(card.key)}
                />
              );
            })}
          </div>
        )}

        <div
          className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
          data-onboarding="orders-filters"
        >
          <div className="relative flex-1 min-w-0">
            <Icon name="search" className="w-3.5 h-3.5 text-content-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search order # or partner…"
              value={search}
              onChange={(e) => vm.set_search(e.target.value)}
              className="w-full h-9 pl-9 pr-3 bg-surface-850 border border-default focus:border-red-500/55 rounded-lg text-xs text-content placeholder:text-content-subtle focus:outline-none transition"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="min-w-0 sm:w-[148px]">
              <DarkSelect
                size="sm"
                value={filter_state}
                onChange={(next) => vm.set_filter_state(next || '')}
                options={STATE_FILTER_OPTIONS}
                placeholder="All States"
                isSearchable={false}
                isClearable={Boolean(filter_state)}
              />
            </div>
            <div className="min-w-0 sm:w-[148px]">
              <DarkSelect
                size="sm"
                value={filter_partner_type}
                onChange={(next) => vm.set_filter_partner_type(next || '')}
                options={PARTNER_TYPE_FILTER_OPTIONS}
                placeholder="All Partners"
                isSearchable={false}
                isClearable={Boolean(filter_partner_type)}
              />
            </div>
            <button
              type="button"
              onClick={vm.fetch}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-surface-850 border border-default text-content-muted hover:text-content hover:border-brand-500/40 transition col-span-2 sm:col-span-1 justify-self-end sm:justify-self-auto"
              title="Refresh"
            >
              <Icon name="refresh" className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="border border-default rounded-xl bg-surface-850 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-default bg-surface-800/70 text-[10px] font-bold tracking-wider uppercase text-content-subtle font-mono">
                  <th className="py-2.5 px-4">Order #</th>
                  <th className="py-2.5 px-4">Partner</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">State</th>
                  <th className="py-2.5 px-4">Invoice</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default/70">
                {isLoading ? (
                  SKELETON_ROWS.map((_, i) => (
                    <tr key={i}>
                      {Array(8).fill(null).map((__, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 w-3/4 skeleton rounded" /></td>
                      ))}
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center">
                      <EmptyState
                        icon="clipboard"
                        title="No orders found"
                        description="Try adjusting your filters or create a new order."
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((order) => (
                    <tr
                      key={order._id}
                      className={TABLE_ROW_CLASS}
                      onClick={() => open_row(order)}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); open_row(order); }}
                          className="font-mono text-red-600 dark:text-red-400 font-bold tracking-tight hover:underline text-left"
                        >
                          {order.order_number || '—'}
                        </button>
                        <div className="text-[10px] text-content-subtle font-mono mt-0.5">
                          {format_order_when(order.created_at)}
                        </div>
                        {order.po_reference ? (
                          <div className="text-[10px] text-content-subtle">PO: {order.po_reference}</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-content tracking-tight truncate">{order.partner_name || '—'}</div>
                        {order.partner_type ? (
                          <div className="text-[10px] tracking-wider text-content-subtle uppercase font-semibold mt-0.5">
                            {String(order.partner_type).replace(/_/g, ' ')}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <SourceBadge source={order.source} />
                      </td>
                      <td className="py-3 px-4 text-content-muted">
                        {order.order_type ? String(order.order_type).replace(/_/g, ' ') : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-content font-mono text-sm tabular-nums">
                          {format_compact_pkr(orderAmount(order))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <StateBadge state={order.state} />
                          <DeliveryStatusBadge state={order.delivery_state} />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {order.invoice_status || order.invoice_id || Number(order.payment_paid_pkr) > 0 ? (
                          <div className="flex flex-col items-start gap-0.5 min-w-0">
                            <div className="inline-flex items-center gap-1.5 whitespace-nowrap max-w-full">
                              {order.invoice_status ? (
                                <InvoiceStatusBadge status={order.invoice_status} />
                              ) : (
                                <span className="text-[10px] text-content-subtle">Invoice</span>
                              )}
                              {order.invoice_number ? (
                                <span className="text-[10px] font-mono text-content-subtle">
                                  {order.invoice_number}
                                </span>
                              ) : null}
                            </div>
                            <FinanceInvoiceMeta
                              financeInvoiceId={order.finance_invoice_id}
                              financeInvoiceNumber={order.finance_invoice_number}
                              fincoreInvoiceId={order.fincore_invoice_id}
                            />
                            <PaymentProgress order={order} />
                          </div>
                        ) : (
                          <span className="text-content-subtle">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <OrderRowActions
                          canDelete={canWriteOrders && order.state === 'DRAFT'}
                          canCreateInvoice={canCreateInvoice && order_can_create_invoice(order)}
                          hasInvoice={Boolean(order.invoice_id || order.invoice_number)}
                          invoiceBusy={
                            Boolean(vm.create_invoice_mut?.isPending)
                            && String(vm.create_invoice_mut?.variables?.order_id) === String(order._id)
                          }
                          canCreateDelivery={canWriteDispatch && can_create_delivery_for_order(order)}
                          hasDelivery={Boolean(order.delivery_id)}
                          onView={() => open_row(order)}
                          onDelete={() => request_delete(order)}
                          onCreateInvoice={() => {
                            const chunk = prompt_invoice_chunk_amount(order);
                            if (!chunk) return;
                            vm.create_invoice_mut.mutate(
                              { order_id: order._id, amount_pkr: chunk.amount_pkr },
                              {
                                onSuccess: (data) => {
                                  setToast({
                                    variant: 'success',
                                    title: 'Invoice created',
                                    message: data?.invoice_number
                                      ? `${data.invoice_number} for ${format_compact_pkr(data?.grand_total_pkr)} created and pushed to Finance.`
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
                              },
                            );
                          }}
                          onViewInvoice={() => navigate('/invoices')}
                          onCreateDelivery={() => setDeliveryOrder(order)}
                          onViewDelivery={() => navigate(
                            order.delivery_id
                              ? `/deliveries?dispatch_id=${encodeURIComponent(String(order.delivery_id))}`
                              : '/deliveries',
                          )}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={page}
            page_size={20}
            total_pages={meta.total_pages}
            total_count={meta.total_count}
            on_page_change={vm.set_page}
          />
        </div>
      </div>

      {modal?.type === 'view' && order_detail && (
        <Modal
          title={`Order ${order_detail.order_number || ''}`}
          onClose={closeModal}
          size="3xl"
          headerActions={
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {canCreateInvoice && order_can_create_invoice(order_detail) ? (
                <button
                  type="button"
                  disabled={vm.create_invoice_mut?.isPending || is_busy}
                  onClick={() => {
                    const chunk = prompt_invoice_chunk_amount(order_detail);
                    if (!chunk) return;
                    vm.create_invoice_mut.mutate(
                      { order_id: order_detail._id, amount_pkr: chunk.amount_pkr },
                      {
                        onSuccess: (data) => {
                          setToast({
                            variant: 'success',
                            title: 'Invoice created',
                            message: data?.invoice_number
                              ? `${data.invoice_number} for ${format_compact_pkr(data?.grand_total_pkr)} created and pushed to Finance.`
                              : 'Invoice created and pushed to Finance.',
                          });
                        },
                      },
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
                             bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
                  title={
                    Number(order_detail.payment_remaining_to_invoice_pkr) > 0
                      ? `Invoice remaining ${format_compact_pkr(order_detail.payment_remaining_to_invoice_pkr)}`
                      : undefined
                  }
                >
                  <Icon name="fileText" className="w-3.5 h-3.5" />
                  {vm.create_invoice_mut?.isPending
                    ? 'Creating…'
                    : (order_detail.invoice_id || order_detail.invoice_number
                      ? 'Invoice Remaining'
                      : 'Create Invoice')}
                </button>
              ) : null}
              {order_detail.invoice_id ? (
                <Link
                  to={`/invoices?invoice_id=${encodeURIComponent(String(order_detail.invoice_id))}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
                             border border-sky-500/40 bg-sky-950/30 hover:bg-sky-900/40 text-sky-300 transition"
                >
                  <Icon name="eye" className="w-3.5 h-3.5" />
                  View Invoice
                </Link>
              ) : null}
              {canWriteDispatch && can_create_delivery_for_order(order_detail) ? (
                <button
                  type="button"
                  onClick={() => setDeliveryOrder(order_detail)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
                             bg-indigo-600 hover:bg-indigo-500 text-white transition"
                >
                  <Icon name="truck" className="w-3.5 h-3.5" />
                  Create Delivery
                </button>
              ) : null}
              {order_detail.delivery_id ? (
                <Link
                  to={`/deliveries?dispatch_id=${encodeURIComponent(String(order_detail.delivery_id))}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
                             border border-indigo-500/40 bg-indigo-950/30 hover:bg-indigo-900/40 text-indigo-300 transition"
                >
                  <Icon name="truck" className="w-3.5 h-3.5" />
                  View Delivery
                </Link>
              ) : null}
              {canWriteOrders && order_detail.state === 'DRAFT' ? (
                <button
                  type="button"
                  onClick={() => request_delete(order_detail)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 border border-red-500/25 hover:bg-red-500/10 transition"
                >
                  <Icon name="trash" className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : null}
            </div>
          }
        >
          {detail_loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="loading-dots">
                <span /><span /><span />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {form_error && <div className="alert-error">{form_error}</div>}

              <div className="rounded-xl border border-default bg-surface-800/50 p-4">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">Partner</p>
                    <p className="text-sm text-content font-semibold">{order_detail.partner_name || '—'}</p>
                    {order_detail.partner_type ? (
                      <p className="text-[11px] text-content-subtle mt-0.5 uppercase">
                        {String(order_detail.partner_type).replace(/_/g, ' ')}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">Source</p>
                    <SourceBadge source={order_detail.source} />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">Type</p>
                    <p className="text-sm text-content font-medium">
                      {order_detail.order_type ? String(order_detail.order_type).replace(/_/g, ' ') : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">State</p>
                    <div className="flex flex-col items-start gap-1">
                      <StateBadge state={order_detail.state} />
                      <DeliveryStatusBadge state={order_detail.delivery_state} />
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">Invoice / payment</p>
                    {order_detail.invoice_status || order_detail.invoice_id || Number(order_detail.payment_paid_pkr) > 0 ? (
                      <div className="flex flex-col items-start gap-0.5">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {order_detail.invoice_status ? (
                            <InvoiceStatusBadge status={order_detail.invoice_status} />
                          ) : null}
                          {order_detail.invoice_number ? (
                            <span className="text-[10px] font-mono text-content-subtle">
                              {order_detail.invoice_number}
                            </span>
                          ) : null}
                        </div>
                        <FinanceInvoiceMeta
                          financeInvoiceId={order_detail.finance_invoice_id}
                          financeInvoiceNumber={order_detail.finance_invoice_number}
                          fincoreInvoiceId={order_detail.fincore_invoice_id}
                        />
                        <PaymentProgress order={order_detail} showRemaining />
                        {order_detail.payment_status === 'PARTIAL'
                          || Number(order_detail.payment_remaining_to_pay_pkr) > 0 ? (
                          <p className="text-[10px] text-content-subtle mt-0.5">
                            Delivery allowed after first paid invoice
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-sm text-content-muted">—</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle mb-1">Total</p>
                    <p className="text-sm text-brand-600 dark:text-brand-400 font-bold tabular-nums">
                      {format_full_pkr(orderAmount(order_detail))}
                    </p>
                    {Number(order_detail.payment_paid_pkr) > 0 || Number(order_detail.payment_remaining_to_pay_pkr) > 0 ? (
                      <div className="mt-1 space-y-0.5 text-[10px] tabular-nums">
                        <p className="text-emerald-700 dark:text-emerald-400">
                          Paid {format_compact_pkr(order_detail.payment_paid_pkr)}
                        </p>
                        {Number(order_detail.payment_remaining_to_pay_pkr) > 0 ? (
                          <p className="text-amber-700 dark:text-amber-400">
                            Remaining {format_compact_pkr(order_detail.payment_remaining_to_pay_pkr)}
                          </p>
                        ) : (
                          <p className="text-emerald-700 dark:text-emerald-400">Fully paid</p>
                        )}
                        {Number(order_detail.payment_remaining_to_invoice_pkr) > 0 ? (
                          <p className="text-content-subtle">
                            Still to invoice {format_compact_pkr(order_detail.payment_remaining_to_invoice_pkr)}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-default flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-content-subtle">
                  <span>Created {format_order_when(order_detail.created_at)}</span>
                  {order_detail.po_reference ? <span>PO ref {order_detail.po_reference}</span> : null}
                  {order_detail.currency ? <span>{order_detail.currency}</span> : null}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-content">Line items</h3>
                  <span className="text-[11px] text-content-subtle font-mono">
                    {(order_detail.lines || []).length} line{(order_detail.lines || []).length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="rounded-xl border border-default overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-800/60">
                      <tr>
                        <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Battery</th>
                        <th className="px-4 py-2.5 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Variant / SKU</th>
                        <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Qty</th>
                        <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Price</th>
                        <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Disc</th>
                        <th className="px-4 py-2.5 text-right text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(order_detail.lines || []).map((line, i) => (
                        <tr key={i} className="border-t border-default">
                          <td className="px-4 py-3 text-content font-medium">{line.product_name || '—'}</td>
                          <td className="px-4 py-3 text-content-subtle font-mono text-xs">{line.sku_code || line.variant_key || '—'}</td>
                          <td className="px-4 py-3 text-right text-content tabular-nums">
                            {line.quantity} {line.uom || 'PCS'}
                          </td>
                          <td className="px-4 py-3 text-right text-content-muted tabular-nums">
                            {format_full_pkr(line.unit_price_pkr)}
                          </td>
                          <td className="px-4 py-3 text-right text-content-muted tabular-nums">
                            {Number(line.discount_pct) ? `${Number(line.discount_pct)}%` : '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-brand-600 dark:text-brand-400 font-semibold tabular-nums">
                            {format_full_pkr(line_total(line))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-default bg-surface-800/40">
                        <td colSpan={5} className="px-4 py-2.5 text-right text-xs text-content-subtle font-medium">Subtotal</td>
                        <td className="px-4 py-2.5 text-right text-sm font-bold text-content tabular-nums">
                          {format_full_pkr(line_subtotal)}
                        </td>
                      </tr>
                      <tr className="border-t border-default bg-surface-800/40">
                        <td colSpan={5} className="px-4 py-2.5 text-right text-xs text-content-subtle font-medium">Order total</td>
                        <td className="px-4 py-2.5 text-right text-sm font-bold text-brand-600 dark:text-brand-400 tabular-nums">
                          {format_full_pkr(orderAmount(order_detail))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {Array.isArray(order_detail.factory_work_orders) && order_detail.factory_work_orders.length > 0 ? (
                <div className="pt-4 border-t border-default space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-content">Factory Pulse work orders</h3>
                    <span className="text-[11px] text-content-subtle font-mono">
                      {order_detail.factory_work_orders.length} WO
                      {order_detail.factory_work_orders.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="text-xs text-content-subtle">
                    Battery rows load live from Factory Pulse using the stored work order id
                    (browser → Partner Portal JWT API → MES S2S batches). Order state stays separate.
                  </p>
                  {(() => {
                    // Order-level progress: denominator = sum of WO qty (order-line batteries).
                    const order_total = order_detail.factory_work_orders.reduce(
                      (sum, wo) => sum + (Math.max(0, Number(wo.quantity_ordered) || 0)),
                      0,
                    );
                    const order_done = order_detail.factory_work_orders.reduce((sum, wo, idx) => {
                      const wo_key = String(wo.work_order_id || wo.work_order_number || idx);
                      const open = expanded_wo_id === wo_key;
                      if (open && wo.work_order_id && Array.isArray(wo_batches_data?.items)) {
                        return sum + count_completed_units(map_mes_batches_to_units(wo_batches_data.items));
                      }
                      return sum + count_completed_units(resolve_wo_units(wo));
                    }, 0);
                    if (order_total <= 0) return null;
                    return (
                      <div className="rounded-xl border border-default bg-surface-800/40 px-3.5 py-3">
                        <p className="text-[10px] uppercase tracking-wider text-content-subtle font-semibold mb-2">
                          Order production progress
                        </p>
                        <WoBatteryProgress completed={order_done} total={order_total} />
                      </div>
                    );
                  })()}
                  <div className="space-y-2">
                    {order_detail.factory_work_orders.map((wo, idx) => {
                      const wo_key = String(wo.work_order_id || wo.work_order_number || idx);
                      const open = expanded_wo_id === wo_key;
                      const qty = Math.max(0, Number(wo.quantity_ordered) || 0);
                      // Batches always from Factory Pulse S2S (by stored work_order_id) — never local placeholders.
                      const mes_items = open && Array.isArray(wo_batches_data?.items)
                        ? wo_batches_data.items
                        : [];
                      const units = open && wo.work_order_id
                        ? map_mes_batches_to_units(mes_items)
                        : (open ? resolve_wo_units(wo) : []);
                      const progress_units = open && units.length > 0
                        ? units
                        : resolve_wo_units(wo);
                      const completed = count_completed_units(progress_units);
                      const in_progress = progress_units.filter(
                        (u) => String(u.status || '').toUpperCase() === 'IN_PROGRESS',
                      ).length;
                      return (
                        <div
                          key={wo_key}
                          className="rounded-xl border border-default bg-surface-850 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedWoId(open ? '' : wo_key)}
                            className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-brand-500/5 transition"
                          >
                            <div className="min-w-0 flex-1 space-y-2">
                              <div>
                                <div className="text-sm font-semibold text-content font-mono truncate">
                                  {wo.work_order_number || wo.barcode || wo.work_order_id || 'Work order'}
                                </div>
                                <div className="text-[11px] text-content-muted mt-0.5 flex flex-wrap gap-x-2">
                                  <span>{wo.product_name || wo.product_code || 'Product'}</span>
                                  <span>× {qty} ordered</span>
                                  {in_progress > 0 ? (
                                    <span className="tabular-nums text-sky-300">{in_progress} in progress</span>
                                  ) : null}
                                  {open && wo_batches_loading ? (
                                    <span className="text-sky-300">Loading S2S batches…</span>
                                  ) : null}
                                  {wo.site_name ? <span>{wo.site_name}</span> : null}
                                </div>
                              </div>
                              {qty > 0 ? (
                                <WoBatteryProgress completed={completed} total={qty} compact />
                              ) : null}
                            </div>
                            <Icon
                              name="chevronDown"
                              className={`w-4 h-4 text-content-subtle shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                            />
                          </button>
                          {open ? (
                            <div className="px-3.5 pb-3.5 border-t border-default pt-3 space-y-3">
                              <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div>
                                  <p className="text-content-subtle uppercase tracking-wider mb-0.5">WO id</p>
                                  <p className="font-mono text-content break-all">{wo.work_order_id || '—'}</p>
                                </div>
                                <div>
                                  <p className="text-content-subtle uppercase tracking-wider mb-0.5">Due</p>
                                  <p className="text-content">{wo.due_date || '—'}</p>
                                </div>
                              </div>

                              {qty > 0 ? (
                                <div className="rounded-lg border border-default bg-surface-800/30 px-3 py-2.5">
                                  <WoBatteryProgress completed={completed} total={qty} />
                                </div>
                              ) : null}

                              {wo.work_order_id && wo_batches_loading ? (
                                <p className="text-xs text-content-subtle">Loading batteries from Factory Pulse…</p>
                              ) : null}

                              {wo.work_order_id && wo_batches_error ? (
                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 space-y-2">
                                  <p className="text-xs text-amber-100">
                                    Could not load batches from Factory Pulse
                                    {wo_batches_error_msg ? `: ${wo_batches_error_msg}` : '.'}
                                  </p>
                                  <button
                                    type="button"
                                    className="text-[11px] font-semibold text-amber-200 underline underline-offset-2"
                                    onClick={() => refetch_wo_batches()}
                                  >
                                    Retry S2S fetch
                                  </button>
                                </div>
                              ) : null}

                              {wo.work_order_id && !wo_batches_loading && !wo_batches_error && units.length === 0 ? (
                                <p className="text-xs text-content-subtle">
                                  No batches returned yet for this work order from Factory Pulse.
                                </p>
                              ) : null}

                              {!wo.work_order_id ? (
                                <p className="text-xs text-amber-300">
                                  Missing Factory Pulse work order id on this PO — cannot load batches.
                                </p>
                              ) : null}

                              {units.length > 0 ? (
                              <div className="rounded-xl border border-default overflow-hidden overflow-x-auto">
                                <table className="w-full text-sm min-w-[28rem]">
                                  <thead className="bg-surface-800/60">
                                    <tr>
                                      <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">#</th>
                                      <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Serial</th>
                                      <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Status</th>
                                      <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Progress</th>
                                      <th className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-semibold text-content-subtle">Station</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {units.map((unit) => {
                                      const status = String(unit.status || 'PENDING').toUpperCase();
                                      const tone = WO_UNIT_STATUS_STYLES[status] || WO_UNIT_STATUS_STYLES.PENDING;
                                      return (
                                        <tr
                                          key={unit.unit_key || unit.unit_index}
                                          className="border-t border-default"
                                        >
                                          <td className="px-3 py-2.5 text-content-muted tabular-nums">
                                            {unit.unit_index}
                                          </td>
                                          <td className="px-3 py-2.5 font-mono text-xs text-content">
                                            {unit.serial_number || '—'}
                                          </td>
                                          <td className="px-3 py-2.5">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${tone}`}>
                                              {wo_unit_status_label(status)}
                                            </span>
                                          </td>
                                          <td className="px-3 py-2.5 text-xs text-content-muted tabular-nums">
                                            {unit.progress_label || '—'}
                                          </td>
                                          <td className="px-3 py-2.5 text-xs text-content-muted">
                                            {unit.station_name || '—'}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {isFulfillmentPhase(order_detail.state) && (
                <div className="pt-4 border-t border-default">
                  <h3 className="text-sm font-semibold text-content mb-1">Fulfillment</h3>
                  <p className="text-xs text-content-subtle mb-3">
                    Stock allocation, scanning, dispatch, and delivery are managed in Deliveries.
                  </p>
                  <Link
                    to="/deliveries"
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium hover:bg-indigo-100 transition-colors dark:bg-indigo-600/20 dark:border-indigo-500/30 dark:text-indigo-300 dark:hover:bg-indigo-600/30"
                  >
                    Open in Deliveries →
                  </Link>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}

      {delivery_order && (
        <CreateDeliveryModal
          order={delivery_order}
          onClose={() => setDeliveryOrder(null)}
          onOpenOrder={(ord) => {
            setDeliveryOrder(null);
            open_row(ord || delivery_order);
          }}
          onSuccess={(data) => {
            setToast({
              variant: 'success',
              title: 'Delivery created',
              message: data?.dispatch_number
                ? `${data.dispatch_number} is Pending — open Deliveries when you are ready to dispatch.`
                : 'Delivery registered as Pending. It was not started automatically.',
            });
          }}
        />
      )}

      {delete_target && (
        <Modal
          title="Cancel draft order?"
          onClose={() => { if (!is_busy) setDeleteTarget(null); }}
          size="sm"
          stacked
        >
          <div className="space-y-4">
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
              <p className="text-sm text-content">
                Cancel{' '}
                <strong className="text-content font-semibold">
                  {delete_target.order_number || 'this draft order'}
                </strong>
                {delete_target.partner_name ? (
                  <>
                    {' '}for <span className="font-medium">{delete_target.partner_name}</span>
                  </>
                ) : null}
                ?
              </p>
              <p className="text-xs text-content-subtle mt-2 leading-relaxed">
                This marks the draft as cancelled. It will leave the active draft list and cannot be approved afterward.
              </p>
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={is_busy}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-sm text-content-muted hover:text-content transition-colors disabled:opacity-50"
              >
                Keep draft
              </button>
              <button
                type="button"
                disabled={is_busy}
                onClick={confirm_delete}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                <Icon name="trash" className="w-3.5 h-3.5" />
                {is_busy ? 'Cancelling…' : 'Cancel order'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      <OnboardingGuide ready={mounted} user={user} tourId="orders" />
    </div>
  );
}
