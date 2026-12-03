import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import SideDrawer from './SideDrawer';
import Icon from './Icon';
import { FormInput, FormTextarea, FormActions, FormError } from './forms';
import { formatPkrAmount } from '../../lib/formValidation';
import {
  fetchPartnerCreditSummary,
  recordPartnerCreditUsage,
  updateRetailer,
} from '../../models/retailerModel';
import { creditStatusTone, resolvePartnerCredit } from '../../lib/partnerCredit';
import { formatPaymentTermsLabel } from '../../lib/paymentTermsOptions';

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

function format_pkr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const formatted = formatPkrAmount(amount);
  return formatted ? `PKR ${formatted}` : 'PKR 0';
}

function signed_delta(delta) {
  const n = Number(delta);
  if (!Number.isFinite(n) || n === 0) return null;
  const abs = format_pkr(Math.abs(n));
  return n > 0 ? `+${abs}` : `−${abs}`;
}

const KIND_META = {
  LIMIT_GRANTED: {
    label: 'Granted',
    tone: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/40',
    icon: 'plus',
  },
  LIMIT_UPDATED: {
    label: 'Updated',
    tone: 'bg-sky-950/50 text-sky-300 border-sky-800/40',
    icon: 'edit',
  },
  MANUAL_USAGE: {
    label: 'Usage cut',
    tone: 'bg-amber-950/50 text-amber-300 border-amber-800/40',
    icon: 'minus',
  },
  CREDIT_RELEASED: {
    label: 'Restored',
    tone: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/40',
    icon: 'plus',
  },
  CREDIT_USED: {
    label: 'Invoiced',
    tone: 'bg-amber-950/50 text-amber-300 border-amber-800/40',
    icon: 'package',
  },
  CREDIT_REPAID: {
    label: 'Repaid',
    tone: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/40',
    icon: 'check',
  },
  ORDER_EXPOSURE: {
    label: 'Open order',
    tone: 'bg-violet-950/50 text-violet-300 border-violet-800/40',
    icon: 'truck',
  },
};

function event_headline(event) {
  if (event.kind === 'LIMIT_GRANTED' || event.kind === 'LIMIT_UPDATED') {
    const from = format_pkr(event.previous_limit_pkr);
    const to = format_pkr(event.new_limit_pkr);
    return `${from} → ${to}`;
  }
  if (event.kind === 'MANUAL_USAGE' || event.kind === 'CREDIT_RELEASED') {
    const from = format_pkr(event.previous_used_pkr);
    const to = format_pkr(event.new_used_pkr);
    return `Manual used ${from} → ${to}`;
  }
  return format_pkr(event.amount_pkr);
}

function event_detail(event) {
  const bits = [];
  if (event.actor_label) bits.push(event.actor_label);
  if (event.reference) bits.push(event.reference);
  if (event.status) bits.push(String(event.status).replace(/_/g, ' '));
  if (event.kind === 'CREDIT_USED' && event.outstanding_pkr != null) {
    bits.push(`Outstanding ${format_pkr(event.outstanding_pkr)}`);
  }
  if (event.kind === 'MANUAL_USAGE' || event.kind === 'CREDIT_RELEASED') {
    bits.push(format_pkr(event.amount_pkr));
  }
  if (event.payment_method) bits.push(String(event.payment_method).replace(/_/g, ' '));
  return bits.filter(Boolean).join(' · ');
}

/**
 * Credit summary drawer: timeline from first grant → updates → usage/repayments,
 * plus limit edit and manual usage cut for roles with ADMIN_PARTNER_CREDIT
 * (Sales Person / ADMIN_PARTNER_UPDATE alone cannot approve).
 */
export default function PartnerCreditDrawer({
  partner,
  partnerId,
  canEdit,
  onClose,
}) {
  const qc = useQueryClient();
  const name = partner?.company_name || partner?.full_name || 'Partner';
  const [panel, setPanel] = useState(null); // 'limit' | 'usage' | null
  const [creditForm, setCreditForm] = useState({
    credit_limit_pkr: Number(partner?.credit_limit_pkr) || 0,
    credit_limit_note: '',
  });
  const [usageForm, setUsageForm] = useState({
    amount_pkr: '',
    note: '',
    kind: 'USAGE',
  });
  const [formError, setFormError] = useState(null);

  const {
    data: summary,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['sp', 'partners', 'credit-summary', partnerId],
    queryFn: () => fetchPartnerCreditSummary(partnerId),
    enabled: Boolean(partnerId),
  });

  function invalidateCredit() {
    qc.invalidateQueries({ queryKey: ['sp', 'partners', 'detail', partnerId] });
    qc.invalidateQueries({ queryKey: ['sp', 'partners', 'credit-summary', partnerId] });
    qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
    qc.invalidateQueries({ queryKey: ['sp', 'ledger', 'balance', partnerId] });
  }

  const creditMut = useMutation({
    mutationFn: (payload) => updateRetailer(partnerId, payload),
    onSuccess: () => {
      invalidateCredit();
      setPanel(null);
      setFormError(null);
      setCreditForm((f) => ({ ...f, credit_limit_note: '' }));
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to update credit limit.');
    },
  });

  const usageMut = useMutation({
    mutationFn: (payload) => recordPartnerCreditUsage(partnerId, payload),
    onSuccess: () => {
      invalidateCredit();
      setPanel(null);
      setFormError(null);
      setUsageForm({ amount_pkr: '', note: '', kind: 'USAGE' });
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to record credit usage.');
    },
  });

  const timeline = useMemo(
    () => (Array.isArray(summary?.timeline) ? summary.timeline : []),
    [summary],
  );

  const creditMeta = resolvePartnerCredit({
    credit_status: summary?.credit_status ?? partner?.credit_status,
    credit_limit_pkr: summary?.credit_limit_pkr ?? partner?.credit_limit_pkr,
    credit_requested_pkr: summary?.credit_requested_pkr ?? partner?.credit_requested_pkr,
  });
  const limit = creditMeta.approved
    ? (Number(summary?.credit_limit_pkr ?? partner?.credit_limit_pkr) || 0)
    : 0;
  const requested = creditMeta.requested || 0;
  const used = Number(summary?.credit_used_pkr);
  const usedSafe = Number.isFinite(used) ? Math.max(0, used) : null;
  const available = Number(summary?.available_pkr);
  const availableSafe = creditMeta.approved
    ? (Number.isFinite(available)
      ? Math.max(0, available)
      : (usedSafe == null ? null : Math.max(0, limit - usedSafe)))
    : 0;
  const manualUsed = Number(summary?.credit_manual_used_pkr) || 0;
  const busy = creditMut.isPending || usageMut.isPending;
  const paymentTermsLabel = formatPaymentTermsLabel(
    partner?.payment_terms || partner?.contractual_terms?.payment_terms,
  );

  function openLimit() {
    setFormError(null);
    setUsageForm({ amount_pkr: '', note: '', kind: 'USAGE' });
    setCreditForm({
      credit_limit_pkr: creditMeta.status === 'PENDING' && requested > 0 ? requested : limit,
      credit_limit_note: '',
    });
    setPanel('limit');
  }

  function approvePending() {
    setFormError(null);
    const amount = requested > 0 ? requested : Number(creditForm.credit_limit_pkr) || 0;
    if (!(amount > 0)) {
      setFormError('Enter a credit limit greater than 0 to approve.');
      openLimit();
      return;
    }
    creditMut.mutate({
      credit_limit_pkr: amount,
      credit_limit_note: 'Approved pending credit request',
    });
  }

  function openUsage(kind = 'USAGE') {
    setFormError(null);
    setCreditForm((f) => ({ ...f, credit_limit_note: '' }));
    setUsageForm({
      amount_pkr: '',
      note: '',
      kind,
    });
    setPanel('usage');
  }

  function submitCreditLimit(e) {
    e.preventDefault();
    setFormError(null);
    const next = Number(creditForm.credit_limit_pkr);
    if (!Number.isFinite(next) || next < 0) {
      setFormError('Enter a credit limit of 0 or greater.');
      return;
    }
    const note = String(creditForm.credit_limit_note || '').trim();
    creditMut.mutate({
      credit_limit_pkr: next,
      ...(note ? { credit_limit_note: note } : {}),
    });
  }

  function submitUsage(e) {
    e.preventDefault();
    setFormError(null);
    const amount = Number(usageForm.amount_pkr);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Enter an amount greater than 0.');
      return;
    }
    const is_release = usageForm.kind === 'RELEASE';
    if (is_release) {
      if (!(manualUsed > 0)) {
        setFormError('No manual usage to reduce. Used from invoices frees when invoices are paid.');
        return;
      }
      if (amount > manualUsed + 1e-9) {
        setFormError(
          `Cannot reduce more than manual used on file (${format_pkr(manualUsed)}).`,
        );
        return;
      }
    } else {
      const room = availableSafe == null ? null : availableSafe;
      if (room != null && amount > room + 1e-9) {
        setFormError(
          room <= 0
            ? 'No available credit left to use.'
            : `Cannot exceed available credit (${format_pkr(room)}).`,
        );
        return;
      }
      if (limit > 0 && amount > limit + 1e-9) {
        setFormError(`Cannot exceed credit limit (${format_pkr(limit)}).`);
        return;
      }
    }
    const note = String(usageForm.note || '').trim();
    usageMut.mutate({
      amount_pkr: amount,
      kind: is_release ? 'RELEASE' : 'USAGE',
      ...(note ? { note } : {}),
    });
  }

  return (
    <SideDrawer
      title="Credit"
      subtitle={name}
      width="lg"
      onClose={() => {
        if (busy) return;
        onClose();
      }}
      headerExtra={canEdit && !panel ? (
        <div className="flex flex-wrap items-center gap-2">
          {creditMeta.status === 'PENDING' ? (
            <button
              type="button"
              className="btn-primary text-xs min-h-[32px] px-2.5"
              onClick={approvePending}
              disabled={busy}
            >
              Approve credit
            </button>
          ) : null}
          <button
            type="button"
            className="btn-secondary text-xs min-h-[32px] px-2.5"
            onClick={() => openUsage('USAGE')}
            disabled={!creditMeta.approved}
            title="Increase Used and decrease Available"
          >
            Record usage
          </button>
          <button
            type="button"
            className="btn-secondary text-xs min-h-[32px] px-2.5"
            onClick={() => openUsage('RELEASE')}
            disabled={!creditMeta.approved || !(manualUsed > 0)}
            title={
              manualUsed > 0
                ? 'Decrease Used and increase Available (e.g. when paid back)'
                : 'No manual usage to reduce yet'
            }
          >
            Reduce used
          </button>
          <button
            type="button"
            className="btn-secondary text-xs min-h-[32px] px-2.5"
            onClick={openLimit}
          >
            {creditMeta.status === 'PENDING' ? 'Review & approve' : 'Update limit'}
          </button>
        </div>
      ) : null}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${creditStatusTone(creditMeta.status)}`}>
            {creditMeta.label}
          </span>
          {paymentTermsLabel && paymentTermsLabel !== '—' ? (
            <span className="text-[11px] text-content-muted">
              Settlement: <span className="text-content">{paymentTermsLabel}</span>
            </span>
          ) : null}
        </div>

        {creditMeta.status === 'PENDING' ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-100 space-y-1">
            <p className="font-semibold text-amber-200">Credit not approved</p>
            <p className="text-amber-100/85 leading-relaxed">
              Sales requested {format_pkr(requested)}. This amount is not usable for partial/credit orders
              until an admin approves it. Full-payment orders are still allowed.
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-default bg-surface-900/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-content-subtle">
              {creditMeta.approved ? 'Limit' : 'Requested'}
            </p>
            <p className="mt-1 text-sm font-semibold text-content truncate">
              {format_pkr(creditMeta.approved ? limit : requested)}
            </p>
          </div>
          <div className="rounded-xl border border-default bg-surface-900/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-content-subtle">Used</p>
            <p className="mt-1 text-sm font-semibold text-amber-300 truncate">
              {!creditMeta.approved ? '—' : (usedSafe == null ? '—' : format_pkr(usedSafe))}
            </p>
          </div>
          <div className="rounded-xl border border-default bg-surface-900/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-content-subtle">Available</p>
            <p className="mt-1 text-sm font-semibold text-emerald-300 truncate">
              {!creditMeta.approved ? '—' : (availableSafe == null ? '—' : format_pkr(availableSafe))}
            </p>
          </div>
        </div>

        {(summary?.credit_approved_by_name || summary?.credit_limit_set_by_name || summary?.credit_limit_set_by_oneid) && (
          <p className="text-[11px] text-content-subtle leading-relaxed">
            {creditMeta.approved ? 'Approved / last set by' : 'Requested by'}{' '}
            <span className="text-content-muted">
              {summary.credit_approved_by_name
                || summary.credit_limit_set_by_name
                || (summary.credit_limit_set_by_oneid ? `OneID ${summary.credit_limit_set_by_oneid}` : 'an admin')}
            </span>
            {(summary.credit_approved_at || summary.credit_limit_set_at)
              ? ` · ${format_date(summary.credit_approved_at || summary.credit_limit_set_at)}`
              : ''}
            {manualUsed > 0 ? ` · Manual usage ${format_pkr(manualUsed)}` : ''}
          </p>
        )}

        {panel === 'limit' && canEdit && (
          <form className="space-y-3 rounded-xl border border-default bg-surface-900/40 p-3" onSubmit={submitCreditLimit}>
            <p className="text-xs font-semibold text-content">
              {creditMeta.status === 'PENDING' ? 'Approve credit limit' : 'Update credit limit'}
            </p>
            {formError && <FormError message={formError} />}
            <FormInput
              label="Credit limit (PKR)"
              required
              type="number"
              min="0"
              step="1"
              value={creditForm.credit_limit_pkr}
              onChange={(e) => setCreditForm((f) => ({ ...f, credit_limit_pkr: e.target.value }))}
              helperText={creditMeta.status === 'PENDING'
                ? 'Saving a limit greater than 0 approves this credit for partial orders.'
                : '0 means cash-in-advance only (no credit).'}
            />
            <FormTextarea
              label="Note"
              optional
              rows={2}
              value={creditForm.credit_limit_note}
              onChange={(e) => setCreditForm((f) => ({ ...f, credit_limit_note: e.target.value }))}
              placeholder="Optional reason for this change"
            />
            <FormActions
              compact
              submitLabel={creditMeta.status === 'PENDING' ? 'Approve credit' : 'Save credit limit'}
              submittingLabel="Saving"
              isSubmitting={creditMut.isPending}
              onCancel={() => {
                if (busy) return;
                setPanel(null);
                setFormError(null);
              }}
              cancelLabel="Cancel"
              values={creditForm}
              requiredFields={['credit_limit_pkr']}
            />
          </form>
        )}

        {panel === 'usage' && canEdit && (
          <form className="space-y-3 rounded-xl border border-default bg-surface-900/40 p-3" onSubmit={submitUsage}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-content">
                {usageForm.kind === 'RELEASE' ? 'Reduce used (free credit)' : 'Record credit usage'}
              </p>
              <button
                type="button"
                className="text-[11px] text-content-muted hover:text-content underline-offset-2 hover:underline disabled:opacity-40 disabled:no-underline"
                disabled={usageForm.kind === 'USAGE' && !(manualUsed > 0)}
                onClick={() => {
                  setFormError(null);
                  setUsageForm((f) => ({
                    ...f,
                    kind: f.kind === 'RELEASE' ? 'USAGE' : 'RELEASE',
                    amount_pkr: '',
                  }));
                }}
              >
                {usageForm.kind === 'RELEASE' ? 'Switch to record usage' : 'Switch to reduce used'}
              </button>
            </div>
            {formError && <FormError message={formError} />}
            <p className="text-[11px] text-content-subtle leading-relaxed">
              {usageForm.kind === 'RELEASE'
                ? `Decreases Used and increases Available. Max you can free now: ${format_pkr(manualUsed)}. Available never goes above Limit.`
                : `Increases Used and decreases Available. Available now: ${availableSafe == null ? '—' : format_pkr(availableSafe)}. Cannot exceed Available or Limit.`}
            </p>
            <FormInput
              label={usageForm.kind === 'RELEASE' ? 'Amount to free (PKR)' : 'Usage amount (PKR)'}
              required
              type="number"
              min="1"
              step="1"
              max={usageForm.kind === 'RELEASE' ? manualUsed : (availableSafe ?? undefined)}
              value={usageForm.amount_pkr}
              onChange={(e) => setUsageForm((f) => ({ ...f, amount_pkr: e.target.value }))}
              helperText={
                usageForm.kind === 'RELEASE'
                  ? `Example: Used ${format_pkr(manualUsed)} − this amount → Available goes up by the same amount.`
                  : 'Cannot exceed available credit or the limit.'
              }
            />
            <FormTextarea
              label="Note"
              optional
              rows={2}
              value={usageForm.note}
              onChange={(e) => setUsageForm((f) => ({ ...f, note: e.target.value }))}
              placeholder={
                usageForm.kind === 'RELEASE'
                  ? 'e.g. Partner paid back PKR …'
                  : 'Why this usage was recorded'
              }
            />
            <FormActions
              compact
              submitLabel={usageForm.kind === 'RELEASE' ? 'Reduce used' : 'Record usage'}
              submittingLabel="Saving"
              isSubmitting={usageMut.isPending}
              onCancel={() => {
                if (busy) return;
                setPanel(null);
                setFormError(null);
              }}
              cancelLabel="Cancel"
              values={usageForm}
              requiredFields={['amount_pkr']}
            />
          </form>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-content-subtle">
              Credit history
            </h3>
            <span className="text-[11px] text-content-muted font-mono">
              {timeline.length} event{timeline.length === 1 ? '' : 's'}
            </span>
          </div>

          {isLoading && (
            <p className="text-xs text-content-muted py-6 text-center">Loading credit history…</p>
          )}

          {isError && (
            <p className="text-xs text-red-300 py-4">
              {error?.response?.data?.ERROR_DESCRIPTION || error?.message || 'Failed to load credit history.'}
            </p>
          )}

          {!isLoading && !isError && timeline.length === 0 && (
            <div className="rounded-xl border border-dashed border-default px-4 py-8 text-center">
              <p className="text-sm text-content-muted">No credit activity yet</p>
              <p className="text-xs text-content-subtle mt-1">
                Grants, updates, usage cuts, invoices, and payments will appear here from the start.
              </p>
            </div>
          )}

          {!isLoading && !isError && timeline.length > 0 && (
            <ol className="relative space-y-0 border-l border-default ml-2 pl-4">
              {timeline.map((event) => {
                const meta = KIND_META[event.kind] || KIND_META.LIMIT_UPDATED;
                const delta = signed_delta(event.delta_pkr);
                const detail = event_detail(event);
                const deltaPositive = event.kind === 'LIMIT_GRANTED' || event.kind === 'LIMIT_UPDATED'
                  ? Number(event.delta_pkr) > 0
                  : event.kind === 'CREDIT_RELEASED' || event.kind === 'CREDIT_REPAID';
                return (
                  <li key={event.id} className="relative pb-5 last:pb-0">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-surface-700 border border-default" />
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${meta.tone}`}>
                        <Icon name={meta.icon} className="w-3 h-3" />
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-content-subtle">{format_date(event.at)}</span>
                    </div>
                    <p className="text-sm font-semibold text-content">{event.title}</p>
                    <p className="text-sm text-content mt-0.5">
                      {event_headline(event)}
                      {delta ? (
                        <span className={`ml-2 text-xs font-mono ${deltaPositive ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {delta}
                        </span>
                      ) : null}
                    </p>
                    {detail ? (
                      <p className="text-[11px] text-content-muted mt-1 leading-relaxed">{detail}</p>
                    ) : null}
                    {event.note ? (
                      <p className="text-[11px] text-content-subtle mt-1 italic">“{event.note}”</p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </SideDrawer>
  );
}
