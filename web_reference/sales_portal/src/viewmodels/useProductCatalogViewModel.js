import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchProductCatalog } from '../models/productCatalogModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';

export const PAGE_SIZE_ALL = 'ALL';
export const PAGE_SIZE_ALL_API_VALUE = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [
  { value: 10, label: '10 / Page' },
  { value: 20, label: '20 / Page' },
  { value: 50, label: '50 / Page' },
  { value: 100, label: '100 / Page' },
  { value: PAGE_SIZE_ALL, label: 'All' },
];

const PRODUCT_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
];

function resolve_api_page_size(page_size) {
  if (page_size === PAGE_SIZE_ALL || String(page_size).toUpperCase() === PAGE_SIZE_ALL) {
    return PAGE_SIZE_ALL_API_VALUE;
  }
  return Number(page_size) || DEFAULT_PAGE_SIZE;
}

export function useProductCatalogViewModel() {
  const qc = useQueryClient();

  const [page_size, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [filter_status, setFilterStatus] = useState('');
  const [filter_family, setFilterFamily] = useState('');
  const [kpi_focus, setKpiFocus] = useState('');
  const [search, setSearch] = useState('');
  const debounced_search = useDebouncedValue(search);

  const api_page_size = resolve_api_page_size(page_size);

  useEffect(() => {
    setPage(1);
  }, [debounced_search, page_size, filter_status, filter_family, kpi_focus]);

  const product_params = {
    page: page_size === PAGE_SIZE_ALL ? 1 : page,
    page_size: api_page_size,
    search: debounced_search || undefined,
    status: filter_status || (kpi_focus === 'active' ? 'active' : kpi_focus === 'draft' ? 'draft' : undefined),
    family: filter_family || undefined,
  };

  const {
    data: products_data,
    isLoading: products_loading,
    isFetching: products_fetching,
    isError: products_error,
    error: products_error_obj,
  } = useQuery({
    queryKey: ['sp', 'product-catalog', 'products', product_params],
    queryFn: () => fetchProductCatalog(product_params),
    keepPreviousData: true,
    staleTime: 15000,
    retry: 1,
  });

  const product_items = products_data?.items ?? [];
  const product_meta = products_data?.meta ?? { total_count: 0, total_pages: 1, page: 1, page_size: api_page_size };
  const product_summary = products_data?.summary ?? {
    total_products: 0,
    active_products: 0,
    draft_products: 0,
    with_serial_config: 0,
    family_count: 0,
  };

  const filtered_products = useMemo(() => {
    if (kpi_focus !== 'serial') return product_items;
    return product_items.filter((row) => Boolean(row.serial_config_id));
  }, [product_items, kpi_focus]);

  const family_options = useMemo(() => {
    const set = new Set();
    for (const row of product_items) {
      if (row.family) set.add(String(row.family));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b)).map((value) => ({ value, label: value }));
  }, [product_items]);

  function handle_search(val) { setSearch(val); }

  function handle_page_size(val) {
    if (val === PAGE_SIZE_ALL || String(val).toUpperCase() === PAGE_SIZE_ALL) {
      setPageSize(PAGE_SIZE_ALL);
    } else {
      setPageSize(Number(val) || DEFAULT_PAGE_SIZE);
    }
    setPage(1);
  }

  function handle_kpi(key) {
    setPage(1);
    if (kpi_focus === key) {
      setKpiFocus('');
      setFilterStatus('');
      return;
    }
    setKpiFocus(key);
    if (key === 'active') setFilterStatus('active');
    else if (key === 'draft') setFilterStatus('draft');
    else setFilterStatus('');
  }

  function refetch() {
    qc.invalidateQueries({ queryKey: ['sp', 'product-catalog'] });
  }

  const deck = {
    total_products: Number(product_meta.total_count) || product_summary.total_products || 0,
    active_products: Number(product_summary.active_products) || 0,
    draft_products: Number(product_summary.draft_products) || 0,
    with_serial_config: Number(product_summary.with_serial_config) || 0,
    family_count: Number(product_summary.family_count) || family_options.length,
  };

  return {
    product_items: filtered_products,
    product_meta,
    products_loading,
    products_fetching,
    products_error,
    products_error_message: products_error_obj?.response?.data?.ERROR_DESCRIPTION
      || products_error_obj?.message
      || null,
    family_options,
    PRODUCT_STATUS_OPTIONS,
    page, setPage,
    page_size, api_page_size, handle_page_size,
    search, handle_search,
    filter_status, filter_family, kpi_focus,
    setFilterStatus: (next) => { setFilterStatus(next || ''); setKpiFocus(''); setPage(1); },
    setFilterFamily: (next) => { setFilterFamily(next || ''); setPage(1); },
    deck,
    handle_kpi,
    refetch,
  };
}
