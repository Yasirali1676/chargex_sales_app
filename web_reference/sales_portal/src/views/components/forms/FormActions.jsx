import { isSubmitDisabled } from '../../../lib/formValidation';

/**
 * Consistent modal/page form footer with cancel + primary submit.
 * Submit stays disabled while submitting or when required fields are incomplete.
 */
export default function FormActions({
  onCancel,
  cancelLabel = 'Cancel',
  submitLabel,
  submittingLabel,
  isSubmitting = false,
  disabled = false,
  values,
  requiredFields = [],
  extraDisabled = false,
  submitType = 'submit',
  /** Optional click handler when submitType is "button" (e.g. nested inside another form). */
  onSubmitClick,
  /** Smaller padding / min-height for compact modals. */
  compact = false,
  className = '',
  children,
}) {
  const submitDisabled = disabled || isSubmitDisabled({
    isSubmitting,
    values,
    requiredFields,
    extraDisabled,
  });
  const sizeClass = compact
    ? 'min-h-[30px] h-[30px] px-3 py-0 text-xs rounded-lg'
    : 'min-h-[36px] h-9 px-4 py-1.5 text-sm';

  return (
    <div className={`flex justify-end gap-3 pt-2 ${className}`.trim()}>
      {onCancel && (
        <button type="button" onClick={onCancel} className={`btn-secondary ${sizeClass}`.trim()}>
          {cancelLabel}
        </button>
      )}
      {children}
      <button
        type={submitType}
        disabled={submitDisabled}
        className={`btn-primary ${sizeClass}`.trim()}
        onClick={submitType === 'button' && onSubmitClick ? onSubmitClick : undefined}
      >
        {isSubmitting ? (submittingLabel || `${submitLabel}…`) : submitLabel}
      </button>
    </div>
  );
}
