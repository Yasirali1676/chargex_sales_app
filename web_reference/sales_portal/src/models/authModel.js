/**
 * Auth model — Sales Portal
 *
 * Authentication is handled via the OneID OAuth 2.0 flow.
 * Login is a full-page browser navigation to the backend /auth/login endpoint;
 * see useAuthViewModel.js for the full flow description.
 *
 * The logout and refresh helpers use the shared `api` Axios instance whose
 * baseURL is set to the direct backend URL (VITE_API_BASE_URL/api).
 * Paths starting with '/' are resolved against the base URL's origin, so
 * api.post('/auth/logout') correctly reaches <backend>/auth/logout.
 */
import api from '../lib/apiClient';

export async function logout() {
  await api.post('/auth/logout', {}, { withCredentials: true });
}

export async function refreshToken() {
  return api.post('/auth/refresh', {}, { withCredentials: true });
}
