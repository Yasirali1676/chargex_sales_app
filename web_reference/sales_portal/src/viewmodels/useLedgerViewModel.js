import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPartnerLedger,
  fetchPartnerBalance,
  fetchAgingReport,
  fetchInvoices,
  generateInvoice,
  postManualPayment,
} from '../models/ledgerModel';
import {
  validatePaymentDate,
  validatePositiveAmount,
  validateRequired,
} from '../lib/formValidation';

const EMPTY_PAYMENT_FORM = {
  partner_id:        '',
  partner_type:      'RETAILER',
  amount_pkr:        '',
  payment_mode:      'BANK_TRANSFER',
  payment_reference: '',
  payment_date:      '',
  bank_name:         '',
  invoice_id:        '',
  order_id:          '',
  notes:             '',
};

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function validatePaymentForm(form) {
  const errors = {};

  const partnerError = validateRequired(form.partner_id, 'Retailer');
  if (partnerError) errors.partner_id = partnerError;

  const amountError = validatePositiveAmount(form.amount_pkr, 'Amount (PKR)');
  if (amountError) errors.amount_pkr = amountError;

  const modeError = validateRequired(form.payment_mode, 'Payment mode');
  if (modeError) errors.payment_mode = modeError;

  const referenceError = validateRequired(form.payment_reference, 'Payment reference');
  if (referenceError) errors.payment_reference = referenceError;

  const dateError = validatePaymentDate(form.payment_date, 'Payment date');
  if (dateError) errors.payment_date = dateError;

  const invoiceError = validateRequired(form.invoice_id, 'Invoice ID');
  if (invoiceError) {
    errors.invoice_id = invoiceError;
  }

  return errors;
}

export function useLedgerViewModel() {
  const qc = useQueryClient();

  const [active_tab, setActiveTab] = useState('invoices'); // 'invoices' | 'ledger' | 'aging'
  const [selected_partner_id, setSelectedPartnerId] = useState('');

  // Invoices tab
  const [invoice_page, setInvoicePage]   = useState(1);
  const [invoice_page_size]               = useState(20);
  const [filter_invoice_status, setFilterInvoiceStatus] = useState('');

  // Ledger tab
  const [ledger_page, setLedgerPage] = useState(1);

  // Payment modal
  const [payment_modal, setPaymentModal]   = useState(false);
  const [payment_form, setPaymentForm]     = useState(EMPTY_PAYMENT_FORM);
  const [payment_error, setPaymentError]   = useState(null);
  const [payment_field_errors, setPaymentFieldErrors] = useState({});
  const [payment_context, setPaymentContext] = useState(null);

  // Invoice generation
  const [gen_invoice_modal, setGenInvoiceModal] = useState(null); // order_id

  // ── Queries ────────────────────────────────────────────────────────────────

  const invoice_params = {
    page:       invoice_page,
    page_size:  invoice_page_size,
    partner_id: selected_partner_id || undefined,
    status:     filter_invoice_status || undefined,
  };

  const { data: invoices_data, isLoading: invoices_loading } = useQuery({
    queryKey: ['sp', 'ledger', 'invoices', invoice_params],
    queryFn:  () => fetchInvoices(invoice_params),
    keepPreviousData: true,
    staleTime: 20000,
    enabled: active_tab === 'invoices',
  });

  const { data: ledger_data, isLoading: ledger_loading } = useQuery({
    queryKey: ['sp', 'ledger', 'entries', selected_partner_id, ledger_page],
    queryFn:  () => fetchPartnerLedger(selected_partner_id, { page: ledger_page }),
    keepPreviousData: true,
    staleTime: 15000,
    enabled: active_tab === 'ledger' && !!selected_partner_id,
  });

  const { data: balance_data } = useQuery({
    queryKey: ['sp', 'ledger', 'balance', selected_partner_id],
    queryFn:  () => fetchPartnerBalance(selected_partner_id),
    staleTime: 10000,
    enabled: !!selected_partner_id,
  });

  const { data: aging_data, isLoading: aging_loading } = useQuery({
    queryKey: ['sp', 'ledger', 'aging', selected_partner_id],
    queryFn:  () => fetchAgingReport(selected_partner_id || undefined),
    staleTime: 30000,
    enabled: active_tab === 'aging',
  });

  const invoices      = invoices_data?.items ?? [];
  const invoice_meta  = invoices_data?.meta  ?? { total_count: 0, total_pages: 1 };
  const ledger_items  = ledger_data?.items   ?? [];
  const ledger_meta   = ledger_data?.meta    ?? { total_count: 0, total_pages: 1 };
  const aging_buckets = aging_data ?? [];

  // ── Mutations ──────────────────────────────────────────────────────────────

  const post_payment_mut = useMutation({
    mutationFn: postManualPayment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
      setPaymentModal(false);
      setPaymentForm(EMPTY_PAYMENT_FORM);
      setPaymentError(null);
      setPaymentFieldErrors({});
      setPaymentContext(null);
    },
    onError: (err) => setPaymentError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to post payment.'),
  });

  const gen_invoice_mut = useMutation({
    mutationFn: (order_id) => generateInvoice(order_id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
      setGenInvoiceModal(null);
    },
    onError: (err) => alert(err.response?.data?.ERROR_DESCRIPTION || 'Failed to generate invoice.'),
  });

  function open_payment_modal(prefill = {}) {
    const {
      invoice_number,
      partner_name,
      ...formPrefill
    } = prefill;

    setPaymentForm({
      ...EMPTY_PAYMENT_FORM,
      payment_date: todayIsoDate(),
      partner_type: 'RETAILER',
      ...formPrefill,
    });
    setPaymentContext(
      invoice_number || partner_name
        ? { invoice_number: invoice_number || null, partner_name: partner_name || null }
        : null,
    );
    setPaymentError(null);
    setPaymentFieldErrors({});
    setPaymentModal(true);
  }

  function clearPaymentFieldError(key) {
    setPaymentFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function updatePaymentForm(updater) {
    setPaymentForm((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      return next;
    });
  }

  function handle_payment_submit(e) {
    e.preventDefault();
    setPaymentError(null);

    const fieldErrors = validatePaymentForm(payment_form);
    setPaymentFieldErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      setPaymentError(Object.values(fieldErrors)[0]);
      return;
    }

    const payload = {
      ...payment_form,
      amount_pkr: Number(payment_form.amount_pkr),
      payment_reference: payment_form.payment_reference.trim(),
      payment_date: payment_form.payment_date.trim(),
      bank_name: payment_form.bank_name?.trim() || undefined,
      notes: payment_form.notes?.trim() || undefined,
    };
    post_payment_mut.mutate(payload);
  }

  return {
    active_tab, setActiveTab,
    selected_partner_id, setSelectedPartnerId,
    // Invoices
    invoices, invoice_meta, invoice_page, invoices_loading,
    filter_invoice_status, setFilterInvoiceStatus, setInvoicePage,
    // Ledger
    ledger_items, ledger_meta, ledger_page, ledger_loading, setLedgerPage,
    // Balance
    balance_data,
    // Aging
    aging_buckets, aging_loading,
    // Payment
    payment_modal, payment_form, payment_error, payment_field_errors, payment_context,
    setPaymentForm, setPaymentModal, clearPaymentFieldError, updatePaymentForm,
    open_payment_modal, handle_payment_submit,
    post_payment_mut,
    // Invoice generation
    gen_invoice_modal, setGenInvoiceModal, gen_invoice_mut,
  };
}
