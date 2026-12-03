/**
 * Form-level error banner (API failures, cross-field validation).
 */
export default function FormError({ message, className = '' }) {
  if (!message) return null;

  return (
    <div className={`alert-error ${className}`.trim()} role="alert">
      {message}
    </div>
  );
}
