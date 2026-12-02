import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchWarehouses,
  createWarehouse,
  fetchCompletedStock,
  fetchStockMovements,
  DEFAULT_WAREHOUSE_TYPE,
} from '../models/inventoryModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const EMPTY_WAREHOUSE_FORM = {
  name:           '',
  code:           '',
  warehouse_type: DEFAULT_WAREHOUSE_TYPE,
  address:        '',
  city:           '',
  region:         '',
};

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

function resolve_api_page_size(page_size) {
  if (page_size === PAGE_SIZE_ALL || String(page_size).toUpperCase() === PAGE_SIZE_ALL) {
    return PAGE_SIZE_ALL_API_VALUE;
  }
  return Number(page_size) || DEFAULT_PAGE_SIZE;
}

export function useInventoryViewModel() {
  const qc = useQueryClient();

  const [active_tab, setActiveTab] = useState('stock');

  const [page_size, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [stock_page, setStockPage] = useState(1);
  const [filter_product_code, setFilterProductCode] = useState('');
  const [kpi_focus, setKpiFocus] = useState('');
  const [stock_search, setStockSearch] = useState('');
  const debounced_stock_search = useDebouncedValue(stock_search);

  const api_page_size = resolve_api_page_size(page_size);

  useEffect(() => {
    setStockPage(1);
  }, [debounced_stock_search, page_size, filter_product_code, kpi_focus]);

  const [movement_page, setMovementPage] = useState(1);
  const [filter_movement_type, setFilterMovementType] = useState('');
  const [movement_search, setMovementSearch] = useState('');
  const debounced_movement_search = useDebouncedValue(movement_search);

  useEffect(() => {
    setMovementPage(1);
  }, [debounced_movement_search, filter_movement_type, page_size]);

  const [wh_modal, setWhModal] = useState(null);
  const [wh_form, setWhForm] = useState(EMPTY_WAREHOUSE_FORM);
  const [wh_form_error, setWhFormError] = useState(null);
  const [wh_search, setWhSearch] = useState('');
  const [wh_filter_location, setWhFilterLocation] = useState('');
  const debounced_wh_search = useDebouncedValue(wh_search);

  const { data: warehouses_data, isLoading: wh_loading } = useQuery({
    queryKey: ['sp', 'inventory', 'warehouses'],
    queryFn: () => fetchWarehouses({ page_size: 100 }),
    staleTime: 60000,
  });

  const stock_params = {
    page: page_size === PAGE_SIZE_ALL ? 1 : stock_page,
    page_size: api_page_size,
    search: debounced_stock_search || undefined,
    product_code: filter_product_code || undefined,
    is_stock_wo: true,
  };

  const {
    data: completed_data,
    isLoading: stock_loading,
    isFetching: stock_fetching,
    error: stock_error_obj,
  } = useQuery({
    queryKey: ['sp', 'inventory', 'completed-stock', stock_params],
    queryFn: () => fetchCompletedStock(stock_params),
    keepPreviousData: true,
    staleTime: 15000,
    enabled: active_tab === 'stock',
    retry: 1,
  });

  const movement_params = {
    page: page_size === PAGE_SIZE_ALL ? 1 : movement_page,
    page_size: api_page_size,
    movement_type: filter_movement_type || undefined,
    search: debounced_movement_search || undefined,
  };

  const { data: movements_data, isLoading: movements_loading } = useQuery({
    queryKey: ['sp', 'inventory', 'movements', movement_params],
    queryFn: () => fetchStockMovements(movement_params),
    keepPreviousData: true,
    staleTime: 15000,
    enabled: active_tab === 'movements',
  });

  const warehouses = warehouses_data?.items ?? [];
  const work_orders = completed_data?.work_orders ?? [];
  const stock_items = completed_data?.items ?? [];
  const stock_meta = completed_data?.meta ?? {
    total_count: 0, total_pages: 1, page: 1, page_size: api_page_size, battery_count: 0,
  };
  const summary = completed_data?.summary ?? {
    work_order_count: 0,
    total_units: 0,
    stored_units: 0,
    not_stored_units: 0,
    page_units: 0,
    page_stored_units: 0,
    page_not_stored_units: 0,
    warehouse_count: 0,
    product_count: 0,
  };
  const putaway_ready = Boolean(completed_data?.putaway_ready);

  const filtered_items = useMemo(() => {
    if (kpi_focus === 'stored') return stock_items.filter((r) => r.stored);
    if (kpi_focus === 'not_stored') return stock_items.filter((r) => !r.stored);
    return stock_items;
  }, [stock_items, kpi_focus]);

  const product_options = useMemo(() => {
    const set = new Set();
    for (const row of stock_items) {
      if (row.product_code) set.add(String(row.product_code));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b)).map((value) => ({ value, label: value }));
  }, [stock_items]);

  const movements = movements_data?.items ?? [];
  const mv_meta = movements_data?.meta ?? { total_count: 0, total_pages: 1 };

  const warehouse_locations = Array.from(new Set(
    warehouses.map((w) => String(w.city || '').trim()).filter(Boolean),
  )).sort((a, b) => a.localeCompare(b));

  const filtered_warehouses = warehouses.filter((w) => {
    const search = String(debounced_wh_search || '').trim().toLowerCase();
    if (search) {
      const hay = `${w.name || ''} ${w.code || ''} ${w.address || ''} ${w.city || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (wh_filter_location && String(w.city || '') !== wh_filter_location) return false;
    return true;
  });

  function handle_wh_search(val) { setWhSearch(val); }
  function handle_wh_location_filter(val) { setWhFilterLocation(val || ''); }

  function refetch() {
    qc.invalidateQueries({ queryKey: ['sp', 'inventory'] });
  }

  const create_wh_mut = useMutation({
    mutationFn: createWarehouse,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'inventory', 'warehouses'] });
      setWhModal(null);
      setWhForm(EMPTY_WAREHOUSE_FORM);
      setWhFormError(null);
    },
    onError: (err) => setWhFormError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to create warehouse.'),
  });

  function open_wh_create() {
    setWhForm(EMPTY_WAREHOUSE_FORM);
    setWhFormError(null);
    setWhModal('create');
  }

  function handle_wh_submit(e) {
    e.preventDefault();
    setWhFormError(null);
    create_wh_mut.mutate(wh_form);
  }

  function handle_stock_search(val) { setStockSearch(val); }
  function handle_movement_search(val) { setMovementSearch(val); }

  function handle_page_size(val) {
    if (val === PAGE_SIZE_ALL || String(val).toUpperCase() === PAGE_SIZE_ALL) {
      setPageSize(PAGE_SIZE_ALL);
    } else {
      setPageSize(Number(val) || DEFAULT_PAGE_SIZE);
    }
    setStockPage(1);
    setMovementPage(1);
  }

  function handle_kpi(key) {
    setActiveTab('stock');
    setStockPage(1);
    if (kpi_focus === key) {
      setKpiFocus('');
      return;
    }
    setKpiFocus(key);
  }

  const deck = {
    total_units: Number(summary.total_units) || Number(stock_meta.battery_count) || filtered_items.length,
    stored_units: Number(summary.page_stored_units) || Number(summary.stored_units) || 0,
    not_stored_units: Number(summary.page_not_stored_units) || Number(summary.not_stored_units) || 0,
    work_order_count: Number(summary.work_order_count) || Number(stock_meta.total_count) || work_orders.length,
    warehouse_count: Number(summary.warehouse_count) || 0,
    product_count: Number(summary.product_count) || product_options.length,
  };

  return {
    active_tab, setActiveTab,
    warehouses, filtered_warehouses, wh_loading,
    warehouse_locations,
    wh_search, wh_filter_location,
    handle_wh_search, handle_wh_location_filter,
    wh_modal, wh_form, wh_form_error,
    setWhForm, setWhModal,
    open_wh_create, handle_wh_submit,
    create_wh_mut,
    stock_items: filtered_items,
    work_orders,
    stock_meta,
    stock_loading,
    stock_fetching,
    stock_error_message: stock_error_obj?.response?.data?.ERROR_DESCRIPTION
      || stock_error_obj?.message
      || null,
    putaway_ready,
    product_options,
    stock_page, stock_search,
    filter_product_code, kpi_focus,
    setStockPage,
    setFilterProductCode: (next) => { setFilterProductCode(next || ''); setStockPage(1); },
    handle_stock_search,
    deck,
    handle_kpi,
    refetch,
    movements, mv_meta, movement_page, movements_loading,
    filter_movement_type, movement_search,
    setMovementPage, setFilterMovementType, handle_movement_search,
    page_size, api_page_size, handle_page_size,
  };
}
