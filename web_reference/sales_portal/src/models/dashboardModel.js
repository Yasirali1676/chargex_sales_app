import api, { extractDbData } from '../lib/apiClient';

export async function fetchDashboardStats() {
  const response = await api.get('/admin/sp/dashboard');
  return extractDbData(response);
}

export async function fetchDashboardActivity({ limit = 8 } = {}) {
  const response = await api.get('/admin/sp/notifications', { params: { limit } });
  return extractDbData(response);
}
