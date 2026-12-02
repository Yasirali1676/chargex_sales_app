import api, { extractDbData } from '../lib/apiClient';

export async function fetchOrders({
  page = 1, page_size = 20, state, partner_type, partner_id, search, document_type, source, sort_by, sort_dir,
} = {}) {
  const params = { page, page_size };
  if (state)        params.state        = state;
  if (partner_type) params.partner_type = partner_type;
  if (partner_id)   params.partner_id   = partner_id;
  if (search)       params.search       = search;
  if (document_type) params.document_type = document_type;
  if (source)       params.source       = source;
  if (sort_by)      params.sort_by      = sort_by;
  if (sort_dir)     params.sort_dir     = sort_dir;
  const response = await api.get('/admin/sp/orders', { params });
  return extractDbData(response);
}

export async function fetchOrderStats() {
  const response = await api.get('/admin/sp/orders/stats');
  return extractDbData(response);
}

export async function fetchOrderById(id) {
  const response = await api.get(`/admin/sp/orders/${id}`);
  return extractDbData(response);
}

export async function createPO(data) {
  const response = await api.post('/admin/sp/orders/po', data);
  return extractDbData(response);
}

/** Persist Factory Pulse WO create responses on the Sales Portal PO. */
export async function attachFactoryWorkOrders(orderId, work_orders) {
  const response = await api.post(`/admin/sp/orders/${orderId}/factory-work-orders`, {
    work_orders,
  });
  return extractDbData(response);
}

export async function transitionOrderState(id, new_state, notes, extras = {}) {
  const response = await api.patch(`/admin/sp/orders/${id}/transition`, {
    new_state,
    notes,
    ...extras,
  });
  return extractDbData(response);
}

export async function scanOrderBattery(id, scan_payload) {
  const response = await api.post(`/admin/sp/orders/${id}/scan`, { scan_payload });
  return extractDbData(response);
}

export async function dispatchOrder(id, { tracking_number, logistics_provider, gate_pass_number } = {}) {
  const response = await api.post(`/admin/sp/orders/${id}/dispatch`, {
    tracking_number,
    logistics_provider,
    gate_pass_number,
  });
  return extractDbData(response);
}

export async function pushOrderToFactoryPulse(id) {
  const response = await api.post(`/admin/sp/orders/${id}/push-to-factory-pulse`);
  return extractDbData(response);
}

export async function createSOFromPO(po_id) {
  // Backend route: POST /api/admin/sp/orders/:po_id/so
  const response = await api.post(`/admin/sp/orders/${po_id}/so`);
  return extractDbData(response);
}

export async function createPOAdmin(data) {
  const response = await api.post('/admin/sp/orders', data);
  return extractDbData(response);
}

export async function exportOrdersCsv(params = {}) {
  const response = await api.get('/admin/sp/orders/export', { params, responseType: 'blob' });
  return response.data;
}

export async function exportDeliveriesCsv(params = {}) {
  const response = await api.get('/admin/sp/dispatch/export', { params, responseType: 'blob' });
  return response.data;
}
