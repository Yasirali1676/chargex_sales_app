import api, { extractDbData } from '../lib/apiClient';
import { CITIES_BY_PROVINCE, getCitiesForProvince } from '../lib/pakistanCitiesByProvince';

/** Pakistan-only OneID state_code → display name (do not apply to other countries). */
export const PK_STATE_CODE_LABELS = {
  PB: 'Punjab',
  SD: 'Sindh',
  BA: 'Balochistan',
  KP: 'Khyber Pakhtunkhwa',
  TA: 'Tribal Areas',
  JK: 'Azad Jammu and Kashmir',
  GB: 'Gilgit-Baltistan',
  IS: 'Islamabad Capital Territory',
};

/** Map display / legacy province labels → CITIES_BY_PROVINCE keys (PK fallback only). */
const PK_PROVINCE_FALLBACK_KEYS = [
  { key: 'Punjab', label: 'Punjab' },
  { key: 'Sindh', label: 'Sindh' },
  { key: 'KPK', label: 'Khyber Pakhtunkhwa' },
  { key: 'Balochistan', label: 'Balochistan' },
  { key: 'AJK', label: 'Azad Jammu and Kashmir' },
  { key: 'Gilgit-Baltistan', label: 'Gilgit-Baltistan' },
  { key: 'ICT', label: 'Islamabad Capital Territory' },
];

/** Returns [{ country_id, country_name, iso_code }] sorted A-Z */
export async function fetchCountries() {
  const response = await api.get('/admin/sp/geo/countries');
  return extractDbData(response);
}

/**
 * Returns cities for a OneID country_id, sorted A-Z.
 * Shape: [{ city_id, city_name, state_id, state_code, country_id, country_code }]
 */
export async function fetchCities(country_id) {
  if (!country_id) return [];
  const response = await api.get(`/admin/sp/geo/countries/${country_id}/cities`);
  return extractDbData(response);
}

function readStateId(city) {
  const value = city?.state_id ?? city?.stateId ?? null;
  if (value == null || value === '') return null;
  return value;
}

function readStateCode(city) {
  const value = city?.state_code ?? city?.stateCode ?? null;
  if (value == null || String(value).trim() === '') return null;
  return String(value).trim();
}

/** True when at least one city row includes usable OneID state fields. */
export function citiesHaveStateData(cities) {
  if (!Array.isArray(cities) || cities.length === 0) return false;
  return cities.some((city) => readStateId(city) != null && readStateCode(city) != null);
}

/**
 * Human-readable province label for payload/display.
 * PK uses verified code→name map; other countries fall back to state_code.
 */
export function resolveProvinceLabel(countryCode, stateCode) {
  const code = String(stateCode || '').trim();
  if (!code) return '';
  if (String(countryCode || '').toUpperCase() === 'PK') {
    const mapped = PK_STATE_CODE_LABELS[code.toUpperCase()];
    if (mapped) return mapped;
  }
  return code;
}

/**
 * Unique province options derived from OneID city rows (keyed by state_id).
 * Skips rows missing state_id or state_code when building options.
 * @returns {{ value: string, label: string, state_id: *, state_code: string }[]}
 */
export function deriveProvincesFromCities(cities, countryCode) {
  if (!Array.isArray(cities) || cities.length === 0) return [];

  const byStateId = new Map();
  for (const city of cities) {
    const stateId = readStateId(city);
    const stateCode = readStateCode(city);
    if (stateId == null || stateCode == null) continue;

    const idKey = String(stateId);
    if (byStateId.has(idKey)) continue;

    const label = resolveProvinceLabel(countryCode || city.country_code, stateCode);
    byStateId.set(idKey, {
      value: label,
      label,
      state_id: stateId,
      state_code: stateCode,
    });
  }

  return [...byStateId.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * PK-only fallback when the cities API still returns name-only rows (no state_id).
 * Groups API city names using the local province dictionary so the form keeps working
 * until the deployed backend passes through OneID state fields.
 */
export function deriveProvincesFromCityNamesFallback(cities, countryCode) {
  if (String(countryCode || '').toUpperCase() !== 'PK') return [];
  if (!Array.isArray(cities) || cities.length === 0) return [];

  const cityNamesLower = new Set(
    cities
      .map((city) => String(city?.city_name || '').trim().toLowerCase())
      .filter(Boolean),
  );

  const options = [];
  for (const entry of PK_PROVINCE_FALLBACK_KEYS) {
    const list = CITIES_BY_PROVINCE[entry.key] || [];
    const hit = list.some((name) => cityNamesLower.has(String(name).toLowerCase()));
    if (!hit) continue;
    options.push({
      value: entry.label,
      label: entry.label,
      state_id: `pk-fallback:${entry.key}`,
      state_code: null,
      fallback_key: entry.key,
    });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

/** Prefer OneID state fields; fall back to PK name grouping when API omits state data. */
export function resolveProvinceOptions(cities, countryCode) {
  if (!Array.isArray(cities) || cities.length === 0) return [];
  if (citiesHaveStateData(cities)) {
    return deriveProvincesFromCities(cities, countryCode);
  }
  return deriveProvincesFromCityNamesFallback(cities, countryCode);
}

/** Filter already-fetched city rows by selected province state_id. */
export function filterCitiesByStateId(cities, stateId) {
  if (!Array.isArray(cities) || stateId == null || stateId === '') return [];
  const key = String(stateId);
  return cities.filter((city) => readStateId(city) != null && String(readStateId(city)) === key);
}

/**
 * Filter cities for the selected province option (OneID state_id or PK name fallback).
 * @param {object|null} provinceOption — option from resolveProvinceOptions
 */
export function filterCitiesByProvinceOption(cities, provinceOption) {
  if (!Array.isArray(cities) || !provinceOption) return [];

  const stateId = provinceOption.state_id;
  if (stateId != null && !String(stateId).startsWith('pk-fallback:')) {
    return filterCitiesByStateId(cities, stateId);
  }

  const fallbackKey = provinceOption.fallback_key
    || String(stateId || '').replace(/^pk-fallback:/, '')
    || provinceOption.value;
  const allowed = new Set(
    getCitiesForProvince(fallbackKey).map((name) => String(name).toLowerCase()),
  );
  // Also allow matching by display label alias lists
  if (allowed.size === 0 && provinceOption.value) {
    getCitiesForProvince(provinceOption.value).forEach((name) => {
      allowed.add(String(name).toLowerCase());
    });
  }

  return cities.filter((city) => {
    const name = String(city?.city_name || '').trim().toLowerCase();
    return name && allowed.has(name);
  });
}
