/**
 * DynamicFormRenderer — Renders version-controlled onboarding forms from the API.
 * Supports multi-step layout, conditional fields, and an optional final documents step.
 * Special-cases Pakistan KYC fields (province → city, tax registration, banking formats).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { isKycFieldVisible, validateKycAnswer, validateKycAnswers } from '../../lib/kycAnswerValidation';
import {
  formatBankAccountInput,
  formatCnicInput,
  formatIbanInput,
  formatNtnInput,
} from '../../lib/pakistanBanking';
import { getCitiesForProvince } from '../../lib/pakistanCitiesByProvince';
import { PK_PROVINCE_OPTIONS } from '../../lib/distributorRegistration';
import Icon from './Icon';
import DarkSelect from './DarkSelect';
import {
  FormField,
  FormInput,
  FormSelect,
  FormTextarea,
  FormError,
  FormSuccess,
} from './forms';

const DOCUMENTS_STEP_KEY = '__documents__';

const TAX_REGISTRATION_OPTIONS = [
  { value: 'NTN', label: 'NTN – National Tax Number' },
  { value: 'FTN', label: 'FTN – Free Tax Number' },
  { value: 'NOT_REGISTERED', label: 'Not Registered' },
];

/** Detect a form-builder step that already represents Supporting Documents. */
function isDocumentsLikeStep(step, afterFieldsStepTitle) {
  const title = String(step?.title || '').trim().toLowerCase();
  const key = String(step?.step_key || '').trim().toLowerCase();
  const target = String(afterFieldsStepTitle || 'Supporting Documents').trim().toLowerCase();
  if (!title && !key) return false;
  if (target && title === target) return true;
  if (title.includes('supporting document')) return true;
  if (key.includes('supporting') || key === 'documents' || key.endsWith('_documents')) return true;
  return false;
}

function StepInfoHint({ text }) {
  if (!text) return null;
  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label="Step help"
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
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

/** Strip trailing * from builder labels so FormField owns the required marker. */
function normalizeFieldLabel(label) {
  return String(label || '').replace(/\s*\*+\s*$/g, '').trim();
}

function defaultFieldPlaceholder(field, label) {
  const fromApi = String(field.placeholder || '').trim();
  if (fromApi) return fromApi;
  if (!label) return '';
  if (field.field_type === 'select' || field.field_type === 'radio') {
    return `Select ${label}…`;
  }
  if (field.field_type === 'date') return '';
  return `Enter ${label}`;
}

function selectValueFromEvent(e) {
  if (e == null) return '';
  if (typeof e === 'string' || typeof e === 'number') return String(e);
  return e?.target?.value ?? '';
}

function normalizeTypedValue(fieldKey, raw) {
  if (fieldKey === 'cnic_number') return formatCnicInput(raw);
  if (fieldKey === 'ntn_number') return formatNtnInput(raw);
  if (fieldKey === 'iban') return formatIbanInput(raw);
  if (fieldKey === 'bank_account') return formatBankAccountInput(raw);
  if (fieldKey === 'fbr_strn') return String(raw || '').replace(/\D/g, '').slice(0, 20);
  return raw;
}

function renderDarkSelectField({
  label,
  required,
  error,
  name,
  value,
  options,
  placeholder,
  onChange,
  onBlur,
  isSearchable = true,
}) {
  return (
    <FormField label={label} required={required} error={error}>
      <DarkSelect
        name={name}
        value={value ?? ''}
        options={options}
        placeholder={placeholder || 'Select…'}
        isSearchable={isSearchable}
        hasError={Boolean(error)}
        onBlur={onBlur}
        onChange={(e) => onChange(name, selectValueFromEvent(e))}
      />
    </FormField>
  );
}

function renderField(field, values, onChange, onBlur, fieldError) {
  const label = normalizeFieldLabel(field.label);
  const key = field.field_key;
  const common = {
    label,
    required: Boolean(field.required),
    error: fieldError,
    name: key,
    value: values[key] ?? '',
    onBlur: () => onBlur(key),
    onChange: (e) => onChange(key, normalizeTypedValue(key, e.target.value)),
    placeholder: defaultFieldPlaceholder(field, label),
  };

  // Province / territory — same options as partner registration.
  if (key === 'territory' || key === 'province' || key === 'region') {
    return renderDarkSelectField({
      label: label || 'Province / Territory',
      required: Boolean(field.required),
      error: fieldError,
      name: key,
      value: values[key] ?? '',
      options: PK_PROVINCE_OPTIONS.map((o) => ({ value: o.key, label: o.label })),
      placeholder: field.placeholder || 'Select province / territory…',
      onChange,
      onBlur: () => onBlur(key),
      isSearchable: true,
    });
  }

  // City cascaded from selected province.
  if (key === 'city') {
    const province = values.territory || values.province || '';
    const cities = getCitiesForProvince(province).map((city) => ({ value: city, label: city }));
    return renderDarkSelectField({
      label,
      required: Boolean(field.required),
      error: fieldError,
      name: key,
      value: values[key] ?? '',
      options: cities,
      placeholder: province ? (field.placeholder || 'Select city…') : 'Select province first…',
      onChange,
      onBlur: () => onBlur(key),
      isSearchable: true,
    });
  }

  // Tax registration type — same NTN / FTN / Not Registered pattern as partner onboard.
  if (key === 'tax_registration_type') {
    return renderDarkSelectField({
      label: label || 'Tax Registration Type',
      required: Boolean(field.required),
      error: fieldError,
      name: key,
      value: values[key] ?? '',
      options: TAX_REGISTRATION_OPTIONS,
      placeholder: field.placeholder || 'Select tax registration…',
      onChange,
      onBlur: () => onBlur(key),
      isSearchable: false,
    });
  }

  switch (field.field_type) {
    case 'textarea':
      return <FormTextarea {...common} rows={3} />;
    case 'select':
    case 'radio':
      return (
        <FormSelect {...common} placeholder="Select…">
          {(field.options || []).map(opt => (
            <option key={opt} value={opt}>{opt === 'NOT_REGISTERED' ? 'Not Registered' : opt}</option>
          ))}
        </FormSelect>
      );
    case 'number':
      return <FormInput {...common} type="number" />;
    case 'email':
      return <FormInput {...common} type="email" />;
    case 'phone':
      return <FormInput {...common} type="tel" />;
    case 'date':
      return <FormInput {...common} type="date" />;
    case 'checkbox': {
      const options = field.options || [];
      if (options.length === 0) {
        return (
          <FormField label={label} required={field.required} error={fieldError}>
            <label className="flex items-center gap-2 text-xs text-slate-300 min-h-[36px]">
              <input
                type="checkbox"
                className="rounded border-slate-600"
                checked={values[field.field_key] === true || values[field.field_key] === 'true'}
                onBlur={() => onBlur(field.field_key)}
                onChange={(e) => onChange(field.field_key, e.target.checked)}
              />
              {field.placeholder || label}
            </label>
          </FormField>
        );
      }
      const selected = Array.isArray(values[field.field_key])
        ? values[field.field_key]
        : String(values[field.field_key] || '').split(',').map(item => item.trim()).filter(Boolean);
      return (
        <FormField label={label} required={field.required} error={fieldError}>
          <div className="space-y-2" onBlur={() => onBlur(field.field_key)}>
            {options.map(opt => (
              <label key={opt} className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  className="rounded border-slate-600"
                  checked={selected.includes(opt)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...selected, opt]
                      : selected.filter(item => item !== opt);
                    onChange(field.field_key, next);
                  }}
                />
                {opt}
              </label>
            ))}
          </div>
        </FormField>
      );
    }
    case 'file':
      return (
        <FormField label={label} required={field.required} error={fieldError}>
          <input
            type="file"
            className="input"
            onBlur={() => onBlur(field.field_key)}
            onChange={(e) => onChange(field.field_key, e.target.files?.[0]?.name || '')}
          />
        </FormField>
      );
    default:
      return <FormInput {...common} type="text" inputMode={
        key === 'cnic_number' || key === 'ntn_number' || key === 'bank_account' || key === 'fbr_strn'
          ? 'numeric'
          : undefined
      } />;
  }
}

export default function DynamicFormRenderer({
  form,
  values,
  onChange,
  onSubmit,
  submitting,
  errorMessage,
  successMessage,
  submitLabel,
  serverFieldErrors = null,
  readOnly = false,
  /** Optional final-step content (e.g. Supporting Documents). Shown only after form steps. */
  afterFields = null,
  afterFieldsStepTitle = 'Supporting Documents',
  afterFieldsStepSubtitle = 'Upload required KYC documents, then submit.',
  nextLabel = 'Next',
}) {
  const formSteps = useMemo(
    () => (form?.steps?.length
      ? [...form.steps].sort((a, b) => a.sort_order - b.sort_order)
      : [{ step_key: 'default', title: form?.title || 'Application', sort_order: 0 }]),
    [form],
  );
  const hasDocumentsStep = Boolean(afterFields);
  const steps = useMemo(() => {
    if (!hasDocumentsStep) return formSteps;

    // Reuse an existing "Supporting Documents" form step instead of appending a duplicate tab.
    const existingIdx = formSteps.findIndex((step) => isDocumentsLikeStep(step, afterFieldsStepTitle));
    if (existingIdx >= 0) {
      return formSteps.map((step, idx) => (
        idx === existingIdx
          ? {
              ...step,
              title: afterFieldsStepTitle || step.title,
              subtitle: afterFieldsStepSubtitle || step.subtitle,
              is_documents_step: true,
            }
          : step
      ));
    }

    return [
      ...formSteps,
      {
        step_key: DOCUMENTS_STEP_KEY,
        title: afterFieldsStepTitle,
        subtitle: afterFieldsStepSubtitle,
        sort_order: (formSteps[formSteps.length - 1]?.sort_order ?? formSteps.length - 1) + 1,
        is_documents_step: true,
      },
    ];
  }, [formSteps, hasDocumentsStep, afterFieldsStepTitle, afterFieldsStepSubtitle]);

  const fields = form?.fields || [];
  const [stepIndex, setStepIndex] = useState(0);
  const [touched, setTouched] = useState({});
  const [showAllOnStep, setShowAllOnStep] = useState({});

  const fieldsByStep = useMemo(() => {
    const grouped = {};
    for (const step of formSteps) grouped[step.sort_order] = [];
    for (const field of [...fields].sort((a, b) => a.sort_order - b.sort_order)) {
      const idx = field.step_index ?? 0;
      if (!grouped[idx]) grouped[idx] = [];
      if (isKycFieldVisible(field, values)) grouped[idx].push(field);
    }
    return grouped;
  }, [fields, formSteps, values]);

  const currentStep = steps[stepIndex] || steps[0];
  const isDocumentsStep = Boolean(currentStep?.is_documents_step);
  const currentFields = isDocumentsStep
    ? []
    : (fieldsByStep[currentStep?.sort_order ?? stepIndex] || []);
  const isLastStep = stepIndex >= steps.length - 1;
  const answerReport = useMemo(() => validateKycAnswers(form, values), [form, values]);

  useEffect(() => {
    if (!serverFieldErrors || Object.keys(serverFieldErrors).length === 0) return;
    const firstKey = Object.keys(serverFieldErrors)[0];
    const owner = (form?.fields || []).find(field => field.field_key === firstKey);
    if (!owner) return;
    const ownerStep = formSteps.findIndex((step, idx) => (owner.step_index ?? 0) === (step.sort_order ?? idx));
    if (ownerStep >= 0) setStepIndex(ownerStep);
    setShowAllOnStep(prev => ({ ...prev, [ownerStep >= 0 ? ownerStep : 0]: true }));
  }, [serverFieldErrors, form, formSteps]);

  function markTouched(fieldKey) {
    setTouched(prev => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }));
  }

  function visibleError(field) {
    const live = validateKycAnswer(field, values[field.field_key], values);
    const server = serverFieldErrors?.[field.field_key];
    if (touched[field.field_key]) return live || undefined;
    if (showAllOnStep[stepIndex]) return live || server || undefined;
    return server || undefined;
  }

  function handleFieldChange(key, val) {
    markTouched(key);
    const nextVal = normalizeTypedValue(key, val);

    if (key === 'territory' || key === 'province') {
      onChange(key, nextVal);
      const cities = getCitiesForProvince(nextVal);
      const currentCity = values.city;
      if (currentCity && !cities.some((c) => c.toLowerCase() === String(currentCity).toLowerCase())) {
        onChange('city', '');
      }
      return;
    }

    if (key === 'tax_registration_type') {
      onChange(key, nextVal);
      if (nextVal !== 'NTN') onChange('ntn_number', '');
      if (nextVal !== 'FTN') onChange('ftn_number', '');
      return;
    }

    onChange(key, nextVal);
  }

  const handleNext = (e) => {
    e.preventDefault();
    if (readOnly) return;
    if (!isDocumentsStep) {
      const stepInvalid = currentFields.some(field => validateKycAnswer(field, values[field.field_key], values));
      if (stepInvalid) {
        setShowAllOnStep(prev => ({ ...prev, [stepIndex]: true }));
        return;
      }
    }
    if (!isLastStep) {
      setStepIndex(i => i + 1);
      return;
    }
    if (!answerReport.valid) {
      const firstKey = Object.keys(answerReport.fieldErrors)[0];
      const owner = (form?.fields || []).find(field => field.field_key === firstKey);
      const ownerStep = formSteps.findIndex((step, idx) => (owner?.step_index ?? 0) === (step.sort_order ?? idx));
      if (ownerStep >= 0) {
        setStepIndex(ownerStep);
        setShowAllOnStep(prev => ({ ...prev, [ownerStep]: true }));
      }
      return;
    }
    onSubmit?.(e);
  };

  return (
    <form onSubmit={handleNext} className="space-y-4">
      {steps.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {steps.map((step, idx) => (
            <button
              key={step.step_key}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border min-h-[28px] ${
                idx === stepIndex
                  ? 'bg-brand-600/20 border-brand-500 text-brand-300'
                  : 'bg-surface-800 border-slate-700 text-slate-400'
              }`}
            >
              {idx + 1}. {step.title}
            </button>
          ))}
        </div>
      )}

      {!isDocumentsStep && (
        <div className="bg-surface-800 rounded-xl border border-slate-700/40 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <p className="text-white font-semibold text-sm min-w-0">{currentStep?.title}</p>
            <StepInfoHint text={currentStep?.subtitle} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentFields.map(field => (
              <div key={field.field_key} className={field.field_type === 'textarea' || field.field_type === 'checkbox' ? 'sm:col-span-2' : ''}>
                {renderField(
                  field,
                  values,
                  handleFieldChange,
                  markTouched,
                  visibleError(field),
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isDocumentsStep && (
        <div className="bg-surface-800 rounded-xl border border-slate-700/40 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <p className="text-white font-semibold text-sm min-w-0">{currentStep?.title}</p>
            <StepInfoHint text={currentStep?.subtitle} />
          </div>
          {afterFields}
        </div>
      )}

      <FormError message={errorMessage || values._error} />
      <FormSuccess message={successMessage} />

      <div className="flex justify-end gap-3 pt-1">
        {stepIndex > 0 && (
          <button
            type="button"
            onClick={() => setStepIndex(i => i - 1)}
            className="btn-secondary min-h-[36px] px-4 py-1.5 text-sm rounded-lg"
          >
            Back
          </button>
        )}
        <button
          type="submit"
          disabled={readOnly || submitting}
          className="btn-primary min-h-[36px] px-4 py-1.5 text-sm rounded-lg sm:min-w-[9rem]"
        >
          {readOnly
            ? (submitLabel || 'View only')
            : submitting
              ? (isLastStep ? 'Submitting…' : 'Saving…')
              : (isLastStep ? (submitLabel || 'Submit KYC') : nextLabel)}
        </button>
      </div>
    </form>
  );
}
