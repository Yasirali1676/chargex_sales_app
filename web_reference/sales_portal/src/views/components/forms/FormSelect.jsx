import React, { useId } from 'react';
import FormField from './FormField';
import { buildDescribedBy, joinClasses } from './formUtils';

export default function FormSelect({
  label,
  required,
  optional,
  helperText,
  error,
  id,
  className,
  inputClassName,
  placeholder,
  children,
  ...selectProps
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hasError = Boolean(error);

  const select = (
    <select
      id={fieldId}
      aria-invalid={hasError || undefined}
      aria-describedby={buildDescribedBy(fieldId, { helperText, error })}
      className={joinClasses('input', hasError && 'input-error', inputClassName)}
      {...selectProps}
    >
      {placeholder && (
        <option value="">{placeholder}</option>
      )}
      {children}
    </select>
  );

  if (!label) return select;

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
      {select}
    </FormField>
  );
}
