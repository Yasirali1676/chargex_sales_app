import React from 'react';
import SideDrawer from '../SideDrawer';
import EmptyState from '../EmptyState';
import ProspectStatusBadge from './ProspectStatusBadge';
import ProspectStatusHistory from './ProspectStatusHistory';
import ProspectStatusPipeline from './ProspectStatusPipeline';
import ProspectStatusSelect from './ProspectStatusSelect';
import { PROSPECT_TYPE_OPTIONS } from './ProspectFilters';

const CARD_CLASS = 'rounded-xl border border-default bg-surface-750/70 p-4';
const SECTION_TITLE_CLASS = 'text-[11px] font-semibold uppercase tracking-wider text-content-subtle mb-3';

function prospect_type_label(type) {
  const key = String(type || '').toUpperCase();
  return PROSPECT_TYPE_OPTIONS.find((o) => o.value === key)?.label
    || (key ? key.replace(/_/g, ' ') : '—');
}

function display_value(value, emptyLabel = '—') {
  if (value == null) return emptyLabel;
  const text = String(value).trim();
  return text || emptyLabel;
}

function format_datetime(value) {
  if (!value) return null;
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

function format_date(value) {
  if (!value) return null;
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return null;
  }
}

function DetailRow({ label, value, mono = false, fullWidth = false }) {
  const empty = value == null || value === '';
  return (
    <div className={fullWidth ? 'col-span-2' : undefined}>
      <p className="text-[11px] uppercase tracking-wider text-content-subtle mb-0.5">{label}</p>
      <div
        className={`text-sm break-words ${
          empty
            ? 'text-content-muted italic'
            : `text-content ${mono ? 'font-mono text-xs' : ''}`
        }`}
      >
        {empty ? '—' : value}
      </div>
    </div>
  );
}

function is_not_found_error(err) {
  const status = err?.response?.status;
  const code = String(err?.response?.data?.ERROR_CODE || '');
  return status === 404 || code === 'VTAPP-PP-PRSP001';
}

function detail_error_message(err) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.message
    || 'Failed to load lead details.';
}

/**
 * Prospect detail drawer (read-only body; Edit opens separately when allowed).
 * Data comes from useProspectsViewModel detail query (setDetailId).
 */
export default function ProspectDetailDrawer({
  open = false,
  onClose,
  detail,
  isLoading = false,
  isError = false,
  error = null,
  onRetry,
  canEdit = false,
  onEdit,
  canUpdateStatus = false,
  onStatusSubmit,
  onStatusError,
  statusSubmitting = false,
  canDelete = false,
  onDelete,
}) {
  if (!open) return null;

  const not_found = isError && is_not_found_error(error);
  const subtitle = isLoading
    ? 'Loading lead…'
    : (detail?.business_name || (not_found ? 'Not found' : 'Lead details'));

  const created_at = format_datetime(detail?.created_at);
  const updated_at = format_datetime(detail?.updated_at);
  const follow_up = format_date(detail?.next_follow_up_at);
  const show_edit = Boolean(canEdit && detail && !isLoading && !isError && typeof onEdit === 'function');
  const show_status = Boolean(
    canUpdateStatus
    && detail
    && !isLoading
    && !isError
    && typeof onStatusSubmit === 'function'
  );
  const show_delete = Boolean(
    canDelete
    && detail
    && !isLoading
    && !isError
    && typeof onDelete === 'function'
  );

  return (
    <SideDrawer
      title="Lead Details"
      subtitle={subtitle}
      width="xl"
      onClose={onClose}
      headerExtra={detail ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-slate-700/40 text-slate-200 border-slate-600/40">
            {prospect_type_label(detail.prospect_type)}
          </span>
          <ProspectStatusBadge status={detail.status} />
        </div>
      ) : null}
      footer={(
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            {show_delete ? (
              <button
                type="button"
                onClick={onDelete}
                className="px-4 py-2 rounded-xl text-sm bg-red-600/15 border border-red-500/30 text-red-300 hover:bg-red-600/25 hover:text-red-200 transition-colors"
              >
                Delete
              </button>
            ) : null}
          </div>
          <div className="flex justify-end gap-2">
            {show_edit ? (
              <button
                type="button"
                onClick={onEdit}
                className="px-4 py-2 rounded-xl text-sm bg-surface-900 border border-default hover:border-brand-500/40 text-content transition-colors"
              >
                Edit
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm bg-brand-600 hover:bg-brand-500 text-white font-medium transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    >
      {isLoading ? (
        <div className="space-y-3 py-2">
          {Array(8).fill(null).map((_, i) => (
            <div
              key={i}
              className="h-10 bg-surface-750 border border-default/60 rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="py-6 space-y-4">
          <EmptyState
            icon="trendingUp"
            title={not_found ? 'Lead not found' : 'Could not load lead'}
            description={detail_error_message(error)}
          />
          {!not_found && typeof onRetry === 'function' ? (
            <div className="flex justify-center">
              <button type="button" onClick={onRetry} className="btn-primary text-sm">
                Retry
              </button>
            </div>
          ) : null}
        </div>
      ) : !detail ? (
        <div className="py-6">
          <EmptyState
            icon="trendingUp"
            title="Lead not found"
            description="This lead may have been removed or is outside your visibility."
          />
        </div>
      ) : (
        <div className="space-y-5">
          <ProspectStatusPipeline status={detail.status} />

          {show_status ? (
            <ProspectStatusSelect
              key={`${detail._id}-${detail.status}-${detail.updated_at || ''}`}
              currentStatus={detail.status}
              onSubmit={onStatusSubmit}
              onError={onStatusError}
              isSubmitting={statusSubmitting}
            />
          ) : null}

          <div className={CARD_CLASS}>
            <h3 className={SECTION_TITLE_CLASS}>What Happened</h3>
            <p className="text-[11px] text-content-muted mb-3 -mt-1">
              Full timeline of status changes for this lead.
            </p>
            <ProspectStatusHistory history={detail.status_history} />
          </div>

          <div className={CARD_CLASS}>
            <h3 className={SECTION_TITLE_CLASS}>Profile</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
              <DetailRow label="Business Name" value={display_value(detail.business_name, '')} fullWidth />
              <DetailRow label="Lead Type" value={prospect_type_label(detail.prospect_type)} />
              <DetailRow
                label="Status"
                value={<ProspectStatusBadge status={detail.status} />}
              />
              <DetailRow label="Contact Person" value={display_value(detail.contact_person, '')} />
              <DetailRow label="Phone" value={display_value(detail.phone, '')} mono />
              <DetailRow label="Email" value={display_value(detail.email, '')} />
              <DetailRow label="Next Follow-up" value={follow_up || ''} />
              <DetailRow label="City" value={display_value(detail.city, '')} />
              <DetailRow label="Area" value={display_value(detail.area, '')} />
              <DetailRow label="Address" value={display_value(detail.address, '')} fullWidth />
            </div>
          </div>

          <div className={CARD_CLASS}>
            <h3 className={SECTION_TITLE_CLASS}>Notes</h3>
            {String(detail.notes || '').trim() ? (
              <p className="text-sm text-content leading-relaxed whitespace-pre-wrap">
                {String(detail.notes).trim()}
              </p>
            ) : (
              <p className="text-sm text-content-muted italic">—</p>
            )}
          </div>

          {(created_at || updated_at) ? (
            <div className={CARD_CLASS}>
              <h3 className={SECTION_TITLE_CLASS}>Record</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                {created_at ? <DetailRow label="Created" value={created_at} mono /> : null}
                {updated_at ? <DetailRow label="Updated" value={updated_at} mono /> : null}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </SideDrawer>
  );
}
