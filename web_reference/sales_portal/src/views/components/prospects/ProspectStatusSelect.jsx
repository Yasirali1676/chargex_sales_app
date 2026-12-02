import React, { useMemo, useState } from 'react';
import Modal from '../Modal';
import DarkSelect from '../DarkSelect';
import {
  FormField,
  FormTextarea,
  FormActions,
} from '../forms';
import ProspectStatusBadge, { prospectStatusLabel } from './ProspectStatusBadge';

/**
 * Mirrors backend global_config/prospect_config.js VALID_TRANSITIONS.
 * Funnel advances one step at a time (no forward skips).
 */
const PIPELINE_STATUSES = [
  'NEW',
  'CONTACTED',
  'MEETING_SCHEDULED',
  'MEETING_COMPLETED',
  'INTERESTED',
  'NEGOTIATION',
  'QUALIFIED',
];
const SIDE_OUTCOMES = ['ON_HOLD', 'NOT_INTERESTED', 'LOST'];

function next_and_sides(from) {
  const idx = PIPELINE_STATUSES.indexOf(from);
  if (idx < 0) return [...SIDE_OUTCOMES];
  const next = [];
  if (idx < PIPELINE_STATUSES.length - 1) next.push(PIPELINE_STATUSES[idx + 1]);
  return [...next, ...SIDE_OUTCOMES];
}

export const VALID_TRANSITIONS = {
  NEW:               next_and_sides('NEW'),
  CONTACTED:         next_and_sides('CONTACTED'),
  MEETING_SCHEDULED: next_and_sides('MEETING_SCHEDULED'),
  MEETING_COMPLETED: next_and_sides('MEETING_COMPLETED'),
  INTERESTED:        next_and_sides('INTERESTED'),
  NEGOTIATION:       next_and_sides('NEGOTIATION'),
  QUALIFIED:         ['ON_HOLD', 'LOST'],
  ON_HOLD:           [
    'CONTACTED',
    'MEETING_SCHEDULED',
    'MEETING_COMPLETED',
    'INTERESTED',
    'NEGOTIATION',
    'QUALIFIED',
    'NOT_INTERESTED',
    'LOST',
  ],
  NOT_INTERESTED:    [],
  LOST:              [],
};

export function getAllowedTransitions(current_status) {
  const key = String(current_status || '').toUpperCase();
  const next = VALID_TRANSITIONS[key];
  if (!Array.isArray(next)) return [];
  return next.filter((s) => s && s !== key);
}

export function friendlyStatusTransitionMessage(err, fromStatus, toStatus) {
  const apiMessage = err?.response?.data?.ERROR_DESCRIPTION || err?.message || '';
  const code = String(err?.response?.data?.ERROR_CODE || '');
  const isTransitionError = code === 'VTAPP-PP-PRSP013'
    || /cannot transition prospect|can.?t skip|isn.?t allowed/i.test(apiMessage);

  if (isTransitionError) {
    // Prefer API copy when backend already sent a friendly sentence.
    if (apiMessage && !/^Cannot transition prospect status/i.test(apiMessage)) {
      return apiMessage;
    }
    const from = prospectStatusLabel(fromStatus);
    const to = prospectStatusLabel(toStatus);
    const nextPipeline = getAllowedTransitions(fromStatus)
      .find((s) => PIPELINE_STATUSES.includes(s));
    if (nextPipeline && toStatus) {
      return `You can’t skip steps. Move from ${from} to ${prospectStatusLabel(nextPipeline)} first, then continue to ${to}.`;
    }
    if (nextPipeline) {
      return `You can’t skip steps. Next status from ${from} is ${prospectStatusLabel(nextPipeline)}.`;
    }
    return `That status change isn’t allowed from ${from}.`;
  }

  return apiMessage || 'Failed to update lead status.';
}

/**
 * Status transition control for Prospect detail.
 * Options limited to VALID_TRANSITIONS[current]; themed searchable select.
 * API failures are reported via onError (toast) — no inline form banner.
 */
export default function ProspectStatusSelect({
  currentStatus,
  onSubmit,
  onError,
  isSubmitting = false,
  disabled = false,
}) {
  const current = String(currentStatus || '').toUpperCase();
  const options = useMemo(() => getAllowedTransitions(current), [current]);
  const select_options = useMemo(
    () => options.map((status) => ({
      value: status,
      label: prospectStatusLabel(status),
    })),
    [options],
  );

  const [next_status, setNextStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [confirm_open, setConfirmOpen] = useState(false);

  function report_error(title, message) {
    if (typeof onError === 'function') {
      onError({ title, message, variant: 'error' });
    }
  }

  function reset_local() {
    setNextStatus('');
    setNotes('');
    setConfirmOpen(false);
  }

  function open_confirm(e) {
    e.preventDefault();
    if (isSubmitting || disabled) return;
    if (!next_status || !options.includes(next_status)) {
      report_error('Select a status', 'Choose the next status before continuing.');
      return;
    }
    setConfirmOpen(true);
  }

  async function apply_transition() {
    if (isSubmitting || disabled) return;
    if (!next_status || !options.includes(next_status)) return;

    const payload = { status: next_status };
    const trimmed_notes = String(notes || '').trim();
    if (trimmed_notes) payload.notes = trimmed_notes;

    try {
      await onSubmit(payload);
      reset_local();
    } catch (err) {
      setConfirmOpen(false);
      const code = String(err?.response?.data?.ERROR_CODE || '');
      // Conflict / not-found are already toasted by the page handler.
      if (code === 'VTAPP-PP-PRSP014' || code === 'VTAPP-PP-PRSP001') return;
      report_error(
        'Status not updated',
        friendlyStatusTransitionMessage(err, current, next_status),
      );
    }
  }

  if (options.length === 0) {
    return (
      <div className="rounded-xl border border-default bg-surface-750/70 p-4 space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
          Status
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <ProspectStatusBadge status={current} />
          <span className="text-xs text-content-muted">
            No further transitions are available from this status.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-default bg-surface-750/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
          Change Status
        </h3>
        <ProspectStatusBadge status={current} />
      </div>

      <form onSubmit={open_confirm} className="space-y-3" noValidate>
        <FormField label="Next status" required>
          <DarkSelect
            options={select_options}
            value={next_status || null}
            onChange={(value) => setNextStatus(value || '')}
            placeholder="Select next status…"
            isClearable
            isSearchable
            isDisabled={isSubmitting || disabled}
          />
        </FormField>

        <FormTextarea
          label="Notes"
          rows={2}
          maxLength={2000}
          disabled={isSubmitting || disabled}
          placeholder="Note for this status change"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <FormActions
          onCancel={null}
          submitLabel="Review change"
          submittingLabel="Updating"
          isSubmitting={isSubmitting}
          disabled={disabled || !next_status}
          values={{ next_status }}
          requiredFields={['next_status']}
        />
      </form>

      {confirm_open && (
        <Modal
          title="Confirm status change"
          onClose={() => {
            if (!isSubmitting) setConfirmOpen(false);
          }}
          size="sm"
          stacked
        >
          <div className="space-y-4">
            <p className="text-sm text-content-muted">
              Apply this status transition?
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ProspectStatusBadge status={current} />
              <span className="text-content-subtle text-xs" aria-hidden="true">→</span>
              <ProspectStatusBadge status={next_status} />
            </div>
            {String(notes || '').trim() ? (
              <p className="text-xs text-content-subtle leading-relaxed whitespace-pre-wrap rounded-lg border border-default bg-surface-800/50 px-3 py-2">
                {String(notes).trim()}
              </p>
            ) : null}
            <FormActions
              onCancel={() => {
                if (!isSubmitting) setConfirmOpen(false);
              }}
              cancelLabel="Back"
              submitLabel="Confirm"
              submittingLabel="Updating"
              isSubmitting={isSubmitting}
              submitType="button"
              onSubmitClick={apply_transition}
              values={{ next_status }}
              requiredFields={['next_status']}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
