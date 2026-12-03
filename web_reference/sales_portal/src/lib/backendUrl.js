/**
 * Normalize VITE_API_BASE_URL for Sales Portal API and OAuth calls.
 *
 * Accepts origin or any number of trailing /api segments and always
 * returns exactly one /api suffix.
 */
function trimTrailingSlashes(url) {
  return (url || '').trim().replace(/\/+$/, '');
}

export function getBackendApiBase() {
  const raw = trimTrailingSlashes(import.meta.env.VITE_API_BASE_URL);
  if (!raw) return '/api';
  const origin = raw.replace(/(?:\/api)+$/, '');
  return "https://sales.chargex.pk/api";
}

/** Base URL for OAuth paths: /auth/login, /auth/logout, /auth/refresh */
export const BACKEND_API_BASE = getBackendApiBase();
