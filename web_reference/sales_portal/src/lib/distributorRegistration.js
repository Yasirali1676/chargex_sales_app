/**
 * Distributor onboarding helpers — warehouses + coverage areas (mirrors retailer shops).
 */

export const DISTRIBUTOR_ONBOARD_WAREHOUSES_MIN = 1;
export const DISTRIBUTOR_ONBOARD_WAREHOUSES_MAX = 3;
export const DISTRIBUTOR_WAREHOUSES_STORAGE_MAX = 20;

export const STORAGE_CAPACITY_UNITS = Object.freeze([
  { key: 'BATTERY_UNITS', label: 'battery units' },
  { key: 'SQ_FT', label: 'sq ft' },
  { key: 'PALLETS', label: 'pallets' },
  { key: 'OTHER', label: 'other' },
]);

export const DELIVERY_FLEET_OPTIONS = Object.freeze([
  { key: 'OWNS_VEHICLES', label: 'Owns delivery vehicles' },
  { key: 'THIRD_PARTY', label: 'Uses third-party delivery' },
  { key: 'NONE', label: 'No delivery fleet yet' },
]);

export const COVERAGE_SCOPE_OPTIONS = Object.freeze([
  { key: 'ENTIRE_CITY', label: 'Entire city' },
  { key: 'SPECIFIC_AREAS', label: 'Specific areas' },
]);

export const PK_PROVINCE_OPTIONS = Object.freeze([
  { key: 'Punjab', label: 'Punjab' },
  { key: 'Sindh', label: 'Sindh' },
  { key: 'KPK', label: 'Khyber Pakhtunkhwa' },
  { key: 'Balochistan', label: 'Balochistan' },
  { key: 'AJK', label: 'Azad Jammu and Kashmir' },
  { key: 'Gilgit-Baltistan', label: 'Gilgit-Baltistan' },
  { key: 'ICT', label: 'Islamabad Capital Territory' },
]);

export function createEmptyWarehouseDraft(seed = {}) {
  return {
    client_key: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    warehouse_name: seed.warehouse_name || '',
    address: seed.address || '',
    country_code: seed.country_code || 'PK',
    country: seed.country || '',
    province: seed.province || '',
    city: seed.city || '',
    lat: seed.lat || '',
    lng: seed.lng || '',
    storage_capacity: seed.storage_capacity === 0 || seed.storage_capacity
      ? String(seed.storage_capacity)
      : '',
    storage_capacity_unit: seed.storage_capacity_unit || 'BATTERY_UNITS',
    staff_count: seed.staff_count === 0 || seed.staff_count
      ? String(seed.staff_count)
      : '',
    delivery_fleet: seed.delivery_fleet || 'OWNS_VEHICLES',
    fleet_size: seed.fleet_size || '',
    warehouse_photo: seed.warehouse_photo || '',
  };
}

export function formSliceToWarehouseDraft(form, prev = {}) {
  return {
    client_key: prev.client_key || createEmptyWarehouseDraft().client_key,
    warehouse_name: String(form.warehouse_name || '').trim(),
    address: String(form.address || '').trim(),
    country_code: form.country_code || 'PK',
    country: form.country || '',
    province: form.province || '',
    city: form.city || '',
    lat: form.lat || '',
    lng: form.lng || '',
    storage_capacity: form.storage_capacity === 0 || form.storage_capacity
      ? String(form.storage_capacity)
      : '',
    storage_capacity_unit: form.storage_capacity_unit || 'BATTERY_UNITS',
    staff_count: form.staff_count === 0 || form.staff_count
      ? String(form.staff_count)
      : '',
    delivery_fleet: form.delivery_fleet || 'OWNS_VEHICLES',
    fleet_size: form.fleet_size || '',
    warehouse_photo: form.warehouse_photo || form.shop_picture_1 || '',
  };
}

export function applyWarehouseDraftToForm(prevForm, warehouse) {
  if (!warehouse) return prevForm;
  return {
    ...prevForm,
    warehouse_name: warehouse.warehouse_name || '',
    address: warehouse.address || '',
    country_code: warehouse.country_code || prevForm.country_code || 'PK',
    country: warehouse.country || '',
    province: warehouse.province || '',
    city: warehouse.city || '',
    lat: warehouse.lat || '',
    lng: warehouse.lng || '',
    storage_capacity: warehouse.storage_capacity === 0 || warehouse.storage_capacity
      ? String(warehouse.storage_capacity)
      : '',
    storage_capacity_unit: warehouse.storage_capacity_unit || 'BATTERY_UNITS',
    staff_count: warehouse.staff_count === 0 || warehouse.staff_count
      ? String(warehouse.staff_count)
      : '',
    delivery_fleet: warehouse.delivery_fleet || 'OWNS_VEHICLES',
    fleet_size: warehouse.fleet_size || '',
    warehouse_photo: warehouse.warehouse_photo || '',
    shop_picture_1: warehouse.warehouse_photo || '',
  };
}

export function buildWarehousesPayload(warehouseDrafts) {
  return (warehouseDrafts || []).map((wh, index) => {
    const capacityRaw = wh.storage_capacity;
    const capacity = capacityRaw === '' || capacityRaw == null ? null : Number(capacityRaw);
    const staffRaw = wh.staff_count;
    const staff = staffRaw === '' || staffRaw == null ? null : Number(staffRaw);
    return {
      warehouse_name: String(wh.warehouse_name || '').trim()
        || `Warehouse ${index + 1}`,
      address: String(wh.address || '').trim(),
      country_code: String(wh.country_code || '').trim().toUpperCase() || undefined,
      country: String(wh.country || '').trim() || undefined,
      province: String(wh.province || '').trim() || undefined,
      region: String(wh.province || '').trim() || undefined,
      city: String(wh.city || '').trim() || undefined,
      location_pin: {
        lat: Number(wh.lat),
        lng: Number(wh.lng),
      },
      storage_capacity: Number.isFinite(capacity) && capacity >= 0 ? capacity : undefined,
      storage_capacity_unit: String(wh.storage_capacity_unit || 'BATTERY_UNITS').trim().toUpperCase()
        || 'BATTERY_UNITS',
      staff_count: Number.isFinite(staff) && staff >= 0 ? staff : undefined,
      delivery_fleet: String(wh.delivery_fleet || '').trim().toUpperCase() || undefined,
      fleet_size: String(wh.fleet_size || '').trim() || undefined,
      warehouse_photo: String(wh.warehouse_photo || '').trim() || undefined,
      is_primary: index === 0,
    };
  });
}

export function createEmptyCoverageDraft(seed = {}) {
  return {
    client_key: `cov-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    country_code: seed.country_code || 'PK',
    country: seed.country || '',
    province: seed.province || '',
    city: seed.city || '',
    coverage_scope: seed.coverage_scope || 'ENTIRE_CITY',
    specific_areas: seed.specific_areas || '',
    estimated_retailers: seed.estimated_retailers === 0 || seed.estimated_retailers
      ? String(seed.estimated_retailers)
      : '',
    poc_fullname: seed.poc_fullname || '',
    poc_designation: seed.poc_designation || '',
    poc_phone: seed.poc_phone || '',
    poc_email: seed.poc_email || '',
  };
}

export function buildCoverageAreasPayload(coverageDrafts) {
  return (coverageDrafts || [])
    .map((area) => {
      const estimatedRaw = area.estimated_retailers;
      const estimated = estimatedRaw === '' || estimatedRaw == null
        ? null
        : Number(estimatedRaw);
      return {
        country_code: String(area.country_code || '').trim().toUpperCase() || undefined,
        country: String(area.country || '').trim() || undefined,
        province: String(area.province || '').trim() || undefined,
        city: String(area.city || '').trim(),
        coverage_scope: String(area.coverage_scope || 'ENTIRE_CITY').trim().toUpperCase(),
        specific_areas: String(area.specific_areas || '').trim() || undefined,
        estimated_retailers: Number.isFinite(estimated) && estimated >= 0
          ? estimated
          : undefined,
        poc: {
          fullname: String(area.poc_fullname || '').trim() || undefined,
          designation: String(area.poc_designation || '').trim() || undefined,
          phone: String(area.poc_phone || '').trim() || undefined,
          email: String(area.poc_email || '').trim() || undefined,
        },
      };
    })
    .filter((area) => area.city);
}
