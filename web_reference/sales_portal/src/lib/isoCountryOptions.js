/**
 * ISO 3166-1 alpha-2 country options for searchable selects.
 * Uses Intl when available; falls back to a short list if unsupported.
 */

const FALLBACK_COUNTRY_CODES = [
  'PK', 'AF', 'AE', 'SA', 'IN', 'CN', 'US', 'GB', 'CA', 'AU', 'DE', 'FR', 'TR', 'BD', 'MY', 'SG',
];

function getIsoAlpha2Codes() {
  if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
    return Intl.supportedValuesOf('region').filter((code) => /^[A-Z]{2}$/.test(code));
  }
  return FALLBACK_COUNTRY_CODES;
}

function getCountryDisplayName(isoCode) {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const dn = new Intl.DisplayNames(['en'], { type: 'region' });
      return dn.of(isoCode) || isoCode;
    }
  } catch {
    /* fall through */
  }
  return isoCode;
}

/** Build [{ value, label }] sorted A–Z with ISO code in label. */
export function buildIsoCountryOptions() {
  try {
    return getIsoAlpha2Codes()
      .map((isoCode) => {
        const name = getCountryDisplayName(isoCode);
        return {
          value: isoCode,
          label: `${name} (${isoCode})`,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch {
    return FALLBACK_COUNTRY_CODES.map((isoCode) => ({
      value: isoCode,
      label: `${getCountryDisplayName(isoCode)} (${isoCode})`,
    }));
  }
}

/** Map geo API rows to react-select options. Returns null when empty. */
export function mapApiCountriesToOptions(apiCountries) {
  if (!Array.isArray(apiCountries) || apiCountries.length === 0) return null;
  return apiCountries
    .map((c) => ({
      value: c.iso_code || c.country_id,
      label: `${c.country_name} (${c.iso_code || c.country_id})`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Extract display name from "Pakistan (PK)" style labels. */
export function countryLabelToName(label) {
  if (!label) return '';
  const match = String(label).match(/^(.+)\s+\([A-Z0-9]+\)$/);
  return match ? match[1].trim() : String(label);
}

/** Search by country name or ISO code. */
export function filterCountryOption(option, inputValue) {
  const q = String(inputValue || '').trim().toLowerCase();
  if (!q) return true;
  const label = String(option?.label || '').toLowerCase();
  const value = String(option?.value || '').toLowerCase();
  return label.includes(q) || value.includes(q) || value === q;
}

export function isValidIsoDob(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const [year, month, day] = String(value).split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year
    && parsed.getMonth() === month - 1
    && parsed.getDate() === day
  );
}

export function formatGrantRoleLabel(code) {
  const labels = {
    RETAILER: 'Retailer',
    DISTRIBUTOR: 'Distributor',
    SERVICE_PARTNER: 'Service Partner',
  };
  return labels[String(code || '').toUpperCase()] || code || 'Retailer';
}
