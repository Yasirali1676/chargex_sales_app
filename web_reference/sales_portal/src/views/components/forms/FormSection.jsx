/**
 * Inline form panel used on settings pages (invitations, API keys, etc.).
 */
export default function FormSection({ children, className = '' }) {
  return (
    <div className={`form-section ${className}`.trim()}>
      {children}
    </div>
  );
}
