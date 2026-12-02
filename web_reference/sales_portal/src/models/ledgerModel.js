import api, { extractDbData } from '../lib/apiClient';

export async function fetchPartnerLedger(partner_id, { page = 1, page_size = 30 } = {}) {
  const response = await api.get(`/admin/sp/ledger/partner/${partner_id}`, { params: { page, page_size } });
  return extractDbData(response);
}

export async function fetchPartnerBalance(partner_id) {
  const response = await api.get(`/admin/sp/ledger/partner/${partner_id}/balance`);
  return extractDbData(response);
}

export async function fetchAgingReport(partner_id) {
  const url = partner_id
    ? `/admin/sp/ledger/aging?partner_id=${partner_id}`
    : '/admin/sp/ledger/aging';
  const response = await api.get(url);
  return extractDbData(response);
}

export async function fetchInvoices({ page = 1, page_size = 20, partner_id, status } = {}) {
  const params = { page, page_size };
  if (partner_id) params.partner_id = partner_id;
  if (status)     params.status     = status;
  const response = await api.get('/admin/sp/ledger/invoices', { params });
  return extractDbData(response);
}

export async function generateInvoice(order_id) {
  const response = await api.post('/admin/sp/ledger/invoices/generate', { order_id });
  return extractDbData(response);
}

export async function postManualPayment(data) {
  const response = await api.post('/admin/sp/ledger/payments', data);
  return extractDbData(response);
}
