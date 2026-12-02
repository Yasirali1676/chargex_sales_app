import React, { useMemo } from 'react';
import SideDrawer from './SideDrawer';
import Icon from './Icon';
import {
  STORAGE_CAPACITY_UNITS,
  DELIVERY_FLEET_OPTIONS,
  COVERAGE_SCOPE_OPTIONS,
} from '../../lib/distributorRegistration';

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

function option_label(options, key) {
  const match = (options || []).find((o) => String(o.key || o.value) === String(key));
  return match?.label || (key ? String(key).replace(/_/g, ' ') : '—');
}

function pin_coords(pin) {
  if (!pin || typeof pin !== 'object') return { lat: null, lng: null };
  if (Number.isFinite(Number(pin.lat)) && Number.isFinite(Number(pin.lng))) {
    return { lat: Number(pin.lat), lng: Number(pin.lng) };
  }
  if (Array.isArray(pin.coordinates) && pin.coordinates.length >= 2) {
    return { lat: Number(pin.coordinates[1]), lng: Number(pin.coordinates[0]) };
  }
  return { lat: null, lng: null };
}

function Row({ label, value, mono = false, fullWidth = false }) {
  const empty = value == null || value === '';
  return (
    <div className={fullWidth ? 'sm:col-span-2' : undefined}>
      <dt className="text-[11px] uppercase tracking-wider text-content-subtle font-mono mb-0.5">{label}</dt>
      <dd className={`text-sm text-content break-words ${mono ? 'font-mono text-xs' : ''} ${empty ? 'text-content-subtle' : ''}`}>
        {empty ? '—' : value}
      </dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="space-y-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">{title}</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">{children}</dl>
    </div>
  );
}

function shop_format_label(shop, shopFormatOptions) {
  const key = String(shop?.shop_format || '').trim().toUpperCase();
  if (!key) return '—';
  const hit = (shopFormatOptions || []).find((o) => String(o.key || o.value).toUpperCase() === key);
  return hit?.label || key.replace(/_/g, ' ');
}

function banner_status(shop) {
  if (shop?.company_banner_present === true) return 'Already installed';
  if (shop?.wants_company_banner === true) return 'Not installed — wants a banner';
  return 'Not installed — does not want a banner';
}

function shop_pictures(shop) {
  const list = Array.isArray(shop?.shop_pictures) ? shop.shop_pictures.filter(Boolean) : [];
  if (list.length) return list;
  if (shop?.shop_front_url) return [shop.shop_front_url];
  return [];
}

/**
 * Read-only detail drawer for partner sites (shop / office / warehouse / coverage).
 */
export default function PartnerSiteDetailDrawer({
  kind,
  item,
  partnerName,
  isCorporate = false,
  shopFormatOptions = [],
  canEdit = false,
  canDelete = false,
  deleteDisabled = false,
  deleteDisabledTitle,
  onEdit,
  onDelete,
  onClose,
}) {
  const meta = useMemo(() => {
    if (kind === 'warehouse') {
      return {
        title: item?.warehouse_name || 'Warehouse',
        subtitle: partnerName || 'Warehouse details',
        icon: 'truck',
      };
    }
    if (kind === 'coverage') {
      return {
        title: item?.city || 'Coverage area',
        subtitle: partnerName || 'Coverage details',
        icon: 'building',
      };
    }
    return {
      title: item?.shop_name || (isCorporate ? 'Office' : 'Shop'),
      subtitle: partnerName || (isCorporate ? 'Office details' : 'Shop details'),
      icon: 'store',
    };
  }, [kind, item, partnerName, isCorporate]);

  if (!item || !kind) return null;

  const pin = pin_coords(item.location_pin);
  const pictures = kind === 'shop' ? shop_pictures(item) : [];
  const warehousePhoto = kind === 'warehouse' ? String(item.warehouse_photo || '').trim() : '';

  return (
    <SideDrawer
      title={meta.title}
      subtitle={meta.subtitle}
      width="lg"
      onClose={onClose}
      headerExtra={(
        <div className="flex items-center gap-2">
          {item.is_primary && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-300 border border-brand-500/30">
              Primary
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              className="btn-secondary text-xs min-h-[32px] px-2.5 inline-flex items-center gap-1.5"
              onClick={onEdit}
            >
              <Icon name="edit" className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className="btn-secondary text-xs min-h-[32px] px-2.5 inline-flex items-center gap-1.5 text-red-500 hover:bg-red-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={onDelete}
              disabled={deleteDisabled}
              title={deleteDisabled ? deleteDisabledTitle : undefined}
            >
              <Icon name="trash" className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      )}
    >
      <div className="space-y-6">
        {kind === 'shop' && (
          <>
            <Section title="Location">
              <Row label={isCorporate ? 'Office name' : 'Shop name'} value={item.shop_name} fullWidth />
              <Row label="Country" value={item.country} />
              <Row label="Province / region" value={item.region || item.province} />
              <Row label="City" value={item.city} />
              <Row label="Area" value={item.area} />
              <Row label="Address" value={item.address} fullWidth />
              <Row
                label="GPS"
                value={
                  Number.isFinite(pin.lat) && Number.isFinite(pin.lng)
                    ? `${pin.lat}, ${pin.lng}`
                    : null
                }
                mono
                fullWidth
              />
            </Section>

            <Section title="Outlet">
              <Row label="Shop format" value={shop_format_label(item, shopFormatOptions)} />
              <Row
                label="Shop size"
                value={item.shop_size_sqft != null ? `${item.shop_size_sqft} sq ft` : null}
              />
              <Row label="Company banner" value={banner_status(item)} fullWidth />
              {item.company_banner_present === true && item.company_banner_proof_url && (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] uppercase tracking-wider text-content-subtle font-mono mb-1">Banner photo</dt>
                  <a
                    href={item.company_banner_proof_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-brand-400 hover:text-brand-300 underline underline-offset-2 break-all"
                  >
                    Open banner photo
                  </a>
                </div>
              )}
            </Section>

            <Section title="Primary POC">
              <Row label="Full name" value={item.poc?.fullname} />
              <Row label="Designation" value={item.poc?.designation} />
              <Row label="Phone" value={item.poc?.phone} />
              <Row label="Email" value={item.poc?.email} />
            </Section>

            {Array.isArray(item.additional_pocs) && item.additional_pocs.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                  Additional POCs
                </h3>
                <div className="space-y-3">
                  {item.additional_pocs.map((poc, idx) => (
                    <div key={`poc-${idx}`} className="rounded-xl border border-default bg-surface-900/40 p-3">
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                        <Row label="Full name" value={poc.fullname} />
                        <Row label="Designation" value={poc.designation} />
                        <Row label="Phone" value={poc.phone} />
                        <Row label="Email" value={poc.email} />
                      </dl>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pictures.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                  Photos
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {pictures.map((url, idx) => (
                    <a
                      key={`${url}-${idx}`}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-lg border border-default overflow-hidden bg-surface-900/50 aspect-square"
                    >
                      <img src={url} alt={`Shop photo ${idx + 1}`} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {kind === 'warehouse' && (
          <>
            <Section title="Location">
              <Row label="Warehouse name" value={item.warehouse_name} fullWidth />
              <Row label="Country" value={item.country} />
              <Row label="Country code" value={item.country_code} mono />
              <Row label="Province / region" value={item.region || item.province} />
              <Row label="City" value={item.city} />
              <Row label="Address" value={item.address} fullWidth />
              <Row
                label="GPS"
                value={
                  Number.isFinite(pin.lat) && Number.isFinite(pin.lng)
                    ? `${pin.lat}, ${pin.lng}`
                    : null
                }
                mono
                fullWidth
              />
            </Section>

            <Section title="Capacity & logistics">
              <Row
                label="Storage capacity"
                value={
                  item.storage_capacity != null
                    ? `${item.storage_capacity} ${option_label(STORAGE_CAPACITY_UNITS, item.storage_capacity_unit)}`
                    : null
                }
              />
              <Row label="Staff count" value={item.staff_count != null ? String(item.staff_count) : null} />
              <Row label="Delivery fleet" value={option_label(DELIVERY_FLEET_OPTIONS, item.delivery_fleet)} />
              <Row label="Fleet size" value={item.fleet_size} />
            </Section>

            {warehousePhoto && (
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                  Warehouse photo
                </h3>
                <a
                  href={warehousePhoto}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg border border-default overflow-hidden bg-surface-900/50 max-w-xs aspect-video"
                >
                  <img src={warehousePhoto} alt="Warehouse" className="w-full h-full object-cover" />
                </a>
              </div>
            )}
          </>
        )}

        {kind === 'coverage' && (
          <>
            <Section title="Coverage">
              <Row label="Country" value={item.country} />
              <Row label="Country code" value={item.country_code} mono />
              <Row label="Province" value={item.province} />
              <Row label="City" value={item.city} />
              <Row
                label="Scope"
                value={option_label(COVERAGE_SCOPE_OPTIONS, item.coverage_scope || 'ENTIRE_CITY')}
              />
              {String(item.coverage_scope || '').toUpperCase() === 'SPECIFIC_AREAS' && (
                <Row label="Specific areas" value={item.specific_areas} fullWidth />
              )}
              <Row
                label="Estimated retailers"
                value={item.estimated_retailers != null ? String(item.estimated_retailers) : null}
              />
            </Section>

            <Section title="Point of contact">
              <Row label="Full name" value={item.poc?.fullname} />
              <Row label="Designation" value={item.poc?.designation} />
              <Row label="Phone" value={item.poc?.phone} />
              <Row label="Email" value={item.poc?.email} />
            </Section>
          </>
        )}

        <Section title="Record">
          <Row label="Created" value={format_date(item.created_at)} />
          <Row label="Updated" value={format_date(item.updated_at)} />
          <Row label="Record ID" value={item._id ? String(item._id) : null} mono fullWidth />
        </Section>
      </div>
    </SideDrawer>
  );
}
