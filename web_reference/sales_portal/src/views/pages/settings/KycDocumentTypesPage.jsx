/**
 * KycDocumentTypesPage — Settings catalog for KYC supporting Document Type options.
 * Active types appear in the KYC upload dropdown; soft-delete deactivates a type.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchKycDocumentTypes,
  createKycDocumentType,
  updateKycDocumentType,
  deleteKycDocumentType,
} from '../../../models/kycModel';
import { usePermissions } from '../../../hooks/usePermissions';
import Icon from '../../components/Icon';
import {
  FormInput,
  FormTextarea,
  FormSelect,
  FormError,
  FormActions,
} from '../../components/forms';

const CHIP_BASE = 'inline-flex px-2 py-0.5 rounded-md text-xs font-medium border';
const CHIP_ACTIVE = `${CHIP_BASE} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/40`;
const CHIP_INACTIVE = `${CHIP_BASE} bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/50 dark:text-slate-400 dark:border-slate-600/40`;

const EMPTY_FORM = { label: '', summary: '', sort_order: '', is_active: 'true' };

const PAGE_HELP = [
  'Manage the Document Type options shown when uploading supporting documents on a KYC application.',
  'Only active types appear in the dropdown.',
  'At least one document (any type) is required to submit KYC.',
].join(' ');

const INFO_TOOLTIP_CLASS = [
  'absolute left-0 top-full z-30 mt-1.5 w-[min(100vw-3rem,18rem)]',
  'rounded-xl border border-default bg-surface-800 px-3 py-2.5 shadow-xl',
  'opacity-0 invisible translate-y-1 pointer-events-none',
  'transition-all duration-150',
  'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
  'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
].join(' ');

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 168;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

function PageInfoHint({ label, text }) {
  if (!text) return null;
  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-default bg-surface-900/70 text-content-muted hover:text-sky-600 dark:hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={label || 'Help'}
      >
        <Icon name="info" className="w-3 h-3" />
      </button>
      <div role="tooltip" className={INFO_TOOLTIP_CLASS}>
        <p className="text-content-muted text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

function StatusBadge({ is_active }) {
  return (
    <span className={is_active ? CHIP_ACTIVE : CHIP_INACTIVE}>
      {is_active ? 'Active' : 'Inactive'}
    </span>
  );
}

function DocTypeRowActions({
  isActive,
  busy,
  onEdit,
  onActivate,
  onDeactivate,
  onDelete,
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return undefined;

    function position_menu() {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const menu_height = menu?.offsetHeight || 96;
      const menu_width = Math.max(menu?.offsetWidth || 0, ROW_MENU_MIN_WIDTH_PX);
      const space_below = window.innerHeight - rect.bottom - ROW_MENU_VIEWPORT_PAD_PX;
      const space_above = rect.top - ROW_MENU_VIEWPORT_PAD_PX;
      const open_upward = space_below < menu_height && space_above > space_below;

      let top = open_upward
        ? rect.top - menu_height - 4
        : rect.bottom + 4;
      top = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(top, window.innerHeight - menu_height - ROW_MENU_VIEWPORT_PAD_PX),
      );

      let left = rect.right - menu_width;
      left = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(left, window.innerWidth - menu_width - ROW_MENU_VIEWPORT_PAD_PX),
      );

      setMenuStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        minWidth: `${ROW_MENU_MIN_WIDTH_PX}px`,
        zIndex: 90,
      });
    }

    position_menu();
    const frame = requestAnimationFrame(position_menu);
    window.addEventListener('resize', position_menu);
    window.addEventListener('scroll', position_menu, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', position_menu);
      window.removeEventListener('scroll', position_menu, true);
    };
  }, [open, isActive, busy]);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      const in_trigger = rootRef.current?.contains(e.target);
      const in_menu = menuRef.current?.contains(e.target);
      if (!in_trigger && !in_menu) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function close_and(action) {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={rootRef} className="relative inline-flex items-center justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Document type actions"
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        className={`${ROW_MENU_TRIGGER_CLASS} disabled:opacity-50`}
      >
        <Icon name="moreVertical" className="w-4 h-4" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={menuStyle || { position: 'fixed', visibility: 'hidden' }}
          className={ROW_MENU_PANEL_CLASS}
        >
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={() => close_and(onEdit)}
            className={`${ROW_MENU_ITEM_CLASS} disabled:opacity-50`}
          >
            <Icon name="edit" className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            Edit
          </button>
          {isActive ? (
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => close_and(onDeactivate)}
              className={`${ROW_MENU_ITEM_CLASS} disabled:opacity-50`}
            >
              <Icon name="lock" className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              Deactivate
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => close_and(onActivate)}
              className={`${ROW_MENU_ITEM_CLASS} disabled:opacity-50`}
            >
              <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              Activate
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={() => close_and(onDelete)}
            className={`${ROW_MENU_ITEM_CLASS} text-red-600 dark:text-red-500 hover:bg-red-500/10 disabled:opacity-50`}
          >
            <Icon name="trash" className="w-3.5 h-3.5 text-red-600 dark:text-red-500 shrink-0" />
            Delete
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function KycDocumentTypesPage() {
  const queryClient = useQueryClient();
  const { can_write } = usePermissions();
  const canWrite = can_write('ONBOARDING_FORM');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setEditingKey(null);
    setForm(EMPTY_FORM);
    setError(null);
  }

  function beginCreate() {
    setEditingId(null);
    setEditingKey(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError(null);
  }

  function beginEdit(row) {
    setEditingId(row._id);
    setEditingKey(row.key || null);
    setForm({
      label: row.label || '',
      summary: row.summary || '',
      sort_order: row.sort_order != null ? String(row.sort_order) : '',
      is_active: row.is_active === false ? 'false' : 'true',
    });
    setShowForm(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const { data: items = [], isLoading, isError } = useQuery({
    queryKey: ['kyc-document-types'],
    queryFn: () => fetchKycDocumentTypes(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['kyc-document-types'] });
    queryClient.invalidateQueries({ queryKey: ['kyc-document-types-active'] });
  };

  const createMut = useMutation({
    mutationFn: createKycDocumentType,
    onSuccess: () => {
      invalidate();
      resetForm();
      setMessage('Document type added.');
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to add document type.');
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => updateKycDocumentType(id, payload),
    onSuccess: (_data, variables) => {
      invalidate();
      const payload = variables?.payload || {};
      const isFormSave = Boolean(variables?.from_form);
      if (isFormSave) {
        resetForm();
        setMessage('Document type updated.');
      } else if (payload.is_active === true) {
        setMessage('Document type activated.');
      } else if (payload.is_active === false) {
        setMessage('Document type deactivated.');
      } else {
        setMessage('Document type updated.');
      }
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to update document type.');
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteKycDocumentType,
    onSuccess: () => {
      invalidate();
      setMessage('Document type deleted.');
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to delete document type.');
    },
  });

  const rowBusy = updateMut.isPending || deleteMut.isPending;
  const formBusy = createMut.isPending || (updateMut.isPending && Boolean(editingId));
  const isEditing = Boolean(editingId);

  function handleSubmit(e) {
    e?.preventDefault?.();
    setError(null);
    const label = String(form.label || '').trim();
    if (!label) {
      setError('Label is required.');
      return;
    }
    const payload = {
      label,
      summary: String(form.summary || '').trim() || null,
      sort_order: form.sort_order !== '' ? Number(form.sort_order) : undefined,
      is_active: form.is_active !== 'false',
    };
    if (isEditing) {
      updateMut.mutate({ id: editingId, payload, from_form: true });
      return;
    }
    createMut.mutate({
      ...payload,
      summary: payload.summary || undefined,
    });
  }

  return (
    <div className="settings-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="settings-page-title !mb-0">KYC Document Types</h2>
          <PageInfoHint label="KYC Document Types help" text={PAGE_HELP} />
        </div>
        {canWrite && !showForm && (
          <button
            type="button"
            className="settings-btn-primary shrink-0 !w-auto !py-1.5 !px-3 !text-xs !rounded-lg min-h-[32px] h-8"
            onClick={beginCreate}
          >
            Add type
          </button>
        )}
      </div>

      {message && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/40 dark:bg-emerald-900/20 dark:text-emerald-300 px-4 py-3 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4">
          <FormError message={error} />
        </div>
      )}

      {showForm && canWrite && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 rounded-2xl border border-default bg-surface-850/40 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-content text-sm font-semibold">
              {isEditing ? 'Edit document type' : 'New document type'}
            </p>
            {isEditing && editingKey && (
              <code className="text-[11px] text-content-muted">{editingKey}</code>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormInput
              label="Label"
              required
              value={form.label}
              onChange={(e) => setForm((prev) => ({ ...prev, label: e.target.value }))}
              placeholder="e.g. Letter Head"
            />
            <FormInput
              label="Sort order"
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm((prev) => ({ ...prev, sort_order: e.target.value }))}
              placeholder="100"
            />
          </div>
          <FormTextarea
            label="Summary"
            value={form.summary}
            onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
            placeholder="Short help text shown beside the upload field"
            rows={2}
          />
          <FormSelect
            label="Status"
            required
            value={form.is_active}
            onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.value }))}
          >
            <option value="true">Active — show in KYC upload dropdown</option>
            <option value="false">Inactive — hide from dropdown</option>
          </FormSelect>
          <FormActions
            onCancel={resetForm}
            submitLabel={isEditing ? 'Save changes' : 'Save type'}
            isSubmitting={formBusy}
            values={form}
            requiredFields={['label']}
          />
        </form>
      )}

      {isLoading && (
        <p className="text-content-muted text-sm">Loading document types…</p>
      )}
      {isError && (
        <FormError message="Failed to load document types." />
      )}

      {!isLoading && !isError && (
        <div className="rounded-2xl border border-default overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-900/80 text-content-muted text-left text-xs uppercase tracking-wide">
                <th className="px-4 py-3 font-medium">Label</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Key</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-700/40">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-content-muted">
                    No document types yet. Add one to populate the KYC upload dropdown.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const isActive = row.is_active !== false;
                  return (
                    <tr key={row._id} className="bg-surface-850/40 hover:bg-surface-800/40 transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-content font-medium">{row.label}</p>
                        {row.summary && (
                          <p className="text-content-muted text-xs mt-0.5 line-clamp-2">{row.summary}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <code className="text-xs text-content-muted">{row.key}</code>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge is_active={isActive} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canWrite ? (
                          <DocTypeRowActions
                            isActive={isActive}
                            busy={rowBusy}
                            onEdit={() => beginEdit(row)}
                            onActivate={() => updateMut.mutate({
                              id: row._id,
                              payload: { is_active: true },
                            })}
                            onDeactivate={() => updateMut.mutate({
                              id: row._id,
                              payload: { is_active: false },
                            })}
                            onDelete={() => {
                              if (window.confirm(`Delete "${row.label}"? It will no longer appear in the KYC dropdown.`)) {
                                deleteMut.mutate(row._id);
                              }
                            }}
                          />
                        ) : (
                          <span className="text-content-muted text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
