import React, { useId } from 'react';
import FormField from './FormField';
import FormDatePicker from './FormDatePicker';
import { buildDescribedBy, joinClasses } from './formUtils';

export default function FormInput({
  label,
  required,
  optional,
  helperText,
  helperClassName,
  helperAsIcon,
  showOptionalLabel,
  error,
  id,
  className,
  inputClassName,
  type,
  ...inputProps
}) {
  // Native date UX is poor — route through the themed calendar picker.
  if (type === 'date') {
    return (
      <FormDatePicker
        label={label}
        required={required}
        optional={optional}
        helperText={helperText}
        helperClassName={helperClassName}
        helperAsIcon={helperAsIcon}
        showOptionalLabel={showOptionalLabel}
        error={error}
        id={id}
        className={className}
        inputClassName={inputClassName}
        {...inputProps}
      />
    );
  }

  const autoId = useId();
  const fieldId = id || autoId;
  const hasError = Boolean(error);

  const input = (
    <input
      id={fieldId}
      type={type}
      aria-invalid={hasError || undefined}
      aria-describedby={buildDescribedBy(fieldId, { helperText, error })}
      className={joinClasses('input', hasError && 'input-error', inputClassName)}
      {...inputProps}
    />
  );

  if (!label) return input;

  return (
    <FormField
      label={label}
      htmlFor={fieldId}
      required={required}
      optional={optional}
      helperText={helperText}
      helperClassName={helperClassName}
      helperAsIcon={helperAsIcon}
      showOptionalLabel={showOptionalLabel}
      error={error}
      className={className}
    >
      {input}
    </FormField>
  );
}
