import { useNavigate } from 'react-router-dom';
import { clearSession, getSessionUser } from '../lib/apiClient';
import { queryClient } from '../app/queryClient';
import { BACKEND_API_BASE } from '../lib/backendUrl';

/**
 * Auth view-model for the Sales Portal.
 *
 * Authentication is handled via the OneID OAuth 2.0 flow:
 *  1. handle_login  → navigates the browser to GET <backend>/auth/login
 *                     (admin_app.js → OneID authorization URL)
 *  2. OneID authenticates the user and calls back to
 *     GET <backend>/auth/callback.
 *  3. admin_app.js (SDK) mints a session JWT and redirects the browser to
 *     http://<sales-portal>/auth/handoff#token=<jwt>&expires_in=<n>
 *  4. AuthHandoffPage reads the fragment, stores the token, and
 *     navigates to /dashboard.
 *  5. handle_logout → POST <backend>/auth/logout (SDK clears cookies), then
 *     clears sessionStorage and sends the user back to /login.
 */
export function useAuthViewModel() {
  const navigate = useNavigate();

  function handle_login() {
    // Full-page navigation so the browser follows the OAuth redirect chain.
    // Points directly to the backend — no Vite proxy involved.
    window.location.href = `${BACKEND_API_BASE}/auth/login`;
  }

  async function handle_logout() {
    try {
      await fetch(`${BACKEND_API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore network errors — clear local session regardless.
    }
    clearSession();
    queryClient.clear();
    navigate('/login', { replace: true });
  }

  return {
    handle_login,
    handle_logout,
    user: getSessionUser(),
  };
}
