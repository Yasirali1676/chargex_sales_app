import React from 'react';

/** Known Phase 1 statuses — no CONVERTED. */
const STATUS_STYLES = {
  NEW: {
    label: 'New',
    bg: 'bg-slate-500/15',
    text: 'text-slate-300',
    border: 'border-slate-500/30',
  },
  CONTACTED: {
    label: 'Contacted',
    bg: 'bg-sky-500/15',
    text: 'text-sky-400',
    border: 'border-sky-500/30',
  },
  MEETING_SCHEDULED: {
    label: 'Meeting Scheduled',
    bg: 'bg-indigo-500/15',
    text: 'text-indigo-300',
    border: 'border-indigo-500/30',
  },
  MEETING_COMPLETED: {
    label: 'Meeting Completed',
    bg: 'bg-violet-500/15',
    text: 'text-violet-300',
    border: 'border-violet-500/30',
  },
  INTERESTED: {
    label: 'Interested',
    bg: 'bg-cyan-500/15',
    text: 'text-cyan-300',
    border: 'border-cyan-500/30',
  },
  NEGOTIATION: {
    label: 'Negotiation',
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
  },
  QUALIFIED: {
    label: 'Qualified',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
  },
  ON_HOLD: {
    label: 'On Hold',
    bg: 'bg-orange-500/15',
    text: 'text-orange-300',
    border: 'border-orange-500/30',
  },
  NOT_INTERESTED: {
    label: 'Not Interested',
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
  },
  LOST: {
    label: 'Lost',
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/30',
  },
};

const FALLBACK_STYLE = {
  bg: 'bg-slate-700/40',
  text: 'text-slate-300',
  border: 'border-slate-600/40',
};

export const PROSPECT_STATUS_OPTIONS = Object.keys(STATUS_STYLES);

export function prospectStatusLabel(status) {
  const key = String(status || '').toUpperCase();
  if (STATUS_STYLES[key]) return STATUS_STYLES[key].label;
  if (!key) return '—';
  return key.replace(/_/g, ' ');
}

/**
 * Reusable Prospect status pill. Unknown values render safely.
 */
export default function ProspectStatusBadge({ status, className = '' }) {
  const key = String(status || '').toUpperCase();
  const style = STATUS_STYLES[key] || FALLBACK_STYLE;
  const label = prospectStatusLabel(status);

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${style.bg} ${style.text} ${style.border} ${className}`}
      title={label}
    >
      {label}
    </span>
  );
}
