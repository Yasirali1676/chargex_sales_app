import React, { useEffect, useState } from 'react';
import {
  useProductCatalogViewModel,
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
} from '../../viewmodels/useProductCatalogViewModel';
import TablePagination from '../components/TablePagination';
import EmptyState from '../components/EmptyState';
import OnboardingGuide from '../components/OnboardingGuide';
import SearchableSelect from '../components/SearchableSelect';
import Icon from '../components/Icon';
import SuccessToast from '../components/SuccessToast';
import { getSessionUser } from '../../lib/apiClient';

const SKELETON_ROWS = Array(6).fill(null);
const TABLE_HEAD_CLASS =
  'border-b border-[#18233B] bg-[#121A2E]/90 text-[10px] font-bold tracking-wider uppercase text-white font-mono';
const TABLE_TH_CLASS = 'py-2.5 px-4 whitespace-nowrap';
const TABLE_TH_CENTER_CLASS = 'py-2.5 px-4 text-center whitespace-nowrap';
const TABLE_ROW_CLASS = 'hover:bg-brand-500/10 transition-colors';

const PRODUCT_STATUS_COLORS = {
  active: 'bg-emerald-900/40 text-emerald-300 border border-emerald-800/50',
  draft: 'bg-amber-900/40 text-amber-300 border border-amber-800/50',
};

function product_row_key(row, index) {
  return `${row.id || row.product_code || 'none'}:${index}`;
}

function KpiCard({
  label, count, count_label = 'Units', subtitle, bar_pct, bar_class,
  badge, badge_class, count_class = 'text-white', active, onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-[#0C1222] border rounded-xl p-3.5 transition ${
        active ? 'border-red-500/60 bg-gradient-to-b from-[#1a1218]/50 to-[#0C1222]' : 'border-[#18233B] hover:border-slate-600'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[10px] font-bold tracking-wider uppercase text-slate-500">{label}</div>
        {badge ? (
          <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold border ${badge_class}`}>{badge}</span>
        ) : null}
      </div>
      <div className={`mt-1.5 text-2xl font-extrabold tabular-nums ${count_class}`}>
        {count}
        <span className="ml-1.5 text-[11px] font-semibold text-slate-500">{count_label}</span>
      </div>
      {subtitle ? <div className="mt-1 text-[10px] text-slate-500 leading-snug">{subtitle}</div> : null}
      <div className="mt-2.5 h-1 rounded-full bg-[#121A2E] overflow-hidden">
        <div className={`h-full rounded-full ${bar_class}`} style={{ width: `${Math.min(100, Math.max(0, bar_pct || 0))}%` }} />
      </div>
    </button>
  );
}

export default function ProductCataloguePage() {
  const vm = useProductCatalogViewModel();
  const user = getSessionUser();
  const { deck } = vm;
  const [toast, setToast] = useState(null);

  const total_products = Number(deck?.total_products) || 0;
  const active_products = Number(deck?.active_products) || 0;
  const draft_products = Number(deck?.draft_products) || 0;
  const with_serial = Number(deck?.with_serial_config) || 0;
  const family_count = Number(deck?.family_count) || 0;

  useEffect(() => {
    if (!vm.products_error_message) return;
    setToast({
      title: 'Could not load products',
      message: vm.products_error_message,
      variant: 'error',
    });
  }, [vm.products_error_message]);

  return (
    <div className="flex flex-col min-h-full bg-[#070B12]">
      {toast?.message ? (
        <SuccessToast
          title={toast.title}
          message={toast.message}
          variant={toast.variant || 'error'}
          onClose={() => setToast(null)}
        />
      ) : null}
      <header className="w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-8 py-3.5 border-b border-[#141B2D] bg-[#070B12]/80 backdrop-blur-md sticky top-0 z-20">
        <div>
          <div className="flex items-center flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
              PRODUCT CATALOGUE
            </span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-400 font-mono text-[11px]">{window.location.host}</span>
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-white mt-0.5">Product Master</h1>
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full">
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
          <KpiCard
            label="Total Products"
            count={total_products}
            count_label="SKUs"
            subtitle="From product catalogue"
            bar_pct={100}
            bar_class="bg-gradient-to-r from-emerald-500 to-cyan-400"
            active={!vm.kpi_focus}
            onClick={() => { if (vm.kpi_focus) vm.handle_kpi(vm.kpi_focus); }}
          />
          <KpiCard
            label="Active"
            count={active_products}
            count_class="text-cyan-300"
            badge="LIVE"
            badge_class="bg-cyan-950/60 text-cyan-300 border-cyan-800/50"
            subtitle="Sellable / active revisions"
            bar_pct={total_products ? Math.round((active_products / total_products) * 1000) / 10 : 0}
            bar_class="bg-cyan-400"
            active={vm.kpi_focus === 'active'}
            onClick={() => vm.handle_kpi('active')}
          />
          <KpiCard
            label="Draft"
            count={draft_products}
            count_class="text-amber-300"
            badge="WIP"
            badge_class="bg-amber-950/60 text-amber-300 border-amber-800/50"
            subtitle="Not yet released"
            bar_pct={total_products ? Math.round((draft_products / total_products) * 1000) / 10 : 0}
            bar_class="bg-amber-400"
            active={vm.kpi_focus === 'draft'}
            onClick={() => vm.handle_kpi('draft')}
          />
          <KpiCard
            label="Serial tracked"
            count={with_serial}
            badge="SERIAL"
            badge_class="bg-sky-950/60 text-sky-300 border-sky-800/50"
            subtitle="Products with serial config"
            bar_pct={total_products ? Math.round((with_serial / total_products) * 1000) / 10 : 0}
            bar_class="bg-sky-400"
            active={vm.kpi_focus === 'serial'}
            onClick={() => vm.handle_kpi('serial')}
          />
          <KpiCard
            label="Families"
            count={family_count}
            count_label="Groups"
            count_class="text-violet-300"
            badge="FAMILY"
            badge_class="bg-violet-950/60 text-violet-300 border-violet-800/50"
            subtitle="Product family groups on this page"
            bar_pct={family_count ? 70 : 8}
            bar_class="bg-violet-400"
            active={false}
            onClick={() => {}}
          />
        </section>

        <div className="relative z-30 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative w-full lg:flex-1 lg:min-w-[18rem] lg:max-w-xl">
              <Icon name="search" className="w-4 h-4 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search product code or name…"
                value={vm.search}
                onChange={(e) => vm.handle_search(e.target.value)}
                className="w-full bg-[#0C1222] border border-[#18233B] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
              />
            </div>
            <button
              type="button"
              onClick={vm.refetch}
              className="p-2 rounded-lg bg-[#0C1222] border border-[#18233B] text-slate-400 hover:text-white hover:border-slate-500 transition shrink-0"
              title="Refresh"
            >
              <Icon name="refresh" className={`w-4 h-4 ${vm.products_fetching ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs overflow-visible">
            <SearchableSelect
              className="w-full"
              size="sm"
              options={vm.PRODUCT_STATUS_OPTIONS}
              value={vm.filter_status || ''}
              onChange={(next) => vm.setFilterStatus(next || '')}
              placeholder="All Statuses"
              menuPlacement="top"
              isClearable
              isSearchable={false}
            />
            <SearchableSelect
              className="w-full"
              size="sm"
              options={vm.family_options}
              value={vm.filter_family || ''}
              onChange={(next) => vm.setFilterFamily(next || '')}
              placeholder="All Families"
              menuPlacement="top"
              isClearable
              isSearchable
            />
            <SearchableSelect
              className="w-full"
              size="sm"
              options={PAGE_SIZE_OPTIONS}
              value={vm.page_size}
              onChange={(next) => vm.handle_page_size(next ?? DEFAULT_PAGE_SIZE)}
              placeholder="Page Size"
              menuPlacement="top"
              isSearchable={false}
            />
          </div>
        </div>

        <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse text-xs">
              <thead>
                <tr className={TABLE_HEAD_CLASS}>
                  <th className={TABLE_TH_CLASS}>Code</th>
                  <th className={TABLE_TH_CLASS}>Product</th>
                  <th className={TABLE_TH_CLASS}>Family</th>
                  <th className={TABLE_TH_CLASS}>Category</th>
                  <th className={TABLE_TH_CLASS}>Status</th>
                  <th className={TABLE_TH_CLASS}>Version</th>
                  <th className={TABLE_TH_CLASS}>Serial config</th>
                  <th className={TABLE_TH_CENTER_CLASS}>Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18233B]/70">
                {vm.products_loading ? (
                  SKELETON_ROWS.map((_, i) => (
                    <tr key={i}>
                      {Array(8).fill(null).map((__, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 w-3/4 skeleton rounded" /></td>
                      ))}
                    </tr>
                  ))
                ) : vm.product_items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center">
                      <EmptyState
                        icon="package"
                        title="No products found"
                          description={vm.products_error_message
                          ? 'Product catalogue could not be loaded. Try refresh.'
                          : 'Try adjusting your filters.'}
                      />
                    </td>
                  </tr>
                ) : vm.product_items.map((row, index) => (
                  <tr key={product_row_key(row, index)} className={TABLE_ROW_CLASS}>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-white">{row.product_code || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-100">{row.name || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">{row.family || '—'}</td>
                    <td className="py-3.5 px-4 text-slate-300">{row.category || '—'}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${PRODUCT_STATUS_COLORS[row.status] || 'bg-slate-700/50 text-slate-300 border border-slate-600/40'}`}>
                        {row.status || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                      {row.version_label || (row.version_number != null ? `v${row.version_number}` : '—')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">
                      {row.serial_config_id ? (
                        <div>
                          <div className="font-mono text-[11px] text-sky-300">{row.serial_prefix || '—'}</div>
                          <div className="text-[10px] text-slate-500">
                            {row.serial_total_length != null ? `Len ${row.serial_total_length}` : ''}
                            {row.serial_config_label ? ` · ${row.serial_config_label}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-400 font-mono text-[10px]">
                      {row.updated_at ? new Date(row.updated_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={vm.page}
            total_pages={vm.product_meta.total_pages}
            total_count={vm.product_meta.total_count}
            page_size={vm.api_page_size}
            on_page_change={vm.setPage}
            is_fetching={vm.products_fetching}
          />
        </div>
      </div>

      <OnboardingGuide ready user={user} tourId="product-catalog" />
    </div>
  );
}
