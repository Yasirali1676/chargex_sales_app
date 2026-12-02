import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelInvoice,
  duplicateInvoice,
  fetchInvoiceDetail,
  fetchInvoicePdf,
  issueInvoice,
  processInvoiceRefund,
  recordInvoicePayment,
  reverseInvoicePayment,
  saveInvoiceInstallments,
  sendInvoice,
  updateInvoice,
} from '../models/invoiceModel';
import {
  formatPkrAmount,
  validatePaymentDate,
  validatePositiveAmount,
  validateRequired,
} from '../lib/formValidation';
import { assertCsvBlob, downloadCsvBlob } from '../lib/csvDownload';

const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CARD', 'ONLINE', 'WALLET', 'CHEQUE', 'OTHER'];
const METHODS_NEED_REF = new Set(['BANK_TRANSFER', 'CARD', 'ONLINE', 'WALLET']);

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_PAYMENT_FORM = {
  amount: '',
  payment_date: todayIsoDate(),
  payment_method: 'BANK_TRANSFER',
  transaction_reference: '',
  cheque_number: '',
  bank_name: '',
  notes: '',
};

const EMPTY_REFUND_FORM = {
  refund_type: 'FULL',
  amount: '',
  reason: '',
  refund_method: 'BANK_TRANSFER',
  transaction_reference: '',
};

function apiError(err, fallback) {
  return err.response?.data?.ERROR_DESCRIPTION || err.message || fallback;
}

/**
 * Invoice detail overlay: load, issue/send, payments, refunds, download.
 * Shared by Invoices page and dashboard / notification views.
 */
export function useInvoiceDetailController({ invoice_key = null } = {}) {
  const qc = useQueryClient();
  const [detail_id, setDetailId] = useState(invoice_key);
  const [detail_tab, setDetailTab] = useState('details');
  const [payment_open, setPaymentOpen] = useState(false);
  const [payment_invoice, setPaymentInvoice] = useState(null);
  const [payment_form, setPaymentForm] = useState(EMPTY_PAYMENT_FORM);
  const [payment_error, setPaymentError] = useState(null);
  const [refund_open, setRefundOpen] = useState(false);
  const [refund_form, setRefundForm] = useState(EMPTY_REFUND_FORM);
  const [refund_error, setRefundError] = useState(null);
  const [cancel_reason, setCancelReason] = useState('');

  useEffect(() => {
    if (invoice_key) {
      setDetailId(invoice_key);
      setDetailTab('details');
    }
  }, [invoice_key]);

  const { data: detail, isLoading: detail_loading, isError: detail_error, error: detail_error_obj } = useQuery({
    queryKey: ['sp', 'invoices', 'detail', detail_id],
    queryFn: () => fetchInvoiceDetail(detail_id),
    enabled: Boolean(detail_id),
  });

  function invalidateAll() {
    qc.invalidateQueries({ queryKey: ['sp', 'invoices'] });
    qc.invalidateQueries({ queryKey: ['sp', 'ledger'] });
  }

  const issue_mut = useMutation({
    mutationFn: issueInvoice,
    onSuccess: invalidateAll,
  });
  const send_mut = useMutation({
    mutationFn: sendInvoice,
    onSuccess: invalidateAll,
  });
  const cancel_mut = useMutation({
    mutationFn: ({ id, reason }) => cancelInvoice(id, reason),
    onSuccess: () => {
      setCancelReason('');
      invalidateAll();
    },
  });
  const duplicate_mut = useMutation({
    mutationFn: duplicateInvoice,
    onSuccess: (created) => {
      invalidateAll();
      if (created?._id) setDetailId(created._id);
    },
  });
  const update_mut = useMutation({
    mutationFn: ({ id, payload }) => updateInvoice(id, payload),
    onSuccess: invalidateAll,
  });
  const payment_mut = useMutation({
    mutationFn: ({ id, payload }) => recordInvoicePayment(id, payload),
    onSuccess: () => {
      setPaymentOpen(false);
      setPaymentForm({ ...EMPTY_PAYMENT_FORM, payment_date: todayIsoDate() });
      setPaymentError(null);
      invalidateAll();
    },
    onError: (err) => setPaymentError(apiError(err, 'Failed to record payment.')),
  });
  const reverse_mut = useMutation({
    mutationFn: ({ payment_id, reason }) => reverseInvoicePayment(payment_id, reason),
    onSuccess: invalidateAll,
  });
  const refund_mut = useMutation({
    mutationFn: ({ id, payload }) => processInvoiceRefund(id, payload),
    onSuccess: () => {
      setRefundOpen(false);
      setRefundForm(EMPTY_REFUND_FORM);
      setRefundError(null);
      invalidateAll();
    },
    onError: (err) => setRefundError(apiError(err, 'Failed to process refund.')),
  });
  const installments_mut = useMutation({
    mutationFn: ({ id, payload }) => saveInvoiceInstallments(id, payload),
    onSuccess: invalidateAll,
  });

  function openPayment(invoice) {
    const outstanding = Number(invoice.outstanding_amount_pkr ?? invoice.grand_total_pkr) || 0;
    setPaymentInvoice(invoice);
    setPaymentForm({
      ...EMPTY_PAYMENT_FORM,
      payment_date: todayIsoDate(),
      amount: outstanding > 0 ? String(outstanding) : '',
    });
    setPaymentError(null);
    setPaymentOpen(true);
  }

  function submitPayment(e) {
    e.preventDefault();
    const amountError = validatePositiveAmount(payment_form.amount, 'Amount');
    const dateError = validatePaymentDate(payment_form.payment_date, 'Payment date');
    const methodError = validateRequired(payment_form.payment_method, 'Payment method');
    if (amountError || dateError || methodError) {
      setPaymentError(amountError || dateError || methodError);
      return;
    }
    if (METHODS_NEED_REF.has(payment_form.payment_method) && !payment_form.transaction_reference.trim()) {
      setPaymentError('Transaction reference is required for this payment method.');
      return;
    }
    if (payment_form.payment_method === 'CHEQUE' && !payment_form.cheque_number.trim()) {
      setPaymentError('Cheque number is required.');
      return;
    }
    if (payment_form.payment_method === 'OTHER' && !payment_form.notes.trim()) {
      setPaymentError('Notes are required for Other payments.');
      return;
    }
    const amount_label = formatPkrAmount(payment_form.amount) || String(payment_form.amount);
    const invoice_ref = payment_invoice.invoice_number || 'this invoice';
    if (!window.confirm(`Record payment of PKR ${amount_label} on ${invoice_ref}?`)) {
      return;
    }
    payment_mut.mutate({
      id: payment_invoice._id,
      payload: {
        amount: Number(payment_form.amount),
        payment_date: payment_form.payment_date,
        payment_method: payment_form.payment_method,
        transaction_reference: payment_form.transaction_reference || payment_form.cheque_number || undefined,
        cheque_number: payment_form.cheque_number || undefined,
        bank_name: payment_form.bank_name || undefined,
        notes: payment_form.notes || undefined,
      },
    });
  }

  function openRefund(invoice) {
    const net_paid = Math.max(0, (Number(invoice.amount_paid_pkr) || 0) - (Number(invoice.refunded_amount_pkr) || 0));
    setPaymentInvoice(invoice);
    setRefundForm({ ...EMPTY_REFUND_FORM, amount: String(net_paid), refund_type: 'FULL' });
    setRefundError(null);
    setRefundOpen(true);
  }

  function submitRefund(e) {
    e.preventDefault();
    if (!refund_form.reason.trim()) {
      setRefundError('Refund reason is required.');
      return;
    }
    refund_mut.mutate({
      id: payment_invoice._id || detail?.invoice?._id,
      payload: {
        refund_type: refund_form.refund_type,
        amount: refund_form.refund_type === 'FULL' ? undefined : Number(refund_form.amount),
        reason: refund_form.reason,
        refund_method: refund_form.refund_method,
        transaction_reference: refund_form.transaction_reference || undefined,
      },
    });
  }

  async function downloadPdf(id) {
    const response = await fetchInvoicePdf(id);
    const blob = await assertCsvBlob(response.data, 'Failed to download invoice PDF.');
    const header = response.headers?.['content-disposition'] || '';
    const match = String(header).match(/filename="?([^"]+)"?/i);
    const raw_name = match?.[1] || `invoice-${id}.pdf`;
    const filename = raw_name.toLowerCase().endsWith('.pdf') ? raw_name : `${raw_name}.pdf`;
    downloadCsvBlob(blob, filename);
  }

  return {
    detail,
    detail_id,
    setDetailId,
    detail_tab,
    setDetailTab,
    detail_loading,
    detail_error,
    detail_error_obj,
    payment_open,
    setPaymentOpen,
    payment_invoice,
    payment_form,
    setPaymentForm,
    payment_error,
    openPayment,
    submitPayment,
    payment_mut,
    PAYMENT_METHODS,
    refund_open,
    setRefundOpen,
    refund_form,
    setRefundForm,
    refund_error,
    openRefund,
    submitRefund,
    refund_mut,
    cancel_reason,
    setCancelReason,
    cancel_mut,
    issue_mut,
    send_mut,
    duplicate_mut,
    reverse_mut,
    update_mut,
    installments_mut,
    downloadPdf,
  };
}
