import axios from 'axios';

// ── Session token helpers ──────────────────────────────────────────────────
// The OneID JWT is delivered via URL fragment (#token=…) after a successful
// OAuth flow and stored in sessionStorage. It is sent as a Bearer token with
// every API request so the SDK middleware on the backend can validate it.
// sessionStorage is scoped to the current tab and is cleared when the tab
// closes — safer than localStorage for auth tokens.

const TOKEN_KEY    = 'sp_oneid_token';
const USER_KEY     = 'sp_oneid_user';
const EXPIRES_KEY  = 'sp_oneid_expires_at';

export function saveSession({ token, user, expires_in }) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY,  JSON.stringify(user));
  if (expires_in) {
    const expires_at = Date.now() + expires_in * 1000;
    sessionStorage.setItem(EXPIRES_KEY, String(expires_at));
  }
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(EXPIRES_KEY);
}

export function getSessionToken() {
  return sessionStorage.getItem(TOKEN_KEY) || null;
}

export function getSessionUser() {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isTokenExpired() {
  const expires_at = Number(sessionStorage.getItem(EXPIRES_KEY) || 0);
  return expires_at > 0 && Date.now() >= expires_at - 60_000; // 60 s buffer
}

/**
 * Decode a JWT payload without verifying the signature.
 * Used only to extract display info (name, email, oneid).
 * Actual verification happens server-side via the OneID SDK.
 */
export function decodeJwtPayload(token) {
  try {
    const segment = String(token || '').split('.')[1];
    if (!segment) return null;
    // atob rejects base64url when the length is not a multiple of 4.
    // A failed decode dropped role_id and the sidebar then showed Admin.
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

// ── Backend base URL ───────────────────────────────────────────────────────
// Defined in .env as VITE_API_BASE_URL (origin or origin/api).
// Normalized so we never produce /api/api/... when the env already includes /api.
import { BACKEND_API_BASE } from './backendUrl';




console.log('BACKEND_API_BASE', BACKEND_API_BASE);
// ── Axios instance ─────────────────────────────────────────────────────────

const api = axios.create({
  baseURL:         BACKEND_API_BASE,
  withCredentials: true,  // forward httpOnly cookies (refresh token)
  headers:         { 'Content-Type': 'application/json' },
});

// Attach Bearer token from sessionStorage before every request
api.interceptors.request.use((config) => {
  const token = getSessionToken();
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  return config;
});

// On 401: try a silent token refresh, then retry the original request once.
// If the refresh also fails, clear the session and send the user to login.
let is_refreshing    = false;
let refresh_queue    = [];

function process_refresh_queue(error, new_token) {
  refresh_queue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(new_token)
  );
  refresh_queue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/refresh')
    ) {
      if (is_refreshing) {
        // Queue the request until the current refresh resolves
        return new Promise((resolve, reject) => {
          refresh_queue.push({ resolve, reject });
        }).then((new_token) => {
          original.headers['Authorization'] = `Bearer ${new_token}`;
          return api.request(original);
        });
      }

      original._retry  = true;
      is_refreshing    = true;

      try {
        // POST /auth/refresh uses the httpOnly refresh-token cookie
        const { data } = await axios.post(
          `${BACKEND_API_BASE}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        const new_token = data?.DB_DATA?.token || data?.token;
        if (new_token) {
          sessionStorage.setItem(TOKEN_KEY, new_token);
          original.headers['Authorization'] = `Bearer ${new_token}`;
          process_refresh_queue(null, new_token);
          return api.request(original);
        }
        throw new Error('empty_refresh_response');
      } catch (refresh_error) {
        process_refresh_queue(refresh_error, null);
        clearSession();
        window.location.href = '/login';
        return Promise.reject(refresh_error);
      } finally {
        is_refreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function extractDbData(response) {
  return response.data?.DB_DATA ?? null;
}

export default api;
