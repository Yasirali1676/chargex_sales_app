import api, { extractDbData } from '../lib/apiClient';

/**
 * Sales Portal Prospects — API wrappers for /admin/sp/prospects.
 * Pass-through payloads only; do not send org_id, ownership, history, or is_active.
 */

export async function fetchProspects({
  page = 1,
  page_size = 20,
  search,
  status,
  prospect_type,
  city,
  follow_up,
} = {}) {
  const params = { page, page_size };
  if (search) params.search = search;
  if (status) params.status = status;
  if (prospect_type) params.prospect_type = prospect_type;
  if (city) params.city = city;
  if (follow_up) params.follow_up = follow_up;

  const response = await api.get('/admin/sp/prospects', { params });
  return extractDbData(response);
}

export async function fetchProspectById(id) {
  const response = await api.get(`/admin/sp/prospects/${id}`);
  return extractDbData(response);
}

export async function createProspect(data) {
  const response = await api.post('/admin/sp/prospects', data);
  return extractDbData(response);
}

export async function updateProspect(id, data) {
  const response = await api.put(`/admin/sp/prospects/${id}`, data);
  return extractDbData(response);
}

/** PATCH body: { status, notes? } — 409 STATUS_CONFLICT preserved on axios error. */
export async function updateProspectStatus(id, { status, notes } = {}) {
  const body = { status };
  if (notes !== undefined) body.notes = notes;
  const response = await api.patch(`/admin/sp/prospects/${id}/status`, body);
  return extractDbData(response);
}

export async function deleteProspect(id) {
  const response = await api.delete(`/admin/sp/prospects/${id}`);
  return extractDbData(response);
}
