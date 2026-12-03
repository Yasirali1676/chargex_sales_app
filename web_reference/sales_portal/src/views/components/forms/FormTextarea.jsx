import React, { useId } from 'react';
import FormField from './FormField';
import { buildDescribedBy, joinClasses } from './formUtils';

export default function FormTextarea({
  label,
  required,
  optional,
  helperText,
  error,
  id,
  className,
  inputClassName,
  rows = 3,
  ...textareaProps
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hasError = Boolean(error);

  const textarea = (
    <textarea
      id={fieldId}
      rows={rows}
      aria-invalid={hasError || undefined}
      aria-describedby={buildDescribedBy(fieldId, { helperText, error })}
      className={joinClasses('input resize-none', hasError && 'input-error', inputClassName)}
      {...textareaProps}
    />
  );

  if (!label) return textarea;

  return (
    <FormField
      label={label}
      htmlFor={fieldId}
      required={required}
      optional={optional}
      helperText={helperText}
      error={error}
      className={className}
    >
      {textarea}
    </FormField>
  );
}
