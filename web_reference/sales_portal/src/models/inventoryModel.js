import api, { extractDbData } from '../lib/apiClient';

export const WAREHOUSE_TYPES = [
  { value: 'FACTORY_FG',     label: 'Factory finished goods' },
  { value: 'REGIONAL_HUB',   label: 'Regional hub' },
  { value: 'DISTRIBUTOR',    label: 'Distributor' },
  { value: 'CONSIGNMENT',    label: 'Consignment' },
  { value: 'SERVICE_CENTER', label: 'Service center' },
];

export const DEFAULT_WAREHOUSE_TYPE = 'FACTORY_FG';

export const BATTERY_STOCK_VARIANTS = [
  { value: '5KW',  label: 'ChargeX Battery — 5 kW',  sku_code: 'CX-BATT-5KW' },
  { value: '7KW',  label: 'ChargeX Battery — 7 kW',  sku_code: 'CX-BATT-7KW' },
  { value: '14KW', label: 'ChargeX Battery — 14 kW', sku_code: 'CX-BATT-14KW' },
];

export const MOVEMENT_TYPES = [
  'INBOUND', 'TRANSFER', 'RESERVE', 'RELEASE', 'ALLOCATE',
  'DISPATCH', 'DELIVER', 'RETURN', 'ADJUST',
];

/**
 * MES completed FG stock via Partner Portal JWT proxy (S2S key stays server-side).
 * GET /admin/sp/inventory/completed-stock
 */
export async function fetchCompletedStock({
  page = 1,
  page_size = 20,
  search,
  product_code,
  stored,
  is_stock_wo = true,
} = {}) {
  const params = { page, page_size };
  if (search) params.search = search;
  if (product_code) params.product_code = product_code;
  // Send as string so axios does not drop boolean false from the query string.
  if (stored === true) params.stored = 'true';
  if (stored === false) params.stored = 'false';
  // MES: stock builds vs customer-order WOs. Inventory uses stock builds.
  if (is_stock_wo === false) params.is_stock_wo = 'false';
  else params.is_stock_wo = 'true';
  const response = await api.get('/admin/sp/inventory/completed-stock', { params });
  return extractDbData(response);
}

/**
 * Ship completed stock units sold from New Order (JWT → MES POST /s2s/completed-stock/ship).
 * Pass MES battery UUIDs only — exclude work-order shortfall qty (no ids for those).
 */
export async function shipCompletedStock({ ids, reference, note } = {}) {
  const response = await api.post('/admin/sp/inventory/completed-stock/ship', {
    ids: Array.isArray(ids) ? ids.filter(Boolean) : [],
    reference: reference || undefined,
    note: note || undefined,
  });
  return extractDbData(response);
}

export async function fetchWarehouses({ page = 1, page_size = 50, search } = {}) {
  const params = { page, page_size };
  if (search) params.search = search;
  const response = await api.get('/admin/sp/inventory/warehouses', { params });
  return extractDbData(response);
}

export async function createWarehouse(data) {
  const response = await api.post('/admin/sp/inventory/warehouses', data);
  return extractDbData(response);
}

export async function fetchStockPosition({ page = 1, page_size = 20, warehouse_id, stock_state, search, sku_code } = {}) {
  const params = { page, page_size };
  if (warehouse_id) params.warehouse_id = warehouse_id;
  if (stock_state)  params.stock_state  = stock_state;
  if (search)       params.search       = search;
  if (sku_code)     params.sku_code     = sku_code;
  const response = await api.get('/admin/sp/inventory/stock', { params });
  return extractDbData(response);
}

export async function fetchStockSummary({ warehouse_id } = {}) {
  const params = {};
  if (warehouse_id) params.warehouse_id = warehouse_id;
  const response = await api.get('/admin/sp/inventory/stock/summary', { params });
  return extractDbData(response);
}

export async function exportStockCsv({ warehouse_id, stock_state, search, sku_code } = {}) {
  const params = {};
  if (warehouse_id) params.warehouse_id = warehouse_id;
  if (stock_state)  params.stock_state  = stock_state;
  if (search)       params.search       = search;
  if (sku_code)     params.sku_code     = sku_code;
  const response = await api.get('/admin/sp/inventory/stock/export', { params, responseType: 'blob' });
  return response.data;
}

export async function fetchStockMovements({ page = 1, page_size = 20, movement_type, search, product_id } = {}) {
  const params = { page, page_size };
  if (movement_type) params.movement_type = movement_type;
  if (search) params.search = search;
  if (product_id) params.product_id = product_id;
  const response = await api.get('/admin/sp/inventory/movements', { params });
  return extractDbData(response);
}

export async function updateStockWarehouse(id, warehouse_id) {
  const response = await api.patch(`/admin/sp/inventory/stock/${id}/warehouse`, { warehouse_id });
  return extractDbData(response);
}
