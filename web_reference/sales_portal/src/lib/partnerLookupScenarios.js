/**
 * Phase 2C/2E — Partner lookup scenario classification (Sales Portal onboard).
 * Pure helpers shared by RetailerOneIdRegistrationForm and unit tests.
 */

export const LOOKUP_AUTO_ADVANCE_MS = 1500;

export const LOOKUP_TOAST = {
  A: 'OneID account not found. Please complete the registration details.',
  B: 'OneID account found. Your profile details have been retrieved.',
  C: 'OneID account found. This user is already registered in your organization. You can register them as another partner type if required.',
};

/** Toasts for END_USER — local Mongo only (no OneID). */
export const LOCAL_LOOKUP_TOAST = {
  A: 'No matching partner found in your organization. Please complete the registration details.',
  C: 'This user is already registered in your organization. You can register them as another partner type if required.',
};

export const SAME_TYPE_CONFLICT_MESSAGE =
  'This user is already registered in your organization with this partner type.';

const LOCAL_ONLY_PARTNER_TYPES = new Set(['END_USER']);

export function isLocalOnlyPartnerType(type) {
  return LOCAL_ONLY_PARTNER_TYPES.has(String(type || '').trim().toUpperCase());
}

export function partnerTypeDisplayLabel(type) {
  const map = {
    RETAILER: 'Retailer',
    DISTRIBUTOR: 'Distributor',
    END_USER: 'End User',
    CORPORATE: 'Corporate',
    INSTALLER: 'Installer',
  };
  const key = String(type || '').trim().toUpperCase();
  return map[key] || (key ? key.replace(/_/g, ' ') : 'Partner');
}

/**
 * A = no blocking match (OneID missing or local-only empty);
 * B/E = OneID present without same-type local conflict (OneID types only);
 * C = other partner type in same org;
 * D = same type in same org (block).
 */
export function classifyLookupOutcome(data) {
  if (data?.has_same_type_conflict === true) return 'D';
  if (data?.has_other_type_registration === true) return 'C';
  if (data?.lookup_mode === 'local_only') return 'A';
  if (data?.has_oneid_account === true) return 'B';
  return 'A';
}

/**
 * Autofill source:
 * - OneID types: prefer oneid_matches, else other_type local
 * - Local-only: never OneID; optional other_type local only
 */
export function pickLookupAutofillMatch(data) {
  const localOnly = data?.lookup_mode === 'local_only'
    || isLocalOnlyPartnerType(data?.requested_partner_type);

  if (localOnly) {
    return (data?.other_type_matches || [])[0] || null;
  }

  const oneid = (data?.oneid_matches || [])[0];
  if (oneid) return oneid;
  const other = (data?.other_type_matches || [])[0];
  if (other) return other;
  return null;
}

/** Full-page partner profile for all directory partner types (including DISTRIBUTOR). */
export function existingPartnerDirectoryHref(partner) {
  // Prefer `_id` (commercial row). Directory docs also have `partner_id` = portal
  // login account; that is the wrong id for GET /retailers/:id. Lookup matches
  // still pass commercial id as `partner_id` when `_id` is omitted.
  const id = partner?._id || partner?.partner_id;
  if (!id) return null;
  const type = String(partner?.partner_type || partner?.customer_type || 'RETAILER')
    .trim()
    .toUpperCase() || 'RETAILER';
  return `/partners/${encodeURIComponent(String(id))}?type=${encodeURIComponent(type)}`;
}

export function lookupToastForScenario(scenario, { localOnly = false } = {}) {
  if (localOnly) {
    if (scenario === 'C') return LOCAL_LOOKUP_TOAST.C;
    if (scenario === 'A') return LOCAL_LOOKUP_TOAST.A;
    return null;
  }
  if (scenario === 'C') return LOOKUP_TOAST.C;
  if (scenario === 'B') return LOOKUP_TOAST.B;
  if (scenario === 'A') return LOOKUP_TOAST.A;
  return null;
}
