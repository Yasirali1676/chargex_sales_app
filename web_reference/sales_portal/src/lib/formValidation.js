/**
 * Shared form validation helpers for Sales Portal forms.
 * Keeps required-field and submit-button logic consistent across pages and modals.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAYMENT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isEmpty(value) {
  if (value == null) return true;
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return Number.isNaN(value);
  return String(value).trim() === '';
}

export function validateRequired(value, label) {
  return isEmpty(value) ? `${label} is required.` : null;
}

export function validateEmail(value, label = 'Email') {
  if (isEmpty(value)) return `${label} is required.`;
  if (!EMAIL_PATTERN.test(String(value).trim())) {
    return `Enter a valid ${label.toLowerCase()}.`;
  }
  return null;
}

export function validateMinLength(value, min, label) {
  if (isEmpty(value)) return `${label} is required.`;
  if (String(value).trim().length < min) {
    return `${label} must be at least ${min} characters.`;
  }
  return null;
}

export function validatePhone(value, label = 'Mobile number') {
  if (isEmpty(value)) return `${label} is required.`;
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return `Enter a valid ${label.toLowerCase()} (7–15 digits).`;
  }
  return null;
}

export function validatePasswordMatch(password, confirmPassword, label = 'Temporary password') {
  if (isEmpty(confirmPassword)) return `Please confirm your ${label.toLowerCase()}.`;
  if (password !== confirmPassword) return `${label}s do not match.`;
  return null;
}

export function validateIsoDob(value, { label = 'Date of birth', format = 'YYYY-MM-DD', isValidIsoDob } = {}) {
  if (isEmpty(value)) return `${label} is required.`;
  if (typeof isValidIsoDob === 'function' && !isValidIsoDob(value)) {
    return `Enter a valid ${label.toLowerCase()} in ${format} format.`;
  }
  return null;
}

export function validatePaymentDate(value, label = 'Payment date') {
  if (isEmpty(value)) return `${label} is required.`;
  if (!PAYMENT_DATE_PATTERN.test(String(value).trim())) {
    return `Use ${label.toLowerCase()} format YYYY-MM-DD (e.g. 2026-07-06).`;
  }
  const [year, month, day] = String(value).trim().split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year
    || parsed.getMonth() !== month - 1
    || parsed.getDate() !== day
  ) {
    return `Enter a valid ${label.toLowerCase()}.`;
  }
  return null;
}

export function validatePositiveAmount(value, label = 'Amount') {
  if (isEmpty(value)) return `${label} is required.`;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return `${label} must be a positive number greater than 0.`;
  }
  return null;
}

/** Format a numeric PKR value for display (no currency symbol — prefix separately). */
export function formatPkrAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return amount.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Compact PKR for KPI tiles (e.g. PKR 11M) to avoid overflow in dense grids. */
export function formatCompactPkr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const millions = amount / 1_000_000;
    return `PKR ${millions.toLocaleString('en-PK', { maximumFractionDigits: millions >= 10 ? 0 : 1 })}M`;
  }
  if (abs >= 1_000) {
    const thousands = amount / 1_000;
    return `PKR ${thousands.toLocaleString('en-PK', { maximumFractionDigits: thousands >= 10 ? 0 : 1 })}K`;
  }
  const formatted = formatPkrAmount(amount);
  return formatted == null ? '—' : `PKR ${formatted}`;
}

/** Run validators in order; returns the first error message or null. */
export function pickFirstError(validators) {
  for (const validate of validators) {
    const error = validate();
    if (error) return error;
  }
  return null;
}

/** True when every listed field has a non-empty value. */
export function areRequiredFieldsFilled(values, fieldKeys) {
  return fieldKeys.every((key) => !isEmpty(values[key]));
}

/**
 * Standard submit-button disabled logic:
 * disabled while submitting or when required fields are incomplete OR extra guard fails.
 */
export function isSubmitDisabled({
  isSubmitting = false,
  values = {},
  requiredFields = [],
  extraDisabled = false,
} = {}) {
  if (isSubmitting || extraDisabled) return true;
  if (requiredFields.length === 0) return false;
  return !areRequiredFieldsFilled(values, requiredFields);
}
