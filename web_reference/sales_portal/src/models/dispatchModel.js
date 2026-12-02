import apiClient from '../lib/apiClient';

const BASE = '/admin/sp/dispatch';

export const fetchDispatches     = (params)  => apiClient.get(BASE, { params }).then(r => r.data.DB_DATA);
export const fetchDispatch        = (id)      => apiClient.get(`${BASE}/${id}`).then(r => r.data.DB_DATA);
export const createDispatch       = (data)    => apiClient.post(BASE, data).then(r => r.data.DB_DATA);
export const scanUnit             = (id, data)=> apiClient.post(`${BASE}/${id}/scan`, data).then(r => r.data.DB_DATA);
export const transitionDispatch   = (id, data)=> apiClient.post(`${BASE}/${id}/transition`, data).then(r => r.data.DB_DATA);
export const addCheckpoint        = (id, data)=> apiClient.post(`${BASE}/${id}/checkpoint`, data).then(r => r.data.DB_DATA);

export async function fetchFulfillmentQueue({ page = 1, page_size = 20, state, search } = {}) {
  const params = { page, page_size };
  if (state)  params.state  = state;
  if (search) params.search = search;
  const response = await apiClient.get(`${BASE}/fulfillment`, { params });
  return response.data.DB_DATA;
}

export async function fetchFulfillmentStats() {
  const response = await apiClient.get(`${BASE}/stats`);
  return response.data.DB_DATA;
}

export async function getPicklist(id) {
  return apiClient.get(`${BASE}/${id}/picklist`).then(r => r.data.DB_DATA);
}

export async function issueGatepass(id, data) {
  return apiClient.post(`${BASE}/${id}/gatepass`, data).then(r => r.data.DB_DATA);
}

export async function submitPOD(id, data) {
  return apiClient.post(`${BASE}/${id}/pod`, data).then(r => r.data.DB_DATA);
}
