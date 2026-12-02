import React from 'react';
import { Navigate } from 'react-router-dom';
import { getSessionUser } from '../../lib/apiClient';

/**
 * Guards routes that require an active OneID session.
 * The session token and user info are stored in sessionStorage after
 * the OAuth handoff (AuthHandoffPage). If missing, the user is
 * redirected to /login which starts the OneID OAuth flow.
 */
export default function ProtectedRoute({ children }) {
  const user = getSessionUser();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
