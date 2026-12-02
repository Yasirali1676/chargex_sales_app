import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createInvoice,
  exportInvoicesCsv,
  fetchInvoiceCatalog,
  fetchInvoiceDashboard,
  fetchInvoiceLedger,
  fetchInvoices,
} from '../models/invoiceModel';
import { fetchPartnerBalance } from '../models/ledgerModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';
import { useInvoiceDetailController } from './useInvoiceDetailController';

const EMPTY_LINE = {
  variant_key: '',
  description: '',
  sku: '',
  quantity: 1,
  unit_price: '',
  discount: 0,
  tax_rate: 0,
};

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + Number(days || 0));
  return date.toISOString().slice(0, 10);
}

const TERM_DAYS = {
  DUE_IMMEDIATELY: 0,
  DUE_ON_RECEIPT: 0,
  NET_7: 7,
  NET_15: 15,
  NET_30: 30,
  NET_45: 45,
  NET_60: 60,
};

export const EMPTY_CREATE_FORM = {
  partner_id: '',
  invoice_date: todayIsoDate(),
  payment_terms: 'NET_30',
  due_date: addDaysIso(30),
  payment_type: 'FULL',
  discount: 0,
  additional_charges: 0,
  deposit_amount: 0,
  notes: '',
  terms: '',
  issue: false,
  number_of_installments: 3,
  installment_type: 'FIXED_AMOUNT',
  grace_period_days: 0,
  lines: [{ ...EMPTY_LINE }],
};

function apiError(err, fallback) {
  return err.response?.data?.ERROR_DESCRIPTION || err.message || fallback;
}

export function useInvoicesViewModel() {
  const qc = useQueryClient();

  const [active_tab, setActiveTab] = useState('invoices');
  const [page, setPage] = useState(1);
  const [page_size, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment_type, setPaymentType] = useState('');
  const [sort_by, setSortBy] = useState('invoice_date');
  const [sort_dir, setSortDir] = useState('desc');
  const [selected_partner_id, setSelectedPartnerId] = useState('');
  const [invoice_from, setInvoiceFrom] = useState('');
  const [invoice_to, setInvoiceTo] = useState('');
  const debounced_search = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debounced_search]);

  const [create_open, setCreateOpen] = useState(false);
  const [create_form, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [create_partner_option, setCreatePartnerOption] = useState(null);
  const [create_error, setCreateError] = useState(null);
  const detailVm = useInvoiceDetailController();

  const list_params = {
    page,
    page_size,
    search: debounced_search || undefined,
    status: status || undefined,
    payment_type: payment_type || undefined,
    partner_id: selected_partner_id || undefined,
    invoice_from: invoice_from || undefined,
    invoice_to: invoice_to || undefined,
    sort_by,
    sort_dir,
  };

  const { data: list_data, isLoading: list_loading, isFetching: list_fetching } = useQuery({
    queryKey: ['sp', 'invoices', 'list', list_params],
    queryFn: () => fetchInvoices(list_params),
    keepPreviousData: true,
    staleTime: 15000,
    enabled: active_tab === 'invoices',
  });

  const { data: dashboard } = useQuery({
    queryKey: ['sp', 'invoices', 'dashboard'],
    queryFn: fetchInvoiceDashboard,
    staleTime: 20000,
  });

  const { data: catalog } = useQuery({
    queryKey: ['sp', 'invoices', 'catalog'],
    queryFn: () => fetchInvoiceCatalog('RETAILER'),
    staleTime: 60000,
  });

  const { data: ledger_data, isLoading: ledger_loading } = useQuery({
    queryKey: ['sp', 'invoices', 'ledger', selected_partner_id],
    queryFn: () => fetchInvoiceLedger(selected_partner_id, { page: 1, page_size: 50 }),
    enabled: active_tab === 'ledger' && Boolean(selected_partner_id),
  });

  const { data: balance_data } = useQuery({
    queryKey: ['sp', 'ledger', 'balance', selected_partner_id],
    queryFn: () => fetchPartnerBalance(selected_partner_id),
    enabled: Boolean(selected_partner_id),
    staleTime: 10000,
  });

  const invoices = list_data?.items ?? [];
  const meta = list_data?.meta ?? { page: 1, page_size, total_count: 0, total_pages: 1 };
  const variants = catalog?.variants ?? [];

  function invalidateAll() {
    qc.invalidateQueries({ queryKey: ['sp', 'invoices'] });
    qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
  }

  const create_mut = useMutation({
    mutationFn: createInvoice,
    onSuccess: (created) => {
      invalidateAll();
      setCreateOpen(false);
      setCreateForm({ ...EMPTY_CREATE_FORM, invoice_date: todayIsoDate(), due_date: addDaysIso(30) });
      setCreatePartnerOption(null);
      setCreateError(null);
      if (created?._id) {
        detailVm.setDetailId(created._id);
        detailVm.setDetailTab('details');
      }
    },
    onError: (err) => setCreateError(apiError(err, 'Failed to create invoice.')),
  });

  const line_totals = useMemo(() => {
    const lines = create_form.lines || [];
    let subtotal = 0;
    let tax = 0;
    lines.forEach((line) => {
      const qty = Number(line.quantity) || 0;
      const price = Number(line.unit_price) || 0;
      const discount = Number(line.discount) || 0;
      const base = qty * price - discount;
      const tax_amount = base * (Number(line.tax_rate) || 0) / 100;
      subtotal += base;
      tax += tax_amount;
    });
    const discount = Number(create_form.discount) || 0;
    const additional = Number(create_form.additional_charges) || 0;
    const total = subtotal - discount + tax + additional;
    return { subtotal, tax, discount, additional, total };
  }, [create_form]);

  function applyVariant(index, variant_key) {
    const variant = variants.find((v) => v.variant_key === variant_key);
    setCreateForm((form) => {
      const lines = [...form.lines];
      lines[index] = {
        ...lines[index],
        variant_key,
        description: variant?.product_name || lines[index].description,
        sku: variant?.sku_code || lines[index].sku,
        unit_price: variant?.default_unit_price_pkr ?? lines[index].unit_price,
      };
      return { ...form, lines };
    });
  }

  function toggleSort(field) {
    if (!field) return;
    if (sort_by === field) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  }

  function patchCreate(patch) {
    setCreateForm((form) => {
      const next = { ...form, ...patch };
      if (patch.payment_terms && patch.payment_terms !== 'CUSTOM') {
        next.due_date = addDaysIso(TERM_DAYS[patch.payment_terms] ?? 30);
      }
      if (patch.invoice_date && form.payment_terms !== 'CUSTOM') {
        const days = TERM_DAYS[form.payment_terms] ?? 30;
        const date = new Date(patch.invoice_date);
        date.setUTCDate(date.getUTCDate() + days);
        next.due_date = date.toISOString().slice(0, 10);
      }
      return next;
    });
  }

  function submitCreate(e) {
    e.preventDefault();
    setCreateError(null);
    if (!create_form.partner_id) {
      setCreateError('Select a customer.');
      return;
    }
    if (!create_form.invoice_date) {
      setCreateError('Invoice date is required.');
      return;
    }
    if (!create_form.due_date) {
      setCreateError('Due date is required.');
      return;
    }
    if (create_form.due_date < create_form.invoice_date) {
      setCreateError('Due date must be on or after the invoice date.');
      return;
    }
    const line_items = (create_form.lines || [])
      .filter((line) => (line.description || line.variant_key) && Number(line.quantity) > 0)
      .map((line) => ({
        variant_key: line.variant_key || undefined,
        description: line.description,
        sku: line.sku,
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price) || 0,
        discount: Number(line.discount) || 0,
        tax_rate: Number(line.tax_rate) || 0,
      }));
    if (!line_items.length) {
      setCreateError('Add at least one line item with a description and quantity greater than 0.');
      return;
    }
    for (const line of line_items) {
      if (!String(line.description || '').trim()) {
        setCreateError('Each line item needs a description.');
        return;
      }
      if (!(Number(line.quantity) > 0)) {
        setCreateError('Line quantity must be greater than 0.');
        return;
      }
      if (Number(line.unit_price) < 0) {
        setCreateError('Unit price cannot be negative.');
        return;
      }
      if (Number(line.tax_rate) < 0 || Number(line.tax_rate) > 100) {
        setCreateError('Tax rate must be between 0 and 100.');
        return;
      }
    }
    if (line_totals.discount > line_totals.subtotal) {
      setCreateError('Invoice discount cannot exceed the subtotal.');
      return;
    }
    if (create_form.payment_type === 'INSTALLMENT') {
      const count = Number(create_form.number_of_installments);
      if (!Number.isInteger(count) || count < 2 || count > 12) {
        setCreateError('Installments must be between 2 and 12.');
        return;
      }
    }
    const payload = {
      partner_id: create_form.partner_id,
      invoice_date: create_form.invoice_date,
      due_date: create_form.due_date,
      payment_terms: create_form.payment_terms,
      payment_type: create_form.payment_type,
      line_items,
      discount: Number(create_form.discount) || 0,
      additional_charges: Number(create_form.additional_charges) || 0,
      deposit_amount: Number(create_form.deposit_amount) || 0,
      notes: create_form.notes || undefined,
      terms: create_form.terms || undefined,
      issue: Boolean(create_form.issue),
    };
    if (create_form.payment_type === 'INSTALLMENT') {
      payload.number_of_installments = Number(create_form.number_of_installments) || 3;
      payload.installment_type = create_form.installment_type;
      payload.grace_period_days = Number(create_form.grace_period_days) || 0;
    }
    create_mut.mutate(payload);
  }

  async function exportCsv() {
    const blob = await exportInvoicesCsv({
      search: search || undefined,
      status: status || undefined,
      payment_type: payment_type || undefined,
      partner_id: selected_partner_id || undefined,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return {
    active_tab, setActiveTab,
    page, setPage, page_size, setPageSize,
    search, setSearch,
    status, setStatus,
    payment_type, setPaymentType,
    sort_by, setSortBy, sort_dir, setSortDir, toggleSort,
    selected_partner_id, setSelectedPartnerId,
    invoice_from, setInvoiceFrom, invoice_to, setInvoiceTo,
    invoices, meta, list_loading, list_fetching,
    dashboard,
    variants,
    ...detailVm,
    ledger_items: ledger_data?.items ?? [],
    ledger_loading,
    balance_data,
    create_open, setCreateOpen, create_form, setCreateForm, patchCreate,
    openCreate() {
      setCreateForm({
        ...EMPTY_CREATE_FORM,
        invoice_date: todayIsoDate(),
        due_date: addDaysIso(30),
      });
      setCreatePartnerOption(null);
      setCreateError(null);
      setCreateOpen(true);
    },
    create_partner_option, setCreatePartnerOption,
    create_error, line_totals, applyVariant, submitCreate, create_mut, EMPTY_LINE,
    exportCsv,
  };
}

