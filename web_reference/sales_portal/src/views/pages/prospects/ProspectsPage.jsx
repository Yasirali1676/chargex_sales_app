import React, { useState } from 'react';
import { useProspectsViewModel } from '../../../viewmodels/useProspectsViewModel';
import { usePermissions } from '../../../hooks/usePermissions';
import TablePagination from '../../components/TablePagination';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import SuccessToast from '../../components/SuccessToast';
import Modal from '../../components/Modal';
import FormError from '../../components/forms/FormError';
import ProspectFilters, { PROSPECT_TYPE_OPTIONS } from '../../components/prospects/ProspectFilters';
import ProspectStatusBadge from '../../components/prospects/ProspectStatusBadge';
import ProspectForm from '../../components/prospects/ProspectForm';
import ProspectEditForm from '../../components/prospects/ProspectEditForm';
import ProspectDetailDrawer from '../../components/prospects/ProspectDetailDrawer';

const SKELETON_ROWS = Array(6).fill(null);
const COL_COUNT = 8;

const TYPE_BADGE = {
  RETAILER:    'bg-sky-500/15 text-sky-300 border-sky-500/30',
  DISTRIBUTOR: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  CORPORATE:   'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  INSTALLER:   'bg-amber-500/15 text-amber-300 border-amber-500/30',
  END_USER:    'bg-violet-500/15 text-violet-300 border-violet-500/30',
};

function prospect_type_label(type) {
  const key = String(type || '').toUpperCase();
  return PROSPECT_TYPE_OPTIONS.find((o) => o.value === key)?.label
    || (key ? key.replace(/_/g, ' ') : '—');
}

function format_follow_up(value) {
  if (!value) return '—';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '—';
  }
}

function display_cell(value) {
  const text = value == null ? '' : String(value).trim();
  return text || '—';
}

function list_error_message(err) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.message
    || 'Failed to load leads.';
}

/**
 * Prospects list, create, detail, edit, status update, and soft delete (Phase 2C Step 4).
 */
export default function ProspectsPage() {
  const vm = useProspectsViewModel();
  const { can_write, can_update, can_delete } = usePermissions();
  const canCreate = can_write('PROSPECTS');
  const canUpdate = can_update('PROSPECTS');
  const canDelete = can_delete('PROSPECTS');
  const [create_open, setCreateOpen] = useState(false);
  const [edit_open, setEditOpen] = useState(false);
  const [delete_confirm, setDeleteConfirm] = useState(false);
  const [delete_error, setDeleteError] = useState(null);
  const [toast, setToast] = useState(null);

  function showToast({ title, message, variant = 'success' }) {
    setToast({
      title: title || (variant === 'error' ? 'Error' : 'Success'),
      message: message || '',
      variant,
    });
  }

  const {
    items,
    total,
    total_pages,
    page,
    page_size,
    search,
    status,
    prospect_type,
    city,
    follow_up,
    isLoading,
    isError,
    list_error,
    refetch_list,
    create_mut,
    update_mut,
    status_mut,
    delete_mut,
    detail_id,
    setDetailId,
    detail,
    detail_loading,
    detail_error,
    detail_query_error,
    refetch_detail,
  } = vm;

  function open_detail(row) {
    const id = row?._id ? String(row._id) : '';
    if (id) {
      setEditOpen(false);
      setDeleteConfirm(false);
      setDeleteError(null);
      setDetailId(id);
    }
  }

  function close_detail() {
    setEditOpen(false);
    setDeleteConfirm(false);
    setDeleteError(null);
    setDetailId(null);
  }

  const has_active_filters = Boolean(
    String(search || '').trim()
    || status
    || prospect_type
    || String(city || '').trim()
    || follow_up
  );

  async function handle_create_submit(payload) {
    const doc = await create_mut.mutateAsync(payload);
    setCreateOpen(false);
    showToast({
      title: 'Lead created',
      message: doc?.business_name
        ? `${doc.business_name} was added successfully.`
        : 'Lead was added successfully.',
    });
    return doc;
  }

  async function handle_update_submit(payload) {
    const id = detail_id || (detail?._id ? String(detail._id) : '');
    if (!id) {
      const err = new Error('Lead not found.');
      err.response = {
        status: 404,
        data: {
          ERROR_CODE: 'VTAPP-PP-PRSP001',
          ERROR_DESCRIPTION: 'Lead not found.',
        },
      };
      throw err;
    }

    try {
      const doc = await update_mut.mutateAsync({ id, data: payload });
      setEditOpen(false);
      showToast({
        title: 'Lead updated',
        message: doc?.business_name
          ? `${doc.business_name} was saved successfully.`
          : 'Lead was saved successfully.',
      });
      await refetch_detail();
      return doc;
    } catch (err) {
      const status_code = err?.response?.status;
      const code = String(err?.response?.data?.ERROR_CODE || '');
      if (status_code === 404 || code === 'VTAPP-PP-PRSP001') {
        setEditOpen(false);
        await refetch_detail();
      }
      throw err;
    }
  }

  function is_status_conflict(err) {
    const status_code = err?.response?.status;
    const code = String(err?.response?.data?.ERROR_CODE || '');
    const filter = String(err?.response?.data?.ERROR_FILTER || '');
    return status_code === 409
      || code === 'VTAPP-PP-PRSP014'
      || filter === 'STATUS_CONFLICT'
      || String(err?.code || '') === 'STATUS_CONFLICT';
  }

  function is_not_found(err) {
    const status_code = err?.response?.status;
    const code = String(err?.response?.data?.ERROR_CODE || '');
    return status_code === 404 || code === 'VTAPP-PP-PRSP001';
  }

  async function handle_delete_confirm() {
    if (delete_mut.isPending) return;

    const id = detail_id || (detail?._id ? String(detail._id) : '');
    if (!id) {
      setDeleteError('Lead not found.');
      return;
    }

    setDeleteError(null);
    const business_name = detail?.business_name || 'Lead';

    try {
      await delete_mut.mutateAsync(id);
      setDeleteConfirm(false);
      setEditOpen(false);
      setDetailId(null);
      showToast({
        title: 'Lead deactivated',
        message: `${business_name} was removed from the active list.`,
      });
    } catch (err) {
      const status_code = err?.response?.status;
      const code = String(err?.response?.data?.ERROR_CODE || '');
      const message = err?.response?.data?.ERROR_DESCRIPTION
        || err?.message
        || 'Failed to delete lead.';

      if (status_code === 404 || code === 'VTAPP-PP-PRSP001') {
        setDeleteConfirm(false);
        setEditOpen(false);
        setDetailId(null);
        showToast({
          title: 'Lead unavailable',
          message,
          variant: 'error',
        });
        return;
      }

      setDeleteError(message);
      showToast({ title: 'Could not deactivate', message, variant: 'error' });
    }
  }

  async function handle_status_submit({ status: next_status, notes } = {}) {
    const id = detail_id || (detail?._id ? String(detail._id) : '');
    if (!id) {
      const err = new Error('Lead not found.');
      err.response = {
        status: 404,
        data: {
          ERROR_CODE: 'VTAPP-PP-PRSP001',
          ERROR_DESCRIPTION: 'Lead not found.',
        },
      };
      throw err;
    }

    try {
      const doc = await status_mut.mutateAsync({
        id,
        status: next_status,
        notes,
      });
      showToast({
        title: 'Status updated',
        message: doc?.status
          ? `Lead status is now ${String(doc.status).replace(/_/g, ' ')}.`
          : 'Lead status was updated successfully.',
      });
      await refetch_detail();
      return doc;
    } catch (err) {
      if (is_status_conflict(err)) {
        showToast({
          title: 'Status conflict',
          message: 'Status changed by another user. Refreshing latest data…',
          variant: 'error',
        });
        await Promise.all([refetch_detail(), refetch_list()]);
        const conflict = new Error('Status changed by another user. Refreshing latest data…');
        conflict.response = {
          status: 409,
          data: {
            ERROR_CODE: 'VTAPP-PP-PRSP014',
            ERROR_DESCRIPTION: 'Status changed by another user. Refreshing latest data…',
          },
        };
        throw conflict;
      }
      if (is_not_found(err)) {
        setEditOpen(false);
        close_detail();
        showToast({
          title: 'Lead unavailable',
          message: err?.response?.data?.ERROR_DESCRIPTION
            || 'Lead not found or no longer accessible.',
          variant: 'error',
        });
      }
      throw err;
    }
  }

  const lead_count = Number(total) || 0;

  return (
    <div className="flex flex-col min-h-full w-full bg-[#070B12]">
      {toast?.message && (
        <SuccessToast
          title={toast.title}
          message={toast.message}
          variant={toast.variant || 'success'}
          onClose={() => setToast(null)}
        />
      )}

      <div className="w-full flex-shrink-0 px-8 pt-5 pb-0 border-b border-[#141B2D] bg-[#070B12]/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-extrabold text-white tracking-tight">Leads Management</h1>
              <span className="px-2 py-0.5 rounded-full bg-[#0C1222] border border-[#18233B] text-slate-300 text-[11px] font-mono">
                {lead_count} {lead_count === 1 ? 'Lead' : 'Leads'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 capitalize">
              Pre-partner leads — search, filter, and track follow-ups.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {canCreate ? (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white font-semibold text-xs bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/50 border border-red-500/40 transition"
              >
                <Icon name="plus" className="w-4 h-4" />
                New Lead
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-8 py-6 space-y-5 w-full flex-1 min-h-0">
        <ProspectFilters
          search={search}
          onSearchChange={vm.setSearch}
          prospect_type={prospect_type}
          onProspectTypeChange={vm.setProspectType}
          status={status}
          onStatusChange={vm.setStatus}
          city={city}
          onCityChange={vm.setCity}
          follow_up={follow_up}
          onFollowUpChange={vm.setFollowUp}
          onRefresh={refetch_list}
          isRefreshing={isLoading}
        />

        {isError && (
          <div className="rounded-xl border border-red-900/40 bg-red-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-red-300 text-sm">{list_error_message(list_error)}</p>
            <button
              type="button"
              onClick={() => refetch_list()}
              className="btn-primary text-sm self-start shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl" data-purpose="prospects-table-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#18233B] bg-[#121A2E]/90 text-[11px] font-bold tracking-wider uppercase text-slate-400 font-mono">
                  <th className="py-3 px-4" scope="col">Business Name</th>
                  <th className="py-3 px-3" scope="col">Type</th>
                  <th className="py-3 px-3" scope="col">Contact Person</th>
                  <th className="py-3 px-3" scope="col">Phone</th>
                  <th className="py-3 px-3" scope="col">Email</th>
                  <th className="py-3 px-3" scope="col">City</th>
                  <th className="py-3 px-3" scope="col">Status</th>
                  <th className="py-3 px-4" scope="col">Next Follow-up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18233B]/70 text-xs font-medium text-slate-300">
                {isLoading ? (
                  SKELETON_ROWS.map((_, i) => (
                    <tr key={`sk-${i}`}>
                      {Array(COL_COUNT).fill(null).map((__, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-slate-700/40 rounded animate-pulse w-3/4" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : isError ? (
                  <tr>
                    <td colSpan={COL_COUNT} className="text-center px-4 py-12">
                      <EmptyState
                        icon="trendingUp"
                        title="Could not load leads"
                        description="Use Retry above, or refresh after checking your connection."
                      />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={COL_COUNT} className="text-center px-4 py-12">
                      <EmptyState
                        icon="trendingUp"
                        title={has_active_filters ? 'No matching leads' : 'No leads yet'}
                        description={
                          has_active_filters
                            ? 'Try adjusting search or filters to see more results.'
                            : 'Leads you create will appear here.'
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((row) => {
                    const type_key = String(row.prospect_type || '').toUpperCase();
                    const type_class = TYPE_BADGE[type_key] || 'bg-slate-700/50 text-slate-300 border-slate-600/40';
                    return (
                      <tr
                        key={row._id}
                        role="button"
                        tabIndex={0}
                        onClick={() => open_detail(row)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            open_detail(row);
                          }
                        }}
                        className="hover:bg-[#121A2E]/50 transition duration-150 cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            className="font-bold text-white text-xs tracking-tight truncate max-w-[14rem] text-left hover:text-emerald-300 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              open_detail(row);
                            }}
                          >
                            {display_cell(row.business_name)}
                          </button>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${type_class}`}>
                            {prospect_type_label(row.prospect_type)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-200 truncate max-w-[10rem]">
                          {display_cell(row.contact_person)}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                          {display_cell(row.phone)}
                        </td>
                        <td className="py-3 px-3 text-slate-400 truncate max-w-[12rem]">
                          {display_cell(row.email)}
                        </td>
                        <td className="py-3 px-3 text-slate-200">
                          {display_cell(row.city)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <ProspectStatusBadge status={row.status} />
                        </td>
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap font-mono text-[11px]">
                          {format_follow_up(row.next_follow_up_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!isError && (
            <TablePagination
              page={page}
              page_size={page_size}
              total_pages={total_pages}
              total_count={total}
              on_page_change={vm.setPage}
              is_fetching={isLoading}
            />
          )}
        </div>
      </div>

      {create_open && canCreate && (
        <ProspectForm
          onClose={() => setCreateOpen(false)}
          isSubmitting={create_mut.isPending}
          onSubmit={handle_create_submit}
          onToast={showToast}
        />
      )}

      <ProspectDetailDrawer
        open={Boolean(detail_id)}
        onClose={close_detail}
        detail={detail}
        isLoading={detail_loading}
        isError={detail_error}
        error={detail_query_error}
        onRetry={() => refetch_detail()}
        canEdit={canUpdate}
        onEdit={() => {
          if (canUpdate && detail) setEditOpen(true);
        }}
        canUpdateStatus={canUpdate}
        onStatusSubmit={handle_status_submit}
        onStatusError={showToast}
        statusSubmitting={status_mut.isPending}
        canDelete={canDelete}
        onDelete={() => {
          if (canDelete && detail) {
            setDeleteError(null);
            setDeleteConfirm(true);
          }
        }}
      />

      {edit_open && canUpdate && detail && (
        <ProspectEditForm
          detail={detail}
          onClose={() => setEditOpen(false)}
          isSubmitting={update_mut.isPending}
          onSubmit={handle_update_submit}
          onToast={showToast}
        />
      )}

      {delete_confirm && canDelete && detail && (
        <Modal
          title="Confirm Deactivation"
          onClose={() => {
            if (!delete_mut.isPending) {
              setDeleteConfirm(false);
              setDeleteError(null);
            }
          }}
          size="sm"
          stacked
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Deactivate lead{' '}
              <strong className="text-white">{detail.business_name || 'this lead'}</strong>?
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              This soft-deletes the lead: it is deactivated and removed from the active list.
              It is not permanently erased.
            </p>
            <FormError message={delete_error} />
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={delete_mut.isPending}
                onClick={() => {
                  setDeleteConfirm(false);
                  setDeleteError(null);
                }}
                className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={delete_mut.isPending}
                onClick={handle_delete_confirm}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {delete_mut.isPending ? 'Deactivating…' : 'Deactivate'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
