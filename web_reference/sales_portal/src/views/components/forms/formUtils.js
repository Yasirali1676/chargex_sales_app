/** Join class names, skipping falsy values. */
export function joinClasses(...parts) {
  return parts.filter(Boolean).join(' ');
}

export function buildDescribedBy(fieldId, { helperText, error } = {}) {
  const ids = [];
  if (helperText) ids.push(`${fieldId}-helper`);
  if (error) ids.push(`${fieldId}-error`);
  return ids.length ? ids.join(' ') : undefined;
}
