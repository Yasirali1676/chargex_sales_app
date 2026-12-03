import React from 'react';
import Icon from './Icon';

/**
 * Renders a dashboard KPI trend with comparison period label (SP-007).
 *
 * @param {Object} trend - Normalized KPI trend from normalizeDashboardKpi()
 */
export default function KpiTrendBadge({ trend }) {
  if (!trend) return null;

  if (!trend.trend_available) {
    return (
      <span
        className="text-xs text-white text-right leading-snug"
        title={trend.comparison_tooltip || 'No baseline data available for this comparison period.'}
      >
        No previous data
      </span>
    );
  }

  const pct = trend.trend_percentage;
  if (pct == null || !Number.isFinite(pct)) return null;

  const is_positive = pct >= 0;
  const color_class = is_positive ? 'text-emerald-400' : 'text-red-400';
  const period      = trend.comparison_period ? ` vs ${trend.comparison_period}` : '';
  const tooltip     = trend.comparison_tooltip
    || (trend.comparison_period ? `Compared with ${trend.comparison_period.toLowerCase()}.` : undefined);

  return (
    <span
      className={`text-xs inline-flex items-center justify-end gap-0.5 text-right leading-snug ${color_class}`}
      title={tooltip}
    >
      <Icon name={is_positive ? 'arrowUp' : 'arrowDown'} className="w-3 h-3" />
      {Math.abs(pct)}%{period}
    </span>
  );
}
