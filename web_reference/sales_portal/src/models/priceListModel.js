import api, { extractDbData } from '../lib/apiClient';

/** List all battery variant prices (custom + defaults) for the current org. */
export async function fetchPriceLists() {
  const response = await api.get('/admin/sp/price-lists');
  return extractDbData(response);
}

/** Live order catalog (variants + effective prices) — used by the PO form. */
export async function fetchOrderCatalog(partner_type) {
  const params = partner_type ? { partner_type } : {};
  const response = await api.get('/admin/sp/price-lists/catalog', { params });
  return extractDbData(response);
}

/** Create or update a variant's price (upserts by variant_key + partner_type). */
export async function savePriceListEntry(payload) {
  const response = await api.post('/admin/sp/price-lists', payload);
  return extractDbData(response);
}

/** Deactivate a custom price — the variant reverts to its default/tier price. */
export async function deactivatePriceListEntry(id) {
  const response = await api.post(`/admin/sp/price-lists/${id}/deactivate`);
  return extractDbData(response);
}

/** Chronological price change history for one price-list entry. */
export async function fetchPriceListHistory(id) {
  const response = await api.get(`/admin/sp/price-lists/${id}/history`);
  return extractDbData(response);
}
