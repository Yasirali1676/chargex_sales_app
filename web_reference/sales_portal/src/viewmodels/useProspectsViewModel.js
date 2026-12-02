import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchProspects,
  fetchProspectById,
  createProspect,
  updateProspect,
  updateProspectStatus,
  deleteProspect,
} from '../models/prospectModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const LIST_ROOT_KEY = ['sp', 'prospects'];

function is_valid_prospect_id(id) {
  return typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id);
}

/**
 * Prospects data ViewModel — list/detail queries + CRUD mutations.
 * UI form/drawer state is intentionally omitted (Phase 2A Step 2).
 */
export function useProspectsViewModel() {
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [page_size, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [prospect_type, setProspectType] = useState('');
  const [city, setCity] = useState('');
  const [follow_up, setFollowUp] = useState('');
  const [detail_id, setDetailId] = useState(null);

  const debounced_search = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debounced_search, page_size, status, prospect_type, city, follow_up]);

  const query_params = {
    page,
    page_size: Number(page_size) || 20,
    search: debounced_search || undefined,
    status: status || undefined,
    prospect_type: prospect_type || undefined,
    city: city || undefined,
    follow_up: follow_up || undefined,
  };

  const {
    data,
    isLoading,
    isError,
    error: list_error,
    refetch: refetch_list,
  } = useQuery({
    queryKey: ['sp', 'prospects', query_params],
    queryFn: () => fetchProspects(query_params),
    keepPreviousData: true,
    staleTime: 15000,
  });

  const detail_enabled = is_valid_prospect_id(detail_id);
  const {
    data: detail,
    isLoading: detail_loading,
    isError: detail_error,
    error: detail_query_error,
    refetch: refetch_detail,
  } = useQuery({
    queryKey: ['sp', 'prospects', 'detail', detail_id],
    queryFn: () => fetchProspectById(detail_id),
    enabled: detail_enabled,
    staleTime: 10000,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const total_pages = data?.total_pages ?? 1;

  const create_mut = useMutation({
    mutationFn: createProspect,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: LIST_ROOT_KEY });
    },
  });

  const update_mut = useMutation({
    mutationFn: ({ id, data: patch }) => updateProspect(id, patch),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: LIST_ROOT_KEY });
      if (variables?.id) {
        qc.invalidateQueries({ queryKey: ['sp', 'prospects', 'detail', variables.id] });
      }
    },
  });

  const status_mut = useMutation({
    mutationFn: ({ id, status: next_status, notes }) =>
      updateProspectStatus(id, { status: next_status, notes }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: LIST_ROOT_KEY });
      if (variables?.id) {
        qc.invalidateQueries({ queryKey: ['sp', 'prospects', 'detail', variables.id] });
      }
    },
  });

  const delete_mut = useMutation({
    mutationFn: (id) => deleteProspect(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: LIST_ROOT_KEY });
      if (id) {
        qc.invalidateQueries({ queryKey: ['sp', 'prospects', 'detail', id] });
      }
      if (detail_id && id === detail_id) {
        setDetailId(null);
      }
    },
  });

  return {
    items,
    total,
    total_pages,
    page,
    page_size,
    setPage,
    setPageSize,
    search,
    setSearch,
    status,
    setStatus,
    prospect_type,
    setProspectType,
    city,
    setCity,
    follow_up,
    setFollowUp,
    query_params,
    isLoading,
    isError,
    list_error,
    refetch_list,

    detail_id,
    setDetailId,
    detail,
    detail_loading,
    detail_error,
    detail_query_error,
    refetch_detail,

    create_mut,
    update_mut,
    status_mut,
    delete_mut,
  };
}
