import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchKycApplications,
  fetchKycApplication,
  transitionKycState,
  updateKycProfile,
  uploadKycDocumentFile,
  createKycApplication,
  fetchKycDocumentTypes,
} from '../../models/kycModel';
import { fetchActiveOnboardingForm, KYC_FORM_KEY } from '../../models/onboardingFormModel';
import { fetchRetailerById, DIRECTORY_SUMMARY_QUERY_KEY } from '../../models/retailerModel';
import Modal from '../components/Modal';
import TablePagination from '../components/TablePagination';
import EmptyState from '../components/EmptyState';
import Icon from '../components/Icon';
import SearchableSelect from '../components/SearchableSelect';
import DynamicFormRenderer from '../components/DynamicFormRenderer';
import KycDocumentUploadPanel from '../components/kyc/KycDocumentUploadPanel';
import KycApplicationView from '../components/kyc/KycApplicationView';
import { KYC_DOCUMENT_TYPES } from '../components/kyc/kycDocumentConfig';
import { RetailerNeedingKycSelect } from '../components/EntitySearchSelect';
import { FormTextarea, FormError, FormSuccess, FormActions } from '../components/forms';
import SuccessToast from '../components/SuccessToast';
import { usePermissions } from '../../hooks/usePermissions';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { validateKycAnswers } from '../../lib/kycAnswerValidation';

/** Shared pill styles — same display label must share the same colors. */
const KYC_PILL_SUBMITTED = 'bg-blue-900/40 text-blue-300';
const KYC_PILL_PENDING = 'bg-amber-900/40 text-amber-300';
const KYC_PILL_APPROVED = 'bg-emerald-900/40 text-emerald-300';
const KYC_PILL_REJECTED = 'bg-red-900/40 text-red-300';

const STATE_COLORS = {
  // All of these render as "Submitted" — keep one blue style.
  APPLICATION: KYC_PILL_SUBMITTED,
  DOCUMENTS_UPLOADED: KYC_PILL_SUBMITTED,
  SUBMITTED: KYC_PILL_SUBMITTED,
  PENDING: KYC_PILL_PENDING,
  IN_PROGRESS: KYC_PILL_PENDING,
  UNDER_REVIEW: KYC_PILL_PENDING,
  CREDIT_ASSESSED: KYC_PILL_PENDING,
  AGREEMENT_SENT: KYC_PILL_PENDING,
  AGREEMENT_SIGNED: KYC_PILL_PENDING,
  SUSPENDED: KYC_PILL_PENDING,
  ACTIVE: KYC_PILL_APPROVED,
  APPROVED: KYC_PILL_APPROVED,
  REJECTED: KYC_PILL_REJECTED,
};

const KYC_STATE_FILTERS = [
  { key: '', label: 'All', count_key: 'ALL' },
  { key: 'SUBMITTED', label: 'Submitted', count_key: 'SUBMITTED' },
  { key: 'PENDING', label: 'Pending', count_key: 'PENDING' },
  { key: 'APPROVED', label: 'Approved', count_key: 'APPROVED' },
  { key: 'REJECTED', label: 'Rejected', count_key: 'REJECTED' },
];

const KYC_STATE_LABELS = {
  APPLICATION: 'Submitted',
  DOCUMENTS_UPLOADED: 'Submitted',
  SUBMITTED: 'Submitted',
  PENDING: 'Pending',
  IN_PROGRESS: 'Pending',
  UNDER_REVIEW: 'Pending',
  CREDIT_ASSESSED: 'Pending',
  AGREEMENT_SENT: 'Pending',
  AGREEMENT_SIGNED: 'Pending',
  SUSPENDED: 'Pending',
  ACTIVE: 'Approved',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const KYC_PARTNER_TYPE_OPTIONS = [
  { value: 'ALL', label: 'All Eligible Types' },
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'CORPORATE', label: 'Corporate' },
];

const PAGE_SIZE_ALL = 'ALL';
const PAGE_SIZE_ALL_API_VALUE = 1000;
const KYC_PAGE_SIZE_OPTIONS = [
  { value: 10, label: '10 / Page' },
  { value: 20, label: '20 / Page' },
  { value: 50, label: '50 / Page' },
  { value: 100, label: '100 / Page' },
  { value: PAGE_SIZE_ALL, label: 'All' },
];

const DEFAULT_KYC_PAGE_SIZE = 20;

const FILTER_CHIP_ACTIVE =
  'px-2.5 py-1 rounded text-xs transition font-semibold bg-red-600 !text-white shadow-sm';
const FILTER_CHIP_IDLE =
  'px-2.5 py-1 rounded text-xs transition font-medium text-content-muted hover:text-content hover:bg-brand-500/10';

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 168;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

function KycRowActions({ onView, onApprove, onReject, canDecide = false }) {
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
      const menu_height = menu?.offsetHeight || 80;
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
  }, [open]);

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

  return (
    <div ref={rootRef} className="relative inline-flex items-center justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Row actions"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={ROW_MENU_TRIGGER_CLASS}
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
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onView?.();
            }}
            className={ROW_MENU_ITEM_CLASS}
          >
            <Icon name="eye" className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
            View
          </button>
          {canDecide && onApprove && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onApprove?.();
              }}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              Approve
            </button>
          )}
          {canDecide && onReject && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onReject?.();
              }}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="x" className="w-3.5 h-3.5 text-red-500 dark:text-red-400 shrink-0" />
              Reject
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Mirrors backend VALID_TRANSITIONS — Approve only from SUBMITTED. */
const KYC_TRANSITIONS = {
  APPLICATION: ['SUBMITTED', 'REJECTED'],
  DOCUMENTS_UPLOADED: ['SUBMITTED', 'REJECTED'],
  SUBMITTED: ['PENDING', 'ACTIVE', 'REJECTED'],
  PENDING: ['SUBMITTED', 'REJECTED'],
  IN_PROGRESS: ['SUBMITTED', 'REJECTED'],
  UNDER_REVIEW: ['SUBMITTED', 'PENDING', 'REJECTED'],
  CREDIT_ASSESSED: ['SUBMITTED', 'PENDING', 'REJECTED'],
  AGREEMENT_SENT: ['SUBMITTED', 'PENDING', 'REJECTED'],
  AGREEMENT_SIGNED: ['SUBMITTED', 'REJECTED'],
  ACTIVE: ['SUSPENDED'],
  APPROVED: [],
  SUSPENDED: ['ACTIVE', 'REJECTED'],
  REJECTED: [],
};

const FORM_SEED_KEYS = [
  'cnic_number',
  'tax_registration_type',
  'ntn_number',
  'ftn_number',
  'fbr_strn',
  'business_name',
  'territory',
  'city',
  'bank_name',
  'bank_account',
  'iban',
];

function getKycDecisionTargets(state) {
  const key = String(state || '').toUpperCase();
  const transitions = KYC_TRANSITIONS[key] || [];
  // Approve is only valid from exact SUBMITTED (not Pending / draft buckets).
  const canApprove = key === 'SUBMITTED' && transitions.includes('ACTIVE');
  const canReject = transitions.includes('REJECTED');
  return { canApprove, canReject, transitions };
}

function kycHasSupportingDocument(app) {
  if (!app) return false;
  if (Array.isArray(app.documents) && app.documents.length > 0) return true;
  if (app.documents_min_met) return true;
  return (Number(app.documents_uploaded_total) || Number(app.documents_uploaded_required) || 0) >= 1;
}

function kycFormLooksComplete(app, form, formValues) {
  if (!form?.fields?.length) {
    const cnic = app?.cnic_number || formValues?.cnic_number || app?.form_responses?.cnic_number;
    const business = app?.business_name || formValues?.business_name || app?.form_responses?.business_name;
    const iban = app?.iban || formValues?.iban || app?.form_responses?.iban;
    return Boolean(String(cnic || '').trim() && String(business || '').trim() && String(iban || '').trim());
  }
  const values = {
    ...(app?.form_responses || {}),
    ...(formValues || {}),
  };
  for (const key of FORM_SEED_KEYS) {
    if ((values[key] == null || values[key] === '') && app?.[key]) values[key] = app[key];
  }
  return validateKycAnswers(form, values).valid;
}

function approveBlockedReason(app, form, formValues) {
  const state = String(app?.state || '').toUpperCase();
  if (state !== 'SUBMITTED') {
    return 'Only Submitted KYC applications can be approved. Complete the form and submit it first.';
  }
  if (!kycHasSupportingDocument(app)) {
    return 'Attach at least one supporting document before approving KYC.';
  }
  if (!kycFormLooksComplete(app, form, formValues)) {
    return 'KYC form is incomplete. Fill all required Identity & Tax and Banking fields, then submit before approving.';
  }
  return null;
}

const LOCKED_KYC_STATES = new Set(['ACTIVE', 'APPROVED', 'REJECTED']);
const FEEDBACK_AUTO_DISMISS_MS = 5000;

function StateBadge({ state }) {
  const key = String(state || '').toUpperCase();
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATE_COLORS[key] || 'bg-slate-700 text-slate-300'}`}>
      {KYC_STATE_LABELS[key] || key.replace(/_/g, ' ') || '—'}
    </span>
  );
}

function formatKycStateLabel(state) {
  if (!state) return '—';
  const key = String(state).toUpperCase();
  return KYC_STATE_LABELS[key] || key.replace(/_/g, ' ');
}

function getApiErrorMessage(err, fallback) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.response?.data?.error_description
    || err?.message
    || fallback;
}

function seedFormValues(detail) {
  const seeded = { ...(detail?.form_responses || {}) };
  for (const key of FORM_SEED_KEYS) {
    if (!seeded[key] && detail?.[key]) seeded[key] = detail[key];
  }
  if (!seeded.business_name && detail?.partner_name) {
    seeded.business_name = detail.partner_name;
  }
  // Infer tax registration type for older KYC rows that only stored NTN/FTN.
  if (!seeded.tax_registration_type) {
    if (seeded.ntn_number) seeded.tax_registration_type = 'NTN';
    else if (seeded.ftn_number) seeded.tax_registration_type = 'FTN';
  }
  return seeded;
}

function stripInternalFormKeys(values) {
  const next = { ...values };
  delete next._error;
  return next;
}

export default function KycPage() {
  const qc = useQueryClient();
  const { can_write } = usePermissions();
  const canWriteKyc = can_write('KYC');
  /** Approve/reject — SP_KYC_APPROVE (Sales Person with CREATE only cannot decide). */
  const canApproveKyc = can_write('KYC_APPROVE');
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_KYC_PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [partnerTypeFilter, setPartnerTypeFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  /** view = read-only dossier from table; edit = Start KYC / continue workflow */
  const [detailMode, setDetailMode] = useState('view');
  const debouncedSearch = useDebouncedValue(search);
  const [error, setError] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [formError, setFormError] = useState(null);
  const [serverFieldErrors, setServerFieldErrors] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [docType, setDocType] = useState('CNIC');
  const [uploadError, setUploadError] = useState(null);
  const [uploadSuccess, setUploadSuccess] = useState(null);
  const [uploadResetKey, setUploadResetKey] = useState(0);
  /** Sticky modal banner — survives section remounts (e.g. transition form disappearing). */
  const [feedback, setFeedback] = useState(null);
  const feedbackTimerRef = useRef(null);

  const [startKycOpen, setStartKycOpen] = useState(false);
  const [startRetailerId, setStartRetailerId] = useState(null);
  const [startRetailerOption, setStartRetailerOption] = useState(null);
  const [startKycError, setStartKycError] = useState(null);
  /** Admin decision from table: { id, action: 'ACTIVE'|'REJECTED', partnerName } */
  const [decisionModal, setDecisionModal] = useState(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [decisionError, setDecisionError] = useState(null);
  const [toast, setToast] = useState(null);

  const clearFeedbackTimer = () => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  };

  const showToast = ({ title, message, variant = 'success' } = {}) => {
    if (!message) return;
    setToast({
      title: title || (variant === 'error' ? 'Cannot approve' : 'Success'),
      message,
      variant,
    });
  };

  const showFeedback = (type, message) => {
    if (!message) return;
    clearFeedbackTimer();
    setFeedback({ type, message });
    if (type === 'success') {
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, FEEDBACK_AUTO_DISMISS_MS);
    }
  };

  const clearActionMessages = () => {
    clearFeedbackTimer();
    setFeedback(null);
    setError(null);
    setFormError(null);
    setServerFieldErrors(null);
    setFormSuccess(null);
    setUploadError(null);
    setUploadSuccess(null);
  };

  useEffect(() => () => clearFeedbackTimer(), []);

  useEffect(() => {
    const id = searchParams.get('id');
    setSelectedId(id || null);
    if (id) setDetailMode((prev) => (prev === 'edit' ? prev : 'view'));
  }, [searchParams]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const openApplication = (id) => {
    if (!id) return;
    setDetailMode('view');
    setSelectedId(id);
    setSearchParams({ id: String(id) });
    clearActionMessages();
  };

  const closeApplication = () => {
    setSelectedId(null);
    setDetailMode('view');
    clearActionMessages();
    setFormValues({});
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next);
  };

  const apiPageSize = pageSize === PAGE_SIZE_ALL ? PAGE_SIZE_ALL_API_VALUE : pageSize;
  const listPage = pageSize === PAGE_SIZE_ALL ? 1 : page;

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['kyc-applications', listPage, apiPageSize, stateFilter, partnerTypeFilter, debouncedSearch],
    queryFn: () => fetchKycApplications({
      page: listPage,
      page_size: apiPageSize,
      ...(stateFilter ? { state: stateFilter } : {}),
      ...(partnerTypeFilter && partnerTypeFilter !== 'ALL' ? { partner_type: partnerTypeFilter } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    }),
  });

  const { data: detail, isLoading: detailLoading, isFetching: detailFetching } = useQuery({
    queryKey: ['kyc-application', selectedId],
    queryFn: () => fetchKycApplication(selectedId),
    enabled: Boolean(selectedId),
  });

  const { data: activeForm } = useQuery({
    queryKey: ['kyc-form-active', KYC_FORM_KEY],
    queryFn: () => fetchActiveOnboardingForm({ form_key: KYC_FORM_KEY }),
    staleTime: 60_000,
  });

  const { data: kycDocTypes = [] } = useQuery({
    queryKey: ['kyc-document-types'],
    queryFn: () => fetchKycDocumentTypes(),
    staleTime: 60_000,
  });

  const docTypeLabelMap = useMemo(() => {
    const map = {};
    for (const row of kycDocTypes) {
      if (row?.key) map[String(row.key).toUpperCase()] = row.label || row.key;
    }
    return map;
  }, [kycDocTypes]);

  // Seed once per application open — do not reset on detail.updated_at or
  // Next/Back / document upload will wipe in-progress KYC answers.
  useEffect(() => {
    if (!detail) return;
    setFormValues(seedFormValues(detail));
    setServerFieldErrors(null);
  }, [detail?._id]);

  const isViewMode = detailMode === 'view';
  const formLocked = isViewMode || LOCKED_KYC_STATES.has(detail?.state) || !canWriteKyc;
  const hasActiveFormFields = Boolean(activeForm?.fields?.length);
  // Approve/Reject is admin-only via table actions — never on create/edit form.

  const invalidateKycDetail = () => {
    qc.invalidateQueries({ queryKey: ['kyc-application', selectedId] });
    qc.invalidateQueries({ queryKey: ['kyc-applications'] });
    qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
    qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
  };

  const transitionMut = useMutation({
    mutationFn: ({ id, payload }) => transitionKycState(id, payload),
    onSuccess: (updated, variables) => {
      if (updated && selectedId) {
        qc.setQueryData(['kyc-application', selectedId], updated);
      }
      invalidateKycDetail();
      const nextState = updated?.state || variables?.payload?.new_state;
      const successMsg = `KYC ${formatKycStateLabel(nextState)}.`;
      setDecisionModal(null);
      setDecisionNotes('');
      setDecisionError(null);
      setError(null);
      showFeedback('success', successMsg);
      showToast({
        title: nextState === 'ACTIVE' || nextState === 'APPROVED' ? 'KYC approved' : 'KYC updated',
        message: successMsg,
        variant: 'success',
      });
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, 'Decision failed.');
      const code = String(err?.response?.data?.ERROR_CODE || '');
      setError(msg);
      setDecisionError(null);
      setDecisionModal(null);
      showToast({
        title: code === 'VTAPP-PP-KYC017'
          ? 'Document required'
          : code === 'VTAPP-PP-KYC018'
            ? 'Form incomplete'
            : code === 'VTAPP-PP-KYC007'
              ? 'Cannot approve yet'
              : 'KYC update failed',
        message: msg,
        variant: 'error',
      });
    },
  });

  function openDecisionModal(app, action) {
    if (!canApproveKyc || !app?._id) return;

    if (action === 'ACTIVE') {
      const blocked = approveBlockedReason(
        app,
        activeForm,
        app?._id && selectedId && String(app._id) === String(selectedId) ? formValues : null,
      );
      if (blocked) {
        showToast({
          title: 'Cannot approve yet',
          message: blocked,
          variant: 'error',
        });
        return;
      }
    }

    setDecisionModal({
      id: app._id,
      action,
      partnerName: app.partner_name || app.company_name || app.email || 'Partner',
    });
    setDecisionNotes('');
    setDecisionError(null);
  }

  function submitDecision(e) {
    e?.preventDefault?.();
    if (!decisionModal?.id || !decisionModal?.action) return;
    const notes = String(decisionNotes || '').trim();
    if (!notes) {
      setDecisionError('Notes are required when approving or rejecting KYC.');
      return;
    }
    setDecisionError(null);
    transitionMut.mutate({
      id: decisionModal.id,
      payload: {
        new_state: decisionModal.action,
        notes,
        ...(decisionModal.action === 'REJECTED' ? { rejection_reason: notes } : {}),
      },
    });
  }

  const saveFormMut = useMutation({
    mutationFn: (payload) => updateKycProfile(selectedId, payload),
    onSuccess: (updated) => {
      if (updated && selectedId) {
        qc.setQueryData(['kyc-application', selectedId], (prev) => ({
          ...(prev || {}),
          ...updated,
          documents: updated.documents ?? prev?.documents ?? [],
        }));
      }
      invalidateKycDetail();
      setFormError(null);
      setServerFieldErrors(null);
      const successMsg = 'KYC form saved successfully.';
      setFormSuccess(successMsg);
      showFeedback('success', successMsg);
    },
    onError: (err) => {
      const fieldErrors = err?.response?.data?.DB_DATA?.field_errors;
      const hasFieldErrors = fieldErrors && Object.keys(fieldErrors).length > 0;
      const msg = hasFieldErrors
        ? 'Fix the highlighted fields before saving.'
        : getApiErrorMessage(err, 'Failed to save KYC form.');
      setServerFieldErrors(hasFieldErrors ? fieldErrors : null);
      setFormError(msg);
      setFormSuccess(null);
      showFeedback('error', msg);
    },
  });

  const uploadMut = useMutation({
    mutationFn: ({ document_type, file }) => uploadKycDocumentFile(selectedId, { document_type, file }),
    onSuccess: (updated, variables) => {
      if (updated && selectedId) {
        qc.setQueryData(['kyc-application', selectedId], updated);
      }
      invalidateKycDetail();
      const docLabel = formatKycStateLabel(variables?.document_type || 'Document');
      const successMsg = `${docLabel} uploaded successfully.`;
      setUploadError(null);
      setUploadSuccess(successMsg);
      showFeedback('success', successMsg);
      setUploadResetKey((k) => k + 1);
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, 'Document upload failed.');
      setUploadError(msg);
      setUploadSuccess(null);
      showFeedback('error', msg);
    },
  });

  const startKycMut = useMutation({
    mutationFn: async () => {
      if (!startRetailerId) throw new Error('Select a retailer');
      const retailer = await fetchRetailerById(startRetailerId);
      const partner_name = retailer?.company_name || retailer?.full_name
        || startRetailerOption?.meta?.company_name
        || startRetailerOption?.label
        || 'Retailer';
      const partner_type = String(
        retailer?.customer_type
        || startRetailerOption?.meta?.customer_type
        || startRetailerOption?.meta?.partner_type
        || 'RETAILER',
      ).toUpperCase();
      const resolved_type = ['RETAILER', 'DISTRIBUTOR', 'CORPORATE'].includes(partner_type)
        ? partner_type
        : 'RETAILER';
      return createKycApplication({
        partner_type: resolved_type,
        partner_id: startRetailerId,
        partner_name,
        partner_email: retailer?.email || startRetailerOption?.meta?.email || undefined,
        ntn_number: retailer?.ntn_number || undefined,
        business_name: retailer?.company_name || undefined,
        city: retailer?.city || startRetailerOption?.meta?.city || undefined,
      });
    },
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ['kyc-applications'] });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
      setStartKycOpen(false);
      setStartRetailerId(null);
      setStartRetailerOption(null);
      setStartKycError(null);
      const newId = doc?._id;
      if (newId) {
        setDetailMode('edit');
        setSelectedId(newId);
        setSearchParams({ id: String(newId) });
        clearActionMessages();
        showFeedback('success', 'KYC application started. Complete the form and attach documents.');
      }
    },
    onError: (err) => {
      setStartKycError(getApiErrorMessage(err, 'Failed to start KYC application.'));
    },
  });

  const rawItems = data?.items || data?.applications || [];
  const searchNeedle = String(debouncedSearch || '').trim().toLowerCase();
  const partnerNameMatches = (app) => {
    const name = String(app?.partner_name || app?.company_name || '').toLowerCase();
    return name.includes(searchNeedle);
  };
  // Client-side partner-name filter so search works even if API process is stale.
  const items = searchNeedle ? rawItems.filter(partnerNameMatches) : rawItems;
  const clientSideSearchActive = Boolean(searchNeedle) && items.length !== rawItems.length;
  const total = clientSideSearchActive
    ? items.length
    : (Number(data?.total) || 0);
  const totalPages = clientSideSearchActive
    ? 1
    : (Number(data?.total_pages) || Math.max(1, Math.ceil(total / apiPageSize) || 1));
  const apiCounts = data?.counts_by_state || {};
  const apiCountsTotal = Number(apiCounts.ALL) || 0;
  // Prefer API counts; derive from visible rows when API omits counts or search is client-only.
  const countsByState = (() => {
    if (apiCountsTotal > 0 && !clientSideSearchActive) return apiCounts;
    const next = {
      ALL: items.length,
      SUBMITTED: 0,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
    };
    for (const app of items) {
      const label = formatKycStateLabel(app?.state);
      if (label === 'Submitted') next.SUBMITTED += 1;
      else if (label === 'Pending') next.PENDING += 1;
      else if (label === 'Approved') next.APPROVED += 1;
      else if (label === 'Rejected') next.REJECTED += 1;
    }
    return next;
  })();
  const stateCount = (countKey) => Number(countsByState?.[countKey]) || 0;

  const handleFormChange = (key, val) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
    setServerFieldErrors((prev) => {
      if (!prev?.[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return Object.keys(next).length ? next : null;
    });
    if (formSuccess) setFormSuccess(null);
  };

  const handleFormSubmit = (e) => {
    e?.preventDefault?.();
    if (formLocked) return;
    setFormSuccess(null);
    const docCount = Array.isArray(detail?.documents) ? detail.documents.length : 0;
    if (docCount < 1) {
      const msg = 'Attach at least one supporting document before submitting KYC.';
      setFormError(msg);
      showFeedback('error', msg);
      return;
    }
    const responses = stripInternalFormKeys(formValues);
    saveFormMut.mutate({
      form_responses: responses,
      form_version_id: activeForm?._id || activeForm?.id,
    });
  };

  const documentTypeLabel = (value) => {
    const key = String(value || '').toUpperCase();
    return docTypeLabelMap[key]
      || KYC_DOCUMENT_TYPES.find((row) => row.value === key)?.label
      || String(value || '').replace(/_/g, ' ')
      || 'Document';
  };

  const documentsSection = detail ? (
    <div className="space-y-3">
      {detailFetching && !detailLoading && (
        <p className="text-slate-500 text-xs text-right">Refreshing documents…</p>
      )}
      {detail.documents?.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {detail.documents.map((doc, idx) => (
            <li
              key={`${doc.document_type}-${doc.elephant_record_id || doc.file_url || idx}`}
              className="flex items-center justify-between gap-3 rounded-lg bg-surface-900/50 border border-surface-700/40 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-white text-xs font-medium">{documentTypeLabel(doc.document_type)}</p>
                <p className="text-slate-500 text-xs truncate">{doc.file_name || 'Attached file'}</p>
              </div>
              {doc.file_url ? (
                <a
                  href={doc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-400 hover:text-brand-300 text-xs font-medium shrink-0"
                  title="Open document"
                >
                  <Icon name="eye" className="w-3.5 h-3.5" />
                  Open
                </a>
              ) : (
                <span className="text-slate-600 text-xs shrink-0">No link</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-slate-500 text-xs capitalize">No Documents Attached Yet.</p>
      )}
      {(uploadSuccess || uploadError) && (
        <div className="space-y-2">
          {uploadSuccess && <FormSuccess message={uploadSuccess} />}
          {uploadError && <FormError message={uploadError} />}
        </div>
      )}
      {!formLocked && (
        <KycDocumentUploadPanel
          key={uploadResetKey}
          partnerName={detail.partner_name || detail.company_name || 'partner'}
          partnerType={detail.partner_type}
          documentType={docType}
          hideSectionTitle
          onDocumentTypeChange={(type) => {
            setDocType(type);
            setUploadError(null);
          }}
          onUpload={({ document_type, file }) => {
            setUploadSuccess(null);
            setUploadError(null);
            uploadMut.mutate({ document_type, file });
          }}
          isUploading={uploadMut.isPending}
          uploadError={null}
        />
      )}
    </div>
  ) : null;

  return (
    <div className="px-8 py-6 space-y-6">
      {toast?.message ? (
        <SuccessToast
          title={toast.title}
          message={toast.message}
          variant={toast.variant || 'success'}
          onClose={() => setToast(null)}
        />
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-white normal-case">KYC Applications</h2>
          <p className="text-slate-400 text-xs mt-1 leading-relaxed normal-case">
            Submit and maintain partner KYC. Only users with KYC approve permission can approve or reject.
          </p>
        </div>
        {canWriteKyc && (
        <button
          type="button"
          onClick={() => {
            setStartKycOpen(true);
            setStartKycError(null);
          }}
          data-onboarding="partners-kyc"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white font-semibold text-xs bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 shadow-md shadow-red-950/50 border border-red-500/40 transition whitespace-nowrap normal-case"
        >
          <Icon name="plus" className="w-4 h-4" />
          Start KYC
        </button>
        )}
      </div>

      <div className="flex flex-col gap-3 pt-1" data-purpose="kyc-search-and-filters">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative w-full lg:flex-1 lg:min-w-[18rem] lg:max-w-xl">
            <Icon name="search" className="w-4 h-4 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by partner name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#0C1222] border border-[#18233B] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition normal-case"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="flex items-center gap-1.5 bg-[#0C1222] p-1 border border-[#18233B] rounded-lg flex-wrap w-fit max-w-full shrink-0">
            {KYC_STATE_FILTERS.map((filter) => {
              const active = stateFilter === filter.key;
              const count = stateCount(filter.count_key);
              return (
                <button
                  key={filter.key || 'all'}
                  type="button"
                  onClick={() => {
                    setStateFilter(filter.key);
                    setPage(1);
                  }}
                  className={active ? FILTER_CHIP_ACTIVE : FILTER_CHIP_IDLE}
                >
                  {filter.label}{' '}
                  <span className={active ? 'text-[10px] !text-white/80' : 'text-[10px] text-content-subtle'}>
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <SearchableSelect
            className="w-full"
            size="sm"
            options={KYC_PARTNER_TYPE_OPTIONS}
            value={partnerTypeFilter}
            onChange={(next) => {
              setPartnerTypeFilter(next || 'ALL');
              setPage(1);
            }}
            placeholder="All Partner Types"
            isSearchable
          />
          <SearchableSelect
            className="w-full"
            size="sm"
            options={KYC_PAGE_SIZE_OPTIONS}
            value={pageSize}
            onChange={(next) => {
              setPageSize(next ?? DEFAULT_KYC_PAGE_SIZE);
              setPage(1);
            }}
            placeholder="Page Size"
            isSearchable={false}
          />
        </div>
      </div>

      <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl" data-purpose="kyc-table-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#18233B] bg-[#121A2E]/90 text-[11px] font-bold tracking-wider uppercase text-slate-400 font-mono">
                <th className="py-3 px-4" scope="col">Partner</th>
                <th className="py-3 px-3" scope="col">Type</th>
                <th className="py-3 px-3" scope="col">KYC Status</th>
                <th className="py-3 px-3" scope="col">Documents</th>
                <th className="py-3 px-3" scope="col">Updated</th>
                <th className="py-3 px-4 text-right" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18233B]/70 text-xs font-medium text-slate-300">
              {isLoading ? (
                Array(5).fill(null).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="py-3 px-4"><div className="h-8 skeleton rounded" /></td></tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <EmptyState
                      icon="fileText"
                      title="No KYC Applications Found"
                      description="Try another search or filter, or start KYC for a retailer."
                    />
                  </td>
                </tr>
              ) : (
                items.map(app => {
                  const docPct = Number(app.documents_progress_pct);
                  const progress = Number.isFinite(docPct)
                    ? Math.max(0, Math.min(100, docPct))
                    : 0;
                  const uploaded = Number(app.documents_uploaded_required) || 0;
                  const required = Number(app.documents_required) || 1;
                  const decisions = getKycDecisionTargets(app.state);
                  const canDecideRow = canApproveKyc && (decisions.canApprove || decisions.canReject);
                  return (
                  <tr
                    key={app._id}
                    className="hover:bg-[#121A2E]/50 transition duration-150 cursor-pointer"
                    onClick={() => openApplication(app._id)}
                  >
                    <td className="py-3 px-4 text-white">{app.partner_name || app.company_name || app.email || app._id}</td>
                    <td className="py-3 px-3 text-slate-400 capitalize">{app.partner_type || '—'}</td>
                    <td className="py-3 px-3"><StateBadge state={app.state} /></td>
                    <td className="py-3 px-3 min-w-[7.5rem]">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span className="font-mono">{progress}%</span>
                          <span className="normal-case">{uploaded}/{required}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
                          <div
                            className={`h-full rounded-full transition-all ${progress >= 100 ? 'bg-emerald-500' : progress > 0 ? 'bg-sky-500' : 'bg-slate-600'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-500 text-xs">
                      {app.updated_at ? new Date(app.updated_at).toLocaleString() : '—'}
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <KycRowActions
                        canDecide={canDecideRow}
                        onView={() => openApplication(app._id)}
                        onApprove={decisions.canApprove
                          ? () => openDecisionModal(app, 'ACTIVE')
                          : null}
                        onReject={decisions.canReject
                          ? () => openDecisionModal(app, 'REJECTED')
                          : null}
                      />
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={listPage}
          page_size={apiPageSize}
          total_count={total}
          total_pages={totalPages}
          on_page_change={setPage}
          is_fetching={isFetching && !isLoading}
        />
      </div>

      {selectedId && (
        <Modal
          onClose={closeApplication}
          title={isViewMode ? 'View KYC Application' : 'KYC Application'}
          size="2xl"
          headerActions={
            detail && !detailLoading ? (
              isViewMode ? (
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {canApproveKyc && (() => {
                    const decisions = getKycDecisionTargets(detail.state);
                    if (!decisions.canApprove && !decisions.canReject) return null;
                    return (
                      <>
                        {decisions.canApprove && (
                          <button
                            type="button"
                            onClick={() => openDecisionModal(detail, 'ACTIVE')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                                       bg-emerald-600 hover:bg-emerald-500 text-white transition-colors capitalize"
                            aria-label="Approve KYC"
                          >
                            <Icon name="checkCircle" className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {decisions.canReject && (
                          <button
                            type="button"
                            onClick={() => openDecisionModal(detail, 'REJECTED')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                                       border border-red-500/40 bg-red-950/40 hover:bg-red-900/50 text-red-300 transition-colors capitalize"
                            aria-label="Reject KYC"
                          >
                            <Icon name="x" className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </>
                    );
                  })()}
                  {canWriteKyc && !LOCKED_KYC_STATES.has(String(detail.state || '').toUpperCase()) && (
                    <button
                      type="button"
                      onClick={() => {
                        clearActionMessages();
                        setDetailMode('edit');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                                 bg-brand-600 hover:bg-brand-500 text-white transition-colors capitalize"
                      aria-label="Edit KYC application"
                    >
                      <Icon name="edit" className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    clearActionMessages();
                    setDetailMode('view');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                             border border-default bg-surface-900 hover:border-brand-500/40 text-content transition-colors capitalize"
                  aria-label="Back to view"
                >
                  <Icon name="eye" className="w-3.5 h-3.5" />
                  View
                </button>
              )
            ) : null
          }
          banner={
            feedback?.type === 'success' ? (
              <FormSuccess message={feedback.message} className="mb-4" />
            ) : feedback?.type === 'error' ? (
              <FormError message={feedback.message} className="mb-4" />
            ) : null
          }
        >
          {detailLoading ? (
            <div className="p-6 text-center text-slate-400 animate-pulse">Loading…</div>
          ) : detail && isViewMode ? (
            <KycApplicationView
              detail={detail}
              form={activeForm}
              formValues={formValues}
              StateBadge={StateBadge}
            />
          ) : detail ? (
            <div className="kyc-application-form space-y-5">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-500">Partner:</span> <span className="text-white ml-2">{detail.partner_name || detail.company_name || '—'}</span></div>
                <div><span className="text-slate-500">State:</span> <span className="ml-2"><StateBadge state={detail.state} /></span></div>
                <div><span className="text-slate-500">Type:</span> <span className="text-white ml-2 capitalize">{detail.partner_type || '—'}</span></div>
                <div><span className="text-slate-500">Email:</span> <span className="text-white ml-2">{detail.partner_email || detail.email || '—'}</span></div>
              </div>

              {/* ── Dynamic KYC form (+ Documents before Continue/Save) ── */}
              <div className="pt-3 border-t border-surface-700/40 space-y-3">
                <h4 className="text-sm font-semibold text-white">KYC Form</h4>
                {!hasActiveFormFields ? (
                  <>
                    <p className="text-slate-400 text-xs">
                      No KYC form published yet. Configure one under Settings → KYC Form Builder.
                    </p>
                    <div className="bg-surface-800 rounded-xl border border-slate-700/40 p-4 space-y-3">
                      <p className="text-white font-semibold text-sm">Supporting Documents</p>
                      {documentsSection}
                    </div>
                  </>
                ) : (
                  <DynamicFormRenderer
                    form={activeForm}
                    values={formValues}
                    onChange={handleFormChange}
                    onSubmit={handleFormSubmit}
                    submitting={saveFormMut.isPending}
                    errorMessage={formError}
                    serverFieldErrors={serverFieldErrors}
                    successMessage={formSuccess}
                    submitLabel={formLocked ? 'View only' : 'Submit KYC'}
                    nextLabel="Next"
                    readOnly={formLocked}
                    afterFields={documentsSection}
                    afterFieldsStepTitle="Supporting Documents"
                    afterFieldsStepSubtitle="Upload required documents on this step, then submit KYC."
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-slate-500 capitalize">Application Not Found</div>
          )}
        </Modal>
      )}

      {decisionModal && (
        <Modal
          stacked
          title={decisionModal.action === 'REJECTED' ? 'Reject KYC' : 'Approve KYC'}
          onClose={() => {
            if (transitionMut.isPending) return;
            setDecisionModal(null);
            setDecisionNotes('');
            setDecisionError(null);
          }}
          size="md"
          footer={(
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
              <button
                type="button"
                disabled={transitionMut.isPending}
                onClick={() => {
                  setDecisionModal(null);
                  setDecisionNotes('');
                  setDecisionError(null);
                }}
                className="btn-secondary min-h-[36px] px-4 py-1.5 text-sm rounded-lg w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="kyc-decision-form"
                disabled={transitionMut.isPending || !String(decisionNotes || '').trim()}
                className={`min-h-[36px] px-4 py-1.5 text-sm rounded-lg font-semibold text-white w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed ${
                  decisionModal.action === 'REJECTED'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {transitionMut.isPending
                  ? (decisionModal.action === 'REJECTED' ? 'Rejecting…' : 'Approving…')
                  : (decisionModal.action === 'REJECTED' ? 'Submit Rejection' : 'Submit Approval')}
              </button>
            </div>
          )}
        >
          <form id="kyc-decision-form" onSubmit={submitDecision} className="space-y-4">
            <div className={`rounded-xl border p-4 flex items-start gap-3 ${
              decisionModal.action === 'REJECTED'
                ? 'border-red-500/30 bg-red-950/20'
                : 'border-emerald-500/30 bg-emerald-950/20'
            }`}
            >
              <span className={`inline-flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${
                decisionModal.action === 'REJECTED'
                  ? 'bg-red-500/15 text-red-400'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}
              >
                <Icon
                  name={decisionModal.action === 'REJECTED' ? 'x' : 'checkCircle'}
                  className="w-5 h-5"
                />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-white text-sm font-semibold">
                  {decisionModal.partnerName}
                </p>
                <p className="text-slate-400 text-xs leading-relaxed normal-case">
                  {decisionModal.action === 'REJECTED'
                    ? 'Add a rejection note explaining why this KYC is being rejected. Notes are required.'
                    : 'Add an approval note for this KYC decision. Notes are required.'}
                </p>
              </div>
            </div>

            <FormTextarea
              label={decisionModal.action === 'REJECTED' ? 'Rejection Note' : 'Approval Note'}
              required
              value={decisionNotes}
              onChange={(e) => {
                setDecisionNotes(e.target.value);
                setDecisionError(null);
              }}
              rows={4}
              placeholder={decisionModal.action === 'REJECTED'
                ? 'Explain why this KYC is being rejected…'
                : 'Explain why this KYC is being approved…'}
            />
            {(decisionError || error) && <FormError message={decisionError || error} />}
          </form>
        </Modal>
      )}

      {startKycOpen && (
        <Modal
          title="Start KYC"
          onClose={() => {
            setStartKycOpen(false);
            setStartKycError(null);
            setStartRetailerId(null);
            setStartRetailerOption(null);
          }}
          size="md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!startRetailerId) {
                setStartKycError('Select a retailer.');
                return;
              }
              startKycMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="block text-sm text-slate-300">Partner</label>
                <div className="relative group shrink-0">
                  <button
                    type="button"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
                    aria-label="Start KYC help"
                  >
                    <Icon name="info" className="w-3 h-3" />
                  </button>
                  <div
                    role="tooltip"
                    className={[
                      'absolute left-0 top-full z-30 mt-1.5 w-[min(100vw-3rem,18rem)]',
                      'rounded-xl border border-surface-600/50 bg-surface-900 px-3 py-2.5 shadow-xl',
                      'opacity-0 invisible translate-y-1 pointer-events-none',
                      'transition-all duration-150',
                      'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
                      'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
                    ].join(' ')}
                  >
                    <p className="text-slate-300 text-xs leading-relaxed normal-case">
                      Only Retailer, Distributor, and Corporate partners without a KYC application. End User and Installer are not KYC-eligible.
                    </p>
                  </div>
                </div>
              </div>
              <RetailerNeedingKycSelect
                compact
                value={startRetailerId}
                selectedOption={startRetailerOption}
                onChange={(id, option) => {
                  setStartRetailerId(id);
                  setStartRetailerOption(option);
                  setStartKycError(null);
                }}
                placeholder="Search Partners Needing KYC…"
              />
            </div>
            {startKycError && <FormError message={startKycError} />}
            <FormActions
              compact
              onCancel={() => {
                setStartKycOpen(false);
                setStartKycError(null);
              }}
              submitLabel="Start KYC"
              submittingLabel="Starting"
              isSubmitting={startKycMut.isPending}
              extraDisabled={!startRetailerId}
            />
          </form>
        </Modal>
      )}
    </div>
  );
}
