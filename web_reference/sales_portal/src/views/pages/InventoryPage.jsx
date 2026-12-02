import React, { useState } from 'react';
import {
  useInventoryViewModel,
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
} from '../../viewmodels/useInventoryViewModel';
import Modal from '../components/Modal';
import TablePagination from '../components/TablePagination';
import EmptyState from '../components/EmptyState';
import OnboardingGuide from '../components/OnboardingGuide';
import SearchableSelect from '../components/SearchableSelect';
import Icon from '../components/Icon';
import InventoryUnitDetailDrawer from '../components/InventoryUnitDetailDrawer';
import {
  FormInput,
  FormSelect,
  FormError,
  FormActions,
} from '../components/forms';
import { usePermissions } from '../../hooks/usePermissions';
import { getSessionUser } from '../../lib/apiClient';
import { WAREHOUSE_TYPES } from '../../models/inventoryModel';

const SKELETON_ROWS = Array(6).fill(null);
const TABLE_ROW_CLASS = 'hover:bg-brand-500/10 transition-colors cursor-pointer';
const TABLE_HEAD_CLASS =
  'border-b border-[#18233B] bg-[#121A2E]/90 text-[10px] font-bold tracking-wider uppercase text-white font-mono';
const TABLE_TH_CLASS = 'py-2.5 px-4 whitespace-nowrap';
const STOCK_COL_COUNT = 6;

const FILTER_CHIP_ACTIVE =
  'px-2.5 py-1 rounded text-xs transition font-semibold bg-red-600 !text-white shadow-sm flex items-center gap-1.5';
const FILTER_CHIP_IDLE =
  'px-2.5 py-1 rounded text-xs transition font-medium text-content-muted hover:text-content hover:bg-brand-500/10 flex items-center gap-1.5';

function TabButton({ label, count, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={active ? FILTER_CHIP_ACTIVE : FILTER_CHIP_IDLE}
    >
      {label}
      {count != null ? (
        <span className={`font-mono text-[10px] ${active ? 'text-white/80' : 'text-slate-500'}`}>{count}</span>
      ) : null}
    </button>
  );
}

function unit_row_key(row, index) {
  return `${row.id || row.serial_number || 'unit'}:${index}`;
}

export default function InventoryPage() {
  const vm = useInventoryViewModel();
  const { can_write } = usePermissions();
  const user = getSessionUser();
  const canWriteInventory = can_write('INVENTORY');
  const { active_tab, warehouses, deck } = vm;
  const [selectedUnit, setSelectedUnit] = useState(null);

  const total_units = Number(deck?.total_units) || 0;

  return (
    <div className="flex flex-col min-h-full bg-[#070B12]">
      <header className="w-full px-8 py-4 border-b border-[#141B2D] bg-[#070B12]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                  INVENTORY
                </span>
                <span className="text-slate-600">/</span>
                <span className="text-slate-400 font-mono text-[11px]">{window.location.host}</span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-white mt-0.5">Completed Stock</h1>
              <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                Finished-goods serials and warehouse locations.
              </p>
            </div>
            <button
              type="button"
              onClick={vm.refetch}
              title="Refresh inventory"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-[#0C1222] hover:bg-[#121A2E] text-slate-200 border border-[#18233B] rounded-lg text-xs font-semibold transition self-start sm:self-auto shrink-0"
            >
              <Icon name="refresh" className={`w-3.5 h-3.5 text-slate-400 ${vm.stock_fetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div
            className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            data-onboarding="inventory-stats"
          >
            <button
              type="button"
              onClick={() => {
                vm.setActiveTab('stock');
                if (vm.kpi_focus) vm.handle_kpi(vm.kpi_focus);
              }}
              className={`text-left rounded-xl border px-3.5 py-3 transition ${
                active_tab === 'stock'
                  ? 'border-red-500/60 bg-gradient-to-b from-[#1a1218]/50 to-[#0C1222]'
                  : 'border-[#18233B] bg-[#0C1222] hover:border-slate-600'
              }`}
            >
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-500">Total Units</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-white leading-none">
                {total_units}
                <span className="ml-1.5 text-[11px] font-semibold text-slate-500">Units</span>
              </div>
              <div className="mt-1.5 text-[10px] text-slate-500">Completed FG serials</div>
              <div className="mt-2.5 h-1 rounded-full bg-[#121A2E] overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400" style={{ width: '100%' }} />
              </div>
            </button>

            <button
              type="button"
              onClick={() => vm.setActiveTab('warehouses')}
              className={`text-left rounded-xl border px-3.5 py-3 transition ${
                active_tab === 'warehouses'
                  ? 'border-red-500/60 bg-gradient-to-b from-[#1a1218]/50 to-[#0C1222]'
                  : 'border-[#18233B] bg-[#0C1222] hover:border-slate-600'
              }`}
            >
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-500">Warehouses</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-white leading-none">
                {warehouses.length}
                <span className="ml-1.5 text-[11px] font-semibold text-slate-500">Sites</span>
              </div>
              <div className="mt-1.5 text-[10px] text-slate-500">Local location master</div>
              <div className="mt-2.5 h-1 rounded-full bg-[#121A2E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-400"
                  style={{ width: `${warehouses.length ? 100 : 8}%` }}
                />
              </div>
            </button>
          </div>

          <div className="relative z-30 flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="flex items-center gap-1.5 bg-[#0C1222] p-1 border border-[#18233B] rounded-lg flex-wrap w-fit max-w-full shrink-0">
              <TabButton
                label="Stock"
                count={total_units || undefined}
                active={active_tab === 'stock'}
                onClick={() => {
                  setSelectedUnit(null);
                  vm.setActiveTab('stock');
                }}
              />
              <TabButton
                label="Warehouses"
                count={warehouses.length}
                active={active_tab === 'warehouses'}
                onClick={() => {
                  setSelectedUnit(null);
                  vm.setActiveTab('warehouses');
                }}
              />
            </div>

            {active_tab === 'stock' ? (
              <>
                <div className="relative flex-1 min-w-0">
                  <Icon name="search" className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search serial or work order…"
                    value={vm.stock_search}
                    onChange={(e) => vm.handle_stock_search(e.target.value)}
                    className="w-full h-9 bg-[#0C1222] border border-[#18233B] rounded-lg pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
                <div className="w-full sm:w-[12rem] shrink-0">
                  <SearchableSelect
                    className="w-full"
                    size="sm"
                    options={vm.product_options}
                    value={vm.filter_product_code || ''}
                    onChange={(next) => vm.setFilterProductCode(next || '')}
                    placeholder="All Products"
                    menuPlacement="bottom"
                    isClearable
                    isSearchable
                  />
                </div>
                <div className="w-full sm:w-[8.5rem] shrink-0">
                  <SearchableSelect
                    className="w-full"
                    size="sm"
                    options={PAGE_SIZE_OPTIONS}
                    value={vm.page_size}
                    onChange={(next) => vm.handle_page_size(next ?? DEFAULT_PAGE_SIZE)}
                    placeholder="Page Size"
                    menuPlacement="bottom"
                    isSearchable={false}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="relative flex-1 min-w-0">
                  <Icon name="search" className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search name, code, or address…"
                    value={vm.wh_search}
                    onChange={(e) => vm.handle_wh_search(e.target.value)}
                    className="w-full h-9 bg-[#0C1222] border border-[#18233B] rounded-lg pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                  />
                </div>
                <div className="w-full sm:w-[12rem] shrink-0">
                  <SearchableSelect
                    className="w-full"
                    size="sm"
                    options={(vm.warehouse_locations || []).map((city) => ({ value: city, label: city }))}
                    value={vm.wh_filter_location || ''}
                    onChange={(next) => vm.handle_wh_location_filter(next || '')}
                    placeholder="All Locations"
                    menuPlacement="bottom"
                    isClearable
                    isSearchable
                  />
                </div>
                {canWriteInventory ? (
                  <button
                    type="button"
                    onClick={vm.open_wh_create}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/30 border border-red-500/40 shrink-0"
                  >
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    New Warehouse
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full">
        <FormError message={vm.stock_error_message} />

        {active_tab === 'stock' && (
          <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left border-collapse text-xs">
                <thead>
                  <tr className={TABLE_HEAD_CLASS}>
                    <th className={TABLE_TH_CLASS}>Serial</th>
                    <th className={TABLE_TH_CLASS}>Product</th>
                    <th className={TABLE_TH_CLASS}>Work order</th>
                    <th className={TABLE_TH_CLASS}>Warehouse</th>
                    <th className={TABLE_TH_CLASS}>Location</th>
                    <th className={TABLE_TH_CLASS}>Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18233B]/70">
                  {vm.stock_loading ? (
                    SKELETON_ROWS.map((_, i) => (
                      <tr key={i}>
                        {Array(STOCK_COL_COUNT).fill(null).map((__, j) => (
                          <td key={j} className="px-4 py-3"><div className="h-4 w-3/4 skeleton rounded" /></td>
                        ))}
                      </tr>
                    ))
                  ) : vm.stock_items.length === 0 ? (
                    <tr>
                      <td colSpan={STOCK_COL_COUNT} className="px-6 py-16 text-center">
                        <EmptyState
                          icon="package"
                          title="No completed stock found"
                          description={vm.stock_error_message
                            ? 'Completed stock could not be loaded. Try refresh.'
                            : 'Try adjusting filters. Units come from completed work orders.'}
                        />
                      </td>
                    </tr>
                  ) : vm.stock_items.map((row, index) => {
                    const isSelected = Boolean(
                      selectedUnit
                      && (
                        (selectedUnit.id && selectedUnit.id === row.id)
                        || (
                          selectedUnit.serial_number
                          && selectedUnit.serial_number === row.serial_number
                          && !row.id
                        )
                      ),
                    );
                    return (
                      <tr
                        key={unit_row_key(row, index)}
                        className={`${TABLE_ROW_CLASS}${isSelected ? ' bg-brand-500/12' : ''}`}
                        onClick={() => setSelectedUnit(row)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedUnit(row);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        aria-label={`Open details for ${row.serial_number || 'unit'}`}
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-red-400 whitespace-nowrap">
                          {row.serial_number || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-100">{row.product_name || '—'}</div>
                          <div className="font-mono text-[10px] text-slate-500 mt-0.5">{row.product_code || '—'}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                          {row.work_order_number || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                          {row.putaway_warehouse_name || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 max-w-[18rem]">
                          {row.location || row.putaway_full_path || '—'}
                          {row.putaway_bin_code ? (
                            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                              Bin {row.putaway_bin_code}
                              {row.putaway_zone_name ? ` · ${row.putaway_zone_name}` : ''}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 font-mono text-[10px] whitespace-nowrap">
                          {row.completed_at ? new Date(row.completed_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={vm.stock_page}
              total_pages={vm.stock_meta.total_pages}
              total_count={vm.stock_meta.total_count}
              page_size={vm.api_page_size}
              on_page_change={vm.setStockPage}
              is_fetching={vm.stock_fetching}
            />
          </div>
        )}

        {active_tab === 'warehouses' && (
          <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left border-collapse text-xs">
                <thead>
                  <tr className={TABLE_HEAD_CLASS}>
                    <th className={TABLE_TH_CLASS}>Warehouse</th>
                    <th className={TABLE_TH_CLASS}>Code</th>
                    <th className={TABLE_TH_CLASS}>Type</th>
                    <th className={TABLE_TH_CLASS}>Location</th>
                    <th className={TABLE_TH_CLASS}>Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18233B]/70">
                  {vm.wh_loading ? (
                    SKELETON_ROWS.map((_, i) => (
                      <tr key={i}>
                        {Array(5).fill(null).map((__, j) => (
                          <td key={j} className="px-4 py-3"><div className="h-4 w-3/4 skeleton rounded" /></td>
                        ))}
                      </tr>
                    ))
                  ) : vm.filtered_warehouses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-16 text-center">
                        <EmptyState
                          icon="factory"
                          title={warehouses.length === 0 ? 'No warehouses found' : 'No matching warehouses'}
                          description={
                            warehouses.length === 0
                              ? 'Create a warehouse to start tracking stock locations.'
                              : 'Try a different name or location filter.'
                          }
                        />
                      </td>
                    </tr>
                  ) : vm.filtered_warehouses.map((w) => (
                    <tr key={w._id} className={TABLE_ROW_CLASS}>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{w.name}</div>
                        {w.address ? (
                          <div className="text-[10px] text-slate-500 truncate max-w-[16rem] mt-0.5">{w.address}</div>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-400 whitespace-nowrap">{w.code || '—'}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-mono bg-[#121A2E] text-slate-300 border border-[#18233B]">
                          {w.warehouse_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">{w.city || '—'}</td>
                      <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">{w.region || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      <InventoryUnitDetailDrawer
        unit={selectedUnit}
        onClose={() => setSelectedUnit(null)}
      />

      {vm.wh_modal === 'create' && (
        <Modal title="New Warehouse" onClose={() => vm.setWhModal(null)}>
          <form onSubmit={vm.handle_wh_submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormInput
                label="Name"
                required
                value={vm.wh_form.name}
                onChange={(e) => vm.setWhForm((f) => ({ ...f, name: e.target.value }))}
              />
              <FormInput
                label="Code"
                required
                value={vm.wh_form.code}
                onChange={(e) => vm.setWhForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                inputClassName="uppercase"
              />
              <FormSelect
                label="Type"
                required
                value={vm.wh_form.warehouse_type}
                onChange={(e) => vm.setWhForm((f) => ({ ...f, warehouse_type: e.target.value }))}
              >
                {WAREHOUSE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </FormSelect>
              <FormInput
                label="City"
                value={vm.wh_form.city}
                onChange={(e) => vm.setWhForm((f) => ({ ...f, city: e.target.value }))}
              />
            </div>
            <FormInput
              label="Address"
              value={vm.wh_form.address}
              onChange={(e) => vm.setWhForm((f) => ({ ...f, address: e.target.value }))}
            />
            <FormError message={vm.wh_form_error} />
            <FormActions
              onCancel={() => vm.setWhModal(null)}
              submitLabel="Create Warehouse"
              submittingLabel="Creating"
              isSubmitting={vm.create_wh_mut.isPending}
              values={vm.wh_form}
              requiredFields={['name', 'code']}
            />
          </form>
        </Modal>
      )}

      <OnboardingGuide ready user={user} tourId="inventory" />
    </div>
  );
}
