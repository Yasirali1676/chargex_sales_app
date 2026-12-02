import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRetailersViewModel } from '../../viewmodels/useRetailersViewModel';
import { createKycApplication } from '../../models/kycModel';
import { DIRECTORY_SUMMARY_QUERY_KEY } from '../../models/retailerModel';
import Modal from '../components/Modal';
import TablePagination from '../components/TablePagination';
import EmptyState from '../components/EmptyState';
import SearchableSelect from '../components/SearchableSelect';
import Icon from '../components/Icon';
import {
  FormField,
  FormInput,
  FormTextarea,
  FormError,
  FormActions,
} from '../components/forms';
import { usePermissions } from '../../hooks/usePermissions';
import { formatPkrAmount } from '../../lib/formValidation';
import { isKycEligibleCustomerType } from '../../lib/entitySearchOptions';
import { partnerDetailHref } from '../../lib/partnerDetailHref';

const SKELETON_ROWS = Array(6).fill(null);
const RETAILER_REQUIRED_FIELDS = ['company_name'];
const PAGE_SIZE_ALL = 'ALL';
const PAGE_SIZE_OPTIONS = [
  { value: 10, label: '10 / Page' },
  { value: 20, label: '20 / Page' },
  { value: 50, label: '50 / Page' },
  { value: 100, label: '100 / Page' },
  { value: PAGE_SIZE_ALL, label: 'All' },
];
const DEFAULT_PAGE_SIZE = PAGE_SIZE_OPTIONS[0].value;

const CUSTOMER_TYPE_FILTERS = [
  { key: 'ALL', label: 'All', icon: 'users' },
  { key: 'RETAILER', label: 'I Retailer', icon: 'store' },
  { key: 'DISTRIBUTOR', label: 'Distributor', icon: 'truck' },
  { key: 'CORPORATE', label: 'Corporate', icon: 'building' },
  { key: 'INSTALLER', label: 'Installer', icon: 'wrench' },
  { key: 'END_USER', label: 'End User', icon: 'user' },
];

const SOURCE_FILTERS = [
  { key: 'ALL', label: 'All Sources' },
  { key: 'chargex_website', label: 'ChargeX Website' },
  { key: 'sales_portal', label: 'Sales Portal' },
  { key: 's2s', label: 'S2S API' },
];

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All KYC Statuses' },
  { key: 'NOT_SUBMITTED', label: 'Not Started' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'INACTIVE', label: 'Inactive Partners' },
];

const CUSTOMER_TYPE_BADGE = {
  RETAILER: 'bg-cyan-950/70 text-cyan-400 border border-cyan-800/50',
  DISTRIBUTOR: 'bg-orange-950/70 text-orange-400 border border-orange-800/50',
  END_USER: 'bg-violet-950/70 text-violet-400 border border-violet-800/50',
  CORPORATE: 'bg-indigo-950/70 text-indigo-400 border border-indigo-800/50',
  INSTALLER: 'bg-amber-950/70 text-amber-400 border border-amber-800/50',
};

const AVATAR_TONE = {
  RETAILER: 'bg-slate-800 border-slate-700 text-slate-200 group-hover:border-red-500/50',
  DISTRIBUTOR: 'bg-orange-950/80 border-orange-800/60 text-orange-300',
  END_USER: 'bg-violet-950/80 border-violet-800/60 text-violet-300',
  CORPORATE: 'bg-indigo-950/80 border-indigo-800/60 text-indigo-300',
  INSTALLER: 'bg-amber-950/80 border-amber-800/60 text-amber-300',
};

const CUSTOMER_TYPE_LABELS = {
  RETAILER: 'I Retailer',
  DISTRIBUTOR: 'Distributor',
  END_USER: 'End User',
  CORPORATE: 'Corporate',
  INSTALLER: 'Installer',
};

function customer_type_label(type) {
  const key = String(type || 'RETAILER').trim().toUpperCase();
  return CUSTOMER_TYPE_LABELS[key] || key.replace(/_/g, ' ');
}

function retailer_type_label(value) {
  if (!value) return null;
  return String(value).toLowerCase().replace(/_/g, ' ');
}

/** Prefer API source_label; fall back from metadata.source_system. */
function partner_source_label(partner) {
  if (!partner) return '—';
  if (partner.source_label) return partner.source_label;
  const ef = partner.extra_fields;
  const meta = ef && typeof ef === 'object'
    ? (ef.metadata || (typeof ef.get === 'function' ? ef.get('metadata') : null))
    : null;
  const raw = meta?.source_system
    || (ef && (ef.registration_source || (typeof ef.get === 'function' ? ef.get('registration_source') : null)))
    || '';
  if (!raw) return 'Sales Portal';
  const key = String(raw).trim().toLowerCase();
  if (key === 'chargex_website') return 'ChargeX Website';
  if (key === 's2s') return 'S2S API';
  if (key === 'ui' || key === 'sales_portal') return 'Sales Portal';
  return String(raw).replace(/_/g, ' ');
}

function display_name(partner) {
  if (!partner) return '—';
  return partner.company_name || partner.full_name || '—';
}

function partner_code(partner) {
  if (partner?.oneid != null && partner.oneid !== '') return String(partner.oneid);
  const id = String(partner?._id || '');
  return id ? id.slice(-6).toUpperCase() : '—';
}

function partner_initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function format_compact_pkr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const millions = amount / 1_000_000;
    return `${millions.toLocaleString('en-PK', { maximumFractionDigits: millions >= 10 ? 0 : 1 })}M`;
  }
  if (abs >= 1_000) {
    const thousands = amount / 1_000;
    return `${thousands.toLocaleString('en-PK', { maximumFractionDigits: thousands >= 10 ? 0 : 1 })}K`;
  }
  return formatPkrAmount(amount) || '0';
}

/** List badge — trust backend effective `phone_verified` only (Phase 5). */
function partner_phone_verification_badge(partner) {
  if (partner?.phone_verified === true) {
    return { label: 'Verified', tone: 'emerald' };
  }
  return { label: 'Not Verified', tone: 'amber' };
}

function partner_kyc_status(partner) {
  if (!isKycEligibleCustomerType(partner?.customer_type)) {
    return { label: 'Not Applicable', tone: 'slate' };
  }
  if (partner?.has_kyc_application === false && !partner?.is_kyc_done) {
    const raw = String(partner?.kyc_status || 'NOT_SUBMITTED').toUpperCase();
    if (!raw || raw === 'NOT_SUBMITTED') {
      return { label: 'Not Started', tone: 'slate' };
    }
  }
  const kyc = String(partner?.kyc_status || 'NOT_SUBMITTED').toUpperCase();
  if (kyc === 'APPROVED' || partner?.is_kyc_done) {
    return { label: 'Approved', tone: 'emerald' };
  }
  if (kyc === 'REJECTED') {
    return { label: 'Rejected', tone: 'red' };
  }
  if (kyc === 'IN_PROGRESS' || kyc === 'PENDING') {
    return { label: 'Pending', tone: 'amber' };
  }
  if (kyc === 'SUBMITTED') {
    return { label: 'Submitted', tone: 'blue' };
  }
  if (partner?.has_kyc_application) {
    return { label: 'Submitted', tone: 'blue' };
  }
  return { label: 'Not Started', tone: 'slate' };
}

function partner_kyc_not_started(partner) {
  if (!isKycEligibleCustomerType(partner?.customer_type)) return false;
  if (partner?.has_kyc_application === true) return false;
  if (partner?.is_kyc_done) return false;
  const kyc = String(partner?.kyc_status || 'NOT_SUBMITTED').toUpperCase();
  return !kyc || kyc === 'NOT_SUBMITTED';
}

/** True when delete must cascade a KYC application for this directory partner. */
function partner_has_kyc_application(partner) {
  if (!partner) return false;
  if (partner.has_kyc_application === true) return true;
  if (partner.kyc_application_id) return true;
  if (partner.is_kyc_done) return true;
  const kyc = String(partner.kyc_status || 'NOT_SUBMITTED').toUpperCase();
  return Boolean(kyc && kyc !== 'NOT_SUBMITTED');
}

const STATUS_PILL = {
  emerald: 'bg-emerald-950/60 text-emerald-400 border-emerald-800/40',
  amber: 'bg-amber-950/60 text-amber-400 border-amber-800/40',
  blue: 'bg-blue-950/60 text-blue-300 border-blue-800/40',
  red: 'bg-red-950/60 text-red-300 border-red-800/40',
  slate: 'bg-slate-800/80 text-slate-300 border-slate-700/50',
};

const STATUS_DOT = {
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  blue: 'bg-blue-400',
  red: 'bg-red-400',
  slate: 'bg-slate-500',
};

function type_count(summary, key) {
  if (key === 'ALL') return Number(summary?.total_partners) || 0;
  return Number(summary?.by_type?.[key]) || 0;
}

function KpiCard({ label, value, icon, iconTone, hint, accent, href }) {
  const inner = (
    <>
      <div className="flex items-center justify-between text-slate-400">
        <span className={`text-[11px] font-semibold uppercase tracking-wider ${accent ? 'text-amber-400' : ''}`}>
          {label}
        </span>
        <Icon name={icon} className={`w-4 h-4 ${iconTone || 'text-slate-500'}`} />
      </div>
      <div className="mt-2">
        <div className={`text-xl font-bold font-sans ${accent ? 'text-amber-300' : 'text-white'}`}>{value}</div>
        {hint ? <div className="text-[10px] text-slate-400 truncate mt-0.5 capitalize">{hint}</div> : null}
      </div>
    </>
  );
  const className = `bg-[#0C1222] border border-[#18233B] rounded-xl p-3.5 flex flex-col justify-between shadow-sm ${accent ? 'border-l-2 border-l-amber-500' : ''} ${href ? 'hover:border-slate-500/50 transition' : ''}`;
  if (href) {
    return <Link to={href} className={className}>{inner}</Link>;
  }
  return <div className={className}>{inner}</div>;
}

const ROW_MENU_ITEM_CLASS =
  'w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-content hover:bg-brand-500/10 transition-colors';
const ROW_MENU_TRIGGER_CLASS =
  'p-1.5 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent hover:border-default transition';
const ROW_MENU_PANEL_CLASS =
  'w-max rounded-lg border border-default bg-surface-800 shadow-xl py-1';
const ROW_MENU_MIN_WIDTH_PX = 168;
const ROW_MENU_VIEWPORT_PAD_PX = 8;

function RowActions({ canUpdate, canDelete, canStartKyc, kycBusy, onView, onEdit, onStartKyc, onDelete }) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return undefined;

    function position_menu() {
      const button = buttonRef.current;
      const menu = menuRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const menu_height = menu?.offsetHeight || 160;
      const menu_width = Math.max(menu?.offsetWidth || 0, ROW_MENU_MIN_WIDTH_PX);
      const space_below = window.innerHeight - rect.bottom - ROW_MENU_VIEWPORT_PAD_PX;
      const space_above = rect.top - ROW_MENU_VIEWPORT_PAD_PX;
      const open_upward = space_below < menu_height && space_above > space_below;

      let top = open_upward
        ? rect.top - menu_height - 4
        : rect.bottom + 4;
      top = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(top, window.innerHeight - menu_height - ROW_MENU_VIEWPORT_PAD_PX),
      );

      let left = rect.right - menu_width;
      left = Math.max(
        ROW_MENU_VIEWPORT_PAD_PX,
        Math.min(left, window.innerWidth - menu_width - ROW_MENU_VIEWPORT_PAD_PX),
      );

      setMenuStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        minWidth: `${ROW_MENU_MIN_WIDTH_PX}px`,
        zIndex: 90,
      });
    }

    position_menu();
    // Re-measure after paint once menu height is known
    const frame = requestAnimationFrame(position_menu);
    window.addEventListener('resize', position_menu);
    window.addEventListener('scroll', position_menu, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', position_menu);
      window.removeEventListener('scroll', position_menu, true);
    };
  }, [open, canUpdate, canDelete, canStartKyc, kycBusy]);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      const in_trigger = rootRef.current?.contains(e.target);
      const in_menu = menuRef.current?.contains(e.target);
      if (!in_trigger && !in_menu) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function close_and(action) {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={rootRef} className="relative inline-flex items-center justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Row actions"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={ROW_MENU_TRIGGER_CLASS}
      >
        <Icon name="moreVertical" className="w-4 h-4" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={menuStyle || { position: 'fixed', visibility: 'hidden' }}
          className={ROW_MENU_PANEL_CLASS}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => close_and(onView)}
            className={ROW_MENU_ITEM_CLASS}
          >
            <Icon name="eye" className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
            View Partner
          </button>
          {canUpdate && (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onEdit)}
              className={ROW_MENU_ITEM_CLASS}
            >
              <Icon name="edit" className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              Edit
            </button>
          )}
          {canStartKyc && (
            <button
              type="button"
              role="menuitem"
              disabled={kycBusy}
              onClick={() => close_and(onStartKyc)}
              className={`${ROW_MENU_ITEM_CLASS} disabled:opacity-50`}
            >
              <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              {kycBusy ? 'Starting…' : 'Start KYC'}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={() => close_and(onDelete)}
              className={`${ROW_MENU_ITEM_CLASS} text-red-500 hover:bg-red-500/10`}
            >
              <Icon name="trash" className="w-3.5 h-3.5 text-red-500 shrink-0" />
              Delete Partner
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function RetailersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const vm = useRetailersViewModel();
  const qc = useQueryClient();
  const { can_write, can_update, can_delete } = usePermissions();
  const canUpdatePartner = can_update('PARTNERS');
  const canDeletePartner = can_delete('PARTNERS');
  const canApproveCredit = can_write('CREDIT');
  const canStartKyc = can_write('KYC');
  const [kycBusyId, setKycBusyId] = useState(null);
  const [kycActionError, setKycActionError] = useState(null);

  // Legacy deep-link `/partners?view=<id>` → full-page profile
  const partnerViewId = searchParams.get('view');
  useEffect(() => {
    const viewId = String(partnerViewId || '').trim();
    if (!viewId) return undefined;
    navigate(`/partners/${encodeURIComponent(viewId)}`, { replace: true });
    return undefined;
  }, [partnerViewId, navigate]);

  // Edit from partner detail page
  useEffect(() => {
    const editPartner = location.state?.editPartner;
    if (!editPartner?._id) return undefined;
    vm.open_edit(editPartner);
    navigate('/partners', { replace: true, state: {} });
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  const startKycMut = useMutation({
    mutationFn: (retailer) => {
      const partner_type = String(retailer.customer_type || 'RETAILER').toUpperCase();
      if (!isKycEligibleCustomerType(partner_type)) {
        return Promise.reject(new Error('KYC applies only to Retailer, Distributor, and Corporate partners.'));
      }
      return createKycApplication({
        partner_type,
        partner_id: retailer._id,
        partner_name: retailer.company_name || retailer.full_name || 'Partner',
        partner_email: retailer.email || undefined,
        ntn_number: retailer.ntn_number || undefined,
        business_name: retailer.company_name || undefined,
        city: retailer.city || undefined,
      });
    },
    onSuccess: (doc) => {
      setKycBusyId(null);
      setKycActionError(null);
      qc.invalidateQueries({ queryKey: DIRECTORY_SUMMARY_QUERY_KEY });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      if (doc?._id) navigate(`/partners/kyc?id=${doc._id}`);
      else navigate('/partners/kyc');
    },
    onError: (err) => {
      setKycBusyId(null);
      setKycActionError(err?.response?.data?.ERROR_DESCRIPTION || 'Failed to start KYC.');
    },
  });

  const {
    items, meta, page, page_size, api_page_size, search, customerTypeFilter, sourceFilter,
    cityFilter, statusFilter, directory_summary,
    isLoading,
    modal, form, form_error, del_target,
    is_busy, portal_credentials,
  } = vm;

  const summary = directory_summary || {};
  const cities = Array.isArray(summary.cities) ? summary.cities : [];
  const pending_kyc = Number(summary.pending_kyc) || 0;
  const isInstaller = (r) => String(r?.customer_type || '').toUpperCase() === 'INSTALLER';
  const isDistributor = (r) => String(r?.customer_type || '').toUpperCase() === 'DISTRIBUTOR'
    || String(r?.partner_record_type || '').toUpperCase() === 'DISTRIBUTOR';
  const isKycEligible = (r) => isKycEligibleCustomerType(r?.customer_type);

  function openPartnerDetail(partner) {
    const href = partnerDetailHref(partner);
    if (href) navigate(href);
  }
  const del_has_kyc = Boolean(del_target && partner_has_kyc_application(del_target));
  const del_kyc_label = del_has_kyc ? partner_kyc_status(del_target).label : null;

  return (
    <div className="px-8 py-6 space-y-6 w-full min-h-full">
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-8 gap-3.5" data-purpose="kpi-metrics-strip">
        <KpiCard
          label="Total Partners"
          value={isLoading && summary.total_partners == null ? '—' : (Number(summary.total_partners) || 0).toLocaleString()}
          icon="users"
          hint="Registered Accounts"
        />
        <KpiCard
          label="I Retailer"
          value={(Number(summary.by_type?.RETAILER) || 0).toLocaleString()}
          icon="store"
          iconTone="text-sky-400"
          hint="Individual Retailer"
        />
        <KpiCard
          label="Distributor"
          value={(Number(summary.by_type?.DISTRIBUTOR) || 0).toLocaleString()}
          icon="truck"
          iconTone="text-orange-400"
          hint="Channel Distributor"
        />
        <KpiCard
          label="Corporate"
          value={(Number(summary.by_type?.CORPORATE) || 0).toLocaleString()}
          icon="building"
          iconTone="text-indigo-400"
          hint="Business Procurement"
        />
        <KpiCard
          label="Installers"
          value={(Number(summary.by_type?.INSTALLER) || 0).toLocaleString()}
          icon="wrench"
          iconTone="text-amber-400"
          hint="Field Installers"
        />
        <KpiCard
          label="End Users"
          value={(Number(summary.by_type?.END_USER) || 0).toLocaleString()}
          icon="user"
          iconTone="text-violet-400"
          hint="Walk-In / Local"
        />
        <KpiCard
          label="Pending KYC"
          value={pending_kyc.toLocaleString()}
          icon="clock"
          iconTone="text-amber-400"
          hint="Requires Review"
          accent
          href="/partners/kyc"
        />
        <KpiCard
          label="Invoiced Volume"
          value={format_compact_pkr(summary.invoiced_pkr)}
          icon="trendingUp"
          iconTone="text-emerald-400"
          hint="PKR Invoiced"
        />
      </div>

      {kycActionError && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200 text-sm flex items-start justify-between gap-3">
          <span>{kycActionError}</span>
          <button type="button" onClick={() => setKycActionError(null)} className="text-amber-300/80 hover:text-white text-xs shrink-0">Dismiss</button>
        </div>
      )}

      <div className="flex flex-col gap-3 pt-1" data-purpose="search-and-filters">
        {/* Partner type tabs — above search; All = every type, else that type only */}
        <nav
          className="flex w-full items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-[#18233B]"
          aria-label="Partner type"
          data-onboarding="partners-type-tabs"
        >
          {CUSTOMER_TYPE_FILTERS.map((filter) => {
            const active = customerTypeFilter === filter.key;
            const count = type_count(summary, filter.key);
            return (
              <button
                key={filter.key}
                type="button"
                onClick={() => vm.handle_customer_type_filter(filter.key)}
                aria-pressed={active}
                className={`group flex items-center gap-2 pb-3 px-3 text-xs font-semibold border-b-2 -mb-px transition duration-150 whitespace-nowrap ${
                  active
                    ? 'text-red-400 border-red-500'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <Icon name={filter.icon} className="w-4 h-4" />
                <span>{filter.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                    active
                      ? 'bg-red-500/10 text-red-400 border-red-500/20'
                      : 'bg-[#0C1222] text-slate-500 border-[#18233B] group-hover:text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Search */}
        <div className="relative w-full lg:max-w-xl">
          <Icon name="search" className="w-4 h-4 text-slate-500 absolute left-2.5 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder={
              customerTypeFilter && customerTypeFilter !== 'ALL'
                ? `Search ${CUSTOMER_TYPE_FILTERS.find((f) => f.key === customerTypeFilter)?.label || 'partners'}…`
                : 'Search By Partner Name, NTN, Shop Title, Or Phone...'
            }
            value={search}
            onChange={(e) => vm.handle_search(e.target.value)}
            data-onboarding="partners-search"
            className="w-full bg-[#0C1222] border border-[#18233B] rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
          />
        </div>

        {/* Dropdown filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <SearchableSelect
            className="w-full"
            size="sm"
            options={cities.map((city) => ({ value: city, label: city }))}
            value={cityFilter || ''}
            onChange={(next) => vm.handle_city_filter(next || '')}
            placeholder="All Cities"
            isClearable
            isSearchable
          />
          <SearchableSelect
            className="w-full"
            size="sm"
            options={STATUS_FILTERS.map((filter) => ({ value: filter.key, label: filter.label }))}
            value={statusFilter}
            onChange={(next) => vm.handle_status_filter(next || 'ALL')}
            placeholder="All Statuses"
            isSearchable
          />
          <SearchableSelect
            className="w-full"
            size="sm"
            options={SOURCE_FILTERS.map((filter) => ({ value: filter.key, label: filter.label }))}
            value={sourceFilter}
            onChange={(next) => vm.handle_source_filter(next || 'ALL')}
            placeholder="All Sources"
            isSearchable
          />
          <SearchableSelect
            className="w-full"
            size="sm"
            options={PAGE_SIZE_OPTIONS}
            value={page_size}
            onChange={(next) => vm.handle_page_size(next ?? DEFAULT_PAGE_SIZE)}
            placeholder="Page Size"
            isSearchable={false}
          />
        </div>
      </div>

      <div className="border border-[#18233B] rounded-xl bg-[#0C1222] overflow-hidden shadow-xl" data-purpose="partners-table-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#18233B] bg-[#121A2E]/90 text-[11px] font-bold tracking-wider uppercase text-slate-400 font-mono">
                <th className="py-3 px-4" scope="col">Partner Profile</th>
                <th className="py-3 px-3" scope="col">Classification</th>
                <th className="py-3 px-3" scope="col">Contact Details</th>
                <th className="py-3 px-3" scope="col">Location</th>
                <th className="py-3 px-2 text-center" scope="col">Orders</th>
                <th className="py-3 px-3 text-center" scope="col">Phone Verification</th>
                <th className="py-3 px-3 text-center" scope="col">KYC Status</th>
                <th className="py-3 px-4 text-right" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18233B]/70 text-xs font-medium text-slate-300">
              {isLoading ? (
                SKELETON_ROWS.map((_, i) => (
                  <tr key={i}>
                    {Array(8).fill(null).map((__, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-slate-700/40 rounded animate-pulse w-3/4" /></td>
                    ))}
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center px-4 py-12">
                    <EmptyState
                      icon="users"
                      title="No Partners Found"
                      description="Try Adjusting Your Filters Or Onboard A New Partner."
                    />
                  </td>
                </tr>
              ) : items.map((r) => {
                const ctype = String(r.customer_type || 'RETAILER').toUpperCase();
                const badgeClass = CUSTOMER_TYPE_BADGE[ctype] || 'bg-slate-700/50 text-slate-300 border border-slate-600/40';
                const avatarClass = AVATAR_TONE[ctype] || AVATAR_TONE.RETAILER;
                const name = display_name(r);
                const status = partner_kyc_status(r);
                const phone_status = partner_phone_verification_badge(r);
                const subtype = isDistributor(r)
                  ? partner_source_label(r)
                  : (!isInstaller(r) ? retailer_type_label(r.retailer_type) : partner_source_label(r));
                return (
                  <tr
                    key={r._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openPartnerDetail(r)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openPartnerDetail(r);
                      }
                    }}
                    className="hover:bg-[#121A2E]/50 transition duration-150 group cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-lg border font-bold text-xs flex items-center justify-center shrink-0 ${avatarClass}`}>
                          {partner_initials(name)}
                        </div>
                        <div className="min-w-0 truncate">
                          <div className="font-bold text-white text-xs tracking-tight truncate">{name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{partner_code(r)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col items-start gap-0.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeClass}`}>
                          {customer_type_label(ctype)}
                        </span>
                        {subtype ? (
                          <span className="text-[10px] text-slate-400 truncate capitalize">{subtype}</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col min-w-0">
                        <span className="text-white text-xs font-medium truncate">{r.full_name || name}</span>
                        <span className="text-slate-400 text-[11px] truncate">{r.email || '—'}</span>
                        <span className="text-slate-400 text-[10px] font-mono mt-0.5">{r.phone || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col min-w-0">
                        <span className="text-slate-200 font-medium truncate">{r.city || '—'}</span>
                        <span className="text-slate-400 text-[10px] truncate">{r.region || r.province || r.address || ''}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span className="px-2 py-0.5 rounded bg-[#121A2E] border border-[#18233B] text-slate-300 font-mono text-[11px] font-semibold">
                        {Number(r.order_count) || 0}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_PILL[phone_status.tone]}`}
                        title={phone_status.label}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[phone_status.tone]}`} />
                        {phone_status.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_PILL[status.tone]}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status.tone]}`} />
                        {status.label}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <RowActions
                        canUpdate={canUpdatePartner && !isInstaller(r) && !isDistributor(r)}
                        canDelete={canDeletePartner}
                        canStartKyc={canStartKyc && isKycEligible(r) && partner_kyc_not_started(r)}
                        kycBusy={kycBusyId === r._id && startKycMut.isPending}
                        onView={() => openPartnerDetail(r)}
                        onEdit={() => vm.open_edit(r)}
                        onStartKyc={() => {
                          setKycActionError(null);
                          setKycBusyId(r._id);
                          startKycMut.mutate(r);
                        }}
                        onDelete={() => vm.setDelTarget(r)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={page}
          page_size={api_page_size}
          total_pages={meta.total_pages}
          total_count={meta.total_count}
          on_page_change={vm.setPage}
        />
      </div>

      {(modal === 'create' || modal?.type === 'edit') && (
        <Modal
          title={modal === 'create' ? 'Add Partner' : 'Edit Partner'}
          onClose={vm.close_modal}
          size="3xl"
        >
          <form
            onSubmit={(e) => vm.handle_submit(e, { include_credit: canApproveCredit })}
            className="partner-edit-form space-y-5"
          >
            <p className="text-sm text-content-subtle -mt-1">
              Update partner profile details. Required fields are marked with an asterisk.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput
                label="Company Name"
                required
                placeholder="e.g. Acme Trading Co."
                value={form.company_name}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, company_name: e.target.value }))}
              />
              <FormInput
                label="Contact Name"
                placeholder="e.g. Full name"
                value={form.full_name}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, full_name: e.target.value }))}
              />
              <FormInput
                label="Email"
                type="email"
                required={modal === 'create'}
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, email: e.target.value }))}
              />
              <FormInput
                label="Phone"
                placeholder="+92 300 1234567"
                value={form.phone}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
              <FormField label="Retailer Type">
                <SearchableSelect
                  className="w-full"
                  size="md"
                  options={[
                    { value: 'INDEPENDENT', label: 'Independent (Single Outlet)' },
                    { value: 'KEY_ACCOUNT', label: 'Key Account (Chain)' },
                    { value: 'DIRECT_CUSTOMER', label: 'Direct Customer' },
                    { value: 'PROJECT', label: 'Project' },
                  ]}
                  value={form.retailer_type || ''}
                  onChange={(next) => vm.setForm((prev) => ({ ...prev, retailer_type: next || '' }))}
                  placeholder="Select retailer type"
                  isSearchable={false}
                />
              </FormField>
              {canApproveCredit ? (
                <FormInput
                  label="Credit Limit (PKR)"
                  type="number"
                  placeholder="0"
                  value={form.credit_limit_pkr}
                  onChange={(e) => vm.setForm((p) => ({ ...p, credit_limit_pkr: Number(e.target.value) }))}
                />
              ) : null}
              <FormInput
                className="sm:col-span-2"
                label="Address"
                placeholder="Street address, area"
                value={form.address}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, address: e.target.value }))}
              />
              <FormInput
                label="City"
                placeholder="e.g. Islamabad"
                value={form.city}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, city: e.target.value }))}
              />
              <FormInput
                label="Region"
                placeholder="e.g. Punjab"
                value={form.region}
                onChange={(e) => vm.setForm((prev) => ({ ...prev, region: e.target.value }))}
              />
            </div>

            <FormTextarea
              label="Notes"
              rows={3}
              placeholder="Optional notes about this partner"
              value={form.notes}
              onChange={(e) => vm.setForm((p) => ({ ...p, notes: e.target.value }))}
            />

            <FormError message={form_error} />
            <FormActions
              onCancel={vm.close_modal}
              submitLabel={modal === 'create' ? 'Create Partner' : 'Save Changes'}
              submittingLabel={modal === 'create' ? 'Creating' : 'Saving'}
              isSubmitting={is_busy}
              values={form}
              requiredFields={
                modal === 'create'
                  ? [...RETAILER_REQUIRED_FIELDS, 'email']
                  : RETAILER_REQUIRED_FIELDS
              }
            />
          </form>
        </Modal>
      )}

      {del_target && (
        <Modal title="Confirm Deletion" onClose={() => vm.setDelTarget(null)}>
          <div className="space-y-4 mb-6">
            <p className="text-slate-300 text-sm">
              Delete Partner <strong className="text-white">{display_name(del_target)}</strong>? This cannot be undone.
            </p>
            {del_has_kyc && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200 text-sm">
                This partner has a KYC application
                {del_kyc_label ? (
                  <> (<span className="font-semibold text-amber-100">{del_kyc_label}</span>)</>
                ) : null}
                . Deleting the partner will also permanently delete that KYC application and its uploaded documents.
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => vm.setDelTarget(null)} className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
            <button
              onClick={() => vm.delete_mut.mutate(del_target._id)}
              disabled={vm.delete_mut.isPending}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {vm.delete_mut.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}

      {portal_credentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-850 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-4">
              <h3 className="text-white font-semibold">Partner Portal Credentials</h3>
              <p className="text-amber-300/80 text-xs mt-1 capitalize">Save these now — shown once only.</p>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <p className="text-slate-400">Retailer: <span className="text-white font-semibold">{portal_credentials.distributor_name}</span></p>
              <div className="bg-slate-900/60 border border-slate-700/50 rounded-lg px-4 py-3">
                <p className="text-xs text-slate-500 uppercase">Username</p>
                <p className="font-mono text-white">{portal_credentials.portal_username}</p>
              </div>
              <div className="bg-slate-900/60 border border-slate-700/50 rounded-lg px-4 py-3">
                <p className="text-xs text-slate-500 uppercase">Password</p>
                <p className="font-mono text-white">{portal_credentials.portal_password}</p>
              </div>
            </div>
            <div className="px-6 pb-6">
              <button type="button" onClick={() => vm.setPortalCredentials(null)} className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm">
                I&apos;ve Saved The Credentials
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
