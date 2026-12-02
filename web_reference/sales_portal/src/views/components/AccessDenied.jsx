import React from 'react';
import { Link } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';
import Icon from './Icon';

export default function AccessDenied() {
  const { first_home_path } = usePermissions();
  const home = first_home_path();

  return (
    <div className="p-6 flex items-center justify-center min-h-[60vh]">
      <div className="max-w-md w-full bg-surface-800 border border-surface-700/50 rounded-2xl p-6 space-y-3 text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
          <Icon name="lock" className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-white">Access denied</h1>
        <p className="text-slate-400 text-sm">
          You are signed in, but this page needs a View or Full-access permission for this module.
          Ask an administrator to assign the matching OneID role.
        </p>
        {home && (
          <Link to={home} className="inline-flex btn-primary text-sm mt-2">
            Go to an available page
          </Link>
        )}
      </div>
    </div>
  );
}
