import api, { extractDbData } from '../lib/apiClient';

export async function fetchSessionPermissions() {
  const response = await api.get('/admin/sp/me/permissions');
  const data = extractDbData(response);
  return Array.isArray(data?.permission_tags) ? data.permission_tags : [];
}
