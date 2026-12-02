import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchOrders,
  fetchOrderStats,
  fetchOrderById,
  createPO,
  transitionOrderState,
  createSOFromPO,
  exportOrdersCsv,
} from '../models/orderModel';
import { createInvoiceFromCompletedOrder } from '../models/invoiceModel';
import {
  BATTERY_PO_CATALOG,
  EMPTY_BATTERY_LINE,
  toPoLinePayload,
} from '../constants/batteryPoCatalog';
import { fetchOrderCatalog } from '../models/priceListModel';
import { downloadCsvBlob, csvExportErrorMessage, assertCsvBlob } from '../lib/csvDownload';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const EMPTY_PO_FORM = {
  partner_type:    'RETAILER',
  partner_id:      '',
  ship_to_address: '',
  ship_to_city:    '',
  ship_to_region:  '',
  currency:        'PKR',
  order_type:      'STANDARD',
  notes:           '',
  lines: [],
};

export function validateBatteryLine(line) {
  const errors = {};
  if (!line?.variant_key) errors.variant_key = 'Select a battery variant';
  const qty = Number(line?.quantity);
  if (!Number.isFinite(qty) || qty < 1 || !Number.isInteger(qty)) {
    errors.quantity = 'Quantity must be at least 1';
  }
  return errors;
}

export function isBatteryLineValid(line) {
  return Object.keys(validateBatteryLine(line)).length === 0;
}

/** True when retailer is selected and every line row is complete (at least one line required). */
export function isPoFormReady(form) {
  if (!form?.partner_id) return false;
  const lines = form.lines || [];
  if (lines.length === 0) return false;
  return lines.every(isBatteryLineValid);
}

/** Backend returns per-state { count, total_pkr }; flatten for StatCard display. */
function normalize_order_stats(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const by_state = {};
  let total_count = 0;
  let total_pkr   = 0;

  for (const [state, val] of Object.entries(raw)) {
    if (val && typeof val === 'object' && 'count' in val) {
      by_state[state] = {
        count:     val.count ?? 0,
        total_pkr: val.total_pkr ?? 0,
      };
      total_count += by_state[state].count;
      total_pkr   += by_state[state].total_pkr;
    } else if (typeof val === 'number') {
      by_state[state] = { count: val, total_pkr: 0 };
      total_count += val;
    }
  }

  return { by_state, total_count, total_pkr };
}

export function useOrdersViewModel() {
  const qc = useQueryClient();

  const [page, setPage]         = useState(1);
  const [page_size]              = useState(20);
  const [search, setSearch]     = useState('');
  const [filter_state, setFilterState]         = useState('');
  const [filter_partner_type, setFilterPartnerType] = useState('');
  const [filter_source, setFilterSource]       = useState('');
  const [sort_by, setSortBy]    = useState('created_at');
  const [sort_dir, setSortDir]  = useState('desc');
  const debounced_search = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debounced_search]);

  const [modal, setModal]         = useState(null);
  const [form, setForm]           = useState(EMPTY_PO_FORM);
  const [form_error, setFormError] = useState(null);
  const [transition_state_val, setTransitionStateVal] = useState('');
  const [transition_notes, setTransitionNotes]         = useState('');
  const [selected_order, setSelectedOrder]             = useState(null);
  const [is_exporting, setIsExporting]                 = useState(false);
  const [export_error, setExportError]                 = useState(null);

  // Live prices from the Price Lists module (Settings → Price Lists) override the
  // static defaults below. Falls back to BATTERY_PO_CATALOG on load/error so the
  // "Create PO" form always works, even before any custom price is ever set.
  const { data: dynamic_catalog } = useQuery({
    queryKey: ['sp', 'order-catalog', form.partner_type],
    queryFn:  () => fetchOrderCatalog(form.partner_type),
    staleTime: 15000,
    retry:    1,
  });
  const battery_catalog = dynamic_catalog || BATTERY_PO_CATALOG;

  const query_params = {
    page, page_size, search: debounced_search || undefined,
    state:        filter_state        || undefined,
    partner_type: filter_partner_type || undefined,
    source:       filter_source       || undefined,
    sort_by,
    sort_dir,
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['sp', 'orders', query_params],
    queryFn:  () => fetchOrders(query_params),
    keepPreviousData: true,
    staleTime: 15000,
  });

  const { data: stats_raw } = useQuery({
    queryKey: ['sp', 'orders', 'stats'],
    queryFn:  fetchOrderStats,
    staleTime: 30000,
  });

  const stats = normalize_order_stats(stats_raw);

  const order_detail_id = modal?.type === 'view' ? modal.id : null;
  const { data: order_detail, isLoading: detail_loading } = useQuery({
    queryKey: ['sp', 'orders', 'detail', order_detail_id],
    queryFn:  () => fetchOrderById(order_detail_id),
    enabled:  !!order_detail_id,
    staleTime: 10000,
  });

  const items = data?.items ?? [];
  const meta  = data?.meta  ?? { total_count: 0, total_pages: 1 };

  const create_po_mut = useMutation({
    mutationFn: createPO,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      close_modal();
    },
    onError: (err) => setFormError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to create order.'),
  });

  const transition_mut = useMutation({
    mutationFn: ({ id, new_state, notes }) => transitionOrderState(id, new_state, notes),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      qc.invalidateQueries({ queryKey: ['sp', 'orders', 'stats'] });
      qc.invalidateQueries({ queryKey: ['sp', 'orders', 'detail', variables.id] });
      if (modal?.type === 'transition') close_modal();
    },
    onError: (err) => setFormError(err.response?.data?.ERROR_DESCRIPTION || 'Transition failed.'),
  });

  const create_so_mut = useMutation({
    mutationFn: (po_id) => createSOFromPO(po_id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
    },
    onError: (err) => alert(err.response?.data?.ERROR_DESCRIPTION || 'Failed to create SO.'),
  });

  const create_invoice_mut = useMutation({
    mutationFn: ({ order_id, amount_pkr } = {}) => createInvoiceFromCompletedOrder({
      order_id,
      amount_pkr,
      metadata: {
        source_system: 'sales_portal',
        trigger: amount_pkr != null ? 'order_partial_invoice' : 'order_completed_invoice',
      },
    }),
    onSuccess: (data, variables) => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      qc.invalidateQueries({ queryKey: ['sp', 'orders', 'detail', variables.order_id] });
      qc.invalidateQueries({ queryKey: ['sp', 'invoices'] });
      qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
      qc.invalidateQueries({ queryKey: ['sp', 'partners', 'credit-summary'] });
      setFormError(null);
    },
    onError: (err) => setFormError(
      err.response?.data?.ERROR_DESCRIPTION || 'Failed to create invoice from order.',
    ),
  });

  function open_create() {
    setForm(EMPTY_PO_FORM);
    setFormError(null);
    setModal('create');
  }

  function open_view(order) {
    setSelectedOrder(order);
    setModal({ type: 'view', id: order._id });
  }

  function open_transition(order) {
    setSelectedOrder(order);
    setTransitionStateVal('');
    setTransitionNotes('');
    setFormError(null);
    setModal({ type: 'transition', order });
  }

  function close_modal() {
    setModal(null);
    setForm(EMPTY_PO_FORM);
    setFormError(null);
    setTransitionStateVal('');
    setTransitionNotes('');
    setSelectedOrder(null);
  }

  function add_line() {
    setForm(f => ({ ...f, lines: [...f.lines, { ...EMPTY_BATTERY_LINE }] }));
  }

  function update_line(idx, field, value) {
    setForm(f => {
      const lines = [...f.lines];
      lines[idx] = { ...lines[idx], [field]: value };
      return { ...f, lines };
    });
  }

  function select_battery_variant(idx, variant_key) {
    const variant = battery_catalog.variants.find(v => v.variant_key === variant_key);
    if (!variant) {
      update_line(idx, 'variant_key', variant_key);
      return;
    }
    setForm(f => {
      const lines = [...f.lines];
      lines[idx] = {
        variant_key:    variant.variant_key,
        product_name:   variant.product_name,
        sku_code:       variant.sku_code,
        uom:            variant.uom,
        quantity:       lines[idx].quantity || 1,
        unit_price_pkr: variant.default_unit_price_pkr,
        discount_pct:   0,
        tax_pct:        0,
      };
      return { ...f, lines };
    });
  }

  function remove_line(idx) {
    setForm(f => ({ ...f, lines: f.lines.filter((_, i) => i !== idx) }));
  }

  function handle_submit_po(e) {
    e.preventDefault();
    setFormError(null);
    if (!form.partner_id) return setFormError('Retailer is required.');
    if (!form.lines.length) return setFormError('Add at least one battery line.');
    const invalid_line = form.lines.find(l => !isBatteryLineValid(l));
    if (invalid_line) {
      return setFormError('Complete every battery line with a variant and valid quantity.');
    }
    create_po_mut.mutate({
      ...form,
      partner_type: 'RETAILER',
      lines: form.lines.map(toPoLinePayload),
    });
  }

  function handle_transition_submit(e) {
    e.preventDefault();
    setFormError(null);
    if (!transition_state_val) return setFormError('Select a target state.');
    transition_mut.mutate({
      id:        modal.order._id,
      new_state: transition_state_val,
      notes:     transition_notes || undefined,
    });
  }

  function handle_search(val) { setSearch(val); }

  function toggle_sort(field) {
    if (!field) return;
    if (sort_by === field) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
    setPage(1);
  }

  function start_transition(new_state) {
    const order_id = order_detail?._id || modal?.id;
    if (!order_id) return;
    setFormError(null);
    transition_mut.mutate({ id: order_id, new_state, notes: undefined });
  }

  /** Cancel a draft order (caller shows confirmation modal first). */
  function delete_order(id, callbacks) {
    if (!id) return;
    transition_mut.mutate(
      { id, new_state: 'CANCELLED', notes: 'Cancelled from orders list.' },
      callbacks,
    );
  }

  function fetch() {
    qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
    qc.invalidateQueries({ queryKey: ['sp', 'orders', 'stats'] });
  }

  async function exportCsv() {
    if (is_exporting) return;
    setExportError(null);
    setIsExporting(true);
    try {
      const blob = await exportOrdersCsv({
        search:       search || undefined,
        state:        filter_state || undefined,
        partner_type: filter_partner_type || undefined,
        source:       filter_source || undefined,
      });
      await assertCsvBlob(blob, 'Failed to export orders.');
      downloadCsvBlob(blob, 'orders.csv');
    } catch (error) {
      setExportError(await csvExportErrorMessage(error, 'Failed to export orders.'));
    } finally {
      setIsExporting(false);
    }
  }

  const is_busy = create_po_mut.isPending
    || transition_mut.isPending
    || create_so_mut.isPending
    || create_invoice_mut.isPending;

  function create_invoice_from_order(order_id) {
    if (!order_id || create_invoice_mut.isPending) return;
    setFormError(null);
    create_invoice_mut.mutate({ order_id });
  }

  return {
    items, meta, page, search, isLoading, isError,
    stats,
    battery_catalog,
    modal, form, form_error,
    filter_state, filter_partner_type, filter_source,
    sort_by, sort_dir, toggle_sort,
    transition_state_val, transition_notes, setTransitionStateVal, setTransitionNotes,
    selected_order,
    order_detail, detail_loading,
    is_busy, is_exporting, export_error,
    setForm, setPage,
    setFilterState, setFilterPartnerType, setFilterSource,
    open_create, open_view, open_transition, close_modal,
    exportCsv,
    start_transition, delete: delete_order, fetch,
    add_line, update_line, remove_line, select_battery_variant,
    handle_submit_po, handle_transition_submit, handle_search,
    create_so_mut,
    create_invoice_mut,
    create_invoice_from_order,
    set_search: handle_search,
    set_page: setPage,
    set_filter_state: setFilterState,
    set_filter_partner_type: setFilterPartnerType,
    set_filter_source: setFilterSource,
  };
}
