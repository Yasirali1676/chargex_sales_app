import api, { extractDbData } from '../lib/apiClient';

/**
 * MES product catalogue via Partner Portal JWT proxy (S2S key stays server-side).
 * GET /admin/sp/product-catalog/products
 */
export async function fetchProductCatalog({
  page = 1,
  page_size = 20,
  search,
  status,
  category,
  family,
} = {}) {
  const params = { page, page_size };
  if (search) params.search = search;
  if (status) params.status = status;
  if (category) params.category = category;
  if (family) params.family = family;
  const response = await api.get('/admin/sp/product-catalog/products', { params });
  return extractDbData(response);
}
