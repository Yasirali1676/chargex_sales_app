import React, { useMemo } from 'react';
import ProspectStatusBadge, { prospectStatusLabel } from './ProspectStatusBadge';

function format_history_time(value) {
  if (!value) return '—';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/**
 * Read-only status history timeline — what happened to this lead.
 * Backend entry shape: from_status, to_status, actor_name, notes, timestamp.
 */
export default function ProspectStatusHistory({ history = [] }) {
  const entries = useMemo(() => {
    const list = Array.isArray(history) ? [...history] : [];
    list.sort((a, b) => {
      const ta = new Date(a?.timestamp || 0).getTime();
      const tb = new Date(b?.timestamp || 0).getTime();
      return ta - tb;
    });
    return list;
  }, [history]);

  if (entries.length === 0) {
    return (
      <p className="text-sm text-content-muted italic">
        No activity yet. Status changes appear here as you progress the lead.
      </p>
    );
  }

  return (
    <ol className="relative space-y-0 pl-1" aria-label="Lead activity history">
      {entries.map((entry, index) => {
        const key = entry?._id || `${entry?.to_status || 'entry'}-${entry?.timestamp || index}`;
        const from = entry?.from_status;
        const actor = String(entry?.actor_name || '').trim();
        const notes = String(entry?.notes || '').trim();
        const isLast = index === entries.length - 1;
        const headline = !from
          ? `Lead created as ${prospectStatusLabel(entry?.to_status)}`
          : `Moved to ${prospectStatusLabel(entry?.to_status)}`;

        return (
          <li key={key} className="relative flex gap-3 pb-4 last:pb-0">
            <div className="flex flex-col items-center w-3 shrink-0">
              <span
                className={`mt-1.5 w-2.5 h-2.5 rounded-full border-2 ${
                  isLast
                    ? 'border-brand-500 bg-brand-500'
                    : 'border-emerald-500/60 bg-emerald-500/30'
                }`}
              />
              {!isLast ? (
                <span className="w-px flex-1 mt-1 bg-border-default/80" aria-hidden="true" />
              ) : null}
            </div>

            <div className="flex-1 min-w-0 rounded-lg border border-default bg-surface-800/40 px-3 py-2.5">
              <p className="text-xs font-semibold text-content">{headline}</p>

              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {from ? (
                  <>
                    <ProspectStatusBadge status={from} />
                    <span className="text-content-subtle text-xs" aria-hidden="true">→</span>
                  </>
                ) : null}
                <ProspectStatusBadge status={entry?.to_status} />
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-content-muted">
                <span className="font-mono">{format_history_time(entry?.timestamp)}</span>
                {actor ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>by {actor}</span>
                  </>
                ) : null}
              </div>

              {notes ? (
                <p className="mt-1.5 text-xs text-content-subtle leading-relaxed whitespace-pre-wrap">
                  {notes}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
