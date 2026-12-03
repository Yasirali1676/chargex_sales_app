import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDashboardViewModel } from '../../viewmodels/useDashboardViewModel';
import { getSessionUser } from '../../lib/apiClient';
import { getKpiCurrentValue } from '../../lib/kpiTrend';
import { usePermissions } from '../../hooks/usePermissions';
import EmptyState from '../components/EmptyState';
import OnboardingGuide from '../components/OnboardingGuide';
import Icon, { IconWell } from '../components/Icon';
import KpiTrendBadge from '../components/KpiTrendBadge';
import NotificationRecordView from '../components/NotificationRecordView';
import { formatPkrAmount } from '../../lib/formValidation';
import {
  NOTIFICATION_CATEGORY_ICON,
  NOTIFICATION_CATEGORY_TONE,
  format_relative_time,
  notification_invoice_key,
} from '../../lib/notificationLinks';

const PORTAL_VERSION = 'v1.0.0';
const DASHBOARD_FOOTER_CLASS =
  'rounded-xl bg-surface-800 border border-surface-700/50 px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs';
const ACTIVITY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'ORDER', label: 'Orders' },
  { id: 'DISPATCH', label: 'Dispatches' },
  { id: 'ALERTS', label: 'Alerts' },
];
const ALERT_CATEGORIES = new Set(['CREDIT', 'DUNNING', 'WARRANTY', 'SYSTEM']);

function money_pkr(value) {
  const formatted = formatPkrAmount(value);
  return formatted == null ? null : `PKR ${formatted}`;
}

function humanize(value) {
  return String(value || '').replace(/_/g, ' ');
}

function greeting_for(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function first_name(user) {
  const raw = user?.name || user?.email?.split('@')[0] || 'there';
  return String(raw).trim().split(/\s+/)[0];
}

function MetricCard({
  tone, icon, value, unit, label, title, detail, footerLeft, footerRight, href, badge, glow,
}) {
  const navigate = useNavigate();
  const tone_value = {
    red: 'text-red-500',
    amber: 'text-amber-400',
    sky: 'text-sky-400',
    emerald: 'text-emerald-400',
  }[tone] || 'text-white';
  const border = glow
    ? 'border-red-600/30'
    : {
      amber: 'hover:border-amber-500/40',
      sky: 'hover:border-sky-500/40',
      emerald: 'hover:border-emerald-500/40',
    }[tone] || 'hover:border-slate-500/40';

  return (
    <div
      role={href ? 'button' : undefined}
      tabIndex={href ? 0 : undefined}
      onClick={href ? () => navigate(href) : undefined}
      onKeyDown={href ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(href);
        }
      } : undefined}
      className={`group rounded-2xl bg-[#0C1222] border border-[#18233B] ${border} p-5 shadow-lg shadow-black/40 relative overflow-hidden card-hover-transition ${href ? 'cursor-pointer' : ''}`}
    >
      {glow && (
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-red-600/10 rounded-full blur-2xl pointer-events-none group-hover:bg-red-600/20 transition" />
      )}
      <div className="flex items-start justify-between mb-3">
        <IconWell name={icon} tone={tone} size="lg" />
        {badge}
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-extrabold tracking-tight ${tone_value}`}>
          {value}
        </span>
        {unit ? <span className="text-sm font-normal text-slate-400">{unit}</span> : null}
        <span className="text-xs text-slate-400 font-medium">{label}</span>
      </div>
      <div className="text-sm font-bold text-white mt-0.5">{title}</div>
      {detail ? <div className="text-[11px] text-slate-400 mt-1 truncate">{detail}</div> : null}
      <div className="mt-3 pt-2.5 border-t border-[#162035] flex items-center justify-between text-[11px] gap-2">
        <span className="min-w-0 truncate">{footerLeft}</span>
        <span className="flex-shrink-0 text-slate-500">{footerRight}</span>
      </div>
    </div>
  );
}

function QuickAction({ to, icon, tone, label, description }) {
  return (
    <Link
      to={to}
      className="card-hover-transition p-4 rounded-xl bg-[#0D1322] border border-[#19243C] flex flex-col justify-between group"
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <IconWell name={icon} tone={tone} />
          <Icon name="arrowRight" className="w-4 h-4 text-slate-500 group-hover:text-red-400 group-hover:translate-x-0.5 transition" />
        </div>
        <h3 className="text-sm font-semibold text-white group-hover:text-red-400 transition">{label}</h3>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed line-clamp-2">{description}</p>
      </div>
    </Link>
  );
}

function queue_badge_class(kind, status) {
  if (kind === 'KYC') return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  if (status === 'ON_HOLD' || status === 'SUBMITTED') return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  if (status === 'APPROVED') return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  if (status === 'INVOICED' || status === 'ALLOCATED') return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
  return 'bg-slate-500/10 text-slate-300 border-slate-500/20';
}

export default function DashboardPage() {
  const {
    stats, isLoading, isError, isFetching, dataUpdatedAt, refetch,
    activity_items, activity_loading,
  } = useDashboardViewModel();
  const { can_read, can_write, can_any_read } = usePermissions();
  const navigate = useNavigate();
  const user = getSessionUser();
  const [now, setNow] = useState(new Date());
  const [activity_filter, setActivityFilter] = useState('all');
  const [viewing_record, setViewingRecord] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const partners_count = getKpiCurrentValue(stats.total_partners);
  const pending_orders = getKpiCurrentValue(stats.pending_orders);
  const pending_invoices = getKpiCurrentValue(stats.pending_invoices);
  const type_labels = (stats.partners_ops.types || [])
    .filter((row) => row.type && row.type !== 'UNKNOWN')
    .map((row) => humanize(row.type))
    .slice(0, 3)
    .join(' · ');
  const city_label = (stats.deliveries_ops.cities || []).slice(0, 3).join(' · ');
  const filtered_activity = useMemo(() => {
    if (activity_filter === 'all') return activity_items;
    if (activity_filter === 'ALERTS') {
      return activity_items.filter((item) => ALERT_CATEGORIES.has(item.category));
    }
    return activity_items.filter((item) => item.category === activity_filter);
  }, [activity_items, activity_filter]);

  const last_sync = dataUpdatedAt
    ? format_relative_time(dataUpdatedAt)
    : (stats.generated_at ? format_relative_time(stats.generated_at) : '—');
  const live = !isError && !isLoading;

  return (
    <div className="flex flex-col min-h-full bg-[#070B12]">
      <header className="w-full flex items-center justify-between px-8 py-3.5 border-b border-[#141B2D] bg-[#070B12]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center space-x-3 text-xs">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
            DASHBOARD OVERVIEW
          </span>
          <span className="text-slate-600">/</span>
          <span className="text-slate-400 font-mono text-[11px]">{window.location.host}</span>
        </div>
        <div className="hidden sm:flex items-center space-x-1.5 text-xs text-slate-400 font-medium">
          <Icon name="calendar" className="w-3.5 h-3.5 text-slate-500" />
          <span>
            {now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </div>
      </header>

      <div className="p-8 space-y-7 w-full">
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight flex items-baseline gap-2">
                {greeting_for(now)},{' '}
                <span className="text-[#FF334B] drop-shadow-[0_2px_10px_rgba(255,51,75,0.35)]">
                  {first_name(user)}
                </span>
              </h1>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Here&apos;s your real-time sales operations overview
            </p>
          </div>
          <div className="flex items-center space-x-3 self-start md:self-auto">
            {live && (
              <div className="hidden sm:flex items-center space-x-2 bg-[#0C1221] border border-[#19243D] px-3 py-1.5 rounded-full">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-xs font-medium text-slate-300">Live stream</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-300 bg-[#0C1222] border border-[#18233B] hover:border-slate-500 hover:text-white transition"
            >
              <Icon name="refresh" className={`w-3.5 h-3.5 text-slate-400 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {can_write('PARTNERS') && (
              <Link
                to="/partners/onboard"
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/50 border border-red-500/40 transition"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                <span>Onboard Partner</span>
              </Link>
            )}
            {can_write('ORDERS') && (
              <button
                type="button"
                onClick={() => navigate('/orders')}
                data-onboarding="dashboard-order"
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/50 border border-red-500/40 transition"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                <span>New Quick Order</span>
              </button>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Key metrics</h2>
            <div className="flex items-center space-x-1.5 text-xs text-slate-400">
              <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <span className="text-[11px] font-medium">
                {live ? 'Real-time automated sync' : (isError ? 'Sync unavailable' : 'Loading')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-onboarding="dashboard-metrics">
            {can_any_read(['PARTNERS', 'KYC']) && (
              <MetricCard
                tone="red"
                icon="users"
                glow
                value={isLoading ? '—' : partners_count.toLocaleString()}
                label="Total Partners"
                title="Partners Directory"
                detail={`${stats.partners_ops.active} Active • ${stats.partners_ops.onboarding} In Onboarding`}
                href="/partners"
                badge={(
                  <Link
                    to="/partners"
                    onClick={(e) => e.stopPropagation()}
                    className="text-[11px] font-semibold text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    View Directory
                    <Icon name="arrowRight" className="w-3 h-3" />
                  </Link>
                )}
                footerLeft={stats.total_partners.trend_available
                  ? <KpiTrendBadge trend={stats.total_partners} />
                  : <span className="text-slate-500">No previous data</span>}
                footerRight={type_labels || 'Directory'}
              />
            )}
            {can_read('ORDERS') && (
              <MetricCard
                tone="amber"
                icon="clipboard"
                value={isLoading ? '—' : pending_orders.toLocaleString()}
                label="Pending Orders"
                title="Orders Queue"
                detail={money_pkr(stats.orders_ops.backlog_pkr)
                  ? `${money_pkr(stats.orders_ops.backlog_pkr)} backlog`
                  : 'No open backlog'}
                href="/orders"
                badge={(
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    {stats.orders_ops.pipeline_count} In Pipeline
                  </span>
                )}
                footerLeft={(
                  <span className="text-emerald-400 font-medium">
                    {stats.orders_ops.ready_for_dispatch_count} Ready for Dispatch
                  </span>
                )}
                footerRight={stats.pending_orders.trend_available
                  ? <KpiTrendBadge trend={stats.pending_orders} />
                  : null}
              />
            )}
            {(can_read('LEDGER') || can_read('INVOICES')) && (
              <MetricCard
                tone="sky"
                icon="creditCard"
                value={isLoading ? '—' : pending_invoices.toLocaleString()}
                label="Open Invoices"
                title="Pending Collections"
                detail={money_pkr(stats.invoices_ops.outstanding_pkr)
                  ? `${money_pkr(stats.invoices_ops.outstanding_pkr)} outstanding`
                  : 'No outstanding balance'}
                href="/invoices"
                badge={stats.invoices_ops.overdue_count > 0 ? (
                  <span className="text-[11px] text-amber-400 font-semibold">
                    {stats.invoices_ops.overdue_count} Follow-up Due
                  </span>
                ) : (
                  <span className="text-[11px] text-emerald-400 font-semibold">On terms</span>
                )}
                footerLeft={(
                  <span className="text-sky-400 font-medium">
                    {stats.invoices_ops.within_terms_count} Within Terms
                  </span>
                )}
                footerRight={(
                  <Link to="/invoices" onClick={(e) => e.stopPropagation()} className="text-slate-400 hover:text-white font-mono">
                    Review All
                  </Link>
                )}
              />
            )}
            {can_read('DISPATCH') && (
              <MetricCard
                tone="emerald"
                icon="truck"
                value={isLoading ? '—' : stats.deliveries_ops.active_count.toLocaleString()}
                label="Active Deliveries"
                title="Active Deliveries"
                detail={city_label || 'No active lanes'}
                href="/deliveries"
                badge={stats.deliveries_ops.unit_count > 0 ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {stats.deliveries_ops.unit_count} scanned
                  </span>
                ) : null}
                footerLeft={<span>{stats.deliveries_ops.active_count} in motion</span>}
                footerRight={city_label ? <span className="font-mono text-emerald-400">{city_label}</span> : null}
              />
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Quick actions</h2>
                <span className="text-xs text-slate-500">Operational shortcuts</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5" data-onboarding="dashboard-actions">
                {can_read('KYC') && (
                  <QuickAction
                    to="/partners/kyc"
                    icon="fileText"
                    tone="amber"
                    label="KYC Directory"
                    description="Review KYC applications and verification status."
                  />
                )}
                {can_read('ORDERS') && (
                  <QuickAction
                    to="/orders"
                    icon="clipboard"
                    tone="blue"
                    label="Purchase Orders"
                    description="Create, review, and approve purchase order batches."
                  />
                )}
                {can_read('INVENTORY') && (
                  <QuickAction
                    to="/inventory"
                    icon="package"
                    tone="amber"
                    label="Inventory Position"
                    description="Real-time stock levels across warehouses."
                  />
                )}
                {can_read('DISPATCH') && (
                  <QuickAction
                    to="/deliveries"
                    icon="truck"
                    tone="orange"
                    label="Deliveries & Dispatch"
                    description="Scan serials and track handover trucks."
                  />
                )}
                {(can_read('LEDGER') || can_read('INVOICES')) && (
                  <QuickAction
                    to="/invoices"
                    icon="creditCard"
                    tone="cyan"
                    label="Invoices & Ledger"
                    description={money_pkr(stats.invoices_ops.outstanding_pkr)
                      ? `Settle ${money_pkr(stats.invoices_ops.outstanding_pkr)} pending collections.`
                      : 'Create invoices, record payments, and track balances.'}
                  />
                )}
                {can_write('PARTNERS') && (
                  <QuickAction
                    to="/partners/onboard"
                    icon="lock"
                    tone="pink"
                    label="Onboard Partner"
                    description="Register a retailer, end user, corporate, or installer."
                  />
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-[#0C1222] border border-[#18233B] p-5 space-y-3 flex flex-col min-h-[28rem]" data-onboarding="dashboard-queue">
              <div className="flex items-center justify-between pb-2 border-b border-[#162035] flex-shrink-0">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Today&apos;s Priority Orders Queue</h3>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  {stats.priority_queue.length} Task{stats.priority_queue.length === 1 ? '' : 's'}
                </span>
              </div>
              {isLoading ? (
                <div className="flex-1 min-h-[20rem] space-y-2.5">
                  <div className="h-16 skeleton rounded-xl" />
                  <div className="h-16 skeleton rounded-xl" />
                </div>
              ) : stats.priority_queue.length === 0 ? (
                <div className="flex-1 min-h-[20rem] flex items-center">
                  <EmptyState
                    icon="clipboard"
                    title="Nothing in the queue"
                    description="Open purchase orders and in-progress KYC applications will appear here."
                  />
                </div>
              ) : (
                <div className="flex-1 min-h-[20rem] max-h-[26rem] overflow-y-auto overscroll-contain space-y-2.5 pr-1">
                  {stats.priority_queue.map((item) => (
                    <div
                      key={`${item.kind}-${item.id}`}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#0D1426] border border-[#19243C] hover:border-slate-600 transition gap-3"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-[10px] font-bold flex-shrink-0 ${item.kind === 'KYC' ? 'bg-amber-500/10 text-amber-400' : 'bg-sky-500/10 text-sky-400'}`}>
                          {item.kind === 'KYC' ? 'KYC' : 'PO'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-2 flex-wrap">
                            <span className="text-xs font-bold text-white font-mono">{item.reference}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${queue_badge_class(item.kind, item.status)}`}>
                              {humanize(item.status)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {item.partner_name || '—'}
                            {item.kind === 'ORDER' && money_pkr(item.amount_pkr) ? ` • ${money_pkr(item.amount_pkr)}` : ''}
                            {item.line_count ? ` • ${item.line_count} line${item.line_count === 1 ? '' : 's'}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => navigate(item.href)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-300 bg-[#141C31] hover:text-white rounded-lg border border-[#202C4A] transition"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(item.href)}
                          className="px-3 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg shadow-sm shadow-red-950/40 transition"
                        >
                          {item.primary_label}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col space-y-6">
            <div className="rounded-2xl bg-[#0C1222] border border-[#18233B] p-5 flex flex-col" data-onboarding="dashboard-activity">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Operational stream</h2>
                  {live && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                </div>
              </div>
              <div className="flex items-center space-x-1.5 mb-3 border-b border-[#162035] pb-2 text-[11px] flex-wrap">
                {ACTIVITY_FILTERS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivityFilter(tab.id)}
                    className={`px-2 py-0.5 rounded transition ${
                      activity_filter === tab.id
                        ? 'bg-red-600/20 text-red-400 font-semibold border border-red-500/30'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {activity_loading ? (
                <div className="space-y-3">
                  <div className="h-10 skeleton rounded-lg" />
                  <div className="h-10 skeleton rounded-lg" />
                  <div className="h-10 skeleton rounded-lg" />
                </div>
              ) : filtered_activity.length === 0 ? (
                <EmptyState
                  icon="bell"
                  title="No recent activity"
                  description="New order, payment, and KYC alerts will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {filtered_activity.map((item) => {
                    const tone = NOTIFICATION_CATEGORY_TONE[item.category] || 'slate';
                    return (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => setViewingRecord({
                          invoice_key: notification_invoice_key(item),
                          title: item.title,
                          body: item.body,
                          created_at: item.created_at,
                        })}
                        className="flex items-start space-x-2.5 text-xs text-left w-full"
                      >
                        <span className={`mt-0.5 flex-shrink-0 ${
                          tone === 'emerald' ? 'text-emerald-400' :
                          tone === 'sky' ? 'text-sky-400' :
                          tone === 'red' ? 'text-red-400' :
                          tone === 'amber' ? 'text-amber-400' :
                          'text-slate-400'
                        }`}>
                          <Icon name={NOTIFICATION_CATEGORY_ICON[item.category] || 'bell'} className="w-3.5 h-3.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200 font-medium leading-snug">{item.title}</p>
                          {item.body ? <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{item.body}</p> : null}
                          <p className="text-[11px] text-slate-500 font-mono mt-0.5">{format_relative_time(item.created_at)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-4 pt-3 border-t border-[#162035] flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                  Live system hooks
                </span>
                <span className="font-mono">Sync: {last_sync}</span>
              </div>
            </div>

            {can_read('INVENTORY') && (
              <div className="rounded-2xl bg-[#0C1222] border border-[#18233B] p-5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#162035]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Quick stock snapshot</h3>
                  <Link to="/inventory" className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300">
                    Inventory
                  </Link>
                </div>
                {isLoading ? (
                  <div className="space-y-2">
                    <div className="h-8 skeleton rounded" />
                    <div className="h-8 skeleton rounded" />
                  </div>
                ) : stats.stock_snapshot.length === 0 ? (
                  <EmptyState
                    icon="package"
                    title="No stock on hand"
                    description="Available and reserved units will list here by SKU."
                  />
                ) : (
                  <div className="space-y-2 text-xs">
                    {stats.stock_snapshot.map((row) => (
                      <div key={`${row.sku_code || row.name}`} className="flex items-center justify-between py-1 border-b border-[#162035]/50 last:border-0">
                        <div className="min-w-0 pr-3">
                          <span className="text-slate-300 font-medium block truncate">{row.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono truncate block">
                            {row.sku_code || '—'}
                            {row.warehouse_labels?.length ? ` • ${row.warehouse_labels.join(' · ')}` : ''}
                            {row.reserved ? ` • Reserved: ${row.reserved}` : ''}
                          </span>
                        </div>
                        <span className={`font-mono font-bold flex-shrink-0 ${row.available < 8 ? 'text-amber-400' : 'text-white'}`}>
                          {row.in_stock} in stock
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <footer className={DASHBOARD_FOOTER_CLASS}>
          <div className="flex items-center space-x-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isError ? 'bg-amber-400' : 'bg-emerald-400'}`} />
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isError ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            </span>
            <div className="flex items-baseline space-x-2">
              <span className="font-semibold text-content">System Status</span>
              <span className="text-content-subtle text-[11px]">
                {isError ? 'Dashboard sync failed — retry refresh' : 'All operational'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 lg:gap-6 text-[11px] text-content-subtle">
            <div className="flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Data Source:</span>
              <span className="text-content font-medium">FactoryPulse API</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>User Auth:</span>
              <span className="text-content font-medium">
                OneID Internal{user?.name ? ` (${user.name})` : ''}
              </span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
              <span>Portal:</span>
              <span className="font-mono text-content font-medium">{PORTAL_VERSION}</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-surface-600" />
              <span>Sync:</span>
              <span className="font-mono text-emerald-500 font-medium">{last_sync}</span>
            </div>
          </div>
        </footer>
      </div>
      {viewing_record ? (
        <NotificationRecordView item={viewing_record} onClose={() => setViewingRecord(null)} />
      ) : null}
      <OnboardingGuide ready user={user} tourId="dashboard" />
    </div>
  );
}
