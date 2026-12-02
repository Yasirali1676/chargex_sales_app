import React, { useId } from 'react';
import FormField from './FormField';
import DatePicker from './DatePicker';
import { buildDescribedBy, joinClasses } from './formUtils';

/**
 * FormDatePicker — FormField + themed DatePicker (ISO yyyy-MM-dd value).
 * Drop-in for `FormInput type="date"`; onChange receives `{ target: { value } }`.
 */
export default function FormDatePicker({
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
  ...pickerProps
}) {
  const auto_id = useId();
  const field_id = id || auto_id;
  const has_error = Boolean(error);

  const control = (
    <DatePicker
      id={field_id}
      aria-invalid={has_error || undefined}
      aria-describedby={buildDescribedBy(field_id, { helperText, error })}
      required={required}
      inputClassName={joinClasses(has_error && 'input-error', inputClassName)}
      {...pickerProps}
    />
  );

  if (!label) return control;

  return (
    <FormField
      label={label}
      htmlFor={field_id}
      required={required}
      optional={optional}
      helperText={helperText}
      helperClassName={helperClassName}
      helperAsIcon={helperAsIcon}
      showOptionalLabel={showOptionalLabel}
      error={error}
      className={className}
    >
      {control}
    </FormField>
  );
}
