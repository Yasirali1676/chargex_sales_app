import React from 'react';
import { createPortal } from 'react-dom';
import { formatCompactPkr, formatPkrAmount } from '../../lib/formValidation';
import EmptyState from './EmptyState';
import Icon from './Icon';
import Modal from './Modal';

const STATUS_COLORS = {
  DRAFT:               'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/50 dark:text-slate-300 dark:border-slate-600/40',
  PENDING:             'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-700/40',
  ISSUED:              'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-700/40',
  SENT:                'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-900/40 dark:text-cyan-300 dark:border-cyan-700/40',
  PARTIALLY_PAID:      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700/40',
  PAID:                'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700/40',
  OVERDUE:             'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-700/40',
  CANCELLED:           'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-600/40 dark:text-slate-400 dark:border-slate-500/30',
  REFUNDED:            'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-700/40',
  PARTIALLY_REFUNDED:  'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/40 dark:text-violet-300 dark:border-violet-700/40',
  PAYMENT_FAILED:      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/40 dark:text-orange-300 dark:border-orange-700/40',
};

export const INVOICE_STATUSES = Object.keys(STATUS_COLORS);

export function money(value) {
  const formatted = formatPkrAmount(value);
  return formatted == null ? 'PKR 0' : `PKR ${formatted}`;
}

export { formatCompactPkr };

export function StatusBadge({ status }) {
  const cls = STATUS_COLORS[status] || STATUS_COLORS.DRAFT;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls}`}>
      {String(status || '').replace(/_/g, ' ')}
    </span>
  );
}

/** Finance / FinCore invoice id + number (distinct from Sales Portal INV-…). */
export function FinanceInvoiceMeta({
  financeInvoiceId,
  financeInvoiceNumber,
  fincoreInvoiceId,
  className = '',
  /** When true, always render the label (shows — if Finance has not linked yet). */
  showEmpty = false,
  compact = false,
}) {
  const id = String(financeInvoiceId || fincoreInvoiceId || '').trim();
  const number = String(financeInvoiceNumber || '').trim();
  if (!id && !number && !showEmpty) return null;
  const title = [id ? `ID ${id}` : null, number ? `No. ${number}` : null].filter(Boolean).join(' · ')
    || 'Not linked from Finance yet';
  return (
    <div className={`min-w-0 ${className}`.trim()} title={title}>
      {!compact ? (
        <p className="text-[9px] font-semibold uppercase tracking-wide text-sky-600/90 dark:text-sky-400/80">
          Finance invoice id / number
        </p>
      ) : null}
      {id || number ? (
        <div className={`font-mono tabular-nums text-content-muted ${compact ? 'text-[10px] leading-snug' : 'text-[11px] leading-snug mt-0.5'}`}>
          {id ? <p className="truncate"><span className="text-content-subtle">ID</span> {id}</p> : null}
          {number ? <p className="truncate"><span className="text-content-subtle">No.</span> {number}</p> : null}
        </div>
      ) : (
        <p className="text-[10px] text-content-subtle italic mt-0.5">—</p>
      )}
    </div>
  );
}

export function KpiCard({ label, value, subtitle, color = 'text-content' }) {
  const title = [value, subtitle].filter(Boolean).join(' · ');
  return (
    <div className="bg-surface-850 border border-default rounded-xl p-3 min-w-0 flex flex-col justify-between">
      <p className="text-[10px] font-bold tracking-wider uppercase text-content-subtle truncate">{label}</p>
      <p
        className={`mt-1.5 text-lg sm:text-xl font-bold tracking-tight tabular-nums truncate ${color}`}
        title={typeof title === 'string' ? title : undefined}
      >
        {value}
      </p>
      {subtitle ? (
        <p className="text-[10px] font-mono text-content-subtle mt-0.5 truncate" title={subtitle}>
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function TabButton({ label, active, onClick, icon }) {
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
      {icon ? <Icon name={icon} className="w-3.5 h-3.5 shrink-0" /> : null}
      {label}
    </button>
  );
}

/**
 * Read-only invoice detail for Sales Portal.
 * Create/send happens from completed Orders → FinCore; Finance approves and collects.
 */
export default function InvoiceDetailModals({ vm, onClose }) {
  if (!vm || !vm.detail_id) return null;

  const actions = vm.detail?.actions || {};
  const invoice = vm.detail?.invoice;

  const loadError = vm.detail_error_obj?.response?.data?.ERROR_DESCRIPTION
    || vm.detail_error_obj?.message
    || null;

  return createPortal(
    <>
      {vm.detail_id && (
        <Modal title={invoice?.invoice_number || 'Invoice'} onClose={onClose} size="4xl">
          {vm.detail_loading || (!invoice && !vm.detail_error) ? (
            <div className="h-40 skeleton rounded-xl" />
          ) : vm.detail_error || !invoice ? (
            <p className="text-sm text-red-600 dark:text-red-400">{loadError || 'Unable to load this invoice.'}</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-content font-mono">{invoice.invoice_number}</h3>
                    <StatusBadge status={invoice.status} />
                  </div>
                  <p className="text-xs text-content-muted mt-1">
                    {invoice.partner_name}
                    {invoice.order_number ? ` · Order ${invoice.order_number}` : ''}
                  </p>
                  {invoice.finance_invoice_id || invoice.finance_invoice_number || invoice.fincore_invoice_id ? (
                    <FinanceInvoiceMeta
                      className="mt-1"
                      financeInvoiceId={invoice.finance_invoice_id}
                      financeInvoiceNumber={invoice.finance_invoice_number}
                      fincoreInvoiceId={invoice.fincore_invoice_id}
                    />
                  ) : (
                    <p className="text-[11px] text-content-subtle mt-0.5 font-mono">
                      {invoice.fincore_sync_error
                        ? `Finance sync: ${invoice.fincore_sync_error}`
                        : 'Awaiting Finance sync'}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {actions.download_pdf ? (
                    <button
                      type="button"
                      className="btn-secondary text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5"
                      onClick={() => vm.downloadPdf(invoice._id)}
                      title="Download invoice"
                    >
                      <Icon name="download" className="w-3.5 h-3.5" />
                      Download
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <KpiCard label="Total" value={formatCompactPkr(invoice.grand_total_pkr)} subtitle={money(invoice.grand_total_pkr)} />
                <KpiCard label="Paid (Finance)" value={formatCompactPkr(invoice.amount_paid_pkr)} subtitle={money(invoice.amount_paid_pkr)} color="text-emerald-700 dark:text-emerald-400" />
                <KpiCard label="Outstanding" value={formatCompactPkr(invoice.outstanding_amount_pkr)} subtitle={money(invoice.outstanding_amount_pkr)} color="text-orange-700 dark:text-orange-400" />
              </div>

              <div className="flex flex-wrap gap-2 border-b border-default pb-2">
                {[
                  { key: 'details', label: 'Details', icon: 'fileText' },
                  { key: 'payments', label: 'Payments', icon: 'creditCard' },
                  { key: 'audit', label: 'Audit', icon: 'note' },
                ].map((tab) => (
                  <TabButton
                    key={tab.key}
                    label={tab.label}
                    icon={tab.icon}
                    active={vm.detail_tab === tab.key}
                    onClick={() => vm.setDetailTab(tab.key)}
                  />
                ))}
              </div>

              {vm.detail_tab === 'details' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-default bg-surface-850/80 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle mb-1">Seller</p>
                      <p className="text-sm font-semibold text-content">{invoice.seller_snapshot?.company_name || 'ChargeX'}</p>
                      <p className="text-content-muted mt-0.5">{invoice.seller_snapshot?.address} {invoice.seller_snapshot?.city}</p>
                    </div>
                    <div className="rounded-xl border border-default bg-surface-850/80 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle mb-1">Bill to</p>
                      <p className="text-sm font-semibold text-content">{invoice.buyer_snapshot?.customer_name || invoice.partner_name}</p>
                      <p className="text-content-muted mt-0.5">
                        {invoice.partner_type || invoice.buyer_snapshot?.customer_type || invoice.customer_type || 'Partner'}
                        {(invoice.buyer_snapshot?.oneid || invoice.buyer_snapshot?.portal_user_id)
                          ? ` · OneID ${invoice.buyer_snapshot?.oneid || invoice.buyer_snapshot?.portal_user_id}`
                          : ''}
                      </p>
                      <p className="text-content-muted">
                        {invoice.buyer_snapshot?.email || invoice.partner_email}
                        {' · '}
                        {invoice.buyer_snapshot?.phone || invoice.partner_phone}
                      </p>
                      {(invoice.buyer_snapshot?.city || invoice.buyer_snapshot?.billing_address) && (
                        <p className="text-content-subtle mt-1">
                          {[invoice.buyer_snapshot?.billing_address, invoice.buyer_snapshot?.city, invoice.buyer_snapshot?.country].filter(Boolean).join(', ')}
                        </p>
                      )}
                      {vm.detail.customer?.has_portal_login
                        ? <p className="text-emerald-700 dark:text-emerald-400 mt-1">Portal login exists</p>
                        : <p className="text-content-subtle mt-1">No portal login</p>}
                    </div>
                  </div>
                  <p className="text-[11px] text-content-subtle font-mono">
                    Invoice date {invoice.invoice_date ? new Date(invoice.invoice_date).toLocaleDateString() : '—'}
                    {' · '}Due {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : '—'}
                    {' · '}Terms {invoice.payment_terms}
                    {invoice.order_number ? ` · Order ${invoice.order_number}` : ''}
                  </p>
                  {(invoice.finance_invoice_id || invoice.finance_invoice_number || invoice.fincore_invoice_id) ? (
                    <FinanceInvoiceMeta
                      financeInvoiceId={invoice.finance_invoice_id}
                      financeInvoiceNumber={invoice.finance_invoice_number}
                      fincoreInvoiceId={invoice.fincore_invoice_id}
                    />
                  ) : null}
                  {invoice.fincore_sync_error && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">FinCore sync: {invoice.fincore_sync_error}</p>
                  )}
                  <div className="rounded-xl border border-default overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-default bg-surface-800/60 text-[10px] font-bold tracking-wider uppercase text-content-subtle">
                          <th className="text-left px-3 py-2.5">Description</th>
                          <th className="text-left px-3 py-2.5">SKU</th>
                          <th className="text-left px-3 py-2.5">Serials</th>
                          <th className="px-3 py-2.5">Qty</th>
                          <th className="px-3 py-2.5">Price</th>
                          <th className="px-3 py-2.5">Disc</th>
                          <th className="px-3 py-2.5">Tax</th>
                          <th className="text-right px-3 py-2.5">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-default/70">
                        {(invoice.lines || []).map((line, i) => {
                          const serials = line.serial_numbers || [];
                          return (
                            <tr key={i} className="text-content-muted align-top hover:bg-brand-500/5">
                              <td className="px-3 py-2.5 text-content">
                                <div>{line.product_name || line.description}</div>
                                {line.site_name && (
                                  <div className="text-[10px] text-content-subtle mt-0.5">{line.site_name}</div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono">{line.sku || line.sku_code || '—'}</td>
                              <td className="px-3 py-2.5 text-[11px] font-mono text-red-600 dark:text-red-400 max-w-[14rem]">
                                {serials.length
                                  ? serials.map((s) => (
                                    <div key={s} className="truncate" title={s}>{s}</div>
                                  ))
                                  : '—'}
                              </td>
                              <td className="px-3 py-2.5 text-center tabular-nums">{line.quantity}</td>
                              <td className="px-3 py-2.5 tabular-nums">{money(line.unit_price ?? line.unit_price_pkr)}</td>
                              <td className="px-3 py-2.5 tabular-nums">{money(line.discount)}</td>
                              <td className="px-3 py-2.5 tabular-nums">{money(line.tax_amount)}</td>
                              <td className="px-3 py-2.5 text-right font-semibold text-content tabular-nums">{money(line.line_total ?? line.line_total_pkr)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {(invoice.sold_serials || []).length > 0 && (
                    <div className="rounded-xl border border-default bg-surface-850/80 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle mb-2">
                        Sold battery serials ({invoice.sold_serials.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {invoice.sold_serials.map((serial) => (
                          <span
                            key={serial}
                            className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-mono bg-surface-850 border border-default text-red-600 dark:text-red-400"
                          >
                            {serial}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {invoice.notes && <p className="text-xs text-content-muted whitespace-pre-wrap">Notes: {invoice.notes}</p>}
                  <p className="text-[11px] text-content-subtle leading-relaxed">
                    Approval and payments are handled in Finance. This view is read-only.
                  </p>
                </div>
              )}

              {vm.detail_tab === 'payments' && (
                <div className="rounded-xl border border-default overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-default bg-surface-800/60 text-[10px] font-bold tracking-wider uppercase text-content-subtle">
                        <th className="text-left px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Number</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Method</th>
                        <th className="px-3 py-2.5">Reference</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-default/70">
                      {(vm.detail.payments || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center">
                            <EmptyState
                              icon="creditCard"
                              title="No payments yet"
                              description="Payments posted in Finance appear here automatically."
                            />
                          </td>
                        </tr>
                      ) : vm.detail.payments.map((p) => (
                        <tr key={p._id} className="text-content-muted hover:bg-brand-500/5">
                          <td className="px-3 py-2.5">{p.payment_date ? new Date(p.payment_date).toLocaleDateString() : '—'}</td>
                          <td className="px-3 py-2.5 font-mono text-red-600 dark:text-red-400">{p.payment_number}</td>
                          <td className="px-3 py-2.5 tabular-nums text-content">{money(p.amount_pkr)}</td>
                          <td className="px-3 py-2.5">{p.payment_method}</td>
                          <td className="px-3 py-2.5">{p.transaction_reference || '—'}</td>
                          <td className="px-3 py-2.5"><StatusBadge status={p.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {vm.detail_tab === 'audit' && (
                <div className="space-y-2">
                  {(vm.detail.audit || []).length === 0 ? (
                    <EmptyState
                      icon="note"
                      title="No audit entries yet"
                      description="Invoice changes and payment events will appear here."
                    />
                  ) : vm.detail.audit.map((log) => (
                    <div key={log._id} className="border border-default rounded-xl bg-surface-850/80 px-3 py-2.5 text-xs">
                      <p className="text-content font-medium">{log.action}</p>
                      <p className="text-content-subtle mt-0.5">
                        {log.actor_name || log.actor_oneid || 'System'}
                        {' · '}
                        {log.created_at ? new Date(log.created_at).toLocaleString() : ''}
                      </p>
                      {(log.changes || []).map((c, i) => (
                        <p key={i} className="text-content-muted mt-0.5">
                          {c.field}: {String(c.old_value ?? '—')} → {String(c.new_value ?? '—')}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
    </>,
    document.body,
  );
}
