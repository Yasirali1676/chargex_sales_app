import api, { extractDbData } from '../lib/apiClient';

const BASE = '/admin/sp/invitations';

export async function fetchInvitationRoles() {
  const response = await api.get(`${BASE}/roles`);
  return response.data?.DB_DATA ?? [];
}

export async function fetchInvitations(params = {}) {
  const response = await api.get(BASE, { params });
  return {
    invitations: response.data?.DB_DATA ?? [],
    total_records: response.data?.TOTAL_RECORDS ?? 0,
    total_pages: response.data?.TOTAL_PAGES ?? 1,
    current_page: response.data?.CURRENT_PAGE ?? 1,
  };
}

export async function createInvitation(payload) {
  const response = await api.post(BASE, payload);
  return extractDbData(response);
}

export async function cancelInvitation(invitationId, extras = {}) {
  const response = await api.put(`${BASE}/${invitationId}/cancel`, {
    cancellation_reason: extras.cancellation_reason || undefined,
    invited_user_email: extras.invited_user_email || undefined,
  });
  return extractDbData(response);
}

export async function updateInvitationRole(invitationId, role_name, extras = {}) {
  const response = await api.put(`${BASE}/${invitationId}/role`, {
    role_name,
    invited_user_email: extras.invited_user_email || undefined,
  });
  return extractDbData(response);
}
