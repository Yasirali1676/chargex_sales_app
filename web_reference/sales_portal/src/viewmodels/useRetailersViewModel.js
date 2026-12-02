import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchRetailers,
  fetchRetailerById,
  fetchDirectorySummary,
  createRetailer,
  updateRetailer,
  deleteRetailer,
  exportRetailersCsv,
  DIRECTORY_SUMMARY_QUERY_KEY,
} from '../models/retailerModel';
import { useDebouncedValue } from '../lib/useDebouncedValue';

/** Directory page registers the filter-aware export; PartnersLayout header triggers it. */
let partners_csv_export_fn = null;

export async function run_partners_csv_export() {
  if (typeof partners_csv_export_fn === 'function') {
    return partners_csv_export_fn();
  }
  const blob = await exportRetailersCsv({ customer_type: 'ALL', source: 'ALL' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'partners.csv';
  link.click();
  URL.revokeObjectURL(url);
}

const EMPTY_FORM = {
  company_name:     '',
  full_name:        '',
  email:            '',
  phone:            '',
  retailer_type:    'INDEPENDENT',
  channel_model:    'DIRECT',
  credit_limit_pkr: 0,
  address:          '',
  city:             '',
  region:           '',
  notes:            '',
};

function build_retailer_payload(form, { include_credit = false } = {}) {
  const payload = {
    company_name:     form.company_name || undefined,
    full_name:        form.full_name,
    email:            form.email,
    phone:            form.phone || undefined,
    retailer_type:    form.retailer_type,
    channel_model:    'DIRECT',
    address:          form.address || undefined,
    city:             form.city || undefined,
    region:           form.region || undefined,
    notes:            form.notes || undefined,
  };
  // Credit approve is ADMIN_PARTNER_CREDIT — never send limit on Sales Person updates.
  if (include_credit) {
    payload.credit_limit_pkr = Number(form.credit_limit_pkr) || 0;
  }
  return payload;
}

export function useRetailersViewModel() {
  const qc = useQueryClient();

  const PAGE_SIZE_ALL = 'ALL';
  const PAGE_SIZE_ALL_API_VALUE = 1000;
  const DEFAULT_PAGE_SIZE = 10;

  const [page, setPage]         = useState(1);
  const [page_size, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch]     = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const debounced_search = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [debounced_search, page_size]);
  const [modal, setModal]       = useState(null);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [form_error, setFormError] = useState(null);
  const [del_target, setDelTarget] = useState(null);
  const [portal_credentials, setPortalCredentials] = useState(null);

  const status_params = (() => {
    if (statusFilter === 'INACTIVE') return { is_active: 'false' };
    if (
      statusFilter === 'APPROVED'
      || statusFilter === 'PENDING'
      || statusFilter === 'NOT_SUBMITTED'
      || statusFilter === 'SUBMITTED'
      || statusFilter === 'IN_PROGRESS'
      || statusFilter === 'REJECTED'
    ) {
      // Map legacy IN_PROGRESS filter key to canonical PENDING
      return {
        kyc_status: statusFilter === 'IN_PROGRESS' ? 'PENDING' : statusFilter,
      };
    }
    return {};
  })();

  const api_page_size = page_size === PAGE_SIZE_ALL
    ? PAGE_SIZE_ALL_API_VALUE
    : (Number(page_size) || DEFAULT_PAGE_SIZE);

  const query_params = {
    page: page_size === PAGE_SIZE_ALL ? 1 : page,
    page_size: api_page_size,
    search: debounced_search,
    customer_type: customerTypeFilter || 'ALL',
    source: sourceFilter || 'ALL',
    city: cityFilter || undefined,
    ...status_params,
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['sp', 'retailers', query_params],
    queryFn:  () => fetchRetailers(query_params),
    keepPreviousData: true,
    staleTime: 30000,
  });

  const { data: directory_summary } = useQuery({
    queryKey: DIRECTORY_SUMMARY_QUERY_KEY,
    queryFn:  fetchDirectorySummary,
    staleTime: 30000,
  });

  const detailId = modal?.type === 'view' ? modal.id : null;
  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
    error: detailQueryError,
  } = useQuery({
    queryKey: ['sp', 'retailers', 'detail', detailId],
    queryFn:  () => fetchRetailerById(detailId),
    enabled:  Boolean(detailId),
  });

  const items = data?.items ?? [];
  const meta  = data?.meta  ?? { total_count: 0, total_pages: 1 };

  const create_mut = useMutation({
    mutationFn: createRetailer,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
      close_modal();
      if (data?.portal_username && data?.portal_password) {
        setPortalCredentials({
          distributor_name: data.company_name || data.full_name,
          portal_username: data.portal_username,
          portal_password: data.portal_password,
        });
      }
    },
    onError: (err) => setFormError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to create retailer.'),
  });

  const update_mut = useMutation({
    mutationFn: ({ id, data: d }) => updateRetailer(id, d),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
      if (vars?.id) {
        qc.invalidateQueries({ queryKey: ['sp', 'partners', 'detail', vars.id] });
      }
      close_modal();
    },
    onError: (err) => setFormError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to update retailer.'),
  });

  const delete_mut = useMutation({
    mutationFn: deleteRetailer,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
      // Partner delete cascades KYC — refresh KYC list/detail caches.
      qc.invalidateQueries({ queryKey: ['kyc-applications'] });
      qc.invalidateQueries({ queryKey: ['kyc-application'] });
      setDelTarget(null);
    },
  });

  function open_create() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModal('create');
  }

  function open_edit(r) {
    setForm({
      company_name:    r.company_name    || '',
      full_name:       r.full_name       || '',
      email:           r.email           || '',
      phone:           r.phone           || '',
      retailer_type:   r.retailer_type   || 'INDEPENDENT',
      channel_model:   'DIRECT',
      credit_limit_pkr: r.credit_limit_pkr || 0,
      address:         r.address         || '',
      city:            r.city            || '',
      region:          r.region          || '',
      notes:           r.notes           || '',
    });
    setFormError(null);
    setModal({ type: 'edit', id: r._id });
  }

  function open_view(r) {
    setFormError(null);
    setModal({ type: 'view', id: r._id });
  }

  function close_modal() {
    setModal(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function handle_submit(e, { include_credit = false } = {}) {
    e.preventDefault();
    setFormError(null);

    if (modal === 'create') {
      create_mut.mutate(build_retailer_payload(form, { include_credit }));
    } else if (modal?.type === 'edit') {
      const { email: _e, ...payload } = build_retailer_payload(form, { include_credit });
      update_mut.mutate({ id: modal.id, data: payload });
    }
  }

  function handle_search(val) { setSearch(val); }

  function handle_customer_type_filter(val) {
    setCustomerTypeFilter(val);
    setPage(1);
  }

  function handle_source_filter(val) {
    setSourceFilter(val);
    setPage(1);
  }

  function handle_city_filter(val) {
    setCityFilter(val);
    setPage(1);
  }

  function handle_status_filter(val) {
    setStatusFilter(val);
    setPage(1);
  }

  function handle_page_size(val) {
    if (val === PAGE_SIZE_ALL || String(val).toUpperCase() === PAGE_SIZE_ALL) {
      setPageSize(PAGE_SIZE_ALL);
    } else {
      setPageSize(Number(val) || DEFAULT_PAGE_SIZE);
    }
    setPage(1);
  }

  async function exportCsv() {
    const blob = await exportRetailersCsv({
      search: search || undefined,
      customer_type: customerTypeFilter || 'ALL',
      source: sourceFilter || 'ALL',
      city: cityFilter || undefined,
      ...status_params,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'partners.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    partners_csv_export_fn = exportCsv;
    return () => {
      if (partners_csv_export_fn === exportCsv) partners_csv_export_fn = null;
    };
  });

  const is_busy = create_mut.isPending || update_mut.isPending;

  return {
    items, meta, page, page_size, api_page_size, search, customerTypeFilter, sourceFilter,
    cityFilter, statusFilter, directory_summary,
    isLoading, isError,
    modal, form, form_error, del_target,
    detail, detailLoading, detailError, detailQueryError,
    is_busy,
    portal_credentials,
    setForm, setPage, setDelTarget,
    open_create, open_edit, open_view, close_modal,
    exportCsv,
    handle_submit, handle_search, handle_customer_type_filter, handle_source_filter,
    handle_city_filter, handle_status_filter, handle_page_size,
    delete_mut,
    setPortalCredentials,
  };
}
