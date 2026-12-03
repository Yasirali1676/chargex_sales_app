import api, { extractDbData } from '../lib/apiClient';

const BASE = '/admin/sp/onboarding-forms';
export const KYC_FORM_KEY = 'retailer_kyc';

export async function fetchActiveOnboardingForm({ form_key = KYC_FORM_KEY } = {}) {
  const response = await api.get(`${BASE}/active`, { params: { form_key } });
  return extractDbData(response);
}

export async function fetchFormVersions({ form_key = KYC_FORM_KEY } = {}) {
  const response = await api.get(`${BASE}/versions`, { params: { form_key } });
  return extractDbData(response);
}

export async function createFormDraft(payload) {
  const response = await api.post(BASE, { form_key: KYC_FORM_KEY, ...payload });
  return extractDbData(response);
}

export async function updateFormDraft(id, payload) {
  const response = await api.put(`${BASE}/${id}`, payload);
  return extractDbData(response);
}

export async function publishFormVersion(id) {
  const response = await api.post(`${BASE}/${id}/publish`);
  return extractDbData(response);
}

export async function fetchFormVersion(id) {
  const response = await api.get(`${BASE}/${id}`);
  return extractDbData(response);
}

export async function deleteFormDraft(id) {
  const response = await api.delete(`${BASE}/${id}`);
  return extractDbData(response);
}
