/**
 * PartnerDetailPage — full-page partner profile (replaces directory SideDrawer).
 * Tabs: Overview | Sites | Orders | Payments And Invoices | Product Catalogue.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPartnerById,
  updateRetailer,
  addRetailerShop,
  addDistributorWarehouse,
  updateRetailerShop,
  deleteRetailerShop,
  updateDistributorWarehouse,
  deleteDistributorWarehouse,
  addDistributorCoverage,
  updateDistributorCoverage,
  deleteDistributorCoverage,
  fetchCustomerRegistrationTypes,
} from '../../../models/retailerModel';
import { fetchPartnerBalance } from '../../../models/ledgerModel';
import { fetchOrders } from '../../../models/orderModel';
import { isKycEligibleCustomerType } from '../../../lib/entitySearchOptions';
import { formatPkrAmount } from '../../../lib/formValidation';
import { formatPaymentTermsLabel } from '../../../lib/paymentTermsOptions';
import {
  STORAGE_CAPACITY_UNITS,
  DELIVERY_FLEET_OPTIONS,
  COVERAGE_SCOPE_OPTIONS,
  buildWarehousesPayload,
  createEmptyCoverageDraft,
  buildCoverageAreasPayload,
} from '../../../lib/distributorRegistration';
import {
  validateDistributorWarehouseWithZod,
  validateDistributorCoverageWithZod,
} from '../../../lib/distributorRegistrationZod';
import { usePermissions } from '../../../hooks/usePermissions';
import PartnerPhoneVerifyModal from '../../components/PartnerPhoneVerifyModal';
import PartnerCreditDrawer from '../../components/PartnerCreditDrawer';
import PartnerContractualTermsDrawer from '../../components/PartnerContractualTermsDrawer';
import PartnerSiteDetailDrawer from '../../components/PartnerSiteDetailDrawer';
import PartnerOrdersPanel, { usePartnerOrdersCount } from '../../components/PartnerOrdersPanel';
import PartnerInvoicesPanel, { usePartnerInvoicesCount } from '../../components/PartnerInvoicesPanel';
import PartnerProductsPanel from '../../components/PartnerProductsPanel';
import SideDrawer from '../../components/SideDrawer';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import ShopPictureUploader from '../../components/ShopPictureUploader';
import UploadedFileOpenField from '../../components/UploadedFileOpenField';
import { FormField, FormInput, FormTextarea, FormActions, FormError, FormHintsProvider } from '../../components/forms';
import LocationPinMap from '../../components/LocationPinMap';
import DarkSelect from '../../components/DarkSelect';
import { uploadDocumentFile } from '../../../models/uploadModel';
import { fetchCountries, fetchCities, resolveProvinceOptions, filterCitiesByProvinceOption } from '../../../models/geoModel';
import { buildIsoCountryOptions, mapApiCountriesToOptions, countryLabelToName } from '../../../lib/isoCountryOptions';

const PARTNER_DETAIL_QUERY_KEY = (id) => ['sp', 'partners', 'detail', id];

const TYPE_LABELS = {
  RETAILER: 'I Retailer',
  DISTRIBUTOR: 'Distributor',
  END_USER: 'End User',
  CORPORATE: 'Corporate',
  INSTALLER: 'Installer',
};

const TYPE_BADGE = {
  RETAILER: 'bg-cyan-950/70 text-cyan-400 border border-cyan-800/50',
  DISTRIBUTOR: 'bg-orange-950/70 text-orange-400 border border-orange-800/50',
  END_USER: 'bg-violet-950/70 text-violet-400 border border-violet-800/50',
  CORPORATE: 'bg-indigo-950/70 text-indigo-400 border border-indigo-800/50',
  INSTALLER: 'bg-amber-950/70 text-amber-400 border border-amber-800/50',
};

const AVATAR_TONE = {
  RETAILER: 'bg-slate-800 border-slate-700 text-slate-200',
  DISTRIBUTOR: 'bg-orange-950/80 border-orange-800/60 text-orange-300',
  END_USER: 'bg-violet-950/80 border-violet-800/60 text-violet-300',
  CORPORATE: 'bg-indigo-950/80 border-indigo-800/60 text-indigo-300',
  INSTALLER: 'bg-amber-950/80 border-amber-800/60 text-amber-300',
};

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

const CARD = 'rounded-xl border border-default bg-surface-750/70 p-4';
const SECTION_TITLE = 'text-[11px] font-semibold uppercase tracking-wider text-content-subtle mb-3';

const TABS = [
  { key: 'overview', label: 'Overview', icon: 'user' },
  { key: 'sites', label: 'Sites', icon: 'store' },
  { key: 'orders', label: 'Orders', icon: 'package' },
  { key: 'invoices', label: 'Payments And Invoices', icon: 'creditCard' },
  { key: 'products', label: 'Product Catalogue', icon: 'layers' },
];

const OVERVIEW_SECTIONS = [
  { key: 'oneid', label: 'OneID info', icon: 'user' },
  { key: 'business', label: 'Business info', icon: 'building' },
];

function normalize_partner_tab(raw) {
  const key = String(raw || 'overview').toLowerCase();
  if (key === 'batteries') return 'products'; // legacy URL
  if (key === 'payments' || key === 'ledger') return 'invoices';
  if (['overview', 'sites', 'orders', 'invoices', 'products'].includes(key)) return key;
  return 'overview';
}

function type_label(type) {
  const key = String(type || 'RETAILER').trim().toUpperCase();
  return TYPE_LABELS[key] || key.replace(/_/g, ' ');
}

function display_name(partner) {
  if (!partner) return '—';
  return partner.company_name || partner.full_name || '—';
}

function partner_initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function format_date(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(value);
  }
}

function format_short_date(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function format_pkr_display(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const formatted = formatPkrAmount(amount);
  return formatted ? `PKR ${formatted}` : 'PKR 0';
}

function KpiCard({ label, value, valueClassName = 'text-content' }) {
  return (
    <div className="rounded-xl border border-default bg-surface-850/80 px-4 py-3.5 min-w-0">
      <p className="text-[11px] text-content-muted font-medium">{label}</p>
      <p className={`mt-1.5 text-lg sm:text-xl font-bold tracking-tight truncate ${valueClassName}`}>
        {value}
      </p>
    </div>
  );
}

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

function phone_badge(partner) {
  if (partner?.phone_verified === true) return { label: 'Verified', tone: 'emerald' };
  return { label: 'Not Verified', tone: 'amber' };
}

function kyc_badge(partner) {
  if (!isKycEligibleCustomerType(partner?.customer_type)) {
    return { label: 'Not Applicable', tone: 'slate' };
  }
  if (partner?.has_kyc_application === false && !partner?.is_kyc_done) {
    const raw = String(partner?.kyc_status || 'NOT_SUBMITTED').toUpperCase();
    if (!raw || raw === 'NOT_SUBMITTED') return { label: 'Not Started', tone: 'slate' };
  }
  const kyc = String(partner?.kyc_status || 'NOT_SUBMITTED').toUpperCase();
  if (kyc === 'APPROVED' || partner?.is_kyc_done) return { label: 'Approved', tone: 'emerald' };
  if (kyc === 'REJECTED') return { label: 'Rejected', tone: 'red' };
  if (kyc === 'IN_PROGRESS' || kyc === 'PENDING') return { label: 'Pending', tone: 'amber' };
  if (kyc === 'SUBMITTED' || partner?.has_kyc_application) return { label: 'Submitted', tone: 'blue' };
  return { label: 'Not Started', tone: 'slate' };
}

function DetailRow({ label, value, mono = false, fullWidth = false, emptyLabel = '—' }) {
  const empty = value == null || value === '';
  return (
    <div className={fullWidth ? 'sm:col-span-2' : undefined}>
      <dt className="text-[11px] uppercase tracking-wider text-content-subtle font-mono mb-0.5">{label}</dt>
      <dd className={`text-sm text-content break-words ${mono ? 'font-mono text-xs' : ''} ${empty ? 'text-content-subtle' : ''}`}>
        {empty ? emptyLabel : value}
      </dd>
    </div>
  );
}

function StatusPill({ tone, label }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_PILL[tone] || STATUS_PILL.slate}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[tone] || STATUS_DOT.slate}`} />
      {label}
    </span>
  );
}

const SHOP_ADDITIONAL_POCS_MAX = 3;
const FALLBACK_SHOP_FORMATS = [
  { key: 'SMALL_COUNTER', label: 'Small counter' },
  { key: 'STANDARD', label: 'Standard' },
  { key: 'LARGE_SHOWROOM', label: 'Large showroom' },
];

const EMPTY_SHOP_POC = Object.freeze({
  fullname: '',
  designation: '',
  email: '',
  phone: '',
});

const EMPTY_SHOP_FORM = {
  shop_name: '',
  shop_format: '',
  shop_size_sqft: '',
  country_code: 'PK',
  country: 'Pakistan',
  province: '',
  city: '',
  address: '',
  lat: '',
  lng: '',
  shop_picture_1: '',
  shop_picture_2: '',
  shop_picture_3: '',
  shop_picture_4: '',
  shop_picture_5: '',
  company_banner_present: false,
  company_banner_proof_url: '',
  wants_company_banner: false,
  poc_fullname: '',
  poc_phone: '',
  poc_designation: '',
  poc_email: '',
  additional_pocs: [],
};

const EMPTY_WAREHOUSE_FORM = {
  warehouse_name: '',
  city: '',
  address: '',
  province: '',
  country: 'Pakistan',
  country_code: 'PK',
  lat: '',
  lng: '',
  storage_capacity: '',
  storage_capacity_unit: 'BATTERY_UNITS',
  staff_count: '',
  delivery_fleet: 'OWNS_VEHICLES',
  fleet_size: '',
  warehouse_photo: '',
};

function deleteKindLabel(kind) {
  if (kind === 'warehouse') return 'warehouse';
  if (kind === 'coverage') return 'coverage area';
  return 'shop';
}

function coverage_areas_text(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return String(value || '').trim();
}

function pin_value(v) {
  const n = Number(v);
  return v == null || v === '' || !Number.isFinite(n) ? '' : String(n);
}

/** Read lat/lng from location_pin ({lat,lng} or GeoJSON coordinates) or flat lat/lng. */
function record_pin(record) {
  const pin = record?.location_pin || record?.location || null;
  if (pin && Array.isArray(pin.coordinates) && pin.coordinates.length >= 2) {
    return { lat: pin_value(pin.coordinates[1]), lng: pin_value(pin.coordinates[0]) };
  }
  return {
    lat: pin_value(pin?.lat ?? record?.lat),
    lng: pin_value(pin?.lng ?? record?.lng),
  };
}

/** Resolve ISO country code for a stored record (falls back to matching the country name). */
function record_country_code(record, countryOptions) {
  const direct = String(record?.country_code || '').trim().toUpperCase();
  if (direct) return direct;
  const countryName = String(record?.country || '').trim().toLowerCase();
  if (countryName && Array.isArray(countryOptions)) {
    const match = countryOptions.find((opt) => (
      countryLabelToName(opt.label).toLowerCase() === countryName
      || String(opt.value || '').toLowerCase() === countryName
    ));
    if (match) return String(match.value);
  }
  return 'PK';
}

function shopToForm(shop, countryOptions) {
  const pictures = Array.isArray(shop?.shop_pictures)
    ? shop.shop_pictures.map((u) => String(u || '').trim()).filter(Boolean)
    : [];
  if (!pictures.length && shop?.shop_front_url) pictures.push(String(shop.shop_front_url).trim());
  const pin = record_pin(shop);
  const bannerPresent = shop?.company_banner_present === true;
  return {
    ...EMPTY_SHOP_FORM,
    shop_name: shop?.shop_name || '',
    shop_format: shop?.shop_format || '',
    shop_size_sqft: shop?.shop_size_sqft === 0 || shop?.shop_size_sqft ? String(shop.shop_size_sqft) : '',
    country_code: record_country_code(shop, countryOptions),
    country: shop?.country || EMPTY_SHOP_FORM.country,
    province: shop?.province || shop?.region || '',
    city: shop?.city || '',
    address: shop?.address || '',
    lat: pin.lat,
    lng: pin.lng,
    shop_picture_1: pictures[0] || '',
    shop_picture_2: pictures[1] || '',
    shop_picture_3: pictures[2] || '',
    shop_picture_4: pictures[3] || '',
    shop_picture_5: pictures[4] || '',
    company_banner_present: bannerPresent,
    company_banner_proof_url: bannerPresent ? (shop?.company_banner_proof_url || '') : '',
    wants_company_banner: bannerPresent ? false : shop?.wants_company_banner === true,
    poc_fullname: shop?.poc?.fullname || '',
    poc_phone: shop?.poc?.phone || '',
    poc_designation: shop?.poc?.designation || '',
    poc_email: shop?.poc?.email || '',
    additional_pocs: (Array.isArray(shop?.additional_pocs) ? shop.additional_pocs : [])
      .slice(0, SHOP_ADDITIONAL_POCS_MAX)
      .map((c) => ({
        fullname: c?.fullname || '',
        designation: c?.designation || '',
        email: c?.email || '',
        phone: c?.phone || '',
      })),
  };
}

function warehouseToForm(wh, countryOptions) {
  const pin = record_pin(wh);
  return {
    ...EMPTY_WAREHOUSE_FORM,
    warehouse_name: wh?.warehouse_name || '',
    city: wh?.city || '',
    address: wh?.address || '',
    province: wh?.province || wh?.region || '',
    country: wh?.country || EMPTY_WAREHOUSE_FORM.country,
    country_code: record_country_code(wh, countryOptions),
    lat: pin.lat,
    lng: pin.lng,
    storage_capacity: wh?.storage_capacity === 0 || wh?.storage_capacity ? String(wh.storage_capacity) : '',
    storage_capacity_unit: wh?.storage_capacity_unit || 'BATTERY_UNITS',
    staff_count: wh?.staff_count === 0 || wh?.staff_count ? String(wh.staff_count) : '',
    delivery_fleet: wh?.delivery_fleet || 'OWNS_VEHICLES',
    fleet_size: wh?.fleet_size || '',
    warehouse_photo: wh?.warehouse_photo || '',
  };
}

function coverageToForm(area, countryOptions) {
  return createEmptyCoverageDraft({
    country_code: record_country_code(area, countryOptions),
    country: area?.country || '',
    province: area?.province || area?.region || '',
    city: area?.city || '',
    coverage_scope: area?.coverage_scope || 'ENTIRE_CITY',
    specific_areas: coverage_areas_text(area?.specific_areas),
    estimated_retailers: area?.estimated_retailers,
    poc_fullname: area?.poc?.fullname || '',
    poc_designation: area?.poc?.designation || '',
    poc_phone: area?.poc?.phone || '',
    poc_email: area?.poc?.email || '',
  });
}

function SiteCardActions({
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  deleteDisabled = false,
  deleteDisabledTitle,
}) {
  if (!canEdit && !canDelete) return null;
  return (
    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
      {canEdit && (
        <button
          type="button"
          className="btn-secondary text-[11px] min-h-[30px] px-2 inline-flex items-center gap-1"
          onClick={(e) => {
            e.stopPropagation();
            onEdit?.();
          }}
        >
          <Icon name="edit" className="w-3 h-3" />
          Edit
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          className="btn-secondary text-[11px] min-h-[30px] px-2 inline-flex items-center gap-1 text-red-500 hover:bg-red-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={(e) => {
            e.stopPropagation();
            onDelete?.();
          }}
          disabled={deleteDisabled}
          title={deleteDisabled ? deleteDisabledTitle : undefined}
        >
          <Icon name="trash" className="w-3 h-3" />
          Delete
        </button>
      )}
    </div>
  );
}

const EMPTY_EDIT_FORM = {
  company_name: '',
  full_name: '',
  email: '',
  phone: '',
  city: '',
  region: '',
  address: '',
  credit_limit_pkr: 0,
  notes: '',
  retailer_type: 'INDEPENDENT',
};

export default function PartnerDetailPage() {
  const { partnerId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const { can_update, can_write, can_read, can_delete } = usePermissions();
  const canUpdatePartner = can_update('PARTNERS');
  const canAddSite = can_write('PARTNERS');
  const canDeletePartner = can_delete('PARTNERS');
  const canApproveCredit = can_write('CREDIT');
  const canReadLedger = can_read('LEDGER') || can_read('INVOICES');
  const canReadInvoices = can_read('INVOICES') || canReadLedger;
  const canReadOrders = can_read('ORDERS');
  const canWriteOrders = can_write('ORDERS');
  // Sales may view credit; approve needs ADMIN_PARTNER_CREDIT / SP_CREDIT_MANAGE|OVERRIDE (not SP_PARTNERS_FULL).
  const canViewCredit = canApproveCredit || can_update('PARTNERS') || canReadLedger || can_read('CREDIT');

  const typeHint = String(searchParams.get('type') || '').trim().toUpperCase();
  const [tab, setTab] = useState(() => normalize_partner_tab(searchParams.get('tab')));
  const initialOverviewSection = String(searchParams.get('section') || 'oneid').toLowerCase();
  const [overviewSection, setOverviewSection] = useState(
    OVERVIEW_SECTIONS.some((s) => s.key === initialOverviewSection) ? initialOverviewSection : 'oneid',
  );
  const [phoneVerifyOpen, setPhoneVerifyOpen] = useState(false);
  const [phoneVerifyNotice, setPhoneVerifyNotice] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
  const [editError, setEditError] = useState(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [shopForm, setShopForm] = useState(EMPTY_SHOP_FORM);
  const [shopUploadBusy, setShopUploadBusy] = useState(false);
  const [whForm, setWhForm] = useState(EMPTY_WAREHOUSE_FORM);
  const [whUploadBusy, setWhUploadBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [editingShopId, setEditingShopId] = useState(null);
  const [editingWhId, setEditingWhId] = useState(null);
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [editingCovId, setEditingCovId] = useState(null);
  const [covForm, setCovForm] = useState(() => createEmptyCoverageDraft());
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [siteDetail, setSiteDetail] = useState(null); // { kind, item }
  const siteDrawerOpen = addOpen || coverageOpen;

  const {
    data: partner,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId),
    queryFn: () => fetchPartnerById(partnerId),
    enabled: Boolean(partnerId),
  });

  const { data: balance } = useQuery({
    queryKey: ['sp', 'ledger', 'balance', partnerId],
    queryFn: () => fetchPartnerBalance(partnerId),
    // Partner header KPIs (ordered / paid / remaining) come from ledger balance.
    enabled: Boolean(partnerId) && (canReadLedger || canReadOrders),
    staleTime: 30000,
    retry: false,
  });

  const { data: registrationTypes } = useQuery({
    queryKey: ['sp', 'partners', 'register-oneid', 'customer-types'],
    queryFn: fetchCustomerRegistrationTypes,
    staleTime: 300_000,
    retry: 1,
  });
  const shopFormatOptions = Array.isArray(registrationTypes?.shop_formats) && registrationTypes.shop_formats.length
    ? registrationTypes.shop_formats
    : FALLBACK_SHOP_FORMATS;

  const { data: apiCountries, isLoading: countriesLoading } = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: fetchCountries,
    staleTime: 86_400_000,
    retry: 1,
    enabled: siteDrawerOpen,
  });

  const countryOptions = useMemo(
    () => mapApiCountriesToOptions(apiCountries) || buildIsoCountryOptions(),
    [apiCountries],
  );

  const addSiteIsDistributor = String(partner?.customer_type || typeHint || '').toUpperCase() === 'DISTRIBUTOR'
    || String(partner?.partner_record_type || '').toUpperCase() === 'DISTRIBUTOR';
  // Geo selects are shared: coverage drawer uses covForm, otherwise warehouse/shop form.
  const geoForm = coverageOpen ? covForm : (addSiteIsDistributor ? whForm : shopForm);
  const addSiteCountryCode = geoForm.country_code;
  const addSiteProvince = geoForm.province;
  const addSiteCity = geoForm.city;

  const selectedGeoCountryId = useMemo(() => {
    if (!Array.isArray(apiCountries) || !addSiteCountryCode) return null;
    const code = String(addSiteCountryCode).trim().toUpperCase();
    const match = apiCountries.find((c) => {
      const iso = String(c.iso_code || '').trim().toUpperCase();
      if (iso && iso === code) return true;
      return String(c.country_id ?? '') === String(addSiteCountryCode);
    });
    return match?.country_id || null;
  }, [apiCountries, addSiteCountryCode]);

  const { data: apiCities, isLoading: citiesLoading, isFetching: citiesFetching } = useQuery({
    queryKey: ['geo', 'cities', 'v3', selectedGeoCountryId],
    queryFn: () => fetchCities(selectedGeoCountryId),
    enabled: Boolean(selectedGeoCountryId) && siteDrawerOpen,
    staleTime: 86_400_000,
    retry: 1,
  });

  const siteProvinceOptions = useMemo(
    () => resolveProvinceOptions(apiCities, addSiteCountryCode),
    [apiCities, addSiteCountryCode],
  );

  const selectedSiteProvince = useMemo(() => {
    if (!addSiteProvince) return null;
    return siteProvinceOptions.find((opt) => opt.value === addSiteProvince) || null;
  }, [siteProvinceOptions, addSiteProvince]);

  const siteCityOptions = useMemo(() => {
    if (!selectedSiteProvince) return [];
    const filtered = filterCitiesByProvinceOption(apiCities, selectedSiteProvince);
    const options = filtered.map((c) => ({ value: c.city_name, label: c.city_name }));
    const current = String(addSiteCity || '').trim();
    if (current && !options.some((opt) => opt.value.toLowerCase() === current.toLowerCase())) {
      options.unshift({ value: current, label: current });
    }
    return options;
  }, [apiCities, selectedSiteProvince, addSiteCity]);

  // Keep legacy names used by the Add Shop drawer
  const shopProvinceOptions = siteProvinceOptions;
  const shopCityOptions = siteCityOptions;

  useEffect(() => {
    if (!shopForm.country_code || addSiteIsDistributor) return;
    const selected = countryOptions.find((opt) => opt.value === shopForm.country_code);
    if (!selected) return;
    const displayName = countryLabelToName(selected.label);
    if (!displayName) return;
    setShopForm((f) => (f.country === displayName ? f : { ...f, country: displayName }));
  }, [shopForm.country_code, countryOptions, addSiteIsDistributor]);

  useEffect(() => {
    if (!whForm.country_code || !addSiteIsDistributor) return;
    const selected = countryOptions.find((opt) => opt.value === whForm.country_code);
    if (!selected) return;
    const displayName = countryLabelToName(selected.label);
    if (!displayName) return;
    setWhForm((f) => (f.country === displayName ? f : { ...f, country: displayName }));
  }, [whForm.country_code, countryOptions, addSiteIsDistributor]);

  useEffect(() => {
    if (!covForm.country_code || !coverageOpen) return;
    const selected = countryOptions.find((opt) => opt.value === covForm.country_code);
    if (!selected) return;
    const displayName = countryLabelToName(selected.label);
    if (!displayName) return;
    setCovForm((f) => (f.country === displayName ? f : { ...f, country: displayName }));
  }, [covForm.country_code, countryOptions, coverageOpen]);

  const ordersCount = usePartnerOrdersCount(partnerId, Boolean(partnerId) && canReadOrders);
  const invoicesCount = usePartnerInvoicesCount(partnerId, Boolean(partnerId) && canReadInvoices);

  const { data: recentOrders } = useQuery({
    queryKey: ['sp', 'orders', 'partner-recent', partnerId],
    queryFn: () => fetchOrders({
      page: 1,
      page_size: 1,
      partner_id: partnerId,
      sort_by: 'created_at',
      sort_dir: 'desc',
    }),
    enabled: Boolean(partnerId) && canReadOrders,
    staleTime: 30000,
    retry: false,
  });

  const ctype = String(partner?.customer_type || typeHint || 'RETAILER').toUpperCase();
  const isDistributor = ctype === 'DISTRIBUTOR'
    || String(partner?.partner_record_type || '').toUpperCase() === 'DISTRIBUTOR';
  const isRetailer = ctype === 'RETAILER';
  const isCorporate = ctype === 'CORPORATE';
  const isShopSitesPartner = isRetailer || isCorporate;
  const isInstaller = ctype === 'INSTALLER';
  const canEditProfile = canUpdatePartner && !isInstaller && !isDistributor;
  const canSetCredit = canApproveCredit && (isRetailer || isDistributor || isCorporate);
  const showCreditAction = (canSetCredit || canViewCredit) && (isRetailer || isDistributor || isCorporate);
  const canApproveTerms = can_write('CONTRACTUAL_TERMS_APPROVE');
  // Sales may open/edit draft terms; approve needs CONTRACTUAL_TERMS_APPROVE (admin).
  const canManageTerms = (canUpdatePartner || canApproveTerms)
    && (isRetailer || isDistributor || isCorporate);
  const name = display_name(partner);
  const phoneStatus = phone_badge(partner);
  const kycStatus = kyc_badge(partner);
  const shops = Array.isArray(partner?.shops) ? partner.shops : [];
  const warehouses = Array.isArray(partner?.warehouses) ? partner.warehouses : [];
  const coverageAreas = Array.isArray(partner?.coverage_areas) ? partner.coverage_areas : [];
  const sitesCount = isDistributor ? warehouses.length : (isShopSitesPartner ? shops.length : 0);

  // Header KPIs: ordered / paid / remaining stay in sync with order chunk billing.
  const totalOrderedPkr = (() => {
    const n = Number(
      balance?.total_ordered_pkr
      ?? balance?.total_invoiced_pkr
      ?? balance?.total_debit,
    );
    return Number.isFinite(n) ? Math.max(0, n) : null;
  })();
  const totalPaidPkr = (() => {
    const n = Number(balance?.total_paid_pkr ?? balance?.total_credit);
    return Number.isFinite(n) ? Math.max(0, n) : null;
  })();
  const remainingPkr = (() => {
    const n = Number(
      balance?.order_remaining_pkr
      ?? balance?.balance_pkr
      ?? balance?.balance_due_pkr,
    );
    if (Number.isFinite(n)) return Math.max(0, n);
    if (totalOrderedPkr != null && totalPaidPkr != null) {
      return Math.max(0, totalOrderedPkr - totalPaidPkr);
    }
    return null;
  })();
  const lastOrderAt = recentOrders?.items?.[0]?.created_at
    || recentOrders?.items?.[0]?.updated_at
    || null;
  const ordersValueHint = ordersCount != null && Number(ordersCount) > 0
    ? `${Number(ordersCount).toLocaleString('en-PK')} order${Number(ordersCount) === 1 ? '' : 's'}`
    : null;

  const siteTabLabel = useMemo(() => {
    if (isDistributor) return 'Warehouses';
    if (isCorporate) return 'Offices';
    if (isRetailer) return 'Shops';
    return 'Sites';
  }, [isDistributor, isRetailer, isCorporate]);

  useEffect(() => {
    if (!partner || !editOpen) return;
    setEditForm({
      company_name: partner.company_name || '',
      full_name: partner.full_name || '',
      email: partner.email || '',
      phone: partner.phone || '',
      city: partner.city || '',
      region: partner.region || partner.province || '',
      address: partner.address || '',
      credit_limit_pkr: Number(partner.credit_limit_pkr) || 0,
      notes: partner.notes || '',
      retailer_type: partner.retailer_type || 'INDEPENDENT',
    });
    setEditError(null);
  }, [partner, editOpen]);

  function selectTab(next) {
    const resolved = normalize_partner_tab(next);
    setTab(resolved);
    const nextParams = new URLSearchParams(searchParams);
    if (resolved === 'overview') nextParams.delete('tab');
    else nextParams.set('tab', resolved);
    if (resolved !== 'overview') nextParams.delete('section');
    setSearchParams(nextParams, { replace: true });
  }

  // Legacy ?tab=batteries → products
  useEffect(() => {
    if (String(searchParams.get('tab') || '').toLowerCase() !== 'batteries') return;
    selectTab('products');
  }, [searchParams]);

  // New Order deep-link: /partners/:id?tab=sites&add_site=1 → open add shop/warehouse/office drawer.
  useEffect(() => {
    if (!partner) return;
    const want_add = String(searchParams.get('add_site') || '') === '1';
    if (!want_add) return;
    if (!(isRetailer || isCorporate || isDistributor)) return;

    selectTab('sites');
    if (isDistributor) openAddWarehouse();
    else openAddShop();

    const next = new URLSearchParams(searchParams);
    next.delete('add_site');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once when partner + flag present
  }, [partner?._id, isRetailer, isCorporate, isDistributor, searchParams.get('add_site')]);

  function selectOverviewSection(next) {
    setOverviewSection(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'oneid') nextParams.delete('section');
    else nextParams.set('section', next);
    setSearchParams(nextParams, { replace: true });
  }

  const editMut = useMutation({
    mutationFn: (payload) => updateRetailer(partnerId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId) });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      setEditOpen(false);
      setEditError(null);
    },
    onError: (err) => {
      setEditError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to update profile.');
    },
  });

  const addShopMut = useMutation({
    mutationFn: (shop) => addRetailerShop(partnerId, shop),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId) });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      setAddOpen(false);
      setShopForm(EMPTY_SHOP_FORM);
      setFormError(null);
      selectTab('sites');
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to add shop.');
    },
  });

  const addWhMut = useMutation({
    mutationFn: (warehouse) => addDistributorWarehouse(partnerId, warehouse),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId) });
      qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
      setAddOpen(false);
      setWhForm({ ...EMPTY_WAREHOUSE_FORM });
      setWhUploadBusy(false);
      setFormError(null);
      selectTab('sites');
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to add warehouse.');
    },
  });

  function invalidatePartnerQueries() {
    qc.invalidateQueries({ queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId) });
    qc.invalidateQueries({ queryKey: ['sp', 'retailers'] });
  }

  const updateShopMut = useMutation({
    mutationFn: ({ shopId, shop }) => updateRetailerShop(partnerId, shopId, shop),
    onSuccess: () => {
      invalidatePartnerQueries();
      setAddOpen(false);
      setEditingShopId(null);
      setShopForm(EMPTY_SHOP_FORM);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to update shop.');
    },
  });

  const updateWhMut = useMutation({
    mutationFn: ({ warehouseId, warehouse }) => updateDistributorWarehouse(partnerId, warehouseId, warehouse),
    onSuccess: () => {
      invalidatePartnerQueries();
      setAddOpen(false);
      setEditingWhId(null);
      setWhForm({ ...EMPTY_WAREHOUSE_FORM });
      setWhUploadBusy(false);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to update warehouse.');
    },
  });

  const addCovMut = useMutation({
    mutationFn: (coverage_area) => addDistributorCoverage(partnerId, coverage_area),
    onSuccess: () => {
      invalidatePartnerQueries();
      setCoverageOpen(false);
      setEditingCovId(null);
      setCovForm(createEmptyCoverageDraft());
      setFormError(null);
      selectTab('sites');
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to add coverage area.');
    },
  });

  const updateCovMut = useMutation({
    mutationFn: ({ coverageId, coverage_area }) => updateDistributorCoverage(partnerId, coverageId, coverage_area),
    onSuccess: () => {
      invalidatePartnerQueries();
      setCoverageOpen(false);
      setEditingCovId(null);
      setCovForm(createEmptyCoverageDraft());
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Failed to update coverage area.');
    },
  });

  const deleteMut = useMutation({
    mutationFn: ({ kind, id }) => {
      if (kind === 'shop') return deleteRetailerShop(partnerId, id);
      if (kind === 'warehouse') return deleteDistributorWarehouse(partnerId, id);
      return deleteDistributorCoverage(partnerId, id);
    },
    onSuccess: () => {
      invalidatePartnerQueries();
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err, vars) => {
      setDeleteError(
        err?.response?.data?.ERROR_DESCRIPTION
        || err?.message
        || `Failed to delete ${deleteKindLabel(vars?.kind)}.`,
      );
    },
  });

  const shopSaving = addShopMut.isPending || updateShopMut.isPending;
  const whSaving = addWhMut.isPending || updateWhMut.isPending;
  const covSaving = addCovMut.isPending || updateCovMut.isPending;

  function closeShopDrawer() {
    if (shopSaving || shopUploadBusy) return;
    setAddOpen(false);
    setEditingShopId(null);
    setShopForm(EMPTY_SHOP_FORM);
    setFormError(null);
  }

  function closeWarehouseDrawer() {
    if (whSaving || whUploadBusy) return;
    setAddOpen(false);
    setEditingWhId(null);
    setWhForm({ ...EMPTY_WAREHOUSE_FORM });
    setWhUploadBusy(false);
    setFormError(null);
  }

  function closeCoverageDrawer() {
    if (covSaving) return;
    setCoverageOpen(false);
    setEditingCovId(null);
    setCovForm(createEmptyCoverageDraft());
    setFormError(null);
  }

  function openAddShop() {
    setFormError(null);
    setEditingShopId(null);
    setShopForm(EMPTY_SHOP_FORM);
    setAddOpen(true);
  }

  function openAddWarehouse() {
    setFormError(null);
    setEditingWhId(null);
    setWhForm({ ...EMPTY_WAREHOUSE_FORM });
    setWhUploadBusy(false);
    setAddOpen(true);
  }

  function openEditShop(shop) {
    if (!shop?._id) return;
    setSiteDetail(null);
    setFormError(null);
    setEditingShopId(String(shop._id));
    setShopForm(shopToForm(shop, countryOptions));
    setAddOpen(true);
  }

  function openEditWarehouse(wh) {
    if (!wh?._id) return;
    setSiteDetail(null);
    setFormError(null);
    setEditingWhId(String(wh._id));
    setWhUploadBusy(false);
    setWhForm(warehouseToForm(wh, countryOptions));
    setAddOpen(true);
  }

  function openAddCoverage() {
    setFormError(null);
    setEditingCovId(null);
    setCovForm(createEmptyCoverageDraft());
    setCoverageOpen(true);
  }

  function openEditCoverage(area) {
    if (!area?._id) return;
    setSiteDetail(null);
    setFormError(null);
    setEditingCovId(String(area._id));
    setCovForm(coverageToForm(area, countryOptions));
    setCoverageOpen(true);
  }

  function askDelete(kind, id, label) {
    if (!id) return;
    setDeleteError(null);
    setSiteDetail(null);
    setDeleteTarget({ kind, id: String(id), label: String(label || '') });
  }

  function openSiteDetail(kind, item) {
    if (!item) return;
    setSiteDetail({ kind, item });
  }

  function closeSiteDetail() {
    setSiteDetail(null);
  }

  function openEditProfile() {
    setEditError(null);
    setEditOpen(true);
  }

  function openCredit() {
    setCreditOpen(true);
  }

  function openTerms() {
    setTermsOpen(true);
  }

  function submitEditProfile(e) {
    e.preventDefault();
    setEditError(null);
    if (!String(editForm.company_name || '').trim() && !String(editForm.full_name || '').trim()) {
      setEditError('Company name or contact name is required.');
      return;
    }
    editMut.mutate({
      company_name: editForm.company_name.trim(),
      full_name: editForm.full_name.trim(),
      phone: editForm.phone.trim() || null,
      city: editForm.city.trim() || null,
      region: editForm.region.trim() || null,
      address: editForm.address.trim() || null,
      ...(canApproveCredit
        ? { credit_limit_pkr: Number(editForm.credit_limit_pkr) || 0 }
        : {}),
      notes: editForm.notes.trim() || null,
      retailer_type: editForm.retailer_type || undefined,
      channel_model: 'DIRECT',
    });
  }

  function collectShopPictures() {
    return [1, 2, 3, 4, 5]
      .map((n) => String(shopForm[`shop_picture_${n}`] || '').trim())
      .filter(Boolean);
  }

  async function handleShopBannerUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setShopUploadBusy(true);
      const result = await uploadDocumentFile(file);
      const fileUrl = result?.file_url;
      if (!fileUrl) throw new Error('Upload succeeded but no file URL was returned.');
      setShopForm((f) => ({ ...f, company_banner_proof_url: fileUrl }));
      setFormError(null);
    } catch (err) {
      setFormError(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Banner upload failed.');
    } finally {
      setShopUploadBusy(false);
    }
  }

  function submitAddShop(e) {
    e.preventDefault();
    setFormError(null);
    const lat = Number(shopForm.lat);
    const lng = Number(shopForm.lng);
    if (!shopForm.shop_name.trim() || !shopForm.address.trim()) {
      setFormError('Shop name and address are required.');
      return;
    }
    if (!String(shopForm.country_code || '').trim()) {
      setFormError('Country is required.');
      return;
    }
    if (!String(shopForm.province || '').trim()) {
      setFormError('Province is required.');
      return;
    }
    if (!String(shopForm.city || '').trim()) {
      setFormError('City is required.');
      return;
    }
    if (!shopForm.poc_fullname.trim()) {
      setFormError('POC full name is required.');
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setFormError('Pin the shop GPS location.');
      return;
    }
    if (shopForm.company_banner_present === true && !String(shopForm.company_banner_proof_url || '').trim()) {
      setFormError('Upload a company banner photo when the banner is already installed.');
      return;
    }
    for (let i = 0; i < (shopForm.additional_pocs || []).length; i += 1) {
      if (!String(shopForm.additional_pocs[i]?.fullname || '').trim()) {
        setFormError(`Additional POC ${i + 1}: full name is required.`);
        return;
      }
    }
    const shop_size_raw = String(shopForm.shop_size_sqft || '').trim();
    const shop_size_sqft = shop_size_raw === '' ? undefined : Number(shop_size_raw);
    if (shop_size_raw !== '' && (!Number.isFinite(shop_size_sqft) || shop_size_sqft < 0)) {
      setFormError('Shop size must be a non-negative number.');
      return;
    }
    const pictures = collectShopPictures();
    const additional_pocs = (shopForm.additional_pocs || [])
      .map((c) => ({
        fullname: String(c.fullname || '').trim(),
        designation: String(c.designation || '').trim() || undefined,
        email: String(c.email || '').trim() || undefined,
        phone: String(c.phone || '').trim() || undefined,
      }))
      .filter((c) => c.fullname);

    const shopPayload = {
      shop_name: shopForm.shop_name.trim(),
      city: shopForm.city.trim(),
      address: shopForm.address.trim(),
      province: shopForm.province.trim() || undefined,
      region: shopForm.province.trim() || undefined,
      country: shopForm.country.trim() || undefined,
      shop_format: String(shopForm.shop_format || '').trim().toUpperCase() || undefined,
      shop_size_sqft,
      shop_front_url: pictures[0] || undefined,
      shop_pictures: pictures.length ? pictures : (editingShopId ? [] : undefined),
      location_pin: { lat, lng },
      company_banner_present: shopForm.company_banner_present === true,
      company_banner_proof_url: shopForm.company_banner_present === true
        ? String(shopForm.company_banner_proof_url || '').trim()
        : undefined,
      wants_company_banner: shopForm.company_banner_present === true
        ? false
        : shopForm.wants_company_banner === true,
      poc: {
        fullname: shopForm.poc_fullname.trim(),
        phone: shopForm.poc_phone.trim() || undefined,
        designation: shopForm.poc_designation.trim() || undefined,
        email: shopForm.poc_email.trim() || undefined,
      },
      additional_pocs: additional_pocs.length ? additional_pocs : (editingShopId ? [] : undefined),
    };

    if (editingShopId) {
      const existing = shops.find((s) => String(s._id) === String(editingShopId));
      updateShopMut.mutate({
        shopId: editingShopId,
        shop: { ...shopPayload, is_primary: existing?.is_primary === true },
      });
      return;
    }
    addShopMut.mutate(shopPayload);
  }

  function submitAddWarehouse(e) {
    e.preventDefault();
    setFormError(null);
    if (whUploadBusy) {
      setFormError('Wait for the warehouse photo to finish uploading.');
      return;
    }
    if (!String(whForm.warehouse_name || '').trim()) {
      setFormError('Warehouse name is required.');
      return;
    }
    const fieldErrors = validateDistributorWarehouseWithZod(whForm);
    if (Object.keys(fieldErrors).length) {
      setFormError(Object.values(fieldErrors)[0]);
      return;
    }
    const payload = buildWarehousesPayload([whForm])[0];
    if (!payload?.address) {
      setFormError('Warehouse address is required.');
      return;
    }
    if (editingWhId) {
      const existing = warehouses.find((w) => String(w._id) === String(editingWhId));
      updateWhMut.mutate({
        warehouseId: editingWhId,
        warehouse: { ...payload, is_primary: existing?.is_primary === true },
      });
      return;
    }
    addWhMut.mutate({
      ...payload,
      is_primary: false,
    });
  }

  function submitCoverage(e) {
    e.preventDefault();
    setFormError(null);
    const fieldErrors = validateDistributorCoverageWithZod(covForm);
    if (Object.keys(fieldErrors).length) {
      setFormError(Object.values(fieldErrors)[0]);
      return;
    }
    const payload = buildCoverageAreasPayload([covForm])[0];
    if (!payload?.city) {
      setFormError('City is required.');
      return;
    }
    if (editingCovId) {
      updateCovMut.mutate({ coverageId: editingCovId, coverage_area: payload });
      return;
    }
    addCovMut.mutate(payload);
  }

  if (isLoading) {
    return (
      <div className="px-8 py-6 space-y-4 w-full max-w-6xl">
        <div className="h-8 w-48 bg-surface-750 rounded-lg animate-pulse" />
        <div className="h-28 bg-surface-750 border border-default rounded-xl animate-pulse" />
        <div className="h-64 bg-surface-750 border border-default rounded-xl animate-pulse" />
      </div>
    );
  }

  if (isError || !partner) {
    return (
      <div className="px-8 py-6 w-full max-w-6xl space-y-4">
        <Link
          to="/partners"
          className="group inline-flex items-center gap-1 text-sm text-content-muted underline underline-offset-[3px] hover:text-brand-400"
        >
          <Icon name="arrowLeft" className="w-4 h-4" />
          Back to Partners
        </Link>
        <EmptyState
          icon="users"
          title="Partner not found"
          description={error?.response?.data?.ERROR_DESCRIPTION || 'This partner record could not be loaded.'}
        />
      </div>
    );
  }

  return (
    <div className="px-8 py-6 space-y-5 w-full max-w-6xl">
      <Link
        to="/partners"
        className="group inline-flex items-center gap-1 w-fit text-sm text-content-muted underline underline-offset-[3px] decoration-slate-600 hover:text-brand-300 hover:decoration-brand-400/80 transition-colors"
      >
        <Icon
          name="arrowLeft"
          className="w-4 h-4 text-content-subtle group-hover:text-brand-400 transition-all group-hover:-translate-x-0.5"
        />
        Back to Partners
      </Link>

      {/* Main profile summary */}
      <div className="rounded-2xl border border-default bg-surface-850/80 p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-12 h-12 rounded-xl border font-bold text-sm flex items-center justify-center shrink-0 ${AVATAR_TONE[ctype] || AVATAR_TONE.RETAILER}`}>
              {partner_initials(name)}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-content tracking-tight truncate">
                  {name}
                </h1>
                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${TYPE_BADGE[ctype] || 'bg-slate-700/50 text-slate-300 border border-slate-600/40'}`}>
                  {type_label(ctype)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill
                  tone={partner.is_active === false ? 'slate' : 'emerald'}
                  label={partner.is_active === false ? 'Inactive' : 'Active'}
                />
                <StatusPill tone={phoneStatus.tone} label={`Phone · ${phoneStatus.label}`} />
                {partner.kyc_application_id ? (
                  <Link
                    to={`/partners/kyc?id=${partner.kyc_application_id}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border transition hover:brightness-110 ${STATUS_PILL[kycStatus.tone]}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[kycStatus.tone]}`} />
                    KYC · {kycStatus.label}
                  </Link>
                ) : (
                  <StatusPill tone={kycStatus.tone} label={`KYC · ${kycStatus.label}`} />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canUpdatePartner && partner.phone_verified !== true && String(partner.phone || '').trim() && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold min-h-[36px] px-3.5 rounded-lg
                           border border-default bg-surface-800 text-content
                           hover:bg-surface-700 hover:border-amber-500/45 hover:text-amber-700 dark:hover:text-amber-300
                           transition-colors duration-200"
                onClick={() => {
                  setPhoneVerifyNotice(null);
                  setPhoneVerifyOpen(true);
                }}
              >
                <Icon name="checkCircle" className="w-3.5 h-3.5 shrink-0 opacity-80" />
                Verify phone
              </button>
            )}
            {showCreditAction && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold min-h-[36px] px-3.5 rounded-lg
                           border border-default bg-surface-800 text-content
                           hover:bg-surface-700 hover:border-emerald-500/45 hover:text-emerald-700 dark:hover:text-emerald-300
                           transition-colors duration-200"
                onClick={openCredit}
              >
                <Icon name="creditCard" className="w-3.5 h-3.5 shrink-0 opacity-80" />
                Credit
              </button>
            )}
            {canManageTerms && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold min-h-[36px] px-3.5 rounded-lg
                           border border-default bg-surface-800 text-content
                           hover:bg-surface-700 hover:border-sky-500/45 hover:text-sky-700 dark:hover:text-sky-300
                           transition-colors duration-200"
                onClick={openTerms}
              >
                <Icon name="fileText" className="w-3.5 h-3.5 shrink-0 opacity-80" />
                Contractual terms
              </button>
            )}
            {canEditProfile && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold min-h-[36px] px-3.5 rounded-lg
                           border border-brand-600/70 bg-brand-600 text-white
                           hover:bg-brand-500 hover:border-brand-500
                           shadow-sm shadow-red-950/15 dark:shadow-red-950/30
                           transition-colors duration-200"
                onClick={openEditProfile}
              >
                <Icon name="edit" className="w-3.5 h-3.5 shrink-0" />
                Edit profile
              </button>
            )}
          </div>
        </div>

        {!isInstaller && (
          <div className="space-y-2" data-purpose="partner-order-kpis">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                label="Total ordered"
                value={totalOrderedPkr == null ? '—' : format_pkr_display(totalOrderedPkr)}
              />
              <KpiCard
                label="Paid"
                value={totalPaidPkr == null ? '—' : format_pkr_display(totalPaidPkr)}
                valueClassName="text-emerald-700 dark:text-emerald-300"
              />
              <KpiCard
                label="Remaining"
                value={remainingPkr == null ? '—' : format_pkr_display(remainingPkr)}
                valueClassName={
                  remainingPkr != null && remainingPkr > 0
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }
              />
              <KpiCard
                label="Last order"
                value={format_short_date(lastOrderAt)}
              />
            </div>
            <p className="text-[11px] text-content-subtle">
              {ordersValueHint ? (
                <span>{ordersValueHint} on file</span>
              ) : (
                <span>No orders yet</span>
              )}
              {canReadInvoices ? (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={() => selectTab('invoices')}
                    className="text-content-muted hover:text-content underline-offset-2 hover:underline"
                  >
                    Payments And Invoices
                  </button>
                </>
              ) : null}
              {showCreditAction ? (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={openCredit}
                    className="text-content-muted hover:text-content underline-offset-2 hover:underline"
                  >
                    View credit limit &amp; availability
                  </button>
                </>
              ) : null}
            </p>
          </div>
        )}
      </div>

      {/* Section tabs */}
      <div className="space-y-4">
        <nav
          className="flex w-full items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-default"
          aria-label="Partner sections"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            const label = t.key === 'sites' ? siteTabLabel : t.label;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => selectTab(t.key)}
                className={`group flex items-center gap-2 pb-3 px-3 text-xs font-semibold border-b-2 -mb-px transition duration-150 whitespace-nowrap capitalize ${
                  active
                    ? 'text-brand-400 border-brand-500'
                    : 'text-content-muted border-transparent hover:text-content'
                }`}
              >
                <Icon name={t.icon} className="w-4 h-4" />
                <span className="capitalize">{label}</span>
                {t.key === 'sites' && (isShopSitesPartner || isDistributor) && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                    active
                      ? 'bg-brand-500/10 text-brand-400 border-brand-500/20'
                      : 'bg-surface-900 text-content-subtle border-default'
                  }`}
                  >
                    {sitesCount}
                  </span>
                )}
                {t.key === 'orders' && canReadOrders && ordersCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                    active
                      ? 'bg-brand-500/10 text-brand-400 border-brand-500/20'
                      : 'bg-surface-900 text-content-subtle border-default'
                  }`}
                  >
                    {ordersCount > 99 ? '99+' : ordersCount}
                  </span>
                )}
                {t.key === 'invoices' && canReadInvoices && invoicesCount > 0 && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                    active
                      ? 'bg-brand-500/10 text-brand-400 border-brand-500/20'
                      : 'bg-surface-900 text-content-subtle border-default'
                  }`}
                  >
                    {invoicesCount > 99 ? '99+' : invoicesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-default bg-surface-850/80">
            {OVERVIEW_SECTIONS.map((section) => {
              const active = overviewSection === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => selectOverviewSection(section.key)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-brand-500/15 text-brand-300 border border-brand-500/40'
                      : 'text-content-muted border border-transparent hover:text-content hover:bg-surface-750/80'
                  }`}
                >
                  <Icon name={section.icon} className="w-3.5 h-3.5" />
                  {section.label}
                </button>
              );
            })}
          </div>

          {overviewSection === 'oneid' && (
            <div className={CARD}>
              <p className={SECTION_TITLE}>OneID info</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                <DetailRow
                  label="OneID"
                  value={partner.oneid != null ? String(partner.oneid) : null}
                  mono
                  emptyLabel={ctype === 'END_USER' ? 'Not applicable — local record only' : 'Not linked yet'}
                />
                <DetailRow
                  label="OneID username"
                  value={partner.oneid_username}
                  mono
                  emptyLabel={ctype === 'END_USER' ? 'Not applicable' : '—'}
                />
                <DetailRow label="Full name" value={partner.full_name} />
                <DetailRow label="Email" value={partner.email} />
                <DetailRow label="Phone" value={partner.phone} />
                <DetailRow label="Phone verification" value={phoneStatus.label} />
                <DetailRow label="Source" value={partner_source_label(partner)} />
                <DetailRow label="Created" value={format_date(partner.created_at)} />
                <DetailRow label="Updated" value={format_date(partner.updated_at)} />
                <DetailRow label="Record ID" value={partner._id ? String(partner._id) : null} mono fullWidth />
              </div>
            </div>
          )}

          {overviewSection === 'business' && (
            <div className="space-y-4">
              <div className={CARD}>
                <p className={SECTION_TITLE}>Business profile</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <DetailRow label="Display name" value={name} fullWidth />
                  <DetailRow label="Company" value={partner.company_name} />
                  {!isDistributor && !isInstaller && (
                    <DetailRow label="Retailer type" value={partner.retailer_type} />
                  )}
                  {!isDistributor && (
                    <DetailRow label="Channel" value={partner.channel_model} />
                  )}
                  {isDistributor && (
                    <DetailRow label="Channel model" value={partner.channel_model} />
                  )}
                  {(partner.payment_terms || partner.contractual_terms?.payment_terms) && (
                    <DetailRow
                      label="How they pay for stock"
                      value={formatPaymentTermsLabel(
                        partner.payment_terms || partner.contractual_terms?.payment_terms,
                      )}
                    />
                  )}
                  <DetailRow label="KYC status" value={kycStatus.label} />
                  <DetailRow label="Notes" value={partner.notes} fullWidth />
                </div>
              </div>

              <div className={CARD}>
                <p className={SECTION_TITLE}>Location & tax</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <DetailRow label="Country" value={partner.country} />
                  <DetailRow label="Province / region" value={partner.region || partner.province} />
                  <DetailRow label="City" value={partner.city} />
                  <DetailRow label="Address" value={partner.address} fullWidth />
                  <DetailRow label="NTN" value={partner.ntn_number} mono />
                  <DetailRow label="GST / STRN" value={partner.gst_number} mono />
                  <DetailRow label="FTN" value={partner.ftn_number} mono />
                </div>
              </div>

              {isInstaller && (
                <div className={CARD}>
                  <p className={SECTION_TITLE}>Installer identity</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                    <DetailRow label="CNIC" value={partner.cnic_number || partner.cnic_number_masked} mono />
                    {Array.isArray(partner.cnic_scan_urls) && partner.cnic_scan_urls.length > 0 ? (
                      <DetailRow
                        label="CNIC scans"
                        fullWidth
                        value={(
                          <ul className="space-y-1">
                            {partner.cnic_scan_urls.map((url, idx) => (
                              <li key={`${url}-${idx}`}>
                                <a href={url} target="_blank" rel="noreferrer" className="text-sky-600 dark:text-sky-400 hover:underline text-xs">
                                  {idx === 0 ? 'CNIC front' : idx === 1 ? 'CNIC back' : `Scan ${idx + 1}`}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      />
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'sites' && (
        <div className="space-y-4">
          {isShopSitesPartner && (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-content">
                    {isCorporate ? 'Offices' : 'Shops'}
                  </h2>
                  <p className="text-xs text-content-muted mt-0.5">
                    {isCorporate
                      ? 'Office / site locations for this corporate account.'
                      : 'Outlets for this retailer. Orders will be grouped by shop later.'}
                  </p>
                </div>
                {canAddSite && isShopSitesPartner && (
                  <button type="button" className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5" onClick={openAddShop}>
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    {isCorporate ? 'Add office' : 'Add shop'}
                  </button>
                )}
              </div>
              {shops.length === 0 ? (
                <EmptyState
                  icon="store"
                  title={isCorporate ? 'No offices yet' : 'No shops yet'}
                  description={isCorporate
                    ? 'Add an office so this corporate account can receive orders.'
                    : 'Add a shop so this retailer can receive orders.'}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {shops.map((shop, index) => (
                    <button
                      key={shop._id || `shop-${index}`}
                      type="button"
                      className={`${CARD} text-left w-full hover:border-brand-500/40 transition-colors cursor-pointer`}
                      onClick={() => openSiteDetail('shop', shop)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-semibold text-content truncate">
                          {shop.shop_name || `${isCorporate ? 'Office' : 'Shop'} ${index + 1}`}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          {shop.is_primary && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-300 border border-brand-500/30">Primary</span>
                          )}
                          <SiteCardActions
                            canEdit={canUpdatePartner && Boolean(shop._id)}
                            canDelete={canDeletePartner && Boolean(shop._id)}
                            onEdit={() => openEditShop(shop)}
                            onDelete={() => askDelete('shop', shop._id, shop.shop_name || `${isCorporate ? 'Office' : 'Shop'} ${index + 1}`)}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-content-muted">
                        {[shop.city, shop.region || shop.province].filter(Boolean).join(' · ') || '—'}
                      </p>
                      <p className="text-xs text-content-subtle mt-1 line-clamp-2">{shop.address || '—'}</p>
                      {shop.poc?.fullname && (
                        <p className="text-[11px] text-content-muted mt-2">
                          POC: {shop.poc.fullname}
                          {shop.poc.phone ? ` · ${shop.poc.phone}` : ''}
                        </p>
                      )}
                      <p className="text-[10px] text-content-subtle mt-2">Click for full details</p>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {isDistributor && (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-content">Warehouses</h2>
                  <p className="text-xs text-content-muted mt-0.5">
                    Stock locations for this distributor. Orders will be grouped by warehouse later.
                  </p>
                </div>
                {canAddSite && (
                  <button
                    type="button"
                    className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
                    onClick={openAddWarehouse}
                  >
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    Add warehouse
                  </button>
                )}
              </div>
              {warehouses.length === 0 ? (
                <EmptyState icon="truck" title="No warehouses yet" description="Add a warehouse so inventory can be assigned." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {warehouses.map((wh, index) => (
                    <button
                      key={wh._id || `wh-${index}`}
                      type="button"
                      className={`${CARD} text-left w-full hover:border-brand-500/40 transition-colors cursor-pointer`}
                      onClick={() => openSiteDetail('warehouse', wh)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-semibold text-content truncate">
                          {wh.warehouse_name || `Warehouse ${index + 1}`}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          {wh.is_primary && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-300 border border-brand-500/30">Primary</span>
                          )}
                          <SiteCardActions
                            canEdit={canUpdatePartner && Boolean(wh._id)}
                            canDelete={canDeletePartner && Boolean(wh._id)}
                            deleteDisabled={warehouses.length <= 1}
                            deleteDisabledTitle="A distributor must keep at least one warehouse."
                            onEdit={() => openEditWarehouse(wh)}
                            onDelete={() => askDelete('warehouse', wh._id, wh.warehouse_name || `Warehouse ${index + 1}`)}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-content-muted">
                        {[wh.city, wh.region || wh.province].filter(Boolean).join(' · ') || '—'}
                      </p>
                      <p className="text-xs text-content-subtle mt-1 line-clamp-2">{wh.address || '—'}</p>
                      {(wh.storage_capacity != null || wh.staff_count != null || wh.delivery_fleet) && (
                        <p className="text-[11px] text-content-muted mt-2">
                          {[
                            wh.storage_capacity != null
                              ? `Capacity ${wh.storage_capacity}${wh.storage_capacity_unit ? ` ${String(wh.storage_capacity_unit).replace(/_/g, ' ').toLowerCase()}` : ''}`
                              : null,
                            wh.staff_count != null ? `Staff ${wh.staff_count}` : null,
                            wh.delivery_fleet
                              ? String(wh.delivery_fleet).replace(/_/g, ' ').toLowerCase()
                              : null,
                          ].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <p className="text-[10px] text-content-subtle mt-2">Click for full details</p>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-content">Coverage areas</h3>
                  {canAddSite && (
                    <button
                      type="button"
                      className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
                      onClick={openAddCoverage}
                    >
                      <Icon name="plus" className="w-3.5 h-3.5" />
                      Add coverage area
                    </button>
                  )}
                </div>
                {coverageAreas.length === 0 ? (
                  <EmptyState
                    icon="building"
                    title="No coverage areas yet"
                    description="Add the cities this distributor serves."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {coverageAreas.map((area, index) => (
                      <button
                        key={area._id || `cov-${index}`}
                        type="button"
                        className={`${CARD} text-left w-full hover:border-brand-500/40 transition-colors cursor-pointer`}
                        onClick={() => openSiteDetail('coverage', area)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-content">
                            {area.city || `City ${index + 1}`}
                          </p>
                          <SiteCardActions
                            canEdit={canUpdatePartner && Boolean(area._id)}
                            canDelete={canDeletePartner && Boolean(area._id)}
                            onEdit={() => openEditCoverage(area)}
                            onDelete={() => askDelete('coverage', area._id, area.city || `City ${index + 1}`)}
                          />
                        </div>
                        <p className="text-xs text-content-muted mt-0.5">
                          {[area.province, area.country].filter(Boolean).join(' · ')}
                        </p>
                        <p className="text-[11px] text-content-subtle mt-1">
                          {area.coverage_scope === 'SPECIFIC_AREAS'
                            ? (coverage_areas_text(area.specific_areas) || 'Specific areas')
                            : 'Entire city'}
                        </p>
                        {area.poc?.fullname && (
                          <p className="text-[11px] text-content-muted mt-2">
                            POC: {area.poc.fullname}
                            {area.poc.phone ? ` · ${area.poc.phone}` : ''}
                          </p>
                        )}
                        <p className="text-[10px] text-content-subtle mt-2">Click for full details</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {!isShopSitesPartner && !isDistributor && (
            <EmptyState
              icon="store"
              title="No site management for this type"
              description={`${type_label(ctype)} records do not use shops, offices, or warehouses.`}
            />
          )}
        </div>
      )}

      {tab === 'orders' && (
        <PartnerOrdersPanel
          partnerId={partnerId}
          partnerType={ctype}
          partnerName={name}
          canRead={canReadOrders}
          canWrite={canWriteOrders}
          enabled={tab === 'orders'}
          onViewInvoices={() => selectTab('invoices')}
        />
      )}

      {tab === 'invoices' && (
        <PartnerInvoicesPanel
          partnerId={partnerId}
          partnerName={name}
          canRead={canReadInvoices}
          enabled={tab === 'invoices'}
        />
      )}

      {tab === 'products' && (
        <PartnerProductsPanel
          partnerId={partnerId}
          partnerType={ctype}
          partnerName={name}
          canWriteOrders={canWriteOrders}
          enabled={tab === 'products'}
        />
      )}

      {phoneVerifyOpen && (
        <PartnerPhoneVerifyModal
          partner={partner}
          onClose={() => setPhoneVerifyOpen(false)}
          onVerified={() => {
            setPhoneVerifyOpen(false);
            setPhoneVerifyNotice('Phone verified.');
            qc.invalidateQueries({ queryKey: PARTNER_DETAIL_QUERY_KEY(partnerId) });
          }}
        />
      )}
      {phoneVerifyNotice ? (
        <p className="text-xs text-emerald-400">{phoneVerifyNotice}</p>
      ) : null}

      {creditOpen && showCreditAction && (
        <PartnerCreditDrawer
          partner={partner}
          partnerId={partnerId}
          canEdit={canSetCredit}
          onClose={() => setCreditOpen(false)}
        />
      )}

      {termsOpen && canManageTerms && (
        <PartnerContractualTermsDrawer
          partner={partner}
          partnerId={partnerId}
          canEdit={canUpdatePartner}
          canApprove={canApproveTerms}
          onClose={() => setTermsOpen(false)}
        />
      )}

      {editOpen && canEditProfile && (
        <SideDrawer
          title="Edit business profile"
          subtitle={name}
          width="lg"
          onClose={() => {
            if (editMut.isPending) return;
            setEditOpen(false);
            setEditError(null);
          }}
        >
          <form className="space-y-4" onSubmit={submitEditProfile}>
            {editError && <FormError message={editError} />}
            <FormInput
              label="Company name"
              required
              value={editForm.company_name}
              onChange={(e) => setEditForm((f) => ({ ...f, company_name: e.target.value }))}
            />
            <FormInput
              label="Contact name"
              value={editForm.full_name}
              onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Email"
                type="email"
                value={editForm.email}
                disabled
                helperText="Email is managed via OneID / registration."
              />
              <FormInput
                label="Phone"
                value={editForm.phone}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            {isRetailer && (
              <FormField label="Retailer type" optional>
                <select
                  className="w-full min-h-[44px] rounded-lg border border-default bg-surface-900 px-3 text-sm text-content"
                  value={editForm.retailer_type}
                  onChange={(e) => setEditForm((f) => ({ ...f, retailer_type: e.target.value }))}
                >
                  <option value="INDEPENDENT">Independent</option>
                  <option value="KEY_ACCOUNT">Key account</option>
                  <option value="DIRECT_CUSTOMER">Direct customer</option>
                  <option value="PROJECT">Project</option>
                </select>
              </FormField>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="City"
                value={editForm.city}
                onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
              />
              <FormInput
                label="Province / region"
                value={editForm.region}
                onChange={(e) => setEditForm((f) => ({ ...f, region: e.target.value }))}
              />
            </div>
            <FormInput
              label="Address"
              value={editForm.address}
              onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
            />
            {canApproveCredit ? (
              <FormInput
                label="Credit limit (PKR)"
                type="number"
                min="0"
                value={editForm.credit_limit_pkr}
                onChange={(e) => setEditForm((f) => ({ ...f, credit_limit_pkr: e.target.value }))}
                helperText="Approving a usable limit requires credit permission."
              />
            ) : null}
            <FormTextarea
              label="Notes"
              optional
              value={editForm.notes}
              onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3}
            />
            <FormActions
              onCancel={() => setEditOpen(false)}
              submitLabel="Save profile"
              isSubmitting={editMut.isPending}
            />
          </form>
        </SideDrawer>
      )}

      {addOpen && isShopSitesPartner && (
        <SideDrawer
          title={
            editingShopId
              ? (isCorporate ? 'Edit office' : 'Edit shop')
              : (isCorporate ? 'Add office' : 'Add shop')
          }
          subtitle={name}
          width="lg"
          onClose={closeShopDrawer}
        >
          <FormHintsProvider showOptionalLabel={false}>
          <form className="space-y-4" onSubmit={submitAddShop}>
            {formError && <FormError message={formError} />}
            <FormInput
              label={isCorporate ? 'Office name' : 'Shop name'}
              required
              value={shopForm.shop_name}
              onChange={(e) => setShopForm((f) => ({ ...f, shop_name: e.target.value }))}
              placeholder={isCorporate ? 'e.g. Head office' : 'e.g. Main branch'}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label={isCorporate ? 'Office format' : 'Shop format'} htmlFor="add_shop_format">
                <DarkSelect
                  inputId="add_shop_format"
                  name="shop_format"
                  value={shopForm.shop_format}
                  onChange={(e) => setShopForm((f) => ({ ...f, shop_format: e.target.value }))}
                  options={shopFormatOptions.map((o) => ({ value: o.key, label: o.label }))}
                  placeholder={isCorporate ? 'Select office format' : 'Select shop format'}
                  isSearchable={false}
                  isClearable
                />
              </FormField>
              <FormInput
                label={isCorporate ? 'Office size (sq ft)' : 'Shop size (sq ft)'}
                type="number"
                min="0"
                value={shopForm.shop_size_sqft}
                onChange={(e) => setShopForm((f) => ({ ...f, shop_size_sqft: e.target.value }))}
                placeholder="e.g. 1200"
                helperText={isCorporate ? 'Optional floor area for this office.' : 'Used for retailer size classification.'}
              />
            </div>

            <FormField label="Country" htmlFor="add_shop_country" required>
              <DarkSelect
                inputId="add_shop_country"
                name="country_code"
                value={shopForm.country_code}
                onChange={(e) => {
                  const code = e.target.value;
                  setShopForm((f) => ({
                    ...f,
                    country_code: code,
                    province: '',
                    city: '',
                  }));
                }}
                options={countryOptions}
                placeholder={countriesLoading ? 'Loading countries…' : 'Select country'}
                isLoading={countriesLoading}
                isClearable={false}
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Province" htmlFor="add_shop_province" required>
                <DarkSelect
                  inputId="add_shop_province"
                  name="province"
                  value={shopForm.province}
                  onChange={(e) => setShopForm((f) => ({
                    ...f,
                    province: e.target.value,
                    city: '',
                  }))}
                  options={shopProvinceOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading provinces…'
                      : (selectedGeoCountryId ? 'Select province' : 'Select country first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!selectedGeoCountryId || citiesLoading || citiesFetching}
                />
              </FormField>
              <FormField label="City" htmlFor="add_shop_city" required>
                <DarkSelect
                  inputId="add_shop_city"
                  name="city"
                  value={shopForm.city}
                  onChange={(e) => setShopForm((f) => ({ ...f, city: e.target.value }))}
                  options={shopCityOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading cities…'
                      : (shopForm.province ? 'Select city' : 'Select province first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!shopForm.province || citiesLoading || citiesFetching}
                />
              </FormField>
            </div>

            <FormInput
              label="Address"
              required
              value={shopForm.address}
              onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Street / shop address"
            />
            <FormField
              label="GPS location"
              required
              helperText="Search for the shop, use current location, or tap the map to drop a pin."
            >
              <LocationPinMap
                lat={shopForm.lat}
                lng={shopForm.lng}
                ariaLabel="Shop location map"
                hint="Search for the shop, use current location, or tap the map to drop a pin."
                onChange={({ lat, lng }) => {
                  setShopForm((f) => ({
                    ...f,
                    lat: lat == null ? '' : String(lat),
                    lng: lng == null ? '' : String(lng),
                  }));
                }}
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Latitude"
                type="number"
                step="any"
                value={shopForm.lat}
                onChange={(e) => setShopForm((f) => ({ ...f, lat: e.target.value }))}
                helperText="Filled from the map pin"
              />
              <FormInput
                label="Longitude"
                type="number"
                step="any"
                value={shopForm.lng}
                onChange={(e) => setShopForm((f) => ({ ...f, lng: e.target.value }))}
                helperText="Filled from the map pin"
              />
            </div>

            <ShopPictureUploader
              max={5}
              label="Shop / Office Pictures"
              values={{
                1: shopForm.shop_picture_1,
                2: shopForm.shop_picture_2,
                3: shopForm.shop_picture_3,
                4: shopForm.shop_picture_4,
                5: shopForm.shop_picture_5,
              }}
              optional
              onChange={(index, fileUrl) => {
                setShopForm((f) => ({ ...f, [`shop_picture_${index}`]: fileUrl || '' }));
              }}
              onBusyChange={setShopUploadBusy}
            />

            <div className="space-y-2 pt-2 border-t border-default">
              <div>
                <h4 className="text-sm font-medium text-content">Company banner on shop</h4>
                <p className="text-xs text-content-muted mt-1">
                  Choose one status. Upload a photo only when the company banner is already installed.
                </p>
              </div>
              <label className="flex items-start gap-3 rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="add_shop_banner_status"
                  className="mt-0.5"
                  checked={shopForm.company_banner_present === true}
                  onChange={() => setShopForm((f) => ({
                    ...f,
                    company_banner_present: true,
                    wants_company_banner: false,
                  }))}
                />
                <span className="min-w-0">
                  <span className="block text-content text-xs font-medium">Already on this shop</span>
                  <span className="block text-content-muted text-[11px] mt-0.5">
                    Banner is installed — upload a photo for the retailer profile.
                  </span>
                </span>
              </label>
              {shopForm.company_banner_present === true && (
                <div className="pl-7">
                  <UploadedFileOpenField
                    value={shopForm.company_banner_proof_url}
                    accept="image/*,application/pdf"
                    disabled={shopUploadBusy}
                    chooseLabel="Choose photo"
                    replaceLabel="Replace photo"
                    openLabel="Open"
                    onChange={handleShopBannerUpload}
                  />
                </div>
              )}
              <label className="flex items-start gap-3 rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="add_shop_banner_status"
                  className="mt-0.5"
                  checked={shopForm.company_banner_present !== true && shopForm.wants_company_banner === true}
                  onChange={() => setShopForm((f) => ({
                    ...f,
                    company_banner_present: false,
                    company_banner_proof_url: '',
                    wants_company_banner: true,
                  }))}
                />
                <span className="min-w-0">
                  <span className="block text-content text-xs font-medium">Not installed — wants a banner</span>
                  <span className="block text-content-muted text-[11px] mt-0.5">
                    {isCorporate
                      ? 'No company banner on site; office wants one added.'
                      : 'No company banner on site; shop wants one added.'}
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="add_shop_banner_status"
                  className="mt-0.5"
                  checked={shopForm.company_banner_present !== true && shopForm.wants_company_banner !== true}
                  onChange={() => setShopForm((f) => ({
                    ...f,
                    company_banner_present: false,
                    company_banner_proof_url: '',
                    wants_company_banner: false,
                  }))}
                />
                <span className="min-w-0">
                  <span className="block text-content text-xs font-medium">Not installed — does not want a banner</span>
                  <span className="block text-content-muted text-[11px] mt-0.5">
                    {isCorporate
                      ? 'No company banner on site; office does not want one.'
                      : 'No company banner on site; shop does not want one.'}
                  </span>
                </span>
              </label>
            </div>

            <div className="space-y-3 pt-2 border-t border-default">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-medium text-content">
                  {isCorporate ? 'Office POC' : 'Shop POC'}
                </h4>
                <button
                  type="button"
                  className="btn-secondary text-xs min-h-[30px] h-[30px] px-2.5 inline-flex items-center gap-1.5"
                  disabled={(shopForm.additional_pocs || []).length >= SHOP_ADDITIONAL_POCS_MAX}
                  onClick={() => setShopForm((f) => ({
                    ...f,
                    additional_pocs: [...(f.additional_pocs || []), { ...EMPTY_SHOP_POC }],
                  }))}
                >
                  <Icon name="plus" className="w-3.5 h-3.5" />
                  Add another POC
                </button>
              </div>
              <div className="rounded-xl border border-default bg-surface-900/40 p-4 space-y-3">
                <p className="text-xs font-medium text-content-muted">Primary POC</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="POC full name"
                    required
                    value={shopForm.poc_fullname}
                    onChange={(e) => setShopForm((f) => ({ ...f, poc_fullname: e.target.value }))}
                    placeholder="Ali Khan"
                  />
                  <FormInput
                    label="POC designation"
                    optional
                    value={shopForm.poc_designation}
                    onChange={(e) => setShopForm((f) => ({ ...f, poc_designation: e.target.value }))}
                    placeholder="Store Manager"
                  />
                  <FormInput
                    label="POC email"
                    optional
                    type="email"
                    value={shopForm.poc_email}
                    onChange={(e) => setShopForm((f) => ({ ...f, poc_email: e.target.value }))}
                    placeholder="ali@example.com"
                  />
                  <FormInput
                    label="POC phone"
                    optional
                    value={shopForm.poc_phone}
                    onChange={(e) => setShopForm((f) => ({ ...f, poc_phone: e.target.value }))}
                    placeholder="03009876543"
                  />
                </div>
              </div>
              {(shopForm.additional_pocs || []).map((contact, index) => (
                <div key={`add-shop-poc-${index}`} className="rounded-xl border border-default bg-surface-900/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-content-muted">Additional POC {index + 1}</p>
                    <button
                      type="button"
                      className="btn-secondary text-xs min-h-[36px] px-3"
                      onClick={() => setShopForm((f) => ({
                        ...f,
                        additional_pocs: (f.additional_pocs || []).filter((_, i) => i !== index),
                      }))}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormInput
                      label="POC full name"
                      required
                      value={contact.fullname}
                      onChange={(e) => setShopForm((f) => {
                        const next = [...(f.additional_pocs || [])];
                        next[index] = { ...next[index], fullname: e.target.value };
                        return { ...f, additional_pocs: next };
                      })}
                    />
                    <FormInput
                      label="POC designation"
                      optional
                      value={contact.designation}
                      onChange={(e) => setShopForm((f) => {
                        const next = [...(f.additional_pocs || [])];
                        next[index] = { ...next[index], designation: e.target.value };
                        return { ...f, additional_pocs: next };
                      })}
                    />
                    <FormInput
                      label="POC email"
                      optional
                      type="email"
                      value={contact.email}
                      onChange={(e) => setShopForm((f) => {
                        const next = [...(f.additional_pocs || [])];
                        next[index] = { ...next[index], email: e.target.value };
                        return { ...f, additional_pocs: next };
                      })}
                    />
                    <FormInput
                      label="POC phone"
                      optional
                      value={contact.phone}
                      onChange={(e) => setShopForm((f) => {
                        const next = [...(f.additional_pocs || [])];
                        next[index] = { ...next[index], phone: e.target.value };
                        return { ...f, additional_pocs: next };
                      })}
                    />
                  </div>
                </div>
              ))}
            </div>

            <FormActions
              compact
              onCancel={closeShopDrawer}
              submitLabel={
                shopUploadBusy
                  ? 'Uploading…'
                  : (editingShopId
                    ? 'Save changes'
                    : (isCorporate ? 'Save office' : 'Save shop'))
              }
              isSubmitting={shopSaving || shopUploadBusy}
            />
          </form>
          </FormHintsProvider>
        </SideDrawer>
      )}

      {addOpen && isDistributor && (
        <SideDrawer
          title={editingWhId ? 'Edit warehouse' : 'Add warehouse'}
          subtitle={name}
          width="lg"
          onClose={closeWarehouseDrawer}
        >
          <FormHintsProvider showOptionalLabel={false}>
          <form className="space-y-4" onSubmit={submitAddWarehouse}>
            {formError && <FormError message={formError} />}

            <FormInput
              label="Warehouse name"
              required
              value={whForm.warehouse_name}
              onChange={(e) => setWhForm((f) => ({ ...f, warehouse_name: e.target.value }))}
              placeholder="e.g. Lahore main warehouse"
            />

            <FormField label="Country" htmlFor="add_wh_country" required>
              <DarkSelect
                inputId="add_wh_country"
                name="country_code"
                value={whForm.country_code}
                onChange={(e) => {
                  const code = e.target.value;
                  setWhForm((f) => ({
                    ...f,
                    country_code: code,
                    province: '',
                    city: '',
                  }));
                }}
                options={countryOptions}
                placeholder={countriesLoading ? 'Loading countries…' : 'Select country'}
                isLoading={countriesLoading}
                isClearable={false}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Province" htmlFor="add_wh_province" required>
                <DarkSelect
                  inputId="add_wh_province"
                  name="province"
                  value={whForm.province}
                  onChange={(e) => setWhForm((f) => ({
                    ...f,
                    province: e.target.value,
                    city: '',
                  }))}
                  options={siteProvinceOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading provinces…'
                      : (selectedGeoCountryId ? 'Select province' : 'Select country first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!selectedGeoCountryId || citiesLoading || citiesFetching}
                />
              </FormField>
              <FormField label="City" htmlFor="add_wh_city" required>
                <DarkSelect
                  inputId="add_wh_city"
                  name="city"
                  value={whForm.city}
                  onChange={(e) => setWhForm((f) => ({ ...f, city: e.target.value }))}
                  options={siteCityOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading cities…'
                      : (whForm.province ? 'Select city' : 'Select province first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!whForm.province || citiesLoading || citiesFetching}
                />
              </FormField>
            </div>

            <FormInput
              label="Warehouse address"
              required
              value={whForm.address}
              onChange={(e) => setWhForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Full warehouse street address"
            />

            <FormField
              label="Warehouse GPS location"
              required
              helperText="Pin where stock sits for field verification."
            >
              <LocationPinMap
                lat={whForm.lat}
                lng={whForm.lng}
                ariaLabel="Warehouse location map"
                hint="Search for the warehouse, use current location, or tap the map to drop a pin."
                searchPlaceholder="Search warehouse address, area, or landmark…"
                onChange={({ lat, lng }) => {
                  setWhForm((f) => ({
                    ...f,
                    lat: lat == null ? '' : String(lat),
                    lng: lng == null ? '' : String(lng),
                  }));
                }}
                onAddressResolved={(address) => {
                  if (!String(whForm.address || '').trim() && address) {
                    setWhForm((f) => ({ ...f, address }));
                  }
                }}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Latitude"
                type="number"
                step="any"
                value={whForm.lat}
                onChange={(e) => setWhForm((f) => ({ ...f, lat: e.target.value }))}
                helperText="Filled from the map pin"
              />
              <FormInput
                label="Longitude"
                type="number"
                step="any"
                value={whForm.lng}
                onChange={(e) => setWhForm((f) => ({ ...f, lng: e.target.value }))}
                helperText="Filled from the map pin"
              />
            </div>

            <div className="space-y-3 pt-2 border-t border-default">
              <div>
                <h4 className="text-sm font-medium text-content">Capacity & logistics</h4>
                <p className="text-xs text-content-muted mt-1">
                  Same details collected at distributor registration — optional but useful for planning.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput
                  label="Storage capacity"
                  optional
                  type="number"
                  min="0"
                  value={whForm.storage_capacity}
                  onChange={(e) => setWhForm((f) => ({ ...f, storage_capacity: e.target.value }))}
                  placeholder="e.g. 500"
                />
                <FormField label="Capacity unit" optional htmlFor="add_wh_capacity_unit">
                  <DarkSelect
                    inputId="add_wh_capacity_unit"
                    name="storage_capacity_unit"
                    value={whForm.storage_capacity_unit || 'BATTERY_UNITS'}
                    onChange={(e) => setWhForm((f) => ({ ...f, storage_capacity_unit: e.target.value }))}
                    options={STORAGE_CAPACITY_UNITS.map((o) => ({ value: o.key, label: o.label }))}
                    isSearchable={false}
                  />
                </FormField>
                <FormInput
                  label="Warehouse staff count"
                  optional
                  type="number"
                  min="0"
                  value={whForm.staff_count}
                  onChange={(e) => setWhForm((f) => ({ ...f, staff_count: e.target.value }))}
                  placeholder="e.g. 4"
                />
                <FormField label="Delivery fleet" optional htmlFor="add_wh_delivery_fleet">
                  <DarkSelect
                    inputId="add_wh_delivery_fleet"
                    name="delivery_fleet"
                    value={whForm.delivery_fleet || 'OWNS_VEHICLES'}
                    onChange={(e) => setWhForm((f) => ({ ...f, delivery_fleet: e.target.value }))}
                    options={DELIVERY_FLEET_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
                    isSearchable={false}
                  />
                </FormField>
                {whForm.delivery_fleet === 'OWNS_VEHICLES' && (
                  <FormInput
                    label="Fleet size (if owned)"
                    optional
                    value={whForm.fleet_size}
                    onChange={(e) => setWhForm((f) => ({ ...f, fleet_size: e.target.value }))}
                    placeholder="e.g. 2 pickups"
                    className="sm:col-span-2"
                  />
                )}
              </div>
            </div>

            <ShopPictureUploader
              max={1}
              label="Warehouse photo"
              helperText="Upload a photo for field verification. JPEG, PNG, WebP, or GIF."
              values={{ 1: whForm.warehouse_photo }}
              optional
              onChange={(_slot, fileUrl) => {
                setWhForm((f) => ({ ...f, warehouse_photo: fileUrl || '' }));
              }}
              onBusyChange={setWhUploadBusy}
            />

            <FormActions
              onCancel={closeWarehouseDrawer}
              submitLabel={whUploadBusy ? 'Uploading…' : (editingWhId ? 'Save changes' : 'Save warehouse')}
              isSubmitting={whSaving || whUploadBusy}
            />
          </form>
          </FormHintsProvider>
        </SideDrawer>
      )}

      {coverageOpen && isDistributor && (
        <SideDrawer
          title={editingCovId ? 'Edit coverage area' : 'Add coverage area'}
          subtitle={name}
          width="lg"
          onClose={closeCoverageDrawer}
        >
          <FormHintsProvider showOptionalLabel={false}>
          <form className="space-y-4" onSubmit={submitCoverage}>
            {formError && <FormError message={formError} />}

            <FormField label="Country" htmlFor="cov_country" required>
              <DarkSelect
                inputId="cov_country"
                name="country_code"
                value={covForm.country_code}
                onChange={(e) => {
                  const code = e.target.value;
                  setCovForm((f) => ({
                    ...f,
                    country_code: code,
                    province: '',
                    city: '',
                  }));
                }}
                options={countryOptions}
                placeholder={countriesLoading ? 'Loading countries…' : 'Select country'}
                isLoading={countriesLoading}
                isClearable={false}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Province" htmlFor="cov_province" required>
                <DarkSelect
                  inputId="cov_province"
                  name="province"
                  value={covForm.province}
                  onChange={(e) => setCovForm((f) => ({
                    ...f,
                    province: e.target.value,
                    city: '',
                  }))}
                  options={siteProvinceOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading provinces…'
                      : (selectedGeoCountryId ? 'Select province' : 'Select country first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!selectedGeoCountryId || citiesLoading || citiesFetching}
                />
              </FormField>
              <FormField label="City" htmlFor="cov_city" required>
                <DarkSelect
                  inputId="cov_city"
                  name="city"
                  value={covForm.city}
                  onChange={(e) => setCovForm((f) => ({ ...f, city: e.target.value }))}
                  options={siteCityOptions}
                  placeholder={
                    (citiesLoading || citiesFetching)
                      ? 'Loading cities…'
                      : (covForm.province ? 'Select city' : 'Select province first')
                  }
                  isLoading={citiesLoading || citiesFetching}
                  isClearable
                  isDisabled={!covForm.province || citiesLoading || citiesFetching}
                />
              </FormField>
            </div>

            <FormField label="Coverage scope" htmlFor="cov_scope" required>
              <DarkSelect
                inputId="cov_scope"
                name="coverage_scope"
                value={covForm.coverage_scope || 'ENTIRE_CITY'}
                onChange={(e) => setCovForm((f) => ({
                  ...f,
                  coverage_scope: e.target.value,
                  specific_areas: e.target.value === 'SPECIFIC_AREAS' ? f.specific_areas : '',
                }))}
                options={COVERAGE_SCOPE_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
                isSearchable={false}
                isClearable={false}
              />
            </FormField>

            {covForm.coverage_scope === 'SPECIFIC_AREAS' && (
              <FormTextarea
                label="Specific areas"
                required
                rows={3}
                value={covForm.specific_areas}
                onChange={(e) => setCovForm((f) => ({ ...f, specific_areas: e.target.value }))}
                placeholder="e.g. Gulberg, DHA Phase 5, Johar Town"
              />
            )}

            <FormInput
              label="Estimated retailers"
              optional
              type="number"
              min="0"
              value={covForm.estimated_retailers}
              onChange={(e) => setCovForm((f) => ({ ...f, estimated_retailers: e.target.value }))}
              placeholder="e.g. 40"
            />

            <div className="rounded-xl border border-default bg-surface-900/40 p-4 space-y-3">
              <p className="text-xs font-medium text-content-muted">Area POC</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormInput
                  label="POC full name"
                  required
                  value={covForm.poc_fullname}
                  onChange={(e) => setCovForm((f) => ({ ...f, poc_fullname: e.target.value }))}
                  placeholder="Ali Khan"
                />
                <FormInput
                  label="POC designation"
                  optional
                  value={covForm.poc_designation}
                  onChange={(e) => setCovForm((f) => ({ ...f, poc_designation: e.target.value }))}
                  placeholder="Area Manager"
                />
                <FormInput
                  label="POC phone"
                  optional
                  value={covForm.poc_phone}
                  onChange={(e) => setCovForm((f) => ({ ...f, poc_phone: e.target.value }))}
                  placeholder="03009876543"
                />
                <FormInput
                  label="POC email"
                  optional
                  type="email"
                  value={covForm.poc_email}
                  onChange={(e) => setCovForm((f) => ({ ...f, poc_email: e.target.value }))}
                  placeholder="ali@example.com"
                />
              </div>
            </div>

            <FormActions
              onCancel={closeCoverageDrawer}
              submitLabel={editingCovId ? 'Save changes' : 'Save coverage area'}
              isSubmitting={covSaving}
            />
          </form>
          </FormHintsProvider>
        </SideDrawer>
      )}

      {siteDetail?.item && (
        <PartnerSiteDetailDrawer
          kind={siteDetail.kind}
          item={siteDetail.item}
          partnerName={name}
          isCorporate={isCorporate}
          shopFormatOptions={shopFormatOptions}
          canEdit={canUpdatePartner && Boolean(siteDetail.item?._id)}
          canDelete={canDeletePartner && Boolean(siteDetail.item?._id)}
          deleteDisabled={siteDetail.kind === 'warehouse' && warehouses.length <= 1}
          deleteDisabledTitle="A distributor must keep at least one warehouse."
          onClose={closeSiteDetail}
          onEdit={() => {
            const item = siteDetail.item;
            if (siteDetail.kind === 'shop') openEditShop(item);
            else if (siteDetail.kind === 'warehouse') openEditWarehouse(item);
            else if (siteDetail.kind === 'coverage') openEditCoverage(item);
          }}
          onDelete={() => {
            const item = siteDetail.item;
            const label = siteDetail.kind === 'shop'
              ? (item.shop_name || (isCorporate ? 'Office' : 'Shop'))
              : (siteDetail.kind === 'warehouse'
                ? (item.warehouse_name || 'Warehouse')
                : (item.city || 'Coverage area'));
            askDelete(siteDetail.kind, item._id, label);
          }}
        />
      )}

      {deleteTarget && (
        <Modal
          title={`Delete ${deleteKindLabel(deleteTarget.kind)}`}
          onClose={() => {
            if (deleteMut.isPending) return;
            setDeleteTarget(null);
            setDeleteError(null);
          }}
        >
          <div className="space-y-4 mb-6">
            <p className="text-content-muted text-sm">
              Delete {deleteKindLabel(deleteTarget.kind)}{' '}
              <strong className="text-content">{deleteTarget.label}</strong>? This cannot be undone.
            </p>
            {deleteError && <FormError message={deleteError} />}
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              className="btn-secondary text-xs min-h-[40px] px-4"
              disabled={deleteMut.isPending}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleteMut.isPending}
              onClick={() => deleteMut.mutate(deleteTarget)}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {deleteMut.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
