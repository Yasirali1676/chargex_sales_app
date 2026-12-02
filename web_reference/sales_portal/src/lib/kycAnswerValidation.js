/**
 * Client-side KYC answer checks. Mirrors backend/utils/kyc_form_response_validation.util.js
 * so each field can show its error while the user is typing.
 */

import {
  isValidCnic,
  isValidNtn,
  isValidPkIban,
  isValidPkBankAccount,
} from './pakistanBanking';
import { isCityInProvince } from './pakistanCitiesByProvince';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isEmptyAnswer(value) {
  if (value == null) return true;
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return Number.isNaN(value);
  if (Array.isArray(value)) return value.length === 0;
  return String(value).trim() === '';
}

export function isKycFieldVisible(field, values) {
  const rule = field?.visible_when;
  if (!rule?.field_key) return true;
  return String(values?.[rule.field_key] ?? '') === String(rule.equals ?? '');
}

function asText(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(item => String(item)).join(',');
  return String(value).trim();
}

function checkboxValues(value) {
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  if (value == null || value === '') return [];
  return String(value).split(',').map(item => item.trim()).filter(Boolean);
}

function isValidDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year
    && parsed.getMonth() === month - 1
    && parsed.getDate() === day;
}

function ruleMessage(field, value) {
  const rules = field?.validation && typeof field.validation === 'object' ? field.validation : {};
  const label = field?.label || field?.field_key || 'This field';
  const text = asText(value);

  if (rules.min_length != null && text.length < Number(rules.min_length)) {
    return `${label} must be at least ${rules.min_length} characters.`;
  }
  if (rules.max_length != null && text.length > Number(rules.max_length)) {
    return `${label} must be ${rules.max_length} characters or fewer.`;
  }
  if (rules.pattern) {
    try {
      const pattern = new RegExp(String(rules.pattern));
      if (!pattern.test(text)) return `${label} does not match the required format.`;
    } catch {
      return null;
    }
  }
  if (field?.field_type === 'number' && !isEmptyAnswer(value)) {
    const amount = Number(value);
    if (rules.min != null && amount < Number(rules.min)) return `${label} must be at least ${rules.min}.`;
    if (rules.max != null && amount > Number(rules.max)) return `${label} must be ${rules.max} or less.`;
  }
  return null;
}

function pakistanFieldMessage(field, value, values = {}) {
  const key = String(field?.field_key || '');
  const text = asText(value);
  if (!text) return null;

  if (key === 'cnic_number' && !isValidCnic(text)) {
    return 'Enter a valid CNIC (xxxxx-xxxxxxx-x).';
  }
  if (key === 'ntn_number' && !isValidNtn(text)) {
    return 'Enter a valid NTN (7–9 digits).';
  }
  if (key === 'iban' && !isValidPkIban(text)) {
    return 'Enter a valid Pakistan IBAN (PK + 22 characters).';
  }
  if (key === 'bank_account' && !isValidPkBankAccount(text)) {
    return 'Enter a valid account number (8–20 digits).';
  }
  if (key === 'city') {
    const province = values.territory || values.province;
    if (province && !isCityInProvince(text, province)) {
      return 'Select a city for the chosen province / territory.';
    }
  }
  return null;
}

export function validateKycAnswer(field, value, values = {}) {
  const label = field?.label || field?.field_key || 'This field';
  const type = String(field?.field_type || 'text').toLowerCase();
  const options = (field?.options || []).map(option => String(option));

  if (type === 'checkbox' && options.length === 0) {
    if (field?.required && value !== true && value !== 'true') return `${label} is required.`;
    return null;
  }

  if (type === 'checkbox' && options.length > 0) {
    const selected = checkboxValues(value);
    if (field?.required && selected.length === 0) return `${label} is required.`;
    if (selected.some(item => !options.includes(item))) return `${label} has an invalid option.`;
    return null;
  }

  if (field?.required && isEmptyAnswer(value)) return `${label} is required.`;
  if (isEmptyAnswer(value)) return null;

  if (type === 'email' && !EMAIL_PATTERN.test(asText(value))) {
    return `Enter a valid ${label.toLowerCase()}.`;
  }
  if (type === 'phone') {
    const digits = asText(value).replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return `Enter a valid ${label.toLowerCase()} (7–15 digits).`;
    }
  }
  if (type === 'number' && !Number.isFinite(Number(value))) {
    return `${label} must be a number.`;
  }
  if (type === 'date' && !isValidDate(asText(value))) {
    return `Enter a valid ${label.toLowerCase()} (YYYY-MM-DD).`;
  }
  // City options come from province cascade — skip empty/static option lists.
  if (
    (type === 'select' || type === 'radio')
    && options.length > 0
    && field?.field_key !== 'city'
    && !options.includes(asText(value))
  ) {
    return `Select a valid ${label.toLowerCase()}.`;
  }

  const pkMessage = pakistanFieldMessage(field, value, values);
  if (pkMessage) return pkMessage;

  return ruleMessage(field, value);
}

export function validateKycAnswers(form, values = {}) {
  const fieldErrors = {};
  for (const field of form?.fields || []) {
    if (!field?.field_key || !isKycFieldVisible(field, values)) continue;
    const message = validateKycAnswer(field, values[field.field_key], values);
    if (message) fieldErrors[field.field_key] = message;
  }
  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    errors: Object.values(fieldErrors),
  };
}
