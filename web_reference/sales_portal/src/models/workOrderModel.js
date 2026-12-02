import api, { extractDbData } from '../lib/apiClient';

/**
 * Create a MES work order for manufacture shortfall (JWT → Partner Portal → S2S).
 * Always customer-order driven: is_stock_wo=false, source=sales_portal.
 */
export async function createWorkOrder({
  product_id,
  quantity_ordered,
  priority = 'high',
  due_date,
  customer_reference,
  notes,
  source = 'sales_portal',
} = {}) {
  const response = await api.post('/admin/sp/work-orders', {
    product_id,
    quantity_ordered,
    priority,
    due_date: due_date || undefined,
    customer_reference: customer_reference || undefined,
    is_stock_wo: false,
    source: source || 'sales_portal',
    notes: notes || undefined,
  });
  return extractDbData(response);
}

/**
 * List Factory Pulse production batches (batteries) for a work order.
 * JWT → Partner Portal → MES GET /s2s/work-orders/{id}/batches
 * Always live S2S — never invent local placeholder units.
 */
export async function fetchWorkOrderBatches(workOrderId) {
  const id = String(workOrderId || '').trim();
  if (!id) {
    const err = new Error('Work order id is required to load batches.');
    err.code = 'WO_ID_REQUIRED';
    throw err;
  }
  const response = await api.get(`/admin/sp/work-orders/${encodeURIComponent(id)}/batches`);
  const data = extractDbData(response);
  if (!data || !Array.isArray(data.items)) {
    return { work_order_id: id, items: [], source: data?.source || 'MES_S2S' };
  }
  return data;
}
