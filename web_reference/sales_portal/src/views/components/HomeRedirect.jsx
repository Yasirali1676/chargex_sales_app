import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';
import AccessDenied from './AccessDenied';

export default function HomeRedirect({ candidates }) {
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

  const path = candidates ? perms.first_path(candidates) : perms.first_home_path();
  if (!path) return <AccessDenied />;
  return <Navigate to={path} replace />;
}
