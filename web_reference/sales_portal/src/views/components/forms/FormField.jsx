import React from 'react';
import Icon from '../Icon';
import { useFormHints } from './FormHintsContext';
import { buildDescribedBy, joinClasses } from './formUtils';

const FIELD_HELPER_TOOLTIP_CLASS = [
  'absolute left-0 top-full z-30 mt-1.5 w-[min(100vw-3rem,18rem)]',
  'rounded-xl border border-surface-600/50 bg-surface-900 px-3 py-2.5 shadow-xl',
  'opacity-0 invisible translate-y-1 pointer-events-none',
  'transition-all duration-150',
  'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
  'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
].join(' ');

function FieldHelperIcon({ label, text, htmlFor }) {
  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={label || 'Field help'}
      >
        <Icon name="info" className="w-3 h-3" />
      </button>
      <div role="tooltip" className={FIELD_HELPER_TOOLTIP_CLASS}>
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
      {htmlFor && (
        <span id={`${htmlFor}-helper`} className="sr-only">
          {text}
        </span>
      )}
    </div>
  );
}

/**
 * Field shell — label, required marker, helper text, and inline error.
 * Wrap custom controls (EntitySearchSelect, DarkSelect, file inputs, etc.).
 *
 * helperAsIcon / showOptionalLabel can be set per field or via FormHintsProvider.
 */
export default function FormField({
  label,
  htmlFor,
  required = false,
  optional = false,
  helperText,
  helperClassName,
  helperAsIcon: helperAsIconProp,
  showOptionalLabel: showOptionalLabelProp,
  error,
  className,
  children,
}) {
  const hints = useFormHints();
  const helperAsIcon = helperAsIconProp ?? hints.helperAsIcon;
  const showOptionalLabel = showOptionalLabelProp ?? hints.showOptionalLabel;
  const describedBy = htmlFor ? buildDescribedBy(htmlFor, { helperText, error }) : undefined;
  const showOptional = optional && !required && showOptionalLabel;
  const showHelperIcon = Boolean(helperText) && helperAsIcon;
  const showHelperBelow = Boolean(helperText) && !helperAsIcon;

  return (
    <div className={joinClasses('form-field', className)}>
      {label && (
        <div className="form-field-label-row flex items-center gap-1.5 min-w-0">
          <label htmlFor={htmlFor} className="form-label min-w-0">
            {label}
            {required && (
              <span className="form-required" aria-hidden="true">
                *
              </span>
            )}
            {showOptional && (
              <span className="form-optional">(Optional)</span>
            )}
          </label>
          {showHelperIcon && (
            <FieldHelperIcon
              label={`${typeof label === 'string' ? label : 'Field'} help`}
              text={helperText}
              htmlFor={htmlFor}
            />
          )}
        </div>
      )}
      <div className="form-field-control min-w-0">
        {React.isValidElement(children)
          ? React.cloneElement(children, {
              'aria-invalid': error ? true : children.props['aria-invalid'],
              'aria-describedby': describedBy || children.props['aria-describedby'],
            })
          : children}
      </div>
      {showHelperBelow && (
        <p id={htmlFor ? `${htmlFor}-helper` : undefined} className={helperClassName || 'form-helper'}>
          {helperText}
        </p>
      )}
      {error && (
        <p
          id={htmlFor ? `${htmlFor}-error` : undefined}
          className="form-field-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
