/**
 * OnboardingFormBuilderPage — Admin dynamic form builder for retailer KYC.
 * Supports add / edit / delete for steps and fields with validation.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchActiveOnboardingForm,
  fetchFormVersions,
  createFormDraft,
  updateFormDraft,
  publishFormVersion,
  deleteFormDraft,
  KYC_FORM_KEY,
} from '../../../models/onboardingFormModel';
import {
  FIELD_TYPES,
  emptyStep,
  emptyField,
  cloneForm,
  validateKycForm,
  buildSavePayload,
  countFieldsInStep,
  normalizeFieldKey,
} from '../../../lib/kycFormBuilderValidation';
import { usePermissions } from '../../../hooks/usePermissions';
import Modal from '../../components/Modal';
import {
  FormInput,
  FormTextarea,
  FormSelect,
  FormError,
} from '../../components/forms';

const OPTION_TYPES = new Set(['select', 'radio', 'checkbox']);

function StatusBadge({ status, is_active }) {
  const label = is_active ? 'ACTIVE' : (status || 'DRAFT');
  const cls = is_active
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/40'
    : status === 'DRAFT'
      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/40'
      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/50 dark:text-slate-400 dark:border-slate-600/40';
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
      {label}
    </span>
  );
}

function StepEditor({ step, index, errors, onChange, onTouch, onDelete, canDelete }) {
  return (
    <div className="rounded-xl border border-slate-700/40 bg-surface-900/40 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-white text-sm font-semibold">Step {index + 1}</p>
        {canDelete && (
          <button
            type="button"
            onClick={() => onDelete(index)}
            className="text-red-400 hover:text-red-300 text-xs font-medium"
          >
            Delete
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormInput
          label="Step key"
          required
          value={step.step_key || ''}
          onChange={(e) => {
            onTouch(`step:${index}:step_key`);
            onChange(index, { step_key: e.target.value });
          }}
          onBlur={() => onTouch(`step:${index}:step_key`)}
          placeholder="identity"
          error={errors?.step_key}
        />
        <FormInput
          label="Title"
          required
          value={step.title || ''}
          onChange={(e) => {
            onTouch(`step:${index}:title`);
            onChange(index, { title: e.target.value });
          }}
          onBlur={() => onTouch(`step:${index}:title`)}
          placeholder="Identity & Tax"
          error={errors?.title}
        />
      </div>
      <FormInput
        label="Subtitle"
        optional
        value={step.subtitle || ''}
        onChange={(e) => onChange(index, { subtitle: e.target.value })}
        placeholder="Optional helper text shown on the KYC form"
      />
    </div>
  );
}

function FieldEditor({
  field,
  index,
  steps,
  errors,
  allFieldKeys,
  onChange,
  onTouch,
  onDelete,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}) {
  const showOptions = OPTION_TYPES.has(field.field_type);
  const optionsFromParent = (field.options || []).join('\n');
  const [optionsText, setOptionsText] = useState(optionsFromParent);
  const optionsFocused = useRef(false);

  useEffect(() => {
    if (!optionsFocused.current) setOptionsText(optionsFromParent);
  }, [optionsFromParent]);

  return (
    <div className="rounded-xl border border-slate-700/40 bg-surface-900/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-white text-sm font-semibold">
          Field {index + 1}
          {field.label ? <span className="text-slate-500 font-normal"> — {field.label}</span> : null}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canMoveUp}
            onClick={() => onMoveUp(index)}
            className="text-slate-400 hover:text-white text-xs disabled:opacity-30"
            title="Move up"
          >
            ↑
          </button>
          <button
            type="button"
            disabled={!canMoveDown}
            onClick={() => onMoveDown(index)}
            className="text-slate-400 hover:text-white text-xs disabled:opacity-30"
            title="Move down"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => onDelete(index)}
            className="text-red-400 hover:text-red-300 text-xs font-medium"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <FormInput
          label="Field key"
          required
          value={field.field_key || ''}
          onChange={(e) => {
            onTouch(`field:${index}:field_key`);
            onChange(index, { field_key: e.target.value });
          }}
          onBlur={() => onTouch(`field:${index}:field_key`)}
          placeholder="cnic_number"
          helperText="Lowercase snake_case — used in API payloads"
          error={errors?.field_key}
        />
        <FormInput
          label="Label"
          required
          value={field.label || ''}
          onChange={(e) => {
            onTouch(`field:${index}:label`);
            onChange(index, { label: e.target.value });
          }}
          onBlur={() => onTouch(`field:${index}:label`)}
          placeholder="CNIC Number"
          error={errors?.label}
        />
        <FormSelect
          label="Type"
          required
          value={field.field_type || 'text'}
          error={errors?.field_type}
          onChange={(e) => {
            onTouch(`field:${index}:field_type`);
            onChange(index, {
              field_type: e.target.value,
              options: OPTION_TYPES.has(e.target.value) ? (field.options?.length ? field.options : ['Option 1']) : [],
            });
          }}
        >
          {FIELD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </FormSelect>
        <FormSelect
          label="Step"
          required
          value={String(field.step_index ?? 0)}
          error={errors?.step_index}
          onChange={(e) => {
            onTouch(`field:${index}:step_index`);
            onChange(index, { step_index: Number(e.target.value) });
          }}
        >
          {(steps || []).map((s, i) => (
            <option key={`${s.step_key}-${i}`} value={i}>
              {i + 1}. {s.title || s.step_key}
            </option>
          ))}
        </FormSelect>
        <FormInput
          label="Placeholder"
          optional
          value={field.placeholder || ''}
          onChange={(e) => onChange(index, { placeholder: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm text-slate-300 min-h-[42px] pt-6">
          <input
            type="checkbox"
            checked={!!field.required}
            onChange={(e) => onChange(index, { required: e.target.checked })}
            className="rounded border-slate-600"
          />
          Required field
        </label>
      </div>

      {showOptions && (
        <FormTextarea
          label="Options"
          required
          rows={3}
          value={optionsText}
          error={errors?.options}
          onFocus={() => { optionsFocused.current = true; }}
          onBlur={() => {
            optionsFocused.current = false;
            onTouch(`field:${index}:options`);
          }}
          onChange={(e) => {
            const nextText = e.target.value;
            setOptionsText(nextText);
            onTouch(`field:${index}:options`);
            onChange(index, {
              options: nextText.split('\n').map(s => s.trim()).filter(Boolean),
            });
          }}
          helperText="One option per line. Press Enter to add the next option."
          placeholder={'Yes\nNo\nOther'}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-700/30">
        <FormSelect
          label="Show when field"
          optional
          value={field.visible_when?.field_key || ''}
          error={errors?.visible_when}
          onChange={(e) => {
            onTouch(`field:${index}:visible_when`);
            onChange(index, {
              visible_when: {
                ...field.visible_when,
                field_key: e.target.value || null,
              },
            });
          }}
        >
          <option value="">Always visible</option>
          {allFieldKeys
            .filter(k => k !== normalizeFieldKey(field.field_key))
            .map(k => <option key={k} value={k}>{k}</option>)}
        </FormSelect>
        <FormInput
          label="Equals value"
          optional={!field.visible_when?.field_key}
          required={Boolean(field.visible_when?.field_key)}
          value={field.visible_when?.equals ?? ''}
          error={errors?.equals}
          onChange={(e) => {
            onTouch(`field:${index}:equals`);
            onChange(index, {
              visible_when: { ...field.visible_when, equals: e.target.value },
            });
          }}
          onBlur={() => onTouch(`field:${index}:equals`)}
          placeholder="Value that triggers visibility"
          disabled={!field.visible_when?.field_key}
        />
      </div>
    </div>
  );
}

export default function OnboardingFormBuilderPage() {
  const qc = useQueryClient();
  const { can_write } = usePermissions();
  const canWriteForm = can_write('ONBOARDING_FORM');
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touched, setTouched] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activeTab, setActiveTab] = useState('fields');

  const { data: activeForm, isLoading: activeLoading, isError: activeError, error: activeQueryError } = useQuery({
    queryKey: ['kyc-form-active', KYC_FORM_KEY],
    queryFn: () => fetchActiveOnboardingForm({ form_key: KYC_FORM_KEY }),
    retry: 1,
  });

  const { data: versionsData, isError: versionsError, error: versionsQueryError } = useQuery({
    queryKey: ['kyc-form-versions', KYC_FORM_KEY],
    queryFn: () => fetchFormVersions({ form_key: KYC_FORM_KEY }),
  });

  const isEditing = Boolean(draft);
  const working = draft;
  const versions = versionsData?.items || [];
  const loadError = activeQueryError?.response?.data?.ERROR_DESCRIPTION
    || versionsQueryError?.response?.data?.ERROR_DESCRIPTION
    || (activeError || versionsError ? 'Failed to load KYC form schema.' : null);

  const allFieldKeys = useMemo(
    () => (working?.fields || []).map(f => normalizeFieldKey(f.field_key)).filter(Boolean),
    [working?.fields],
  );

  const liveValidation = useMemo(
    () => (working ? validateKycForm(working) : { errors: [], formFieldErrors: {}, stepErrors: {}, fieldErrors: {}, valid: true }),
    [working],
  );

  function touch(key) {
    setTouched(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  function showFieldError(touchKey, message) {
    if (!message) return undefined;
    if (submitAttempted || touched[touchKey]) return message;
    return undefined;
  }

  function visibleStepErrors(index) {
    const row = liveValidation.stepErrors[index] || {};
    return {
      step_key: showFieldError(`step:${index}:step_key`, row.step_key),
      title: showFieldError(`step:${index}:title`, row.title),
    };
  }

  function visibleFieldErrors(index) {
    const row = liveValidation.fieldErrors[index] || {};
    return {
      field_key: showFieldError(`field:${index}:field_key`, row.field_key),
      label: showFieldError(`field:${index}:label`, row.label),
      field_type: showFieldError(`field:${index}:field_type`, row.field_type),
      step_index: showFieldError(`field:${index}:step_index`, row.step_index),
      options: showFieldError(`field:${index}:options`, row.options),
      visible_when: showFieldError(`field:${index}:visible_when`, row.visible_when),
      equals: showFieldError(`field:${index}:equals`, row.equals),
    };
  }

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => (id ? updateFormDraft(id, payload) : createFormDraft(payload)),
    onSuccess: (data) => {
      setDraft(cloneForm({ ...data, status: 'DRAFT' }));
      setMessage('Draft saved successfully.');
      setApiError(null);
      setSubmitAttempted(false);
      setTouched({});
      qc.invalidateQueries(['kyc-form-versions', KYC_FORM_KEY]);
    },
    onError: (err) => {
      const desc = err?.response?.data?.ERROR_DESCRIPTION || 'Failed to save draft.';
      setSubmitAttempted(true);
      setApiError(desc);
      focusFirstInvalidTab(validateKycForm(working));
    },
  });

  const publishMut = useMutation({
    mutationFn: (id) => publishFormVersion(id),
    onSuccess: () => {
      setMessage('KYC form published and is now active for retailer KYC reviews.');
      setDraft(null);
      setApiError(null);
      qc.invalidateQueries(['kyc-form-active', KYC_FORM_KEY]);
      qc.invalidateQueries(['kyc-form-versions', KYC_FORM_KEY]);
    },
    onError: (err) => {
      setApiError(err?.response?.data?.ERROR_DESCRIPTION || 'Failed to publish draft.');
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteFormDraft(id),
    onSuccess: () => {
      setMessage('Draft deleted.');
      setDraft(null);
      setDeleteTarget(null);
      setApiError(null);
      qc.invalidateQueries(['kyc-form-versions', KYC_FORM_KEY]);
    },
    onError: (err) => {
      setApiError(err?.response?.data?.ERROR_DESCRIPTION || 'Failed to delete draft.');
      setDeleteTarget(null);
    },
  });

  function beginDraft(source) {
    const base = cloneForm(source) || {
      form_key: KYC_FORM_KEY,
      title: 'Retailer KYC Form',
      description: '',
      steps: [emptyStep(0)],
      fields: [emptyField(0, 0)],
      status: 'DRAFT',
    };
    setDraft({
      ...base,
      status: 'DRAFT',
      is_active: false,
      _id: source?.status === 'DRAFT' ? source._id : undefined,
    });
    setMessage(null);
    setApiError(null);
    setSubmitAttempted(false);
    setTouched({});
  }

  function focusFirstInvalidTab(result) {
    if (result.formFieldErrors?.title || result.formFieldErrors?.description) {
      setActiveTab('details');
      return;
    }
    if (Object.keys(result.stepErrors || {}).length) {
      setActiveTab('steps');
      return;
    }
    if (Object.keys(result.fieldErrors || {}).length || (result.errors || []).some(e => e.includes('field'))) {
      setActiveTab('fields');
    }
  }

  function updateDraft(patch) {
    setDraft(prev => ({ ...prev, ...patch }));
  }

  function updateStep(index, patch) {
    setDraft(prev => {
      const steps = [...(prev.steps || [])];
      steps[index] = { ...steps[index], ...patch };
      return { ...prev, steps };
    });
  }

  function addStep() {
    setDraft(prev => {
      const steps = [...(prev.steps || []), emptyStep((prev.steps || []).length)];
      return { ...prev, steps };
    });
  }

  function deleteStep(index) {
    const fieldCount = countFieldsInStep(working?.fields, index);
    if (fieldCount > 0) {
      setApiError(`Cannot delete step ${index + 1} — move or delete ${fieldCount} field(s) first.`);
      return;
    }
    setDraft(prev => {
      const steps = (prev.steps || []).filter((_, i) => i !== index)
        .map((s, i) => ({ ...s, sort_order: i }));
      const fields = (prev.fields || []).map(f => (
        f.step_index > index ? { ...f, step_index: f.step_index - 1 } : f
      ));
      return { ...prev, steps, fields };
    });
    setApiError(null);
  }

  function updateField(index, patch) {
    setDraft(prev => {
      const fields = [...(prev.fields || [])];
      fields[index] = { ...fields[index], ...patch };
      return { ...prev, fields };
    });
  }

  function addField() {
    setDraft(prev => {
      const fields = [...(prev.fields || [])];
      const step_index = fields.length ? fields[fields.length - 1].step_index : 0;
      fields.push(emptyField(fields.length, step_index));
      return { ...prev, fields };
    });
  }

  function deleteField(index) {
    setDraft(prev => ({
      ...prev,
      fields: (prev.fields || [])
        .filter((_, i) => i !== index)
        .map((f, i) => ({ ...f, sort_order: i })),
    }));
  }

  function moveField(index, direction) {
    setDraft(prev => {
      const fields = [...(prev.fields || [])];
      const target = index + direction;
      if (target < 0 || target >= fields.length) return prev;
      [fields[index], fields[target]] = [fields[target], fields[index]];
      return {
        ...prev,
        fields: fields.map((f, i) => ({ ...f, sort_order: i })),
      };
    });
  }

  function handleSave() {
    setMessage(null);
    setApiError(null);
    const result = validateKycForm(working);
    if (!result.valid) {
      setSubmitAttempted(true);
      setApiError('Fix the highlighted fields before saving.');
      focusFirstInvalidTab(result);
      return;
    }
    const payload = buildSavePayload(working);
    saveMut.mutate({ id: working._id, payload });
  }

  function handlePublish() {
    setMessage(null);
    setApiError(null);
    if (!working?._id) {
      setApiError('Save the draft before publishing.');
      return;
    }
    const result = validateKycForm(working);
    if (!result.valid) {
      setSubmitAttempted(true);
      setApiError('Fix the highlighted fields before publishing.');
      focusFirstInvalidTab(result);
      return;
    }
    publishMut.mutate(working._id);
  }

  function loadDraftVersion(version) {
    if (version.status === 'DRAFT') {
      beginDraft(version);
      return;
    }
    beginDraft(version);
    setMessage(`Editing a copy of v${version.version}. Save to create a new draft.`);
  }

  const tabs = [
    { id: 'details', label: 'Form details' },
    { id: 'steps', label: `Steps (${working?.steps?.length || 0})` },
    { id: 'fields', label: `Fields (${working?.fields?.length || 0})` },
  ];

  return (
    <div className="settings-page">
      <div className="settings-page-header mb-0">
        <div className="min-w-0">
          <h2 className="settings-page-title">KYC Form Builder</h2>
          <p className="settings-page-desc">
            Configure the dynamic KYC form used on Partners → KYC. Add, edit, or remove steps and fields with validation before publishing.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          {canWriteForm && !isEditing && (
            <button
              type="button"
              onClick={() => beginDraft(activeForm)}
              className="settings-btn-secondary"
            >
              {activeForm ? 'New draft from active' : 'Create form'}
            </button>
          )}
          {isEditing && (
            <>
              <button
                type="button"
                onClick={() => { setDraft(null); setApiError(null); setSubmitAttempted(false); setTouched({}); }}
                className="settings-btn-secondary"
              >
                Cancel
              </button>
              {canWriteForm && working?._id && working?.status === 'DRAFT' && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(working)}
                  className="settings-btn-secondary text-red-400 border-red-900/40 hover:text-red-300"
                >
                  Delete draft
                </button>
              )}
              {canWriteForm && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saveMut.isPending}
                className="settings-btn-secondary disabled:opacity-40"
              >
                {saveMut.isPending ? 'Saving…' : 'Save draft'}
              </button>
              )}
              {canWriteForm && working?._id && (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={publishMut.isPending}
                  className="settings-btn-primary disabled:opacity-40"
                >
                  {publishMut.isPending ? 'Publishing…' : 'Publish'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {message && (
        <p className="text-green-400 text-sm bg-green-900/20 border border-green-800/30 rounded-lg px-4 py-3">
          {message}
        </p>
      )}

      {apiError && (
        <FormError message={apiError} className="rounded-lg px-4 py-3 bg-red-900/20 border border-red-800/30" />
      )}

      {submitAttempted && liveValidation.errors.length > 0 && (
        <div className="rounded-lg px-4 py-3 bg-amber-900/20 border border-amber-800/30 text-amber-200 text-sm space-y-1">
          <p className="font-medium">Fix these fields</p>
          <ul className="list-disc list-inside text-xs space-y-0.5">
            {liveValidation.errors.map(err => <li key={err}>{err}</li>)}
          </ul>
        </div>
      )}

      {activeForm && !isEditing && (
        <div className="settings-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-slate-300">
          <div>
            Active KYC form: <span className="text-brand-300 font-mono">v{activeForm.version}</span> — {activeForm.title}
            <span className="text-slate-500 ml-2">({activeForm.fields?.length || 0} fields, {activeForm.steps?.length || 0} steps)</span>
          </div>
          <StatusBadge status={activeForm.status} is_active={activeForm.is_active} />
        </div>
      )}

      {!isEditing ? (
        activeLoading ? (
          <p className="text-slate-500 text-sm">Loading KYC form schema…</p>
        ) : loadError ? (
          <div className="settings-panel p-4 sm:p-5 space-y-3">
            <p className="text-red-400 text-sm">{loadError}</p>
          </div>
        ) : (
          <div className="settings-panel p-4 sm:p-5 space-y-3">
            <p className="text-slate-400 text-sm">
              {activeForm
                ? 'Create a new draft to edit the KYC form. Publishing replaces the active version.'
                : 'No KYC form configured yet. Create your first draft to get started.'}
            </p>
            {canWriteForm && (
            <button type="button" onClick={() => beginDraft(activeForm)} className="settings-btn-primary sm:w-auto">
              {activeForm ? 'Start editing' : 'Create first draft'}
            </button>
            )}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-slate-700/40 pb-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 text-sm font-medium rounded-t-lg transition-colors ${
                  activeTab === tab.id
                    ? 'text-brand-300 border-b-2 border-brand-500 bg-brand-500/5'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'details' && (
            <div className="settings-panel p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="Form title"
                  required
                  value={working.title || ''}
                  onChange={(e) => {
                    touch('form:title');
                    updateDraft({ title: e.target.value });
                  }}
                  onBlur={() => touch('form:title')}
                  error={showFieldError('form:title', liveValidation.formFieldErrors?.title)}
                />
                <div>
                  <label className="form-label block mb-1">Status</label>
                  <div className="flex items-center gap-2 min-h-[42px]">
                    <StatusBadge status={working.status} is_active={working.is_active} />
                    {working._id && (
                      <span className="text-slate-500 text-xs font-mono">v{working.version || '—'}</span>
                    )}
                  </div>
                </div>
              </div>
              <FormTextarea
                label="Description"
                optional
                rows={3}
                value={working.description || ''}
                onChange={(e) => {
                  touch('form:description');
                  updateDraft({ description: e.target.value });
                }}
                onBlur={() => touch('form:description')}
                error={showFieldError('form:description', liveValidation.formFieldErrors?.description)}
                placeholder="Shown internally — helps admins understand this form version"
              />
            </div>
          )}

          {activeTab === 'steps' && (
            <div className="settings-panel p-4 sm:p-5 space-y-4">
              <div>
                <p className="text-white font-semibold text-sm">Form steps</p>
                <p className="text-slate-500 text-xs mt-1">Multi-step KYC forms group fields into wizard sections.</p>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={addStep} className="text-brand-400 text-sm hover:text-brand-300">
                  + Add step
                </button>
              </div>
              {(working.steps || []).map((step, index) => (
                <StepEditor
                  key={step._client_id || `step-${index}`}
                  step={step}
                  index={index}
                  errors={visibleStepErrors(index)}
                  onChange={updateStep}
                  onTouch={touch}
                  onDelete={deleteStep}
                  canDelete={(working.steps || []).length > 1}
                />
              ))}
            </div>
          )}

          {activeTab === 'fields' && (
            <div className="settings-panel p-4 sm:p-5 space-y-4">
              <div>
                <p className="text-white font-semibold text-sm">Form fields</p>
                <p className="text-slate-500 text-xs mt-1">Each field maps to a KYC data key. Use conditional visibility for dependent questions.</p>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={addField} className="text-brand-400 text-sm hover:text-brand-300">
                  + Add field
                </button>
              </div>
              {(working.fields || []).length === 0 ? (
                <p className="text-slate-500 text-sm">No fields yet. Add at least one field before saving.</p>
              ) : (
                (working.fields || []).map((field, index) => (
                  <FieldEditor
                    key={field._client_id || `field-${index}`}
                    field={field}
                    index={index}
                    steps={working.steps}
                    errors={visibleFieldErrors(index)}
                    allFieldKeys={allFieldKeys}
                    onChange={updateField}
                    onTouch={touch}
                    onDelete={deleteField}
                    onMoveUp={(i) => moveField(i, -1)}
                    onMoveDown={(i) => moveField(i, 1)}
                    canMoveUp={index > 0}
                    canMoveDown={index < (working.fields || []).length - 1}
                  />
                ))
              )}
            </div>
          )}
        </div>
      )}

      {versions.length > 0 && (
        <div className="settings-panel p-4 sm:p-5">
          <p className="text-white font-semibold text-sm mb-3">Version history</p>
          <ul className="space-y-2 text-sm">
            {versions.map(v => (
              <li
                key={v._id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-b border-surface-700/20 last:border-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-300 font-mono flex-shrink-0">v{v.version}</span>
                  <span className="text-slate-400 truncate">{v.title}</span>
                  <StatusBadge status={v.status} is_active={v.is_active} />
                </div>
                <div className="flex items-center gap-3 text-slate-500 text-xs">
                  <span>{v.fields?.length || 0} fields</span>
                  {v.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => loadDraftVersion(v)}
                      className="text-brand-400 hover:text-brand-300 font-medium"
                    >
                      Edit draft
                    </button>
                  )}
                  {v.status !== 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => loadDraftVersion(v)}
                      className="text-brand-400 hover:text-brand-300 font-medium"
                    >
                      Copy to new draft
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {deleteTarget && (
        <Modal
          title="Delete draft?"
          onClose={() => setDeleteTarget(null)}
          footer={(
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-700/50">
              <button type="button" onClick={() => setDeleteTarget(null)} className="settings-btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteMut.mutate(deleteTarget._id)}
                disabled={deleteMut.isPending}
                className="settings-btn-primary bg-red-600 hover:bg-red-500 border-red-600 disabled:opacity-40"
              >
                {deleteMut.isPending ? 'Deleting…' : 'Delete draft'}
              </button>
            </div>
          )}
        >
          <p className="text-slate-400 text-sm">
            This permanently deletes draft v{deleteTarget.version}. Published versions are not affected.
          </p>
        </Modal>
      )}
    </div>
  );
}
