import apiClient from '../lib/apiClient';

const BASE = '/admin/sp/kyc';

export const fetchKycApplications  = (params)  => apiClient.get(BASE, { params }).then(r => r.data.DB_DATA);
export const fetchKycApplication   = (id)      => apiClient.get(`${BASE}/${id}`).then(r => r.data.DB_DATA);
export const createKycApplication  = (data)    => apiClient.post(BASE, data).then(r => r.data.DB_DATA);
export const uploadKycDocument     = (id, data)=> apiClient.post(`${BASE}/${id}/documents`, data).then(r => r.data.DB_DATA);

/** Upload file via Elephant Storage (multipart). */
export const uploadKycDocumentFile = (id, { document_type, file }) => {
  const form = new FormData();
  form.append('document_type', document_type);
  form.append('file', file);
  return apiClient.post(`${BASE}/${id}/documents/upload`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data.DB_DATA);
};
export const transitionKycState    = (id, data)=> apiClient.post(`${BASE}/${id}/transition`, data).then(r => r.data.DB_DATA);

/** Save dynamic KYC form responses (Form Builder schema). */
export const updateKycProfile = (id, data) => apiClient.patch(`${BASE}/${id}/profile`, data).then(r => r.data.DB_DATA);

/** Org-managed KYC document type catalog (Settings → KYC Document Types). */
export const fetchKycDocumentTypes = (params = {}) =>
  apiClient.get(`${BASE}/document-types`, { params }).then((r) => r.data.DB_DATA?.items || []);

export const createKycDocumentType = (data) =>
  apiClient.post(`${BASE}/document-types`, data).then((r) => r.data.DB_DATA);

export const updateKycDocumentType = (id, data) =>
  apiClient.put(`${BASE}/document-types/${id}`, data).then((r) => r.data.DB_DATA);

export const deleteKycDocumentType = (id) =>
  apiClient.delete(`${BASE}/document-types/${id}`).then((r) => r.data.DB_DATA);
