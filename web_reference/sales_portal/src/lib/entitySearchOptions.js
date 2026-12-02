/**
 * entitySearchOptions — Load react-select options from retailer API.
 */

import { fetchRetailers } from '../models/retailerModel';

export function partner_type_label(partner_type) {
  const raw = String(partner_type || 'RETAILER').toUpperCase();
  return raw.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Badge colors for partner type chips in pickers. */
export function partner_type_badge_class(partner_type) {
  switch (String(partner_type || '').toUpperCase()) {
    case 'DISTRIBUTOR':
      return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40';
    case 'CORPORATE':
      return 'text-violet-300 bg-violet-500/15 border-violet-500/40';
    case 'INSTALLER':
      return 'text-amber-300 bg-amber-500/15 border-amber-500/40';
    case 'END_USER':
      return 'text-cyan-300 bg-cyan-500/15 border-cyan-500/40';
    case 'RETAILER':
    default:
      return 'text-sky-300 bg-sky-500/15 border-sky-500/40';
  }
}

export function formatEntityOption(item, entity_type = 'RETAILER') {
  const id = item._id?.toString?.() || String(item._id);
  const name = item.company_name || item.full_name || item.name || 'Unnamed';
  const partner_type = String(item.customer_type || entity_type || 'RETAILER').toUpperCase();
  const type_label = partner_type_label(partner_type);
  const email = item.email ? String(item.email).trim() : '';
  const phone = item.phone ? String(item.phone).trim() : '';
  const city = item.city ? String(item.city).trim() : '';
  const contact = email || phone || city;
  // Plain label for a11y / fallback — UI renders name, contact, and colored type separately.
  const label = contact ? `${name}  ${contact}  ${type_label}` : `${name}  ${type_label}`;
  return {
    value: id,
    label,
    meta: {
      entity_type,
      partner_type,
      customer_type: partner_type,
      partner_type_label: type_label,
      display_name: name,
      contact,
      full_name:    item.full_name || null,
      company_name: item.company_name || null,
      email:        email || null,
      phone:        phone || null,
      city:         city || null,
      kyc_status:   item.kyc_status || 'NOT_SUBMITTED',
      is_kyc_done:  Boolean(item.is_kyc_done),
      has_kyc_application: Boolean(item.has_kyc_application),
    },
  };
}

/** KYC applies to Retailer, Distributor, and Corporate (not End User / Installer). */
export const KYC_ELIGIBLE_CUSTOMER_TYPES = ['RETAILER', 'DISTRIBUTOR', 'CORPORATE'];

export function isKycEligibleCustomerType(customer_type) {
  return KYC_ELIGIBLE_CUSTOMER_TYPES.includes(String(customer_type || '').trim().toUpperCase());
}

function _is_partner_needing_kyc(item) {
  if (!item) return false;
  if (!isKycEligibleCustomerType(item.customer_type)) return false;
  if (item.has_kyc_application === true) return false;
  if (item.is_kyc_done) return false;
  const status = String(item.kyc_status || 'NOT_SUBMITTED').toUpperCase();
  return status === 'NOT_SUBMITTED';
}

async function _fetchRetailers(input_value, {
  kyc_status,
  needs_kyc,
  is_active = true,
  customer_type,
} = {}) {
  const data = await fetchRetailers({
    page:      1,
    page_size: 30,
    search:    input_value || undefined,
    is_active,
    ...(customer_type ? { customer_type } : {}),
    ...(kyc_status ? { kyc_status } : {}),
    ...(needs_kyc ? { needs_kyc: true } : {}),
  });
  let items = data?.items ?? [];
  if (needs_kyc) {
    items = items.filter(_is_partner_needing_kyc);
  }
  return items.map((item) => formatEntityOption(
    item,
    String(item.customer_type || 'RETAILER').toUpperCase(),
  ));
}

export async function searchRetailers(input_value = '', options = {}) {
  return _fetchRetailers(input_value, options);
}

/**
 * Partner picker search.
 * Pass `customer_type` (RETAILER / DISTRIBUTOR / CORPORATE / INSTALLER / END_USER)
 * to restrict; omit or use ALL for every type including distributors.
 */
export async function searchPartners(input_value = '', options = {}) {
  const customer_type = options.customer_type
    ? String(options.customer_type).trim().toUpperCase()
    : 'ALL';
  return _fetchRetailers(input_value, { ...options, customer_type });
}

export const ORDER_PARTNER_TYPE_OPTIONS = [
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'CORPORATE', label: 'Corporate' },
  { value: 'INSTALLER', label: 'Installer' },
  { value: 'END_USER', label: 'End User' },
];

/** Partners that still need a KYC application created (no KYC document yet). */
export async function searchRetailersNeedingKyc(input_value = '') {
  return _fetchRetailers(input_value, {
    needs_kyc: true,
    is_active: true,
    customer_type: 'ALL',
  });
}

export async function searchByEntityType(entity_type, input_value = '') {
  if (entity_type === 'RETAILER') {
    return searchRetailers(input_value);
  }
  return searchRetailers(input_value);
}
