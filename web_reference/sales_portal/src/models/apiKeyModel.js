import api, { extractDbData } from '../lib/apiClient';

const BASE = '/admin/sp/api-keys';

export async function fetchApiKeys() {
  const response = await api.get(BASE);
  return response.data?.DB_DATA ?? [];
}

export async function createApiKey({ name, description, expires_at }) {
  const response = await api.post(BASE, { name, description, expires_at: expires_at || null });
  return extractDbData(response);
}

export async function revokeApiKey(id) {
  const response = await api.post(`${BASE}/${id}/revoke`);
  return extractDbData(response);
}

export async function deleteApiKey(id) {
  const response = await api.delete(`${BASE}/${id}`);
  return extractDbData(response);
}
