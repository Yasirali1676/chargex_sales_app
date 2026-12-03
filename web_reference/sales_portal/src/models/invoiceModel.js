import api, { extractDbData } from '../lib/apiClient';

export async function fetchInvoices(params = {}) {
  const response = await api.get('/admin/sp/invoices', { params });
  return extractDbData(response);
}

export async function fetchInvoiceDashboard() {
  const response = await api.get('/admin/sp/invoices/dashboard');
  return extractDbData(response);
}

export async function fetchInvoiceCatalog(partner_type) {
  const params = partner_type ? { partner_type } : {};
  const response = await api.get('/admin/sp/invoices/catalog', { params });
  return extractDbData(response);
}

export async function fetchInvoiceDetail(id) {
  const response = await api.get(`/admin/sp/invoices/${id}`);
  return extractDbData(response);
}

export async function createInvoice(payload) {
  const response = await api.post('/admin/sp/invoices', payload);
  return extractDbData(response);
}

/**
 * Create invoice from New Order submit (JWT → local sp_invoice + FinCore S2S).
 * Allowed with ORDERS full or INVOICES manage. Serials stay on the invoice for the Invoices UI.
 */
export async function createInvoiceFromOrder(payload) {
  const response = await api.post('/admin/sp/invoices/from-order', payload);
  return extractDbData(response);
}

/**
 * COMPLETED PO → TAX invoice + FinCore.
 * Chunk billing: optional amount_pkr (defaults to remaining-to-invoice on the order).
 * Fully invoiced orders are rejected by the API (409).
 */
export async function createInvoiceFromCompletedOrder({
  order_id,
  amount_pkr,
  metadata,
  push_fincore = true,
} = {}) {
  const response = await api.post('/admin/sp/invoices/from-completed-order', {
    order_id,
    push_fincore,
    ...(amount_pkr != null && amount_pkr !== '' ? { amount_pkr: Number(amount_pkr) } : {}),
    ...(metadata ? { metadata } : {}),
  });
  return extractDbData(response);
}

export async function updateInvoice(id, payload) {
  const response = await api.put(`/admin/sp/invoices/${id}`, payload);
  return extractDbData(response);
}

export async function issueInvoice(id) {
  const response = await api.post(`/admin/sp/invoices/${id}/issue`);
  return extractDbData(response);
}

export async function sendInvoice(id) {
  const response = await api.post(`/admin/sp/invoices/${id}/send`);
  return extractDbData(response);
}

export async function cancelInvoice(id, reason) {
  const response = await api.post(`/admin/sp/invoices/${id}/cancel`, { reason });
  return extractDbData(response);
}

export async function duplicateInvoice(id) {
  const response = await api.post(`/admin/sp/invoices/${id}/duplicate`);
  return extractDbData(response);
}

export async function recordInvoicePayment(id, payload) {
  const response = await api.post(`/admin/sp/invoices/${id}/payments`, payload);
  return extractDbData(response);
}

export async function reverseInvoicePayment(payment_id, reason) {
  const response = await api.post(`/admin/sp/invoices/payments/${payment_id}/reverse`, { reason });
  return extractDbData(response);
}

export async function processInvoiceRefund(id, payload) {
  const response = await api.post(`/admin/sp/invoices/${id}/refund`, payload);
  return extractDbData(response);
}

export async function saveInvoiceInstallments(id, payload) {
  const response = await api.put(`/admin/sp/invoices/${id}/installments`, payload);
  return extractDbData(response);
}

export async function fetchInvoiceLedger(partner_id, { page = 1, page_size = 30 } = {}) {
  const response = await api.get(`/admin/sp/invoices/ledger/${partner_id}`, { params: { page, page_size } });
  return extractDbData(response);
}

export async function fetchInvoicePdf(id) {
  const response = await api.get(`/admin/sp/invoices/${id}/pdf`, {
    responseType: 'blob',
    headers: { Accept: 'application/pdf' },
  });
  return response;
}

export async function exportInvoicesCsv(params = {}) {
  const response = await api.get('/admin/sp/invoices/export', { params, responseType: 'blob' });
  return response.data;
}
