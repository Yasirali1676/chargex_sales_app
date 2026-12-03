/**
 * PriceListsPage — Dynamic battery variant pricing (Settings).
 *
 * Lets Sales Portal admins set/override PO/SO line prices per battery variant
 * and (optionally) per partner type. Rows without a custom price show the
 * static catalog default (is_custom: false) — orders keep using that default
 * until an admin sets one here.
 */

import React from 'react';
import { usePriceListViewModel } from '../../../viewmodels/usePriceListViewModel';
import {
  FormSelect,
  FormError,
  FormSection,
} from '../../components/forms';
import { usePermissions } from '../../../hooks/usePermissions';

const PARTNER_TYPE_OPTIONS = [
  { value: 'ALL',         label: 'All partners' },
  { value: 'RETAILER',    label: 'Retailers only' },
  { value: 'DISTRIBUTOR', label: 'Distributors only' },
];

function formatCurrency(value) {
  const num = Number(value || 0);
  return `PKR ${num.toLocaleString('en-PK')}`;
}

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

const CHIP_BASE = 'inline-flex px-2 py-0.5 rounded-md text-xs font-medium border';
const CHIP_NEUTRAL = `${CHIP_BASE} bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/50 dark:text-slate-300 dark:border-slate-600/40`;
const CHIP_MUTED = `${CHIP_BASE} bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-700/40 dark:text-slate-500 dark:border-slate-600/30`;
const CHIP_CUSTOM = `${CHIP_BASE} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/40`;

function PartnerTypeBadge({ partner_type }) {
  const label = PARTNER_TYPE_OPTIONS.find(o => o.value === partner_type)?.label || partner_type;
  return (
    <span className={CHIP_NEUTRAL}>
      {label}
    </span>
  );
}

function CustomBadge({ is_custom }) {
  if (!is_custom) {
    return (
      <span className={CHIP_MUTED}>
        Default
      </span>
    );
  }
  return (
    <span className={CHIP_CUSTOM}>
      Custom
    </span>
  );
}

function EditPriceForm({ editing, form, setForm, form_error, onSubmit, onCancel, is_saving }) {
  return (
    <FormSection className="mb-6">
      <h3 className="text-sm font-medium text-slate-200 mb-3">
        {editing.is_custom ? 'Update price' : 'Set custom price'} — {editing.label}
      </h3>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormSelect
            label="Applies to"
            value={form.partner_type}
            onChange={(e) => setForm(f => ({ ...f, partner_type: e.target.value }))}
            helperText="Tier-specific prices override 'All partners' for that tier only."
          >
            {PARTNER_TYPE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </FormSelect>

          <div>
            <label className="block text-sm text-slate-300 mb-1.5">
              Unit price (PKR) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              min="1"
              step="1"
              required
              className="input"
              value={form.unit_price_pkr}
              onChange={(e) => setForm(f => ({ ...f, unit_price_pkr: e.target.value }))}
              placeholder={String(editing.default_unit_price_pkr)}
            />
            <p className="text-slate-500 text-xs mt-1">
              Default is {formatCurrency(editing.default_unit_price_pkr)}.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm text-slate-300 mb-1.5">Notes (optional)</label>
          <input
            type="text"
            className="input"
            value={form.notes}
            onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
            placeholder="e.g. Q1 2027 price revision"
          />
        </div>

        <FormError message={form_error} />

        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <button type="button" onClick={onCancel} className="settings-btn-secondary sm:flex-none">
            Cancel
          </button>
          <button type="submit" disabled={is_saving} className="settings-btn-primary flex-1 sm:flex-none">
            {is_saving ? 'Saving…' : 'Save price'}
          </button>
        </div>
      </form>
    </FormSection>
  );
}

function HistoryModal({ row, items, isLoading, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-surface-700/60 bg-surface-850 shadow-2xl p-6 max-h-[80vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-white">
          Price history — {row.label} <span className="text-slate-500 text-sm">({row.partner_type})</span>
        </h3>

        {isLoading && <p className="text-slate-400 text-sm mt-4">Loading history…</p>}
        {!isLoading && items.length === 0 && (
          <p className="text-slate-400 text-sm mt-4">No price changes recorded yet.</p>
        )}
        {!isLoading && items.length > 0 && (
          <div className="mt-4 space-y-3">
            {items.slice().reverse().map((entry, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-surface-900 border border-surface-700/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-medium">{formatCurrency(entry.unit_price_pkr)}</span>
                  <span className="text-slate-500 text-xs">{formatDate(entry.changed_at)}</span>
                </div>
                <div className="text-slate-500 text-xs mt-1">
                  by {entry.changed_by_name || entry.changed_by_oneid || 'unknown'}
                </div>
                {entry.notes && <div className="text-slate-400 text-xs mt-1">{entry.notes}</div>}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end mt-6">
          <button type="button" onClick={onClose} className="settings-btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PriceListsPage() {
  const vm = usePriceListViewModel();
  const { can_write } = usePermissions();
  const canWritePrices = can_write('PRICE_LISTS');

  return (
    <div className="settings-page">
      {vm.history_modal && (
        <HistoryModal
          row={vm.history_modal.row}
          items={vm.history_items}
          isLoading={vm.history_loading}
          onClose={vm.close_history}
        />
      )}

      <div className="settings-page-header mb-0">
        <div className="min-w-0">
          <h2 className="settings-page-title">Price Lists</h2>
          <p className="settings-page-desc">
            Set battery variant prices used on new Purchase Orders — for all partners, or a
            specific tier (Retailers / Distributors). Rows marked <code className="text-slate-300">Default</code>{' '}
            use the static catalog price until you set one here.
          </p>
        </div>
      </div>

      {canWritePrices && vm.editing && (
        <EditPriceForm
          editing={vm.editing}
          form={vm.form}
          setForm={vm.setForm}
          form_error={vm.form_error}
          onSubmit={vm.handle_submit}
          onCancel={vm.close_editor}
          is_saving={vm.is_saving}
        />
      )}

      <div className="settings-panel">
        <div className="settings-panel-head">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-slate-200">Battery variants</h3>
          </div>
        </div>

        {vm.isLoading && (
          <p className="px-5 py-8 text-slate-400 text-sm text-center">Loading price lists…</p>
        )}
        {vm.isError && (
          <p className="px-5 py-8 text-red-400 text-sm text-center">
            Could not load price lists. Check your permissions (SP_PRICE_LISTS_VIEW).
          </p>
        )}

        {!vm.isLoading && !vm.isError && (
          <>
            <div className="settings-mobile-list">
              {vm.rows.map((row) => (
                <div key={`${row.variant_key}_${row.partner_type}_${row._id || 'default'}`} className="settings-mobile-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-slate-200 font-medium">{row.label}</div>
                      <div className="text-slate-500 text-xs mt-0.5 font-mono">{row.sku_code}</div>
                    </div>
                    <CustomBadge is_custom={row.is_custom} />
                  </div>
                  <div className="flex items-center gap-2">
                    <PartnerTypeBadge partner_type={row.partner_type} />
                    <span className="text-slate-200 font-medium">{formatCurrency(row.unit_price_pkr)}</span>
                  </div>
                  <div className="text-slate-500 text-xs">Updated {formatDate(row.updated_at)}</div>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {canWritePrices && (
                    <button type="button" onClick={() => vm.open_editor(row)} className="text-brand-400 hover:text-brand-300 text-xs font-medium">
                      {row.is_custom ? 'Edit' : 'Set price'}
                    </button>
                    )}
                    {row.is_custom && (
                      <>
                        <button type="button" onClick={() => vm.open_history(row)} className="text-slate-400 hover:text-slate-300 text-xs font-medium">
                          History
                        </button>
                        {canWritePrices && (
                        <button
                          type="button"
                          onClick={() => vm.handle_deactivate(row)}
                          disabled={vm.is_deactivating}
                          className="text-amber-400 hover:text-amber-300 text-xs font-medium"
                        >
                          Revert to default
                        </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="settings-table-wrap">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="text-left text-slate-500 text-xs border-b border-surface-700/40">
                    <th className="px-5 py-3 font-medium">Variant</th>
                    <th className="px-5 py-3 font-medium">SKU</th>
                    <th className="px-5 py-3 font-medium">Applies to</th>
                    <th className="px-5 py-3 font-medium">Price</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Updated</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vm.rows.map((row) => (
                    <tr key={`${row.variant_key}_${row.partner_type}_${row._id || 'default'}`} className="border-b border-surface-700/30 last:border-0 hover:bg-surface-800/30">
                      <td className="px-5 py-3.5 text-slate-200 font-medium">{row.label}</td>
                      <td className="px-5 py-3.5 font-mono text-slate-400 text-xs">{row.sku_code}</td>
                      <td className="px-5 py-3.5"><PartnerTypeBadge partner_type={row.partner_type} /></td>
                      <td className="px-5 py-3.5 text-slate-200 font-medium whitespace-nowrap">
                        {formatCurrency(row.unit_price_pkr)}
                        {row.is_custom && row.unit_price_pkr !== row.default_unit_price_pkr && (
                          <span className="text-slate-500 text-xs ml-2 line-through">
                            {formatCurrency(row.default_unit_price_pkr)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5"><CustomBadge is_custom={row.is_custom} /></td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs whitespace-nowrap">{formatDate(row.updated_at)}</td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {canWritePrices && (
                        <button type="button" onClick={() => vm.open_editor(row)} className="text-brand-400 hover:text-brand-300 text-xs font-medium mr-3">
                          {row.is_custom ? 'Edit' : 'Set price'}
                        </button>
                        )}
                        {row.is_custom && (
                          <>
                            <button type="button" onClick={() => vm.open_history(row)} className="text-slate-400 hover:text-slate-300 text-xs font-medium mr-3">
                              History
                            </button>
                            {canWritePrices && (
                            <button
                              type="button"
                              onClick={() => vm.handle_deactivate(row)}
                              disabled={vm.is_deactivating}
                              className="text-amber-400 hover:text-amber-300 text-xs font-medium"
                            >
                              Revert
                            </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
