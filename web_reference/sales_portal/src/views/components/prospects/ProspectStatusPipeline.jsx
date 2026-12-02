import React, { useMemo } from 'react';
import ProspectStatusBadge, { prospectStatusLabel } from './ProspectStatusBadge';

/** Main funnel hierarchy — progress left → right as the lead advances. */
export const LEAD_PIPELINE_STEPS = [
  'NEW',
  'CONTACTED',
  'MEETING_SCHEDULED',
  'MEETING_COMPLETED',
  'INTERESTED',
  'NEGOTIATION',
  'QUALIFIED',
];

const SIDE_STATUSES = ['ON_HOLD', 'NOT_INTERESTED', 'LOST'];

/**
 * Visual lead-status hierarchy for the detail drawer.
 * Shows where the lead sits in the funnel and side outcomes.
 */
export default function ProspectStatusPipeline({ status }) {
  const current = String(status || '').toUpperCase();
  const currentIndex = LEAD_PIPELINE_STEPS.indexOf(current);
  const isSide = SIDE_STATUSES.includes(current);

  const steps = useMemo(() => LEAD_PIPELINE_STEPS.map((step, index) => {
    let tone = 'upcoming';
    if (currentIndex >= 0) {
      if (index < currentIndex) tone = 'done';
      else if (index === currentIndex) tone = 'current';
    } else if (isSide && index === 0) {
      tone = 'upcoming';
    }
    return { step, tone };
  }), [currentIndex, isSide]);

  return (
    <div className="rounded-xl border border-default bg-surface-750/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
            Lead Progress
          </h3>
          <p className="text-[11px] text-content-muted mt-0.5">
            Status advances as you connect and progress this lead.
          </p>
        </div>
        <ProspectStatusBadge status={current} />
      </div>

      <ol className="flex flex-wrap gap-1.5" aria-label="Lead status hierarchy">
        {steps.map(({ step, tone }, index) => {
          const label = prospectStatusLabel(step);
          const base =
            'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors';
          const toneClass =
            tone === 'done'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : tone === 'current'
                ? 'border-brand-500/50 bg-brand-600/20 text-brand-700 dark:text-brand-300 ring-1 ring-brand-500/30'
                : 'border-default bg-surface-850/80 text-content-subtle';
          return (
            <li key={step} className="inline-flex items-center gap-1.5">
              {index > 0 ? (
                <span className="text-content-subtle text-[10px] px-0.5" aria-hidden="true">→</span>
              ) : null}
              <span className={`${base} ${toneClass}`} title={label}>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    tone === 'done'
                      ? 'bg-emerald-400'
                      : tone === 'current'
                        ? 'bg-brand-500'
                        : 'bg-content-subtle/50'
                  }`}
                />
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {isSide ? (
        <p className="text-[11px] text-content-muted">
          This lead is on a side outcome ({prospectStatusLabel(current)}), outside the main funnel.
          {current === 'ON_HOLD' ? ' You can move it back into progress from Change Status.' : ''}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-default">
          <span className="text-[10px] uppercase tracking-wider text-content-subtle self-center mr-1">
            Other outcomes
          </span>
          {SIDE_STATUSES.map((s) => (
            <ProspectStatusBadge key={s} status={s} />
          ))}
        </div>
      )}
    </div>
  );
}
