import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchPriceLists,
  savePriceListEntry,
  deactivatePriceListEntry,
  fetchPriceListHistory,
} from '../models/priceListModel';

const EMPTY_FORM = {
  variant_key:    '',
  partner_type:   'ALL',
  unit_price_pkr: '',
  notes:          '',
};

export function usePriceListViewModel() {
  const qc = useQueryClient();

  const [editing, setEditing]       = useState(null); // row being edited, or null
  const [form, setForm]             = useState(EMPTY_FORM);
  const [form_error, setFormError]  = useState(null);
  const [history_modal, setHistoryModal] = useState(null); // { row } | null

  const { data, isLoading, isError } = useQuery({
    queryKey: ['sp', 'price-lists'],
    queryFn:  fetchPriceLists,
    staleTime: 15000,
  });

  const rows = data?.items ?? [];

  const { data: history_data, isLoading: history_loading } = useQuery({
    queryKey: ['sp', 'price-lists', 'history', history_modal?.row?._id],
    queryFn:  () => fetchPriceListHistory(history_modal.row._id),
    enabled:  Boolean(history_modal?.row?._id),
  });
  const history_items = history_data?.items ?? [];

  const save_mut = useMutation({
    mutationFn: savePriceListEntry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'price-lists'] });
      qc.invalidateQueries({ queryKey: ['sp', 'order-catalog'] });
      close_editor();
    },
    onError: (err) => setFormError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to save price.'),
  });

  const deactivate_mut = useMutation({
    mutationFn: deactivatePriceListEntry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'price-lists'] });
      qc.invalidateQueries({ queryKey: ['sp', 'order-catalog'] });
    },
  });

  function open_editor(row) {
    setEditing(row);
    setForm({
      variant_key:    row.variant_key,
      partner_type:   row.partner_type || 'ALL',
      unit_price_pkr: String(row.unit_price_pkr ?? ''),
      notes:          '',
    });
    setFormError(null);
  }

  function close_editor() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function open_history(row) {
    if (!row._id) return; // default rows have no history yet
    setHistoryModal({ row });
  }

  function close_history() {
    setHistoryModal(null);
  }

  function handle_submit(e) {
    e.preventDefault();
    setFormError(null);

    const price = Number(form.unit_price_pkr);
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Enter a valid price greater than 0.');
      return;
    }

    save_mut.mutate({
      variant_key:    form.variant_key,
      partner_type:   form.partner_type,
      unit_price_pkr: price,
      notes:          form.notes || undefined,
    });
  }

  function handle_deactivate(row) {
    if (!row._id) return;
    if (window.confirm(`Revert ${row.label} (${row.partner_type}) to its default price?`)) {
      deactivate_mut.mutate(row._id);
    }
  }

  return {
    rows, isLoading, isError,
    editing, form, setForm, form_error,
    open_editor, close_editor, handle_submit,
    is_saving: save_mut.isPending,
    handle_deactivate, is_deactivating: deactivate_mut.isPending,
    history_modal, history_items, history_loading, open_history, close_history,
  };
}
