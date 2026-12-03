import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveSession, decodeJwtPayload, clearSession } from '../../lib/apiClient';
import { session_role_label } from '../../lib/session_role';
import Icon from '../components/Icon';

/**
 * AuthHandoffPage
 *
 * Landing page for the OneID OAuth callback redirect.
 * The backend redirects here after a successful login:
 *   /auth/handoff#token=<jwt>&expires_in=<n>&token_type=Bearer&user_id=<id>
 *
 * Supports two token delivery formats for robustness:
 *   • URL fragment  →  /auth/handoff#token=…   (preferred — never logged by servers)
 *   • Query string  →  /auth/handoff?token=…   (fallback for proxies that strip fragments)
 *
 * This page:
 *  1. Reads the token from the URL fragment first, then falls back to query string.
 *  2. Decodes the JWT payload for display name / email (no signature check —
 *     that happens server-side on every API call).
 *  3. Persists the token and user info in sessionStorage.
 *  4. Cleans both the fragment and query string from the URL history entry.
 *  5. Redirects to /dashboard.
 *
 * If no token is found (e.g. direct navigation) the user is sent to /login.
 */
export default function AuthHandoffPage() {
  const navigate   = useNavigate();
  const processed  = useRef(false);  // guard against StrictMode double-invoke

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    // ── 1. Extract token from fragment (#) first, then query string (?). ──────
    //    Fragments are preferred because they are never sent to the server,
    //    never appear in server access logs, and are not forwarded in the
    //    Referer header.  Query-string support is a fallback only.
    const fragment_str = window.location.hash.slice(1);  // strip leading '#'
    const query_str    = window.location.search.slice(1); // strip leading '?'

    // Prefer fragment; fall back to query string if fragment is empty
    const source_str = fragment_str || query_str;

    if (!source_str) {
      navigate('/login', { replace: true });
      return;
    }

    const params     = new URLSearchParams(source_str);
    const token      = params.get('token');
    const expires_in = Number(params.get('expires_in') || 0);

    if (!token) {
      clearSession();
      navigate('/login', { replace: true });
      return;
    }

    // ── 2. Decode JWT payload for display data (server verifies on each call) ─
    const payload = decodeJwtPayload(token);
    const role    = session_role_label(null, token);
    const user    = {
      oneid:   payload?.oneid            || payload?.sub,
      name:    payload?.user_full_name   || payload?.name || payload?.email || 'User',
      email:   payload?.email            || payload?.user_email || '',
      org_id:  payload?.org_id           || null,
      role,
      role_id: payload?.role_id          || '',
      scope:   role,
    };

    saveSession({ token, user, expires_in });

    // ── 3. Scrub both fragment and query string from browser history ──────────
    //    This prevents Back-button re-processing and stops the token appearing
    //    in the browser's history / address bar.
    window.history.replaceState(null, '', window.location.pathname);

    navigate('/dashboard', { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-surface-900 flex items-center justify-center relative overflow-hidden transition-colors duration-250 ease-premium">
      <div className="pointer-events-none absolute inset-0 dashboard-atmosphere" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 landing-hero-grid opacity-30" aria-hidden="true" />
      <div className="relative z-10 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-xl shadow-brand-900/40 mx-auto">
          <Icon name="zap" className="w-8 h-8 text-white" />
        </div>
        <div>
          <div className="w-6 h-6 border-2 border-brand-400/30 border-t-brand-400 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Completing sign-in…</p>
        </div>
      </div>
    </div>
  );
}
