import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import SideDrawer from './SideDrawer';
import Icon from './Icon';
import { FormInput, FormSelect, FormTextarea, FormActions, FormError } from './forms';
import { updateRetailer } from '../../models/retailerModel';
import {
  PAYMENT_TERMS_FALLBACK,
  PAYMENT_TERMS_FIELD_HELPER,
  PAYMENT_TERMS_FIELD_LABEL,
  formatPaymentTermsLabel,
  toPaymentTermsSelectOptions,
} from '../../lib/paymentTermsOptions';

const PAYMENT_OPTIONS = toPaymentTermsSelectOptions(PAYMENT_TERMS_FALLBACK);

const APPOINTMENT_OPTIONS = [
  { value: 'NON_EXCLUSIVE', label: 'Non-exclusive (default)' },
  { value: 'EXCLUSIVE', label: 'Exclusive territory / products' },
  { value: 'CO_EXCLUSIVE', label: 'Co-exclusive' },
];

const PERIOD_OPTIONS = [
  { value: '', label: 'No minimum' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'ANNUAL', label: 'Annual' },
];

const STATUS_TONE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/40',
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/40',
  CHANGED: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/40',
};

function format_date(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
}

function label_of(options, value) {
  const hit = options.find((o) => o.value === value);
  return hit?.label || value || '—';
}

function empty_form(partner) {
  const terms = partner?.contractual_terms || {};
  return {
    version: terms.version || 'v1',
    payment_terms: terms.payment_terms || partner?.payment_terms || '',
    channel_appointment: terms.channel_appointment || 'NON_EXCLUSIVE',
    territory_scope: terms.territory_scope || '',
    trade_discount_pct: terms.trade_discount_pct ?? '',
    pricing_notes: terms.pricing_notes || '',
    min_purchase_pkr: terms.min_purchase_pkr ?? '',
    min_purchase_period: terms.min_purchase_period || '',
    returns_policy: terms.returns_policy || '',
    delivery_sla: terms.delivery_sla || '',
    overdue_policy: terms.overdue_policy || '',
    notes: terms.notes || '',
    // Always draft unless an admin explicitly checks Approve (permission-gated).
    approved: false,
  };
}

/**
 * Contractual / commercial terms drawer for channel partners.
 * Sales may save PENDING drafts; approve requires canApprove
 * (SP_CONTRACTUAL_TERMS_APPROVE / ADMIN_PARTNER_TERMS / ADMIN_PARTNER_UPDATE).
 */
export default function PartnerContractualTermsDrawer({
  partner,
  partnerId,
  canEdit,
  canApprove = false,
  onClose,
}) {
  const qc = useQueryClient();
  const name = partner?.company_name || partner?.full_name || 'Partner';
  const terms = partner?.contractual_terms || {};
  const history = Array.isArray(partner?.contractual_terms_history)
    ? [...partner.contractual_terms_history].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
    : [];

  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState(() => empty_form(partner));
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    setForm(empty_form(partner));
    setFormError(null);
  }, [partner]);

  const status = String(terms.status || 'PENDING').toUpperCase();
  const statusTone = STATUS_TONE[status] || STATUS_TONE.PENDING;

  const summaryRows = useMemo(() => ([
    {
      label: PAYMENT_TERMS_FIELD_LABEL,
      value: formatPaymentTermsLabel(terms.payment_terms || partner?.payment_terms),
    },
    { label: 'Appointment', value: label_of(APPOINTMENT_OPTIONS, terms.channel_appointment || 'NON_EXCLUSIVE') },
    { label: 'Territory', value: terms.territory_scope || '—' },
    {
      label: 'Trade discount',
      value: terms.trade_discount_pct != null && terms.trade_discount_pct !== ''
        ? `${terms.trade_discount_pct}%`
        : '—',
    },
    {
      label: 'Min. purchase',
      value: terms.min_purchase_pkr != null
        ? `PKR ${Number(terms.min_purchase_pkr).toLocaleString('en-PK')}${terms.min_purchase_period ? ` / ${String(terms.min_purchase_period).toLowerCase()}` : ''}`
        : '—',
    },
    { label: 'Returns', value: terms.returns_policy || '—' },
    { label: 'Delivery SLA', value: terms.delivery_sla || '—' },
    { label: 'Overdue / hold', value: terms.overdue_policy || '—' },
  ]), [terms, partner?.payment_terms]);

  const saveMut = useMutation({
    mutationFn: (payload) => updateRetailer(partnerId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'partners', 'detail', partnerId] });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      setShowEdit(false);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to save contractual terms.');
    },
  });

  function openEdit() {
    setFormError(null);
    setForm(empty_form(partner));
    setShowEdit(true);
  }

  function submit(e) {
    e.preventDefault();
    setFormError(null);
    const discount = form.trade_discount_pct === '' ? null : Number(form.trade_discount_pct);
    if (discount != null && (!Number.isFinite(discount) || discount < 0 || discount > 100)) {
      setFormError('Trade discount must be between 0 and 100.');
      return;
    }
    const minPurchase = form.min_purchase_pkr === '' ? null : Number(form.min_purchase_pkr);
    if (minPurchase != null && (!Number.isFinite(minPurchase) || minPurchase < 0)) {
      setFormError('Minimum purchase must be 0 or greater.');
      return;
    }

    const approve_now = canApprove && form.approved === true;
    saveMut.mutate({
      contractual_terms_approved: approve_now,
      contractual_terms_version: String(form.version || 'v1').trim() || 'v1',
      contractual_terms_notes: String(form.notes || '').trim() || undefined,
      payment_terms: form.payment_terms || null,
      contractual_terms: {
        status: approve_now ? 'APPROVED' : 'PENDING',
        version: String(form.version || 'v1').trim() || 'v1',
        notes: String(form.notes || '').trim() || null,
        payment_terms: form.payment_terms || null,
        channel_appointment: form.channel_appointment || 'NON_EXCLUSIVE',
        territory_scope: String(form.territory_scope || '').trim() || null,
        trade_discount_pct: discount,
        pricing_notes: String(form.pricing_notes || '').trim() || null,
        min_purchase_pkr: minPurchase,
        min_purchase_period: form.min_purchase_period || null,
        returns_policy: String(form.returns_policy || '').trim() || null,
        delivery_sla: String(form.delivery_sla || '').trim() || null,
        overdue_policy: String(form.overdue_policy || '').trim() || null,
      },
    });
  }

  return (
    <SideDrawer
      title="Contractual terms"
      subtitle={name}
      width="lg"
      onClose={() => {
        if (saveMut.isPending) return;
        onClose();
      }}
      headerExtra={canEdit && !showEdit ? (
        <button
          type="button"
          className="btn-secondary text-xs min-h-[32px] px-2.5"
          onClick={openEdit}
        >
          Edit terms
        </button>
      ) : null}
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-default bg-surface-900/50 px-3 py-3 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusTone}`}>
              {status === 'PENDING' ? 'Not approved' : status === 'CHANGED' ? 'Approved (updated)' : 'Approved'}
            </span>
            <span className="text-[11px] text-content-muted font-mono">
              Version {terms.version || 'v1'}
            </span>
          </div>
          {status === 'PENDING' ? (
            <p className="text-[11px] text-content-subtle">
              {canApprove
                ? 'Terms are pending. Open Edit terms and use Approve & save when ready.'
                : 'Terms are pending admin approval. You can edit and save as draft; an admin must approve.'}
            </p>
          ) : (
            <p className="text-[11px] text-content-subtle">
              Approved by {terms.approved_by_name || (terms.approved_by_oneid ? `OneID ${terms.approved_by_oneid}` : 'an admin')}
              {terms.approved_at ? ` · ${format_date(terms.approved_at)}` : ''}
            </p>
          )}
        </div>

        {!showEdit && (
          <div className="space-y-2">
            {summaryRows.map((row) => (
              <div key={row.label} className="flex gap-3 text-xs border-b border-default/60 pb-2 last:border-0">
                <span className="w-28 shrink-0 text-content-subtle">{row.label}</span>
                <span className="text-content whitespace-pre-wrap break-words">{row.value}</span>
              </div>
            ))}
            {terms.pricing_notes ? (
              <div className="flex gap-3 text-xs">
                <span className="w-28 shrink-0 text-content-subtle">Pricing notes</span>
                <span className="text-content whitespace-pre-wrap break-words">{terms.pricing_notes}</span>
              </div>
            ) : null}
            {terms.notes ? (
              <div className="flex gap-3 text-xs">
                <span className="w-28 shrink-0 text-content-subtle">Notes</span>
                <span className="text-content whitespace-pre-wrap break-words">{terms.notes}</span>
              </div>
            ) : null}
          </div>
        )}

        {showEdit && canEdit && (
          <form className="space-y-3 rounded-xl border border-default bg-surface-900/40 p-3" onSubmit={submit}>
            <p className="text-xs font-semibold text-content">Update contractual terms</p>
            {formError && <FormError message={formError} />}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Agreement version"
                value={form.version}
                onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                placeholder="v1"
              />
              <FormSelect
                label={PAYMENT_TERMS_FIELD_LABEL}
                value={form.payment_terms}
                onChange={(e) => setForm((f) => ({ ...f, payment_terms: e.target.value }))}
                placeholder="Choose when they settle invoices…"
                helperText={PAYMENT_TERMS_FIELD_HELPER}
              >
                {PAYMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </FormSelect>
              <FormSelect
                label="Channel appointment"
                value={form.channel_appointment}
                onChange={(e) => setForm((f) => ({ ...f, channel_appointment: e.target.value }))}
                helperText="Exclusive only when territory / products are locked to this partner."
              >
                {APPOINTMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </FormSelect>
              <FormInput
                label="Trade discount %"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.trade_discount_pct}
                onChange={(e) => setForm((f) => ({ ...f, trade_discount_pct: e.target.value }))}
              />
            </div>

            <FormInput
              label="Territory scope"
              value={form.territory_scope}
              onChange={(e) => setForm((f) => ({ ...f, territory_scope: e.target.value }))}
              placeholder="e.g. Lahore city — non-exclusive batteries"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Min. purchase (PKR)"
                type="number"
                min="0"
                step="1"
                value={form.min_purchase_pkr}
                onChange={(e) => setForm((f) => ({ ...f, min_purchase_pkr: e.target.value }))}
              />
              <FormSelect
                label="Min. purchase period"
                value={form.min_purchase_period}
                onChange={(e) => setForm((f) => ({ ...f, min_purchase_period: e.target.value }))}
              >
                {PERIOD_OPTIONS.map((o) => (
                  <option key={o.value || 'none'} value={o.value}>{o.label}</option>
                ))}
              </FormSelect>
            </div>

            <FormTextarea
              label="Pricing notes"
              rows={2}
              value={form.pricing_notes}
              onChange={(e) => setForm((f) => ({ ...f, pricing_notes: e.target.value }))}
              placeholder="Price list version, MAP / floor protection, promo rules"
            />
            <FormTextarea
              label="Returns / warranty"
              rows={2}
              value={form.returns_policy}
              onChange={(e) => setForm((f) => ({ ...f, returns_policy: e.target.value }))}
              placeholder="e.g. DOA 7 days; sealed returns only with RMA"
            />
            <FormTextarea
              label="Delivery / fill-rate SLA"
              rows={2}
              value={form.delivery_sla}
              onChange={(e) => setForm((f) => ({ ...f, delivery_sla: e.target.value }))}
              placeholder="e.g. Ship within 48h for in-stock SKUs; 95% fill rate"
            />
            <FormTextarea
              label="Overdue / credit-hold policy"
              rows={2}
              value={form.overdue_policy}
              onChange={(e) => setForm((f) => ({ ...f, overdue_policy: e.target.value }))}
              placeholder="e.g. Hold new orders after 15 days overdue"
            />
            <FormTextarea
              label="Approval notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Internal note for this approval / change"
            />

            {canApprove ? (
              <label className="flex items-start gap-2 text-xs text-content-muted">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={form.approved === true}
                  onChange={(e) => setForm((f) => ({ ...f, approved: e.target.checked }))}
                />
                Approve these terms (records you as approver). Uncheck to save as pending draft only.
              </label>
            ) : (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                Save keeps terms in <span className="font-semibold">Pending</span>. Only an admin with
                contractual-terms approve permission can approve.
              </p>
            )}

            <FormActions
              compact
              submitLabel={canApprove && form.approved ? 'Approve & save' : 'Save as pending'}
              submittingLabel="Saving"
              isSubmitting={saveMut.isPending}
              onCancel={() => {
                if (saveMut.isPending) return;
                setShowEdit(false);
                setFormError(null);
              }}
              cancelLabel="Cancel"
              values={form}
              requiredFields={[]}
            />
          </form>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-content-subtle">
              Terms history
            </h3>
            <span className="text-[11px] text-content-muted font-mono">
              {history.length} event{history.length === 1 ? '' : 's'}
            </span>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-default px-4 py-6 text-center">
              <p className="text-sm text-content-muted">No approvals yet</p>
              <p className="text-xs text-content-subtle mt-1">
                Approvals and changes will appear here from the start.
              </p>
            </div>
          ) : (
            <ol className="relative space-y-0 border-l border-default ml-2 pl-4">
              {history.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="relative pb-5 last:pb-0">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-surface-700 border border-default" />
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                      entry.action === 'APPROVED'
                        ? STATUS_TONE.APPROVED
                        : entry.action === 'PENDING'
                          ? STATUS_TONE.PENDING
                          : STATUS_TONE.CHANGED
                    }`}>
                      <Icon
                        name={entry.action === 'APPROVED' ? 'check' : entry.action === 'PENDING' ? 'clock' : 'edit'}
                        className="w-3 h-3"
                      />
                      {entry.action === 'APPROVED'
                        ? 'Approved'
                        : entry.action === 'PENDING'
                          ? 'Pending'
                          : 'Changed'}
                    </span>
                    <span className="text-[11px] text-content-subtle">{format_date(entry.at)}</span>
                  </div>
                  <p className="text-[11px] text-content-muted">
                    {[entry.by_name || (entry.by_oneid ? `OneID ${entry.by_oneid}` : null), entry.to?.version]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {entry.notes ? (
                    <p className="text-[11px] text-content-subtle mt-1 italic">“{entry.notes}”</p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </SideDrawer>
  );
}
