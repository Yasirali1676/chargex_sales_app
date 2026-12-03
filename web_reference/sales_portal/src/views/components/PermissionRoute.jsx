import React from 'react';
import { usePermissions } from '../../hooks/usePermissions';
import AccessDenied from './AccessDenied';

export default function PermissionRoute({
  module,
  access = 'read',
  anyModules,
  children,
}) {
  const perms = usePermissions();

  if (perms.is_loading) {
    return (
      <div className="p-6">
        <div className="h-24 skeleton rounded-2xl" />
      </div>
    );
  }

  if (perms.is_error) {
    return (
      <div className="p-6">
        <div className="bg-surface-800 border border-red-900/40 rounded-2xl p-5 space-y-3">
          <p className="text-red-400 text-sm">Could not load your permissions. Retry without signing out.</p>
          <button type="button" onClick={() => perms.refetch()} className="btn-primary text-sm">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const module_keys = anyModules || (module ? [module] : []);
  const allowed = access === 'write'
    ? perms.can_any_write(module_keys)
    : perms.can_any_read(module_keys);

  if (!allowed) return <AccessDenied />;
  return children;
}
