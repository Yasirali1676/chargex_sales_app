import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchInvoices, fetchInvoiceDetail, fetchInvoiceLedger } from '../../models/invoiceModel';
import { fetchPartnerBalance } from '../../models/ledgerModel';
import { formatPkrAmount } from '../../lib/formValidation';
import EmptyState from './EmptyState';
import Icon from './Icon';
import TablePagination from './TablePagination';
import DarkSelect from './DarkSelect';
import { StatusBadge, FinanceInvoiceMeta, money } from './InvoiceDetailModals';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const SECTION_TABS = [
  { key: 'invoices', label: 'Invoices', icon: 'creditCard' },
  { key: 'ledger', label: 'Ledger', icon: 'book' },
];

const LEDGER_TYPE_TONE = {
  INVOICE: 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300',
  PAYMENT: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300',
  PAYMENT_REVERSAL: 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300',
  REFUND: 'bg-violet-500/15 text-violet-700 border-violet-500/30 dark:text-violet-300',
};

function format_short_date(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function line_total(line) {
  const n = Number(line?.line_total ?? line?.line_total_pkr);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function format_kpi(value) {
  if (value == null) return '—';
  const formatted = formatPkrAmount(value);
  return formatted == null ? 'PKR 0' : `PKR ${formatted}`;
}

function SummaryKpi({ label, value, valueClassName = 'text-content' }) {
  return (
    <div className="rounded-xl border border-default bg-surface-850/80 px-4 py-3.5 min-w-0">
      <p className="text-[11px] text-content-muted font-medium capitalize">{label}</p>
      <p className={`mt-1.5 text-lg sm:text-xl font-bold tracking-tight truncate tabular-nums ${valueClassName}`}>
        {value}
      </p>
    </div>
  );
}

function SectionTab({ tab, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border capitalize transition ${
        active
          ? 'border-brand-500/40 bg-brand-600/15 text-brand-700 dark:text-brand-400'
          : 'border-default bg-surface-850 text-content-muted hover:text-content hover:border-brand-500/30'
      }`}
    >
      <Icon name={tab.icon} className="w-3.5 h-3.5" />
      {tab.label}
    </button>
  );
}

function InvoicePaymentsList({ invoiceId, enabled }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['sp', 'invoices', 'detail', invoiceId, 'partner-panel'],
    queryFn: () => fetchInvoiceDetail(invoiceId),
    enabled: Boolean(invoiceId) && enabled,
    staleTime: 20000,
    retry: false,
  });

  const payments = (data?.payments || []).filter(
    (p) => String(p.status || '').toUpperCase() !== 'FAILED',
  );

  if (isLoading) return <div className="h-16 skeleton rounded-lg" />;
  if (isError) {
    return (
      <p className="text-[11px] text-amber-800 dark:text-amber-300/90 capitalize">
        Could not load payment history for this invoice.
      </p>
    );
  }
  if (payments.length === 0) {
    return (
      <p className="text-[11px] text-content-subtle capitalize">
        No payments recorded yet for this invoice.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-default">
      <table className="w-full text-[11px]">
        <thead>
          <tr className="text-content-subtle bg-surface-900/50">
            <th className="text-left font-semibold px-3 py-2 capitalize">Date</th>
            <th className="text-left font-semibold px-3 py-2 capitalize">Payment</th>
            <th className="text-right font-semibold px-3 py-2 capitalize">Amount</th>
            <th className="text-left font-semibold px-3 py-2 capitalize">Method</th>
            <th className="text-left font-semibold px-3 py-2 capitalize">Reference</th>
            <th className="text-left font-semibold px-3 py-2 capitalize">Status</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p._id} className="border-t border-default text-content-muted">
              <td className="px-3 py-2 whitespace-nowrap">{format_short_date(p.payment_date || p.created_at)}</td>
              <td className="px-3 py-2 font-mono text-brand-600 dark:text-brand-400">{p.payment_number || '—'}</td>
              <td className="px-3 py-2 text-right tabular-nums text-content">{money(p.amount_pkr)}</td>
              <td className="px-3 py-2 capitalize">{String(p.payment_method || '—').replace(/_/g, ' ')}</td>
              <td className="px-3 py-2 font-mono">{p.transaction_reference || '—'}</td>
              <td className="px-3 py-2"><StatusBadge status={p.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InvoiceExpandDetail({ invoice }) {
  const lines = Array.isArray(invoice.lines) ? invoice.lines : [];
  const total = Number(invoice.grand_total_pkr) || 0;
  const paid = Number(invoice.amount_paid_pkr) || 0;
  const remaining = Number(
    invoice.outstanding_amount_pkr != null
      ? invoice.outstanding_amount_pkr
      : Math.max(0, total - paid + (Number(invoice.refunded_amount_pkr) || 0)),
  );

  return (
    <div className="space-y-4 px-4 py-4 bg-surface-900/25 border-t border-default">
      {(invoice.finance_invoice_id || invoice.finance_invoice_number || invoice.fincore_invoice_id) ? (
        <FinanceInvoiceMeta
          financeInvoiceId={invoice.finance_invoice_id}
          financeInvoiceNumber={invoice.finance_invoice_number}
          fincoreInvoiceId={invoice.fincore_invoice_id}
        />
      ) : null}
      <div className="grid grid-cols-3 gap-2 rounded-lg border border-default bg-surface-850/60 p-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-content-subtle">Invoice Total</p>
          <p className="text-sm font-bold tabular-nums text-content mt-0.5">{money(total)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-content-subtle">Paid</p>
          <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">{money(paid)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-content-subtle">Remaining</p>
          <p className={`text-sm font-bold tabular-nums mt-0.5 ${remaining > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
            {money(remaining)}
          </p>
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle mb-2">
          Products On This Invoice
        </p>
        {lines.length === 0 ? (
          <p className="text-xs text-content-muted capitalize">No product lines on this invoice.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-default">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-content-subtle bg-surface-900/50">
                  <th className="text-left font-semibold px-3 py-2 capitalize">Product</th>
                  <th className="text-left font-semibold px-3 py-2">SKU</th>
                  <th className="text-center font-semibold px-3 py-2 capitalize">Qty</th>
                  <th className="text-right font-semibold px-3 py-2 capitalize">Unit Price</th>
                  <th className="text-right font-semibold px-3 py-2 capitalize">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const serials = Array.isArray(line.serial_numbers) ? line.serial_numbers : [];
                  const unit = Number(line.unit_price ?? line.unit_price_pkr);
                  return (
                    <tr key={line._id || line.line_item_id || idx} className="border-t border-default align-top">
                      <td className="px-3 py-2 text-content">
                        <div className="font-medium">{line.product_name || line.description || 'Product'}</div>
                        {line.site_name ? <div className="text-content-subtle mt-0.5">{line.site_name}</div> : null}
                        {serials.length ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {serials.slice(0, 4).map((s) => (
                              <span
                                key={s}
                                className="inline-flex px-1.5 py-0.5 rounded font-mono text-[10px] bg-surface-800 border border-default text-brand-600 dark:text-brand-300"
                                title={s}
                              >
                                {s}
                              </span>
                            ))}
                            {serials.length > 4 ? (
                              <span className="text-content-subtle">+{serials.length - 4}</span>
                            ) : null}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 font-mono text-content-muted">{line.sku || line.sku_code || '—'}</td>
                      <td className="px-3 py-2 text-center tabular-nums text-content-muted">{line.quantity ?? '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-content-muted">
                        {Number.isFinite(unit) ? money(unit) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-content">{money(line_total(line))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[10px] text-content-subtle leading-relaxed capitalize">
          Payments reduce the remaining balance on the invoice.
        </p>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle mb-2">
          Payments On This Invoice
        </p>
        <InvoicePaymentsList invoiceId={invoice._id} enabled />
      </div>
    </div>
  );
}

function InvoicesTable({ items, meta, page, page_size, isFetching, onPageChange, partnerName }) {
  const [expandedId, setExpandedId] = useState(null);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-6">
        <EmptyState
          icon="creditCard"
          title="No Invoices Yet"
          description={
            partnerName
              ? `When orders for ${partnerName} are invoiced, they will show here with product lines and payment history.`
              : 'When orders for this partner are invoiced, they will show here with product lines and payment history.'
          }
        />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-default bg-surface-850 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="border-b border-default bg-surface-900/40">
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Invoice</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Date</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Due</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Status</th>
              <th className="text-right px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Total</th>
              <th className="text-right px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Paid</th>
              <th className="text-right px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Remaining</th>
              <th className="w-10 px-2 py-3" aria-hidden />
            </tr>
          </thead>
          <tbody>
            {items.map((inv) => {
              const total = Number(inv.grand_total_pkr) || 0;
              const paid = Number(inv.amount_paid_pkr) || 0;
              const remaining = Number(
                inv.outstanding_amount_pkr != null
                  ? inv.outstanding_amount_pkr
                  : Math.max(0, total - paid + (Number(inv.refunded_amount_pkr) || 0)),
              );
              const open = expandedId === inv._id;
              return (
                <React.Fragment key={inv._id}>
                  <tr
                    className={`border-t border-default hover:bg-brand-500/5 transition-colors cursor-pointer ${open ? 'bg-brand-500/5' : ''}`}
                    onClick={() => setExpandedId(open ? null : inv._id)}
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-content">{inv.invoice_number || '—'}</div>
                      {inv.order_number ? (
                        <div className="text-[10px] text-content-subtle mt-0.5">Order {inv.order_number}</div>
                      ) : null}
                      <FinanceInvoiceMeta
                        className="mt-1"
                        financeInvoiceId={inv.finance_invoice_id}
                        financeInvoiceNumber={inv.finance_invoice_number}
                        fincoreInvoiceId={inv.fincore_invoice_id}
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-content-muted whitespace-nowrap">
                      {format_short_date(inv.invoice_date || inv.issued_at || inv.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs text-content-muted whitespace-nowrap">
                      {format_short_date(inv.due_date)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-content">{money(total)}</td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{money(paid)}</td>
                    <td className={`px-4 py-3 text-right text-xs font-semibold tabular-nums ${remaining > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                      {money(remaining)}
                    </td>
                    <td className="px-2 py-3 text-center">
                      <Icon
                        name="chevronDown"
                        className={`w-4 h-4 text-content-subtle inline-block transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </td>
                  </tr>
                  {open ? (
                    <tr className="border-t border-default">
                      <td colSpan={8} className="p-0">
                        <InvoiceExpandDetail invoice={inv} />
                      </td>
                    </tr>
                  ) : null}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={meta.page || page}
        page_size={meta.page_size || page_size}
        total_pages={meta.total_pages || 1}
        total_count={meta.total_count || 0}
        on_page_change={onPageChange}
        is_fetching={isFetching}
      />
    </div>
  );
}

function LedgerTable({ partnerId, enabled, partnerName }) {
  const [page, setPage] = useState(1);
  const page_size = 20;

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['sp', 'invoices', 'ledger', partnerId, page, page_size],
    queryFn: () => fetchInvoiceLedger(partnerId, { page, page_size }),
    enabled: Boolean(partnerId) && enabled,
    staleTime: 15000,
    keepPreviousData: true,
  });

  const items = data?.items || [];
  const meta = data?.meta || { page: 1, page_size, total_count: 0, total_pages: 1 };

  if (isLoading) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-4 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 skeleton rounded-lg" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-6 space-y-3">
        <EmptyState
          icon="warning"
          title="Could Not Load Ledger"
          description={error?.response?.data?.ERROR_DESCRIPTION || error?.message || 'Try again.'}
        />
        <div className="flex justify-center">
          <button type="button" className="btn-secondary text-xs" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-6">
        <EmptyState
          icon="book"
          title="No Ledger Entries Yet"
          description={
            partnerName
              ? `Invoices, payments, and refunds for ${partnerName} will appear here as a full chronological history.`
              : 'Invoices, payments, and refunds will appear here as a full chronological history.'
          }
        />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-default bg-surface-850 overflow-hidden">
      <div className="px-4 py-3 border-b border-default bg-surface-900/30">
        <p className="text-xs font-semibold text-content capitalize">Account Ledger</p>
        <p className="text-[11px] text-content-muted mt-0.5 capitalize">
          Full history — invoices (debit), payments (credit), refunds, and reversals.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[680px]">
          <thead>
            <tr className="border-b border-default bg-surface-900/40">
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Date</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Reference</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Type</th>
              <th className="text-right px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Debit</th>
              <th className="text-right px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Credit</th>
              <th className="text-left px-4 py-3 text-[10px] font-semibold text-content-subtle uppercase tracking-wider">Notes</th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry) => {
              const type = String(entry.entry_type || 'ENTRY').toUpperCase();
              const tone = LEDGER_TYPE_TONE[type] || 'bg-surface-750 text-content-muted border-default';
              return (
                <tr key={entry._id} className="border-t border-default hover:bg-brand-500/5 transition-colors">
                  <td className="px-4 py-3 text-xs text-content-muted whitespace-nowrap">
                    {format_short_date(entry.created_at)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-brand-600 dark:text-brand-400">
                    {entry.reference_number || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold border capitalize ${tone}`}>
                      {type.replace(/_/g, ' ').toLowerCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums text-red-600 dark:text-red-400 font-medium">
                    {entry.is_debit ? money(entry.amount_pkr) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                    {!entry.is_debit ? money(entry.amount_pkr) : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-content-subtle capitalize max-w-[14rem] truncate" title={entry.notes || ''}>
                    {entry.notes ? String(entry.notes).replace(/_/g, ' ') : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={meta.page || page}
        page_size={meta.page_size || page_size}
        total_pages={meta.total_pages || 1}
        total_count={meta.total_count || 0}
        on_page_change={setPage}
        is_fetching={isFetching}
      />
    </div>
  );
}

export function usePartnerInvoicesCount(partnerId, enabled = true) {
  const { data } = useQuery({
    queryKey: ['sp', 'invoices', 'partner-count', partnerId],
    queryFn: () => fetchInvoices({
      page: 1,
      page_size: 1,
      partner_id: partnerId,
    }),
    enabled: Boolean(partnerId) && enabled,
    staleTime: 30000,
    retry: false,
  });
  return Number(data?.meta?.total_count) || 0;
}

export default function PartnerInvoicesPanel({
  partnerId,
  partnerName,
  canRead = true,
  enabled = true,
}) {
  const [section, setSection] = useState('invoices');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const page_size = 10;

  const { data: balance } = useQuery({
    queryKey: ['sp', 'ledger', 'balance', partnerId],
    queryFn: () => fetchPartnerBalance(partnerId),
    enabled: Boolean(partnerId) && canRead && enabled,
    staleTime: 30000,
    retry: false,
  });

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['sp', 'invoices', 'partner', partnerId, page, page_size, status],
    queryFn: () => fetchInvoices({
      page,
      page_size,
      partner_id: partnerId,
      status: status || undefined,
    }),
    enabled: Boolean(partnerId) && canRead && enabled && section === 'invoices',
    staleTime: 15000,
    keepPreviousData: true,
  });

  const items = data?.items || [];
  const meta = data?.meta || { page: 1, page_size, total_count: 0, total_pages: 1 };

  const totalOrdered = (() => {
    const n = Number(
      balance?.total_ordered_pkr
      ?? balance?.total_invoiced_pkr
      ?? balance?.total_debit,
    );
    return Number.isFinite(n) ? Math.max(0, n) : null;
  })();
  const totalPaid = (() => {
    const n = Number(balance?.total_paid_pkr ?? balance?.total_credit);
    return Number.isFinite(n) ? Math.max(0, n) : null;
  })();
  const remaining = (() => {
    const n = Number(balance?.balance_due_pkr ?? balance?.balance_pkr);
    return Number.isFinite(n) ? Math.max(0, n) : null;
  })();

  if (!canRead) {
    return (
      <div className="rounded-xl border border-default bg-surface-850 p-6">
        <EmptyState
          icon="lock"
          title="Invoices Access Required"
          description="You need Invoices or Ledger read permission to view this partner’s payment history."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-content capitalize">Payments And Invoices</h2>
        <p className="text-xs text-content-muted mt-0.5 max-w-2xl capitalize">
          {partnerName
            ? `View invoices, payments, and balance for ${partnerName}.`
            : 'View invoices, payments, and balance for this partner.'}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3" data-purpose="partner-invoice-totals">
        <SummaryKpi label="Total Ordered" value={format_kpi(totalOrdered)} />
        <SummaryKpi
          label="Paid"
          value={format_kpi(totalPaid)}
          valueClassName="text-emerald-700 dark:text-emerald-300"
        />
        <SummaryKpi
          label="Remaining"
          value={format_kpi(remaining)}
          valueClassName={
            remaining != null && remaining > 0
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-emerald-700 dark:text-emerald-300'
          }
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Payments sections">
          {SECTION_TABS.map((tab) => (
            <SectionTab
              key={tab.key}
              tab={tab}
              active={section === tab.key}
              onClick={() => setSection(tab.key)}
            />
          ))}
        </div>
        {section === 'invoices' ? (
          <div className="min-w-[150px] w-[150px]">
            <DarkSelect
              size="sm"
              value={status}
              onChange={(next) => {
                setStatus(next || '');
                setPage(1);
              }}
              options={STATUS_FILTER_OPTIONS}
              placeholder="All Statuses"
              isClearable={false}
            />
          </div>
        ) : null}
      </div>

      {section === 'invoices' ? (
        isLoading ? (
          <div className="rounded-xl border border-default bg-surface-850 p-4 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 skeleton rounded-lg" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-default bg-surface-850 p-6 space-y-3">
            <EmptyState
              icon="warning"
              title="Could Not Load Invoices"
              description={error?.response?.data?.ERROR_DESCRIPTION || error?.message || 'Try again.'}
            />
            <div className="flex justify-center">
              <button type="button" className="btn-secondary text-xs" onClick={() => refetch()}>
                Retry
              </button>
            </div>
          </div>
        ) : (
          <InvoicesTable
            items={items}
            meta={meta}
            page={page}
            page_size={page_size}
            isFetching={isFetching}
            onPageChange={setPage}
            partnerName={partnerName}
          />
        )
      ) : (
        <LedgerTable
          partnerId={partnerId}
          enabled={enabled && section === 'ledger'}
          partnerName={partnerName}
        />
      )}
    </div>
  );
}
