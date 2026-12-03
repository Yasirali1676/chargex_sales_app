import { useCallback, useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchDispatches,
  fetchDispatch,
  transitionDispatch,
  fetchFulfillmentStats,
} from '../models/dispatchModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const PAGE_SIZE = 20;

/** User-facing labels for sp_dispatch states. */
export const DELIVERY_STATE_LABELS = {
  PENDING: 'Pending',
  PICKING: 'Preparing',
  PACKED: 'Ready to dispatch',
  GATE_PASSED: 'Gate passed',
  IN_TRANSIT: 'Dispatched',
  PARTIALLY_DELIVERED: 'Partially delivered',
  DELIVERED: 'Completed',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
};

/** Primary next actions shown in the UI (no delete / cancel). */
export const DELIVERY_NEXT_ACTIONS = {
  PENDING: [{ state: 'PACKED', label: 'Mark ready to dispatch' }],
  PICKING: [{ state: 'PACKED', label: 'Mark ready to dispatch' }],
  PACKED: [{ state: 'IN_TRANSIT', label: 'Mark dispatched' }],
  GATE_PASSED: [{ state: 'IN_TRANSIT', label: 'Mark dispatched' }],
  IN_TRANSIT: [{ state: 'DELIVERED', label: 'Mark completed' }],
  PARTIALLY_DELIVERED: [{ state: 'DELIVERED', label: 'Mark completed' }],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

export function deliveryStateLabel(state) {
  const key = String(state || '').toUpperCase();
  return DELIVERY_STATE_LABELS[key] || String(state || '—').replace(/_/g, ' ');
}

export function useDispatchViewModel() {
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filter_state, setFilterState] = useState('');
  const [selected_id, setSelectedId] = useState(null);
  const debounced_search = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debounced_search, filter_state]);

  const list_params = {
    page,
    page_size: PAGE_SIZE,
    state: filter_state || undefined,
    search: debounced_search || undefined,
  };

  const { data: list_data, isLoading, isFetching } = useQuery({
    queryKey: ['sp', 'dispatch', 'list', list_params],
    queryFn: () => fetchDispatches(list_params),
    keepPreviousData: true,
    staleTime: 15000,
  });

  const { data: stats_data, isFetching: stats_fetching } = useQuery({
    queryKey: ['sp', 'dispatch', 'stats'],
    queryFn: () => fetchFulfillmentStats(),
    staleTime: 15000,
  });

  // Prefer stats embedded on the list response (same source as table rows).
  const stats = list_data?.stats || stats_data;

  useEffect(() => {
    if (list_data?.stats) {
      qc.setQueryData(['sp', 'dispatch', 'stats'], list_data.stats);
    }
  }, [list_data?.stats, qc]);

  const { data: detail, isLoading: detail_loading } = useQuery({
    queryKey: ['sp', 'dispatch', 'detail', selected_id],
    queryFn: () => fetchDispatch(selected_id),
    enabled: Boolean(selected_id),
  });

  const items = list_data?.items || [];
  const meta = list_data?.meta || {
    page: list_data?.page || 1,
    page_size: list_data?.limit || PAGE_SIZE,
    total_count: list_data?.total || 0,
    total_pages: Math.max(1, Math.ceil((list_data?.total || 0) / PAGE_SIZE)),
  };

  function invalidate_all() {
    qc.invalidateQueries({ queryKey: ['sp', 'dispatch'] });
    qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
  }

  const trans_mut = useMutation({
    mutationFn: ({ id, new_state, notes }) => transitionDispatch(id, { new_state, notes }),
    onSuccess: () => {
      invalidate_all();
    },
  });

  const handle_kpi = useCallback((state) => {
    setSelectedId(null);
    setFilterState((current) => (current === state ? '' : state));
  }, []);

  const open_view = useCallback((id) => {
    setSelectedId(id);
  }, []);

  const close_view = useCallback(() => {
    setSelectedId(null);
  }, []);

  function refetch() {
    invalidate_all();
  }

  return {
    items,
    meta,
    page,
    page_size: PAGE_SIZE,
    setPage,
    search,
    setSearch,
    filter_state,
    setFilterState,
    isLoading,
    isFetching,
    stats,
    stats_fetching,
    selected_id,
    detail,
    detail_loading,
    open_view,
    close_view,
    handle_kpi,
    trans_mut,
    refetch,
  };
}
