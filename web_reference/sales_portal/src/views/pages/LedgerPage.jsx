import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useInvoicesViewModel } from '../../viewmodels/useInvoicesViewModel';
import EmptyState from '../components/EmptyState';
import Icon from '../components/Icon';
import TablePagination from '../components/TablePagination';
import DarkSelect from '../components/DarkSelect';
import InvoiceDetailModals, {
  INVOICE_STATUSES as STATUSES,
  KpiCard,
  StatusBadge,
  FinanceInvoiceMeta,
  TabButton,
  formatCompactPkr,
  money,
} from '../components/InvoiceDetailModals';
import { RetailerSelect } from '../components/EntitySearchSelect';
import { DatePicker } from '../components/forms';
import { usePermissions } from '../../hooks/usePermissions';
import { getSessionUser } from '../../lib/apiClient';
import OnboardingGuide from '../components/OnboardingGuide';

const SKELETON_ROWS = Array(6).fill(null);

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 148;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All Statuses' },
  ...STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100].map((n) => ({
  value: String(n),
  label: `${n} / page`,
}));

const LEDGER_TYPE_TONE = {
  INVOICE: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  PAYMENT: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  PAYMENT_REVERSAL: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  REFUND: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
};

const TABLE_COLUMNS = [
  { key: 'invoice_number', label: 'Invoice #' },
  { key: null, label: 'Finance ID / No.' },
  { key: 'partner_name', label: 'Customer' },
  { key: 'order_number', label: 'Order #' },
  { key: 'grand_total_pkr', label: 'Total' },
  { key: 'due_date', label: 'Due Date' },
  { key: 'status', label: 'Status' },
  { key: null, label: 'Actions' },
];

function LedgerTypeBadge({ type }) {
  const key = String(type || '').toUpperCase();
  const cls = LEDGER_TYPE_TONE[key]
    || 'bg-surface-850 text-content-muted border-default';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls}`}>
      {String(type || '—').replace(/_/g, ' ')}
    </span>
  );
}

function InvoiceRowActions({
  canDownload = false,
  onView,
  onDownload,
}) {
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
  }, [open, canDownload]);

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
          {canDownload ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onDownload)}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="download" className="w-3.5 h-3.5 text-content-muted shrink-0" />
              Download
            </button>
          ) : null}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function LedgerPage() {
  const vm = useInvoicesViewModel();
  const { can_write } = usePermissions();
  const user = getSessionUser();
  const canWrite = can_write('INVOICES') || can_write('LEDGER');
  const [filterPartnerOption, setFilterPartnerOption] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const invoiceRef = searchParams.get('invoice_id');

  useEffect(() => {
    if (!invoiceRef) return;
    if (String(vm.detail_id || '') === String(invoiceRef)) return;
    vm.setDetailId(invoiceRef);
    vm.setDetailTab('details');
  }, [invoiceRef, vm.detail_id, vm.setDetailId, vm.setDetailTab]);

  function openInvoiceDetail(id) {
    if (!id) return;
    vm.setDetailTab('details');
    const next = new URLSearchParams(searchParams);
    next.set('invoice_id', String(id));
    setSearchParams(next);
  }

  function closeDetail() {
    vm.setDetailId(null);
    if (searchParams.has('invoice_id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('invoice_id');
      setSearchParams(next, { replace: true });
    }
  }

  const balance = Number(vm.balance_data?.balance_pkr ?? vm.balance_data?.balance_due_pkr) || 0;

  return (
    <div className="flex flex-col min-h-full bg-surface-900">
      <header className="w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-8 py-3.5 border-b border-default bg-surface-900/80 backdrop-blur-md sticky top-0 z-20">
        <div>
          <div className="flex items-center flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
              INVOICES
            </span>
            <span className="text-content-subtle">/</span>
            <span className="text-content-muted font-mono text-[11px]">{window.location.host}</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-content mt-0.5">Invoices</h1>
          <p className="text-xs text-content-subtle mt-0.5">
            Invoices from completed orders are sent to Finance for approval. Track status and download PDFs here.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg border border-default bg-surface-850 text-[11px] font-mono font-semibold text-content">
            PKR
          </span>
          {canWrite && (
            <button
              type="button"
              onClick={() => vm.exportCsv()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-850 hover:bg-surface-800 text-content border border-default rounded-lg text-xs font-semibold transition"
            >
              <Icon name="download" className="w-3.5 h-3.5 text-content-muted" />
              Export CSV
            </button>
          )}
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full">
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3" data-onboarding="invoices-kpis">
          <KpiCard label="Total invoices" value={vm.dashboard?.total_invoices ?? '—'} />
          <KpiCard
            label="Sent to finance"
            value={formatCompactPkr(vm.dashboard?.total_invoiced_pkr)}
            subtitle={money(vm.dashboard?.total_invoiced_pkr)}
          />
          <KpiCard
            label="Paid (Finance)"
            value={formatCompactPkr(vm.dashboard?.total_paid_pkr)}
            subtitle={money(vm.dashboard?.total_paid_pkr)}
            color="text-emerald-700 dark:text-emerald-400"
          />
          <KpiCard
            label="Outstanding"
            value={formatCompactPkr(vm.dashboard?.total_outstanding_pkr)}
            subtitle={money(vm.dashboard?.total_outstanding_pkr)}
            color="text-orange-700 dark:text-orange-400"
          />
          <KpiCard
            label="Overdue"
            value={formatCompactPkr(vm.dashboard?.total_overdue_pkr)}
            subtitle={money(vm.dashboard?.total_overdue_pkr)}
            color="text-red-600 dark:text-red-400"
          />
          <KpiCard
            label="Cancelled"
            value={vm.dashboard?.cancelled_count ?? '—'}
            color="text-content-muted"
          />
        </div>

        {vm.balance_data && (
          <div className="rounded-xl border border-default bg-surface-850 px-4 py-3.5 flex flex-wrap items-center gap-6 sm:gap-8">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">Outstanding balance</p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums truncate ${
                  balance > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
                title={money(balance)}
              >
                {formatCompactPkr(balance)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">Total invoiced</p>
              <p
                className="mt-1 text-lg font-semibold text-content tabular-nums truncate"
                title={money(vm.balance_data.total_debit ?? vm.balance_data.total_invoiced_pkr)}
              >
                {formatCompactPkr(vm.balance_data.total_debit ?? vm.balance_data.total_invoiced_pkr)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">Total paid</p>
              <p
                className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums truncate"
                title={money(vm.balance_data.total_credit ?? vm.balance_data.total_paid_pkr)}
              >
                {formatCompactPkr(vm.balance_data.total_credit ?? vm.balance_data.total_paid_pkr)}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2" data-onboarding="invoices-tabs">
          <TabButton
            label="Invoices"
            icon="creditCard"
            active={vm.active_tab === 'invoices'}
            onClick={() => vm.setActiveTab('invoices')}
          />
          <TabButton
            label="Ledger"
            icon="book"
            active={vm.active_tab === 'ledger'}
            onClick={() => vm.setActiveTab('ledger')}
          />
        </div>

        <div className="space-y-2.5" data-onboarding="invoices-filters">
          {vm.active_tab === 'invoices' ? (
            <div className="relative w-full">
              <Icon name="search" className="w-3.5 h-3.5 text-content-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={vm.search}
                onChange={(e) => vm.setSearch(e.target.value)}
                placeholder="Search invoice #, finance id/number, customer, order…"
                className="w-full h-9 pl-9 pr-3 bg-surface-850 border border-default focus:border-red-500/55 rounded-lg text-xs text-content placeholder:text-content-subtle focus:outline-none transition"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="min-w-0 w-full sm:flex-1 sm:min-w-[220px] sm:max-w-sm">
              <RetailerSelect
                compact
                className="w-full"
                value={vm.selected_partner_id || null}
                selectedOption={filterPartnerOption}
                onChange={(id, opt) => {
                  vm.setSelectedPartnerId(id || '');
                  vm.setPage(1);
                  setFilterPartnerOption(opt);
                }}
                placeholder="Search retailer by name or email…"
              />
            </div>
            {vm.active_tab === 'invoices' && (
              <>
                <div className="min-w-0 w-full sm:w-[148px]">
                  <DarkSelect
                    size="sm"
                    value={vm.status}
                    onChange={(next) => { vm.setStatus(next || ''); vm.setPage(1); }}
                    options={STATUS_FILTER_OPTIONS}
                    placeholder="All Statuses"
                    isSearchable={false}
                    isClearable={Boolean(vm.status)}
                  />
                </div>
                <div className="min-w-0 w-full sm:w-[148px]">
                  <DatePicker
                    value={vm.invoice_from}
                    placeholder="From date"
                    onChange={(e) => { vm.setInvoiceFrom(e.target.value); vm.setPage(1); }}
                    inputClassName="h-9 bg-surface-850 border-default rounded-lg text-xs"
                  />
                </div>
                <div className="min-w-0 w-full sm:w-[148px]">
                  <DatePicker
                    value={vm.invoice_to}
                    placeholder="To date"
                    min={vm.invoice_from || undefined}
                    onChange={(e) => { vm.setInvoiceTo(e.target.value); vm.setPage(1); }}
                    inputClassName="h-9 bg-surface-850 border-default rounded-lg text-xs"
                  />
                </div>
                <div className="min-w-0 w-full sm:w-[120px]">
                  <DarkSelect
                    size="sm"
                    value={String(vm.page_size)}
                    onChange={(next) => { vm.setPageSize(Number(next) || 25); vm.setPage(1); }}
                    options={PAGE_SIZE_OPTIONS}
                    placeholder="Page size"
                    isSearchable={false}
                    isClearable={false}
                  />
                </div>
              </>
            )}
            {vm.selected_partner_id && (
              <button
                type="button"
                onClick={() => { vm.setSelectedPartnerId(''); setFilterPartnerOption(null); }}
                className="text-xs font-medium text-content-muted hover:text-content transition self-start sm:self-center"
              >
                Clear partner
              </button>
            )}
          </div>
        </div>

        {vm.active_tab === 'invoices' && (
          <div className="rounded-xl border border-default bg-surface-850 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[900px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-default bg-surface-800/60 text-[10px] font-bold tracking-wider uppercase text-content-subtle font-mono">
                    {TABLE_COLUMNS.map((col) => (
                      <th key={col.label} className="py-2.5 px-4">
                        {col.key ? (
                          <button
                            type="button"
                            onClick={() => vm.toggleSort(col.key)}
                            className="inline-flex items-center gap-1 hover:text-content transition"
                          >
                            {col.label}
                            {vm.sort_by === col.key && (
                              <span className="text-red-600 dark:text-red-400">
                                {vm.sort_dir === 'asc' ? '↑' : '↓'}
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className={col.label === 'Actions' ? 'block text-right' : undefined}>
                            {col.label}
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-default/70">
                  {vm.list_loading ? (
                    SKELETON_ROWS.map((_, i) => (
                      <tr key={i}>
                        {Array(TABLE_COLUMNS.length).fill(null).map((__, j) => (
                          <td key={j} className="px-4 py-3">
                            <div className="h-4 skeleton rounded-lg w-3/4" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : vm.invoices.length === 0 ? (
                    <tr>
                      <td colSpan={TABLE_COLUMNS.length} className="text-center px-4 py-12">
                        <EmptyState
                          icon="creditCard"
                          title="No invoices found"
                          description="Create invoices from completed orders. They are sent to Finance for approval."
                        />
                      </td>
                    </tr>
                  ) : vm.invoices.map((inv) => {
                    const can_download = inv.status !== 'CANCELLED';
                    return (
                      <tr
                        key={inv._id}
                        className={`hover:bg-brand-500/5 dark:hover:bg-brand-500/10 transition-colors cursor-pointer ${
                          inv.status === 'OVERDUE' ? 'bg-red-500/5' : ''
                        }`}
                        onClick={() => openInvoiceDetail(inv._id)}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openInvoiceDetail(inv._id); }}
                            className="font-mono font-bold text-red-600 dark:text-red-400 tracking-tight hover:underline text-left cursor-pointer"
                          >
                            {inv.invoice_number}
                          </button>
                        </td>
                        <td className="px-4 py-3 min-w-[9rem]">
                          <FinanceInvoiceMeta
                            showEmpty
                            compact
                            financeInvoiceId={inv.finance_invoice_id}
                            financeInvoiceNumber={inv.finance_invoice_number}
                            fincoreInvoiceId={inv.fincore_invoice_id}
                          />
                        </td>
                        <td className="px-4 py-3 text-content">{inv.partner_name}</td>
                        <td className="px-4 py-3 font-mono text-content-muted">
                          {inv.order_number || '—'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-content tabular-nums">{money(inv.grand_total_pkr)}</td>
                        <td className="px-4 py-3 text-content-muted font-mono">
                          {inv.due_date ? new Date(inv.due_date).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                        <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <InvoiceRowActions
                            canDownload={can_download}
                            onView={() => openInvoiceDetail(inv._id)}
                            onDownload={() => vm.downloadPdf(inv._id)}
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
              is_fetching={vm.list_fetching}
            />
          </div>
        )}

        {vm.active_tab === 'ledger' && (
          <div className="rounded-xl border border-default bg-surface-850 overflow-hidden">
            {!vm.selected_partner_id ? (
              <div className="px-4 py-8">
                <EmptyState
                  icon="book"
                  title="No ledger selected"
                  description="Select a partner above to view their ledger."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[720px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-default bg-surface-800/60 text-[10px] font-bold tracking-wider uppercase text-content-subtle font-mono">
                      {['Date', 'Reference', 'Type', 'Debit', 'Credit', 'Notes'].map((h) => (
                        <th key={h} className="py-2.5 px-4">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-default/70">
                    {vm.ledger_loading ? (
                      SKELETON_ROWS.map((_, i) => (
                        <tr key={i}>
                          {Array(6).fill(null).map((__, j) => (
                            <td key={j} className="px-4 py-3">
                              <div className="h-4 skeleton rounded-lg w-3/4" />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : vm.ledger_items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center px-4 py-12">
                          <EmptyState
                            icon="book"
                            title="No ledger entries"
                            description="Ledger entries appear when invoices sync and Finance posts payments."
                          />
                        </td>
                      </tr>
                    ) : vm.ledger_items.map((entry) => (
                      <tr key={entry._id} className="hover:bg-brand-500/5 transition-colors">
                        <td className="px-4 py-3 text-content-muted font-mono">
                          {entry.created_at ? new Date(entry.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-red-600 dark:text-red-400">
                          {entry.reference_number}
                        </td>
                        <td className="px-4 py-3">
                          <LedgerTypeBadge type={entry.entry_type} />
                        </td>
                        <td className="px-4 py-3 text-red-600 dark:text-red-400 tabular-nums">
                          {entry.is_debit ? money(entry.amount_pkr) : '—'}
                        </td>
                        <td className="px-4 py-3 text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {!entry.is_debit ? money(entry.amount_pkr) : '—'}
                        </td>
                        <td className="px-4 py-3 text-content-subtle">{entry.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <InvoiceDetailModals vm={vm} onClose={closeDetail} />
        <OnboardingGuide ready user={user} tourId="invoices" />
      </div>
    </div>
  );
}
