import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  useDispatchViewModel,
  deliveryStateLabel,
  DELIVERY_NEXT_ACTIONS,
} from '../../viewmodels/useDispatchViewModel';
import { usePermissions } from '../../hooks/usePermissions';
import { FormError } from '../components/forms';
import EmptyState from '../components/EmptyState';
import OnboardingGuide from '../components/OnboardingGuide';
import Modal from '../components/Modal';
import TablePagination from '../components/TablePagination';
import Icon from '../components/Icon';
import DarkSelect from '../components/DarkSelect';

const SKELETON_ROWS = Array(6).fill(null);

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 160;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

const TABLE_ROW_CLASS =
  'cursor-pointer transition-colors hover:bg-brand-500/5 dark:hover:bg-brand-500/10';

const STATE_STYLES = {
  PENDING: { bg: 'bg-slate-500/15', text: 'text-slate-300', border: 'border-slate-500/30' },
  PICKING: { bg: 'bg-amber-500/15', text: 'text-amber-300', border: 'border-amber-500/30' },
  PACKED: { bg: 'bg-violet-500/15', text: 'text-violet-300', border: 'border-violet-500/30' },
  GATE_PASSED: { bg: 'bg-cyan-500/15', text: 'text-cyan-300', border: 'border-cyan-500/30' },
  IN_TRANSIT: { bg: 'bg-indigo-500/15', text: 'text-indigo-300', border: 'border-indigo-500/30' },
  PARTIALLY_DELIVERED: { bg: 'bg-orange-500/15', text: 'text-orange-300', border: 'border-orange-500/30' },
  DELIVERED: { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/30' },
  RETURNED: { bg: 'bg-red-500/15', text: 'text-red-300', border: 'border-red-500/30' },
  CANCELLED: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/25' },
};

/** Matches backend DELIVERY_STAT_BUCKETS — card key → sp_dispatch states. */
const STAT_BUCKET_STATES = {
  PENDING: ['PENDING', 'PICKING'],
  PACKED: ['PACKED'],
  IN_TRANSIT: ['GATE_PASSED', 'IN_TRANSIT'],
  DELIVERED: ['DELIVERED', 'PARTIALLY_DELIVERED'],
};

const STAT_CARDS = [
  { key: '', label: 'All deliveries', tone: 'white' },
  { key: 'PENDING', label: 'Pending', tone: 'slate' },
  { key: 'PACKED', label: 'Ready to dispatch', tone: 'violet' },
  { key: 'IN_TRANSIT', label: 'Dispatched', tone: 'indigo' },
  { key: 'DELIVERED', label: 'Completed', tone: 'green' },
];

const TONE_COUNT = {
  white: 'text-white',
  slate: 'text-slate-300',
  violet: 'text-violet-300',
  indigo: 'text-indigo-300',
  green: 'text-emerald-400',
};

const TONE_DOT = {
  white: 'bg-slate-400',
  slate: 'bg-slate-400',
  violet: 'bg-violet-400',
  indigo: 'bg-indigo-400',
  green: 'bg-emerald-400',
};

const FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING,PICKING', label: 'Pending' },
  { value: 'PACKED', label: 'Ready to dispatch' },
  { value: 'GATE_PASSED,IN_TRANSIT', label: 'Dispatched' },
  { value: 'DELIVERED,PARTIALLY_DELIVERED', label: 'Completed' },
];

function StateBadge({ state }) {
  const key = String(state || '').toUpperCase();
  const style = STATE_STYLES[key] || STATE_STYLES.PENDING;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold border ${style.bg} ${style.text} ${style.border}`}>
      {deliveryStateLabel(state)}
    </span>
  );
}

function stat_bucket(stats, key) {
  if (!stats) return { count: 0 };
  if (!key) return { count: Number(stats.total_count) || 0 };

  // Prefer explicit UI buckets from API (delivery docs only).
  const bucket = stats.by_bucket?.[key];
  if (bucket && bucket.count != null) return { count: Number(bucket.count) || 0 };

  const states = STAT_BUCKET_STATES[key] || [key];
  const byState = stats.by_state || {};
  const count = states.reduce((sum, state) => {
    const row = byState[state];
    return sum + (Number(row?.count ?? row) || 0);
  }, 0);
  return { count };
}

function card_filter_value(cardKey) {
  if (!cardKey) return '';
  const states = STAT_BUCKET_STATES[cardKey] || [cardKey];
  return states.join(',');
}

function StatCard({ label, count, tone = 'white', active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-surface-850 border rounded-xl p-3 flex flex-col justify-between transition ${
        active ? 'border-red-500/50' : 'border-default hover:border-brand-500/30'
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
      </div>
    </button>
  );
}

function DeliveryRowActions({ onView, nextActions = [], onUpdateStatus, statusBusy = false }) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return undefined;

    function position_menu() {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const menu_height = menu?.offsetHeight || 120;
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
  }, [open, nextActions.length]);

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
        aria-haspopup="menu"
        aria-expanded={open}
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
          {nextActions.map((action) => (
            <button
              key={action.state}
              type="button"
              role="menuitem"
              disabled={statusBusy}
              onClick={() => close_and(() => onUpdateStatus?.(action.state))}
              className={`${ROW_MENU_ITEM_CLASS} text-indigo-700 dark:text-indigo-300 disabled:opacity-50`}
            >
              <Icon name="truck" className="w-3.5 h-3.5 shrink-0" />
              {action.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function DispatchPage() {
  const vm = useDispatchViewModel();
  const { can_write } = usePermissions();
  const canWriteDispatch = can_write('DISPATCH');
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusError, setStatusError] = useState(null);

  const dispatch_id_param = searchParams.get('dispatch_id');
  useEffect(() => {
    if (dispatch_id_param) vm.open_view(dispatch_id_param);
  }, [dispatch_id_param, vm.open_view]);

  const detail = vm.detail;
  const nextActions = DELIVERY_NEXT_ACTIONS[String(detail?.state || '').toUpperCase()] || [];

  function close_detail() {
    vm.close_view();
    setStatusError(null);
    if (searchParams.has('dispatch_id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('dispatch_id');
      setSearchParams(next, { replace: true });
    }
  }

  function open_row(id) {
    setStatusError(null);
    vm.open_view(id);
    const next = new URLSearchParams(searchParams);
    next.set('dispatch_id', id);
    setSearchParams(next, { replace: true });
  }

  function update_status(id, new_state) {
    if (!canWriteDispatch || !id || !new_state) return;
    setStatusError(null);
    vm.trans_mut.mutate(
      { id, new_state },
      {
        onError: (err) => {
          setStatusError(
            err?.response?.data?.ERROR_DESCRIPTION
            || err?.message
            || 'Failed to update delivery status.',
          );
        },
      },
    );
  }

  const pick_qty = (detail?.pick_list || []).reduce((n, line) => n + (Number(line.quantity) || 0), 0);

  return (
    <div className="flex flex-col min-h-full bg-surface-900">
      <header className="w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-8 py-3.5 border-b border-default bg-surface-900/80 backdrop-blur-md sticky top-0 z-20">
        <div>
          <div className="flex items-center flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
              DELIVERIES
            </span>
            <span className="text-content-subtle">/</span>
            <span className="text-content-muted font-mono text-[11px]">{window.location.host}</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-content mt-0.5">Deliveries</h1>
          <p className="text-xs text-content-subtle mt-0.5">
            Deliveries created from Orders. Update status from Pending → Ready → Dispatched → Completed. No delete.
          </p>
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full">
        <FormError message={statusError} />

        {vm.stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3" data-onboarding="deliveries-state">
            {STAT_CARDS.map((card) => {
              const bucket = stat_bucket(vm.stats, card.key);
              const filterValue = card_filter_value(card.key);
              return (
                <StatCard
                  key={card.label}
                  label={card.label}
                  count={bucket.count}
                  tone={card.tone}
                  active={vm.filter_state === filterValue}
                  onClick={() => vm.handle_kpi(filterValue)}
                />
              );
            })}
          </div>
        )}

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Icon name="search" className="w-3.5 h-3.5 text-content-subtle absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search delivery #, order #, partner…"
              value={vm.search}
              onChange={(e) => vm.setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 bg-surface-850 border border-default focus:border-red-500/55 rounded-lg text-xs text-content placeholder:text-content-subtle focus:outline-none transition"
            />
          </div>
          <div className="flex items-center flex-wrap gap-2">
            <div className="min-w-[180px]">
              <DarkSelect
                size="sm"
                value={vm.filter_state}
                onChange={(next) => vm.setFilterState(next || '')}
                options={FILTER_OPTIONS}
                placeholder="All statuses"
                isSearchable={false}
                isClearable={Boolean(vm.filter_state)}
              />
            </div>
            <button
              type="button"
              onClick={vm.refetch}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-surface-850 border border-default text-content-muted hover:text-content hover:border-brand-500/40 transition"
              title="Refresh"
            >
              <Icon name="refresh" className={`w-4 h-4 ${vm.stats_fetching || vm.isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="border border-default rounded-xl bg-surface-850 overflow-hidden shadow-sm" data-onboarding="deliveries-list">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-default bg-surface-800/70 text-[10px] font-bold tracking-wider uppercase text-content-subtle font-mono">
                  <th className="py-2.5 px-4">Delivery #</th>
                  <th className="py-2.5 px-4">Order</th>
                  <th className="py-2.5 px-4">Partner</th>
                  <th className="py-2.5 px-4">Route</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default/70">
                {vm.isLoading ? (
                  SKELETON_ROWS.map((_, i) => (
                    <tr key={i}>
                      {Array(6).fill(null).map((__, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 w-3/4 skeleton rounded" /></td>
                      ))}
                    </tr>
                  ))
                ) : vm.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <EmptyState
                        icon="truck"
                        title="No deliveries found"
                        description="Create a delivery from a Completed order with a Paid invoice."
                      />
                    </td>
                  </tr>
                ) : vm.items.map((row) => {
                  const actions = canWriteDispatch
                    ? (DELIVERY_NEXT_ACTIONS[String(row.state || '').toUpperCase()] || [])
                    : [];
                  return (
                    <tr
                      key={row._id}
                      className={TABLE_ROW_CLASS}
                      onClick={() => open_row(row._id)}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono text-red-600 dark:text-red-400 font-bold tracking-tight">
                          {row.dispatch_number || '—'}
                        </div>
                        <div className="text-[10px] text-content-subtle font-mono mt-0.5">
                          {row.created_at
                            ? new Date(row.created_at).toLocaleString('en-PK', {
                              day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                            })
                            : '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-content-muted">{row.order_number || '—'}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-content truncate">{row.partner_name || '—'}</div>
                        {row.partner_type ? (
                          <div className="text-[10px] uppercase text-content-subtle mt-0.5">
                            {String(row.partner_type).replace(/_/g, ' ')}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-content-muted">
                        {row.route_type ? String(row.route_type).replace(/_/g, ' ') : '—'}
                      </td>
                      <td className="py-3 px-4"><StateBadge state={row.state} /></td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DeliveryRowActions
                          onView={() => open_row(row._id)}
                          nextActions={actions}
                          statusBusy={vm.trans_mut.isPending}
                          onUpdateStatus={(new_state) => update_status(row._id, new_state)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={vm.page}
            page_size={vm.page_size}
            total_pages={vm.meta.total_pages}
            total_count={vm.meta.total_count}
            on_page_change={vm.setPage}
            is_fetching={vm.isFetching}
          />
        </div>
      </div>

      {vm.selected_id && (
        <Modal
          title={detail?.dispatch_number || 'Delivery'}
          size="3xl"
          onClose={close_detail}
          footer={(
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canWriteDispatch && nextActions.map((action) => (
                <button
                  key={action.state}
                  type="button"
                  onClick={() => update_status(vm.selected_id, action.state)}
                  disabled={vm.trans_mut.isPending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium disabled:opacity-50 transition"
                >
                  <Icon name="truck" className="w-3.5 h-3.5" />
                  {vm.trans_mut.isPending ? 'Updating…' : action.label}
                </button>
              ))}
              <button type="button" onClick={close_detail} className="btn-secondary text-xs px-3 py-1.5 rounded-lg">
                Close
              </button>
            </div>
          )}
        >
          {vm.detail_loading || !detail ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-4 w-1/3 skeleton rounded" />
              <div className="h-20 skeleton rounded-xl" />
            </div>
          ) : (
            <div className="space-y-4">
              <FormError message={statusError} />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Status</p>
                  <div className="mt-1"><StateBadge state={detail.state} /></div>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Order</p>
                  <p className="font-mono text-content font-semibold mt-0.5">{detail.order_number || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Partner</p>
                  <p className="text-content font-semibold mt-0.5 truncate">{detail.partner_name || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Batteries</p>
                  <p className="text-content font-bold mt-0.5 tabular-nums">{pick_qty} units</p>
                </div>
              </div>

              <div className="rounded-xl border border-default bg-surface-850/50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Ship to</p>
                  <p className="text-content mt-0.5">{detail.ship_to_city || '—'}</p>
                  <p className="text-xs text-content-muted mt-0.5">{detail.ship_to_address || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">POC</p>
                  <p className="text-content mt-0.5">{detail.delivery_poc?.fullname || '—'}</p>
                  <p className="text-xs text-content-muted mt-0.5">{detail.delivery_poc?.phone || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Route / priority</p>
                  <p className="text-content mt-0.5">
                    {detail.route_type ? String(detail.route_type).replace(/_/g, ' ') : '—'}
                    {' · '}
                    {detail.delivery_priority || (detail.is_urgent ? 'URGENT' : 'NORMAL')}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Logistics</p>
                  <p className="text-content mt-0.5">
                    {detail.logistics_type || detail.logistics_provider || '—'}
                  </p>
                  <p className="text-xs text-content-muted mt-0.5">
                    {detail.driver_name || detail.courier_name || '—'}
                    {detail.driver_phone || detail.courier_phone
                      ? ` · ${detail.driver_phone || detail.courier_phone}`
                      : ''}
                  </p>
                </div>
              </div>

              {(detail.pick_list || []).length > 0 ? (
                <div className="rounded-xl border border-default overflow-hidden">
                  <div className="px-3 py-2 border-b border-default bg-surface-800/50">
                    <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Line items</p>
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-default text-[10px] uppercase text-content-subtle">
                        <th className="text-left px-3 py-2">Product</th>
                        <th className="text-left px-3 py-2">SKU</th>
                        <th className="text-right px-3 py-2">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-default/70">
                      {detail.pick_list.map((line, idx) => (
                        <tr key={line._id || idx}>
                          <td className="px-3 py-2 text-content">{line.product_name || '—'}</td>
                          <td className="px-3 py-2 font-mono text-content-muted">{line.sku_code || '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-content">
                            {line.quantity} {line.uom || 'PCS'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {canWriteDispatch && nextActions.length === 0 ? (
                <p className="text-[11px] text-content-subtle">
                  No further status updates for {deliveryStateLabel(detail.state)}.
                </p>
              ) : null}
            </div>
          )}
        </Modal>
      )}

      <OnboardingGuide page="deliveries" />
    </div>
  );
}
