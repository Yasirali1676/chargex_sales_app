/**
 * Form-level success banner (API success confirmations).
 */
export default function FormSuccess({ message, className = '' }) {
  if (!message) return null;

  return (
    <div className={`alert-success ${className}`.trim()} role="status">
      {message}
    </div>
  );
}
