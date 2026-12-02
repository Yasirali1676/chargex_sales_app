import { decodeJwtPayload } from './apiClient';

function is_numeric_id(value) {
  return /^\d+$/.test(String(value).trim());
}

function looks_like_permission_tag(value) {
  const text = String(value || '').trim();
  if (!text || text.includes(' ')) return false;
  return text.includes('_') || text.includes(':') || text.includes('.');
}

/**
 * OneID role names may contain spaces ("Sales Person").
 * Numeric role ids and permission tags are not display labels.
 * A scope split on spaces comes back as ["Sales", "Person"] and is joined.
 */
function named_role(value) {
  if (value == null) return null;

  if (Array.isArray(value)) {
    const parts = value.map((part) => String(part).trim()).filter(Boolean);
    if (!parts.length || parts.some(looks_like_permission_tag)) return null;
    if (parts.length === 1 || parts.some((part) => part.includes(' '))) {
      return named_role(parts[0]);
    }
    return parts.join(' ');
  }

  const text = String(value).trim();
  if (!text || is_numeric_id(text) || looks_like_permission_tag(text)) return null;
  return text;
}

function role_from_payload(payload) {
  if (!payload || typeof payload !== 'object') return null;
  // The minted session JWT keeps the role on role_id and does not set scope.
  // Do not read scope first: a missing scope used to be rendered as "admin".
  return named_role(payload.role_id)
    || named_role(payload.role)
    || named_role(payload.role_name)
    || named_role(payload.permissions)
    || named_role(payload.scope);
}

export function format_role_label(role_name) {
  return String(role_name)
    .replace(/_/g, ' ')
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

/**
 * Sidebar role label from the login JWT.
 * Sales Person tokens store role_id "Sales Person" and permissions ["Sales", "Person"].
 * Admin tokens store role_id "Admin". Neither label is invented when both are missing.
 */
export function session_role_label(user, token) {
  const payload = token ? decodeJwtPayload(token) : null;
  const direct = role_from_payload(payload);
  if (direct) return format_role_label(direct);

  const inner_token = payload?.id_token || payload?.access_token;
  if (typeof inner_token === 'string' && inner_token && inner_token !== token) {
    const inner = role_from_payload(decodeJwtPayload(inner_token));
    if (inner) return format_role_label(inner);
  }

  const from_session = named_role(user?.role)
    || named_role(user?.role_id)
    || named_role(user?.role_name)
    || named_role(user?.permissions)
    || named_role(user?.scope);
  return from_session ? format_role_label(from_session) : '';
}
