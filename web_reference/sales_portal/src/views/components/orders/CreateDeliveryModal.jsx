/**
 * CreateDeliveryModal — Manual delivery create for Completed orders
 * with at least one PAID invoice (order total may still be partial).
 * Creates sp_dispatch in PENDING — does not auto-dispatch. One delivery per order.
 *
 * Partner shops/warehouses drive ship-to + POC. POC edits apply to this delivery only.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../Modal';
import Icon from '../Icon';
import DarkSelect from '../DarkSelect';
import { FormInput, FormTextarea, FormError, FormActions, FormField } from '../forms';
import { StatusBadge, FinanceInvoiceMeta } from '../InvoiceDetailModals';
import { createDispatch } from '../../../models/dispatchModel';
import { fetchPartnerById } from '../../../models/retailerModel';
import { orderStateLabel } from '../../../constants/orderWorkflow';
import { formatPkrAmount } from '../../../lib/formValidation';

function money(value) {
  const formatted = formatPkrAmount(value);
  return formatted == null ? 'PKR 0' : `PKR ${formatted}`;
}

const ROUTE_OPTIONS = [
  { value: 'SAME_CITY', label: 'Same city (local)' },
  { value: 'INTER_CITY', label: 'Inter city' },
  { value: 'OUT_OF_CITY', label: 'Out of city / province' },
  { value: 'SPECIAL', label: 'Special / custom route' },
];

const PRIORITY_OPTIONS = [
  { value: 'NORMAL', label: 'Normal' },
  { value: 'URGENT', label: 'Urgent' },
  { value: 'CRITICAL', label: 'Critical' },
];

function summarizeOrderBatteries(order) {
  const lines = Array.isArray(order?.lines) ? order.lines : [];
  const total_qty = lines.reduce((sum, line) => sum + (Math.max(0, Number(line.quantity) || 0)), 0);
  const items = lines
    .map((line) => {
      const qty = Math.max(0, Number(line.quantity) || 0);
      if (qty <= 0) return null;
      const name = line.product_name || line.sku_code || line.variant_key || 'Battery';
      const uom = line.uom || 'PCS';
      return { name, qty, uom, sku: line.sku_code || line.variant_key || null };
    })
    .filter(Boolean);
  return { total_qty, items, line_count: items.length };
}

const LOGISTICS_OPTIONS = [
  { value: 'OWN_FLEET', label: 'Own fleet' },
  { value: 'COURIER', label: 'Courier' },
];

function emptyPoc() {
  return { fullname: '', phone: '', designation: '', email: '' };
}

/** Normalize partner shops / warehouses / flat address into delivery destinations. */
export function buildPartnerDeliveryLocations(partner) {
  if (!partner) return [];

  const shops = Array.isArray(partner.shops) ? partner.shops : [];
  if (shops.length > 0) {
    return shops.map((shop, idx) => ({
      id: String(shop._id || `shop-${idx}`),
      type: 'SHOP',
      label: shop.shop_name || `Shop ${idx + 1}`,
      city: shop.city || '',
      region: shop.region || shop.province || '',
      address: shop.address || '',
      poc: {
        fullname: shop.poc?.fullname || '',
        phone: shop.poc?.phone || '',
        designation: shop.poc?.designation || '',
        email: shop.poc?.email || '',
      },
      is_primary: Boolean(shop.is_primary),
    }));
  }

  const warehouses = Array.isArray(partner.warehouses) ? partner.warehouses : [];
  if (warehouses.length > 0) {
    return warehouses.map((wh, idx) => ({
      id: String(wh._id || `wh-${idx}`),
      type: 'WAREHOUSE',
      label: wh.warehouse_name || `Warehouse ${idx + 1}`,
      city: wh.city || '',
      region: wh.region || '',
      address: wh.address || '',
      poc: {
        fullname: partner.full_name || partner.company_name || '',
        phone: partner.phone || '',
        designation: '',
        email: partner.email || '',
      },
      is_primary: Boolean(wh.is_primary),
    }));
  }

  if (partner.address || partner.city) {
    return [{
      id: 'PRIMARY',
      type: 'ADDRESS',
      label: partner.company_name || partner.full_name || 'Primary address',
      city: partner.city || '',
      region: partner.region || '',
      address: partner.address || '',
      poc: {
        fullname: partner.full_name || '',
        phone: partner.phone || '',
        designation: '',
        email: partner.email || '',
      },
      is_primary: true,
    }];
  }

  return [];
}

function locationSelectLabel(loc) {
  const parts = [loc.label];
  if (loc.city) parts.push(loc.city);
  return parts.join(' · ');
}

export default function CreateDeliveryModal({
  order,
  onClose,
  onSuccess,
  /** Optional — close delivery modal and open order view on Orders page. */
  onOpenOrder,
}) {
  const qc = useQueryClient();
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    route_type: 'INTER_CITY',
    delivery_priority: 'NORMAL',
    logistics_type: 'OWN_FLEET',
    vehicle_number: '',
    driver_name: '',
    driver_phone: '',
    courier_name: '',
    courier_phone: '',
    courier_tracking_ref: '',
    location_id: '',
    ship_to_city: order?.ship_to_city || '',
    ship_to_address: order?.ship_to_address || '',
    ship_to_region: order?.ship_to_region || '',
    poc: emptyPoc(),
    notes: '',
  });

  const batteries = useMemo(() => summarizeOrderBatteries(order), [order]);
  const partnerHref = order?.partner_id ? `/partners/${order.partner_id}` : null;
  const invoiceHref = order?.invoice_id
    ? `/invoices?invoice_id=${encodeURIComponent(String(order.invoice_id))}`
    : '/invoices';
  const orderHref = order?._id
    ? `/orders?order_id=${encodeURIComponent(String(order._id))}`
    : '/orders';

  const partnerId = order?.partner_id ? String(order.partner_id) : '';
  const { data: partner, isLoading: partnerLoading, isError: partnerError } = useQuery({
    queryKey: ['sp', 'partner', partnerId],
    queryFn: () => fetchPartnerById(partnerId),
    enabled: Boolean(partnerId),
  });

  const locations = useMemo(() => buildPartnerDeliveryLocations(partner), [partner]);
  const locationOptions = useMemo(
    () => locations.map((loc) => ({ value: loc.id, label: locationSelectLabel(loc) })),
    [locations],
  );

  // Prefill first / primary location once partner loads.
  useEffect(() => {
    if (!locations.length) return;
    setForm((prev) => {
      if (prev.location_id && locations.some((l) => l.id === prev.location_id)) return prev;
      const primary = locations.find((l) => l.is_primary) || locations[0];
      return {
        ...prev,
        location_id: primary.id,
        ship_to_city: primary.city || prev.ship_to_city || '',
        ship_to_address: primary.address || prev.ship_to_address || '',
        ship_to_region: primary.region || prev.ship_to_region || '',
        poc: { ...emptyPoc(), ...primary.poc },
      };
    });
  }, [locations]);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === form.location_id) || null,
    [locations, form.location_id],
  );

  const locationFieldLabel = useMemo(() => {
    const type = String(order?.partner_type || partner?.customer_type || '').toUpperCase();
    if (type === 'DISTRIBUTOR') return 'Warehouse';
    if (type === 'INSTALLER' || type === 'END_USER') return 'Delivery address';
    return 'Shop';
  }, [order?.partner_type, partner?.customer_type]);

  const invoicePaid = order?.has_paid_invoice === true
    || String(order?.invoice_status || '').toUpperCase() === 'PAID';
  const orderCompleted = String(order?.state || '').toUpperCase() === 'COMPLETED';
  const alreadyHasDelivery = Boolean(order?.delivery_id);
  const paymentPct = Number(order?.payment_progress_pct);
  const paymentLabel = String(order?.payment_status || '').toUpperCase() === 'PAID'
    ? 'Order fully paid'
    : String(order?.payment_status || '').toUpperCase() === 'PARTIAL'
      ? `${Number.isFinite(paymentPct) ? paymentPct : 0}% of order paid`
      : 'Order unpaid';

  const isOwnFleet = form.logistics_type === 'OWN_FLEET';
  const isCourier = form.logistics_type === 'COURIER';

  const logisticsReady = isOwnFleet
    ? Boolean(form.driver_name.trim() && form.driver_phone.trim())
    : isCourier
      ? Boolean(form.courier_name.trim() && form.courier_phone.trim())
      : false;

  const locationReady = Boolean(form.poc.fullname.trim())
    && Boolean(form.poc.phone.trim())
    && (locations.length === 0 || Boolean(form.location_id));

  const canSubmit = useMemo(
    () => orderCompleted && invoicePaid && !alreadyHasDelivery && logisticsReady && locationReady,
    [orderCompleted, invoicePaid, alreadyHasDelivery, logisticsReady, locationReady],
  );

  const createMut = useMutation({
    mutationFn: createDispatch,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      qc.invalidateQueries({ queryKey: ['sp', 'dispatch'] });
      onSuccess?.(data);
      onClose?.();
    },
    onError: (err) => {
      setError(
        err?.response?.data?.ERROR_DESCRIPTION
        || err?.message
        || 'Failed to create delivery.',
      );
    },
  });

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  }

  function setPocField(key, value) {
    setForm((prev) => ({
      ...prev,
      poc: { ...prev.poc, [key]: value },
    }));
    if (error) setError(null);
  }

  function handleLocationChange(nextId) {
    const loc = locations.find((l) => l.id === String(nextId || '')) || null;
    setForm((prev) => ({
      ...prev,
      location_id: loc?.id || '',
      ship_to_city: loc?.city || '',
      ship_to_address: loc?.address || '',
      ship_to_region: loc?.region || '',
      poc: loc ? { ...emptyPoc(), ...loc.poc } : emptyPoc(),
    }));
    if (error) setError(null);
  }

  function handleSubmit(e) {
    e?.preventDefault?.();
    if (!canSubmit || !order?._id) return;
    setError(null);
    createMut.mutate({
      order_id: order._id,
      route_type: form.route_type || undefined,
      delivery_priority: form.delivery_priority || 'NORMAL',
      is_urgent: form.delivery_priority === 'URGENT' || form.delivery_priority === 'CRITICAL',
      logistics_type: form.logistics_type,
      logistics_provider: isOwnFleet ? 'Own fleet' : form.courier_name.trim(),
      vehicle_number: isOwnFleet ? (form.vehicle_number.trim() || undefined) : undefined,
      driver_name: isOwnFleet ? form.driver_name.trim() : undefined,
      driver_phone: isOwnFleet ? form.driver_phone.trim() : undefined,
      courier_name: isCourier ? form.courier_name.trim() : undefined,
      courier_phone: isCourier ? form.courier_phone.trim() : undefined,
      courier_tracking_ref: isCourier ? (form.courier_tracking_ref.trim() || undefined) : undefined,
      delivery_location_id: selectedLocation?.id || undefined,
      delivery_location_name: selectedLocation?.label || undefined,
      delivery_location_type: selectedLocation?.type || undefined,
      delivery_poc: {
        fullname: form.poc.fullname.trim(),
        phone: form.poc.phone.trim(),
        designation: form.poc.designation.trim() || undefined,
        email: form.poc.email.trim() || undefined,
      },
      ship_to_city: form.ship_to_city.trim() || undefined,
      ship_to_address: form.ship_to_address.trim() || undefined,
      ship_to_region: form.ship_to_region.trim() || undefined,
      notes: form.notes.trim() || undefined,
    });
  }

  return (
    <Modal
      title="Create delivery"
      onClose={onClose}
      size="4xl"
      footer={(
        <FormActions
          onCancel={onClose}
          cancelLabel="Close"
          submitLabel="Create delivery"
          isSubmitting={createMut.isPending}
          submitType="button"
          onSubmitClick={handleSubmit}
          disabled={!canSubmit}
          extraDisabled={!canSubmit}
        />
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ── 1. Order summary (read-only) ── */}
        <section className="rounded-xl border border-default bg-surface-850/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon name="clipboard" className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <p className="text-sm font-semibold text-content">Order & invoice</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {partnerHref ? (
                <Link
                  to={partnerHref}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-default bg-surface-800 text-content-muted hover:text-content hover:border-brand-500/40 transition"
                >
                  <Icon name="user" className="w-3 h-3" />
                  Partner
                </Link>
              ) : null}
              {order?._id ? (
                onOpenOrder ? (
                  <button
                    type="button"
                    onClick={() => onOpenOrder(order)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 transition"
                  >
                    <Icon name="eye" className="w-3 h-3" />
                    Order
                  </button>
                ) : (
                  <Link
                    to={orderHref}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 transition"
                  >
                    <Icon name="eye" className="w-3 h-3" />
                    Order
                  </Link>
                )
              ) : null}
              {order?.invoice_id || order?.invoice_number ? (
                <Link
                  to={invoiceHref}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 transition"
                >
                  <Icon name="creditCard" className="w-3 h-3" />
                  Invoice
                </Link>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm min-w-0">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Order</p>
                <p className="font-mono text-content font-semibold mt-0.5 truncate">
                  {order?.order_number || '—'}
                </p>
                <p className="text-xs text-content-muted mt-0.5">
                  {orderStateLabel(order?.state)} · {money(order?.grand_total_pkr ?? order?.total_amount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Partner</p>
                <p className="text-content font-semibold mt-0.5 truncate">{order?.partner_name || '—'}</p>
                {order?.partner_type ? (
                  <p className="text-[10px] uppercase text-content-subtle mt-0.5">
                    {String(order.partner_type).replace(/_/g, ' ')}
                  </p>
                ) : null}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Invoice</p>
                <div className="mt-1 inline-flex items-center gap-1.5 whitespace-nowrap">
                  {order?.invoice_status ? <StatusBadge status={order.invoice_status} /> : null}
                  {order?.invoice_number ? (
                    <span className="font-mono text-xs text-content-subtle">
                      {order.invoice_number}
                    </span>
                  ) : (
                    <span className="text-xs text-content-muted">No invoice</span>
                  )}
                </div>
                <FinanceInvoiceMeta
                  className="mt-1"
                  financeInvoiceId={order?.finance_invoice_id}
                  financeInvoiceNumber={order?.finance_invoice_number}
                  fincoreInvoiceId={order?.fincore_invoice_id}
                />
                <p className="text-[11px] text-content-muted mt-1">{paymentLabel}</p>
              </div>
            </div>

            <div className="lg:w-56 shrink-0 rounded-lg border border-default bg-surface-900/50 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">Batteries</p>
              <p className="text-lg font-bold text-content tabular-nums mt-0.5">
                {batteries.total_qty}
                <span className="text-xs font-medium text-content-muted ml-1">
                  {batteries.total_qty === 1 ? 'unit' : 'units'}
                </span>
              </p>
              {batteries.items.length === 0 ? (
                <p className="text-[11px] text-content-subtle mt-1">No line items</p>
              ) : (
                <ul className="mt-1.5 space-y-1 max-h-24 overflow-y-auto">
                  {batteries.items.map((item, idx) => (
                    <li key={`${item.sku || item.name}-${idx}`} className="text-[11px] text-content-muted leading-snug">
                      <span className="text-content font-medium">{item.qty}</span>
                      {' '}
                      {item.uom}
                      {' · '}
                      <span className="text-content-subtle">{item.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {!canSubmit && (alreadyHasDelivery || !orderCompleted || !invoicePaid) && (
          <FormError
            message={
              alreadyHasDelivery
                ? `Delivery ${order.delivery_number || ''} already exists (${String(order.delivery_state || '').replace(/_/g, ' ')}). Open Deliveries to continue.`
                : !orderCompleted
                  ? 'Order must be Completed before creating a delivery.'
                  : 'At least one invoice must be Paid before creating a delivery (full order balance not required).'
            }
          />
        )}
        {error && <FormError message={error} />}
        {partnerError ? (
          <FormError message="Could not load partner locations. You can still enter ship-to and POC manually." />
        ) : null}

        {orderCompleted && invoicePaid && !alreadyHasDelivery && (
          <div className="space-y-5">
            {/* ── 2. Shop / destination (separate from logistics) ── */}
            <section className="rounded-xl border border-brand-500/35 bg-surface-850/60 overflow-hidden">
              <div className="px-4 py-3 border-b border-brand-500/20 bg-brand-500/5 flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon name="store" className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-content">
                      {locationFieldLabel} details
                    </p>
                    <p className="text-[11px] text-content-subtle mt-0.5">
                      Prefills from the partner {locationFieldLabel.toLowerCase()}. Edits apply to this delivery only — partner shop is not updated.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                  Delivery only
                </span>
              </div>

              <div className="p-4 space-y-4">
                {partnerLoading ? (
                  <p className="text-xs text-content-muted">Loading partner {locationFieldLabel.toLowerCase()}s…</p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {locationOptions.length > 0 ? (
                        <FormField label={`Select ${locationFieldLabel.toLowerCase()}`} required className="sm:col-span-2">
                          <DarkSelect
                            value={form.location_id}
                            onChange={handleLocationChange}
                            options={locationOptions}
                            placeholder={`Select ${locationFieldLabel.toLowerCase()}`}
                            isSearchable={locationOptions.length > 5}
                            isClearable={false}
                          />
                        </FormField>
                      ) : (
                        <div className="sm:col-span-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2">
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            No {locationFieldLabel.toLowerCase()}s on this partner — enter address and POC below for this delivery.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-default bg-surface-900/40 p-3 space-y-3">
                      <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">
                        Address for this delivery
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormInput
                          label="City"
                          value={form.ship_to_city}
                          onChange={(e) => setField('ship_to_city', e.target.value)}
                          placeholder="City"
                        />
                        <FormInput
                          label="Region"
                          value={form.ship_to_region}
                          onChange={(e) => setField('ship_to_region', e.target.value)}
                          placeholder="Region / province"
                        />
                        <FormInput
                          label="Address"
                          value={form.ship_to_address}
                          onChange={(e) => setField('ship_to_address', e.target.value)}
                          placeholder="Delivery address"
                          className="sm:col-span-2"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg border border-default bg-surface-900/40 p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] uppercase tracking-wider text-content-subtle font-bold">
                          POC for this delivery
                        </p>
                        <p className="text-[10px] text-content-subtle">
                          Does not change partner / shop POC
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormInput
                          label="POC name"
                          required
                          value={form.poc.fullname}
                          onChange={(e) => setPocField('fullname', e.target.value)}
                          placeholder="Point of contact"
                        />
                        <FormInput
                          label="POC phone"
                          required
                          value={form.poc.phone}
                          onChange={(e) => setPocField('phone', e.target.value)}
                          placeholder="03XXXXXXXXX"
                        />
                        <FormInput
                          label="POC designation"
                          value={form.poc.designation}
                          onChange={(e) => setPocField('designation', e.target.value)}
                          placeholder="Optional"
                        />
                        <FormInput
                          label="POC email"
                          value={form.poc.email}
                          onChange={(e) => setPocField('email', e.target.value)}
                          placeholder="Optional"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* ── 3. Logistics (separate section) ── */}
            <section className="rounded-xl border border-default bg-surface-850/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Icon name="truck" className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                <p className="text-sm font-semibold text-content">Logistics</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Route" required>
                  <DarkSelect
                    value={form.route_type}
                    onChange={(next) => setField('route_type', next || 'INTER_CITY')}
                    options={ROUTE_OPTIONS}
                    placeholder="Select route"
                    isSearchable={false}
                    isClearable={false}
                  />
                </FormField>
                <FormField label="Priority" required>
                  <DarkSelect
                    value={form.delivery_priority}
                    onChange={(next) => setField('delivery_priority', next || 'NORMAL')}
                    options={PRIORITY_OPTIONS}
                    placeholder="Select priority"
                    isSearchable={false}
                    isClearable={false}
                  />
                </FormField>
                <FormField label="Logistics provider" required className="sm:col-span-2">
                  <DarkSelect
                    value={form.logistics_type}
                    onChange={(next) => setField('logistics_type', next || 'OWN_FLEET')}
                    options={LOGISTICS_OPTIONS}
                    placeholder="Select logistics"
                    isSearchable={false}
                    isClearable={false}
                  />
                </FormField>
              </div>

              {isOwnFleet ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-default bg-surface-900/40 p-3">
                  <FormInput
                    label="Driver name"
                    required
                    value={form.driver_name}
                    onChange={(e) => setField('driver_name', e.target.value)}
                    placeholder="Driver full name"
                  />
                  <FormInput
                    label="Driver phone"
                    required
                    value={form.driver_phone}
                    onChange={(e) => setField('driver_phone', e.target.value)}
                    placeholder="03XXXXXXXXX"
                  />
                  <FormInput
                    label="Vehicle number"
                    value={form.vehicle_number}
                    onChange={(e) => setField('vehicle_number', e.target.value)}
                    placeholder="e.g. LES-1234"
                  />
                </div>
              ) : null}

              {isCourier ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-default bg-surface-900/40 p-3">
                  <FormInput
                    label="Courier name"
                    required
                    value={form.courier_name}
                    onChange={(e) => setField('courier_name', e.target.value)}
                    placeholder="Courier company"
                  />
                  <FormInput
                    label="Courier phone"
                    required
                    value={form.courier_phone}
                    onChange={(e) => setField('courier_phone', e.target.value)}
                    placeholder="03XXXXXXXXX"
                  />
                  <FormInput
                    label="Tracking / AWB"
                    value={form.courier_tracking_ref}
                    onChange={(e) => setField('courier_tracking_ref', e.target.value)}
                    placeholder="Optional for now"
                  />
                </div>
              ) : null}

              {!logisticsReady || !locationReady ? (
                <p className="text-[11px] text-content-subtle">
                  {!locationReady
                    ? `Select a ${locationFieldLabel.toLowerCase()} and fill POC name + phone.`
                    : isOwnFleet
                      ? 'Enter driver name and phone for own fleet.'
                      : 'Enter courier name and phone.'}
                </p>
              ) : null}
            </section>

            <FormTextarea
              label="Notes"
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Optional delivery notes"
              rows={2}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
