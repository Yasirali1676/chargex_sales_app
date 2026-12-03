/**
 * Dashboard KPI trend helpers (SP-007).
 */

const EMPTY_KPI = {
  current_value:         0,
  previous_value:        null,
  trend_percentage:      null,
  trend_available:       false,
  comparison_period:     null,
  comparison_period_key: null,
  comparison_tooltip:    null,
};

/** Accept legacy numeric KPI values or new structured API payloads. */
export function normalizeDashboardKpi(raw) {
  if (raw == null) return { ...EMPTY_KPI };

  if (typeof raw === 'number') {
    return {
      ...EMPTY_KPI,
      current_value: raw,
    };
  }

  const comparison_period = raw.comparison_label || raw.comparison_period || null;
  const tooltip = raw.comparison_tooltip
    ?? (comparison_period ? `Compared with ${String(comparison_period).toLowerCase()}.` : null);
  const trend_available = raw.trend_available != null
    ? Boolean(raw.trend_available)
    : (Number(raw.previous_value) > 0);

  return {
    current_value:         raw.current_value ?? raw.value ?? 0,
    previous_value:        raw.previous_value ?? null,
    trend_percentage:      trend_available ? (raw.trend_percentage ?? raw.change_pct ?? null) : null,
    trend_available,
    comparison_period,
    comparison_period_key: raw.comparison_period_key ?? null,
    comparison_tooltip:    tooltip,
  };
}

export function getKpiCurrentValue(kpi) {
  return normalizeDashboardKpi(kpi).current_value;
}

export function normalizeDashboardStats(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      total_partners:    { ...EMPTY_KPI },
      pending_orders:    { ...EMPTY_KPI },
      pending_invoices:  { ...EMPTY_KPI },
      generated_at:      null,
      partners_ops:      { active: 0, onboarding: 0, types: [] },
      orders_ops:        { pipeline_count: 0, backlog_pkr: 0, ready_for_dispatch_count: 0 },
      invoices_ops:      { outstanding_pkr: 0, overdue_count: 0, overdue_pkr: 0, within_terms_count: 0 },
      deliveries_ops:    { active_count: 0, unit_count: 0, cities: [] },
      priority_queue:    [],
      stock_snapshot:    [],
    };
  }

  return {
    total_partners:   normalizeDashboardKpi(raw.total_partners ?? raw.total_retailers),
    pending_orders:   normalizeDashboardKpi(raw.pending_orders),
    pending_invoices: normalizeDashboardKpi(raw.pending_invoices ?? raw.pending_kyc),
    generated_at:     raw.generated_at || null,
    partners_ops: {
      active:     Number(raw.partners_ops?.active) || 0,
      onboarding: Number(raw.partners_ops?.onboarding) || 0,
      types:      Array.isArray(raw.partners_ops?.types) ? raw.partners_ops.types : [],
    },
    orders_ops: {
      pipeline_count:           Number(raw.orders_ops?.pipeline_count) || 0,
      backlog_pkr:              Number(raw.orders_ops?.backlog_pkr) || 0,
      ready_for_dispatch_count: Number(raw.orders_ops?.ready_for_dispatch_count) || 0,
    },
    invoices_ops: {
      outstanding_pkr:    Number(raw.invoices_ops?.outstanding_pkr) || 0,
      overdue_count:      Number(raw.invoices_ops?.overdue_count) || 0,
      overdue_pkr:        Number(raw.invoices_ops?.overdue_pkr) || 0,
      within_terms_count: Number(raw.invoices_ops?.within_terms_count) || 0,
    },
    deliveries_ops: {
      active_count: Number(raw.deliveries_ops?.active_count) || 0,
      unit_count:   Number(raw.deliveries_ops?.unit_count) || 0,
      cities:       Array.isArray(raw.deliveries_ops?.cities) ? raw.deliveries_ops.cities.filter(Boolean) : [],
    },
    priority_queue: Array.isArray(raw.priority_queue) ? raw.priority_queue : [],
    stock_snapshot: Array.isArray(raw.stock_snapshot) ? raw.stock_snapshot : [],
  };
}
