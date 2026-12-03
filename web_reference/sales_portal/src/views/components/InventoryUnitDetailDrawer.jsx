import React from 'react';
import SideDrawer from './SideDrawer';

function format_datetime(value) {
  if (!value) return null;
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

function display_value(value) {
  if (value == null) return null;
  const text = String(value).trim();
  return text || null;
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

/**
 * Read-only detail drawer for a completed FG inventory unit (serial).
 */
export default function InventoryUnitDetailDrawer({ unit, onClose }) {
  if (!unit) return null;

  const serial = display_value(unit.serial_number) || 'Unit details';
  const productName = display_value(unit.product_name);
  const productCode = display_value(unit.product_code);
  const locationPath = display_value(unit.location) || display_value(unit.putaway_full_path);
  const completedAt = format_datetime(unit.completed_at);
  const putawayAt = format_datetime(unit.putaway_at);

  return (
    <SideDrawer
      title={serial}
      subtitle={productName || productCode || 'Completed stock unit'}
      width="lg"
      onClose={onClose}
      footer={(
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-brand-600 hover:bg-brand-500 text-white font-medium transition-colors"
          >
            Close
          </button>
        </div>
      )}
    >
      <div className="space-y-6">
        <Section title="Unit">
          <Row label="Serial number" value={display_value(unit.serial_number)} mono fullWidth />
          <Row label="Unit ID" value={display_value(unit.id)} mono fullWidth />
          <Row label="Work order" value={display_value(unit.work_order_number)} mono />
        </Section>

        <Section title="Product">
          <Row label="Product name" value={productName} fullWidth />
          <Row label="Product code" value={productCode} mono fullWidth />
          <Row label="SKU" value={display_value(unit.sku_code)} mono />
          <Row label="Variant" value={display_value(unit.variant_key || unit.variant)} mono />
        </Section>

        <Section title="Location">
          <Row label="Warehouse" value={display_value(unit.putaway_warehouse_name)} fullWidth />
          <Row label="Warehouse code" value={display_value(unit.putaway_warehouse_code)} mono />
          <Row label="Full path" value={locationPath} fullWidth />
          <Row label="Zone" value={display_value(unit.putaway_zone_name)} />
          <Row label="Bin" value={display_value(unit.putaway_bin_code)} mono />
          <Row label="Rack / aisle" value={display_value(unit.putaway_rack_code || unit.putaway_aisle)} mono />
        </Section>

        <Section title="Timeline">
          <Row label="Completed at" value={completedAt} />
          <Row label="Putaway at" value={putawayAt} />
          <Row label="Stored by" value={display_value(unit.stored_by_name)} fullWidth />
          <Row label="Completed by" value={display_value(unit.completed_by_name)} fullWidth />
        </Section>

        {(display_value(unit.note) || display_value(unit.reference) || display_value(unit.remarks)) ? (
          <Section title="Notes">
            <Row label="Reference" value={display_value(unit.reference)} mono fullWidth />
            <Row label="Note" value={display_value(unit.note) || display_value(unit.remarks)} fullWidth />
          </Section>
        ) : null}
      </div>
    </SideDrawer>
  );
}
