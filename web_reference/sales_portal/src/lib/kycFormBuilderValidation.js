/**
 * Client-side validation for KYC Form Builder — mirrors backend rules.
 */

export const FIELD_TYPES = [
  'text', 'email', 'phone', 'number', 'textarea',
  'select', 'radio', 'checkbox', 'file', 'date',
];

const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
const STEP_KEY_PATTERN  = /^[a-z][a-z0-9_]{1,63}$/;
const OPTION_FIELD_TYPES = new Set(['select', 'radio', 'checkbox']);

export function normalizeFieldKey(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
}

export function normalizeStepKey(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
}

export function clientId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyStep(sortOrder = 0) {
  const n = sortOrder + 1;
  return {
    _client_id: clientId('step'),
    step_key: `step_${n}`,
    title: `Step ${n}`,
    subtitle: '',
    sort_order: sortOrder,
  };
}

export function emptyField(sortOrder = 0, stepIndex = 0) {
  const ts = Date.now();
  return {
    _client_id: clientId('field'),
    field_key: `field_${ts}`,
    label: 'New Field',
    field_type: 'text',
    required: false,
    placeholder: '',
    step_index: stepIndex,
    sort_order: sortOrder,
    options: [],
    visible_when: { field_key: null, equals: null },
    validation: {},
  };
}

export function cloneForm(source) {
  if (!source) return null;
  return {
    ...source,
    steps: (source.steps || []).map(s => ({
      _client_id: s._client_id || clientId('step'),
      ...s,
    })),
    fields: (source.fields || []).map(f => ({
      _client_id: f._client_id || clientId('field'),
      ...f,
      options: [...(f.options || [])],
      visible_when: f.visible_when ? { ...f.visible_when } : { field_key: null, equals: null },
      validation: f.validation ? { ...f.validation } : {},
    })),
  };
}

function validateSteps(steps) {
  const errors = [];
  const stepErrors = {};
  if (!Array.isArray(steps) || steps.length === 0) {
    errors.push('At least one form step is required.');
    return { errors, stepErrors };
  }

  const step_keys = new Set();
  steps.forEach((step, index) => {
    const step_key = normalizeStepKey(step?.step_key);
    const title    = String(step?.title || '').trim();
    const row      = {};

    if (!step_key || !STEP_KEY_PATTERN.test(step_key)) {
      row.step_key = 'Step key must be lowercase letters, numbers, and underscores (2–64 chars).';
      errors.push(`Step ${index + 1}: ${row.step_key}`);
    } else if (step_keys.has(step_key)) {
      row.step_key = `Duplicate step key "${step_key}".`;
      errors.push(`Step ${index + 1}: ${row.step_key}`);
    } else {
      step_keys.add(step_key);
    }

    if (!title) {
      row.title = 'Title is required.';
      errors.push(`Step ${index + 1}: ${row.title}`);
    }

    if (Object.keys(row).length) stepErrors[index] = row;
  });

  return { errors, stepErrors };
}

function validateFields(fields, steps) {
  const errors = [];
  const fieldErrors = {};
  if (!Array.isArray(fields) || fields.length === 0) {
    errors.push('At least one form field is required.');
    return { errors, fieldErrors };
  }

  const step_count = Array.isArray(steps) ? steps.length : 0;
  const field_keys = new Set();

  fields.forEach((field, index) => {
    const label      = String(field?.label || '').trim();
    const field_key  = normalizeFieldKey(field?.field_key);
    const field_type = String(field?.field_type || 'text').toLowerCase();
    const row        = {};

    if (!label) row.label = 'Label is required.';

    if (!field_key || !FIELD_KEY_PATTERN.test(field_key)) {
      row.field_key = 'Field key must start with a letter and use lowercase letters, numbers, and underscores only.';
    } else if (field_keys.has(field_key)) {
      row.field_key = `Duplicate field key "${field_key}".`;
    } else {
      field_keys.add(field_key);
    }

    if (!FIELD_TYPES.includes(field_type)) {
      row.field_type = `Invalid field type "${field_type}".`;
    }

    const step_index = Number(field?.step_index);
    if (!Number.isInteger(step_index) || step_index < 0 || step_index >= step_count) {
      row.step_index = `Step must be selected (0–${Math.max(step_count - 1, 0)}).`;
    }

    if (OPTION_FIELD_TYPES.has(field_type)) {
      const options = (field?.options || []).map(o => String(o).trim()).filter(Boolean);
      if (options.length === 0) row.options = 'Add at least one option for select, radio, or checkbox fields.';
    }

    const visible_key = field?.visible_when?.field_key
      ? normalizeFieldKey(field.visible_when.field_key)
      : null;
    if (visible_key) {
      if (visible_key === field_key) {
        row.visible_when = 'Conditional visibility cannot reference the same field.';
      }
      const equals = field?.visible_when?.equals;
      if (equals === null || equals === undefined || String(equals).trim() === '') {
        row.equals = 'Conditional value is required when "show when" field is set.';
      }
    }

    if (Object.keys(row).length) fieldErrors[index] = row;
  });

  const all_keys = new Set(
    fields.map(f => normalizeFieldKey(f?.field_key)).filter(k => FIELD_KEY_PATTERN.test(k)),
  );
  fields.forEach((field, index) => {
    const visible_key = field?.visible_when?.field_key
      ? normalizeFieldKey(field.visible_when.field_key)
      : null;
    if (visible_key && !all_keys.has(visible_key)) {
      const row = fieldErrors[index] || {};
      if (!row.visible_when) {
        row.visible_when = `Unknown field "${visible_key}" in conditional visibility.`;
      }
      fieldErrors[index] = row;
    }
  });

  Object.values(fieldErrors).forEach((row) => {
    Object.values(row).forEach((message) => {
      if (message && !errors.includes(message)) errors.push(message);
    });
  });

  return { errors, fieldErrors };
}

export function validateKycForm(form) {
  const formFieldErrors = {};
  const title = String(form?.title || '').trim();

  if (!title) formFieldErrors.title = 'Form title is required.';
  else if (title.length > 120) formFieldErrors.title = 'Form title must be 120 characters or fewer.';

  if (form?.description != null && String(form.description).length > 500) {
    formFieldErrors.description = 'Form description must be 500 characters or fewer.';
  }

  const { errors: stepGlobal, stepErrors } = validateSteps(form?.steps || []);
  const { errors: fieldGlobal, fieldErrors } = validateFields(form?.fields || [], form?.steps || []);

  const errors = [
    ...Object.values(formFieldErrors),
    ...stepGlobal,
    ...fieldGlobal,
  ];

  return {
    valid: errors.length === 0
      && Object.keys(stepErrors).length === 0
      && Object.keys(fieldErrors).length === 0,
    errors,
    formFieldErrors,
    stepErrors,
    fieldErrors,
  };
}

export function buildSavePayload(form) {
  const steps = (form?.steps || []).map((step, index) => ({
    step_key:   normalizeStepKey(step.step_key) || `step_${index + 1}`,
    title:      String(step.title || '').trim(),
    subtitle:   step.subtitle ? String(step.subtitle).trim() : null,
    sort_order: Number.isInteger(step.sort_order) ? step.sort_order : index,
  }));

  const fields = (form?.fields || []).map((field, index) => {
    const field_type = String(field.field_type || 'text').toLowerCase();
    const visible_key = field?.visible_when?.field_key
      ? normalizeFieldKey(field.visible_when.field_key)
      : null;

    return {
      field_key:   normalizeFieldKey(field.field_key),
      label:       String(field.label || '').trim(),
      field_type,
      required:    Boolean(field.required),
      placeholder: field.placeholder ? String(field.placeholder).trim() : null,
      options:     OPTION_FIELD_TYPES.has(field_type)
        ? (field.options || []).map(o => String(o).trim()).filter(Boolean)
        : [],
      step_index:  Number.isInteger(field.step_index) ? field.step_index : 0,
      sort_order:  Number.isInteger(field.sort_order) ? field.sort_order : index,
      visible_when: visible_key
        ? { field_key: visible_key, equals: field.visible_when.equals }
        : { field_key: null, equals: null },
      validation: field.validation && typeof field.validation === 'object' ? field.validation : {},
    };
  });

  return {
    title:       String(form?.title || '').trim(),
    description: form?.description ? String(form.description).trim() : null,
    steps,
    fields,
  };
}

export function countFieldsInStep(fields, stepIndex) {
  return (fields || []).filter(f => Number(f.step_index) === stepIndex).length;
}
