import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { FormField } from './forms';
import { formatPkrAmount } from '../../lib/formValidation';

const QTY_BTN =
  'h-11 w-9 sm:w-10 shrink-0 inline-flex items-center justify-center rounded-lg text-sm font-bold border border-default bg-surface-850 text-content hover:border-brand-500/40 transition disabled:opacity-40';
const QTY_INPUT =
  'h-11 w-12 sm:w-14 shrink-0 bg-surface-850 border border-default rounded-lg px-1.5 text-center text-sm text-content font-mono focus:outline-none focus:border-red-500/55 disabled:opacity-40';
const FIELD_INPUT =
  'h-11 w-full bg-surface-850 border border-default rounded-lg px-3 text-sm text-content font-mono focus:outline-none focus:border-red-500/55 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';
const FIELD_READONLY =
  'h-11 w-full bg-surface-900/60 border border-default/80 border-dashed rounded-lg px-3 text-sm text-content font-mono cursor-default';

const PILL_IDLE =
  'px-3 py-1.5 rounded-full text-xs font-semibold border border-default bg-surface-850 text-content-muted hover:border-brand-500/40 hover:text-content transition';
const PILL_ACTIVE =
  'px-3 py-1.5 rounded-full text-xs font-semibold border border-emerald-500/50 bg-emerald-600/15 text-emerald-700 dark:text-emerald-200';

function pill_label(product) {
  const name = String(product?.name || product?.product_code || '').trim();
  if (name.length <= 22) return name;
  return `${name.slice(0, 20)}…`;
}

function ShopOrderCard({
  shop,
  enabled,
  onToggle,
  catalog_products,
  products_loading,
  order_lines,
  price_for_product,
  onAddLine,
  onRemoveLine,
}) {
  const [product_key, setProductKey] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [discount_pct, setDiscountPct] = useState('');
  const [editing_line_id, setEditingLineId] = useState(null);

  const product = catalog_products.find((p) => p.key === product_key) || null;
  const shop_lines = order_lines.filter((l) => l.site_id === shop.id);
  const catalog_price = product ? price_for_product(product) : 0;
  const has_catalog_price = Number(catalog_price) > 0;
  const wo_qty = Math.max(1, Number(quantity) || 1);
  const is_editing = Boolean(editing_line_id);

  function select_product(key) {
    setEditingLineId(null);
    setProductKey(key);
    setQuantity(1);
    setDiscountPct('');
  }

  function reset_draft() {
    setProductKey('');
    setQuantity(1);
    setDiscountPct('');
    setEditingLineId(null);
  }

  function start_edit(line) {
    setEditingLineId(line.id);
    setProductKey(line.product_key);
    setQuantity(Math.max(1, Number(line.quantity) || 1));
    const disc = Number(line.discount_pct);
    setDiscountPct(Number.isFinite(disc) ? String(disc) : '0');
  }

  function handle_add() {
    const ok = onAddLine({
      site: shop,
      product,
      quantity: wo_qty,
      discount_pct: discount_pct === '' ? 0 : discount_pct,
      replace_line_id: editing_line_id || null,
    });
    if (ok) reset_draft();
  }

  const meta = shop.is_primary ? 'Primary shop' : (shop.city || 'Shop');

  return (
    <div className={`rounded-xl border p-4 space-y-3 transition ${
      enabled
        ? 'border-default bg-surface-850 shadow-sm'
        : 'border-default/70 bg-surface-800/50 opacity-80'
    }`}
    >
      <div className="flex items-start gap-3">
        <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={() => onToggle(shop.id)}
            className="mt-1"
          />
          <span className="min-w-0">
            <span className="block text-sm font-bold text-content truncate">
              {shop.name}
              {shop.city ? ` — ${shop.city}` : ''}
            </span>
            <span className="block text-[11px] text-content-subtle mt-0.5">{meta}</span>
          </span>
        </label>
        {shop_lines.length > 0 ? (
          <span className="shrink-0 text-[11px] font-semibold text-content-muted">
            {shop_lines.length} line{shop_lines.length === 1 ? '' : 's'}
          </span>
        ) : null}
      </div>

      {!enabled ? (
        <p className="text-[11px] text-content-subtle pl-7">Not included in this order.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {products_loading ? (
              <span className="text-[11px] text-content-subtle">Loading products…</span>
            ) : catalog_products.length === 0 ? (
              <span className="text-[11px] text-content-subtle">No catalogue products available.</span>
            ) : (
              catalog_products.map((p) => {
                const already = shop_lines.some(
                  (l) => l.product_key === p.key && String(l.id) !== String(editing_line_id || ''),
                );
                return (
                  <button
                    key={p.key}
                    type="button"
                    disabled={already}
                    onClick={() => select_product(p.key)}
                    className={`${product_key === p.key ? PILL_ACTIVE : PILL_IDLE} ${already ? 'opacity-40 cursor-not-allowed' : ''}`}
                    title={already ? 'Already on this shop' : p.name}
                  >
                    {pill_label(p)}
                  </button>
                );
              })
            )}
          </div>

          {product ? (
            <div className="rounded-lg border border-default bg-surface-900/40 p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-content">{product.name}</div>
                  <div className="text-[11px] font-mono text-content-muted mt-0.5">
                    {product.product_code || product.variant_key || '—'}
                    {' · '}
                    {has_catalog_price
                      ? `PKR ${formatPkrAmount(catalog_price)} / unit`
                      : 'No catalogue price — discount only'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className={QTY_BTN}
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, (Number(q) || 1) - 1))}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className={QTY_INPUT}
                      aria-label="Quantity"
                    />
                    <button
                      type="button"
                      className={QTY_BTN}
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => Math.max(1, (Number(q) || 1) + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-sky-700/35 bg-sky-950/25 px-3 py-2.5 text-xs text-sky-100 space-y-1">
                <p className="font-semibold text-sky-200">
                  Work order · {wo_qty} unit{wo_qty === 1 ? '' : 's'}
                </p>
                <p className="text-sky-100/80 leading-relaxed">
                  Serials are assigned later in Factory Pulse as each battery is completed.
                </p>
              </div>

              <div className={`grid grid-cols-1 gap-3 ${has_catalog_price ? 'sm:grid-cols-2' : ''}`}>
                {has_catalog_price ? (
                  <FormField label="Unit price (PKR)" helperText="From inventory / catalogue">
                    <div className={FIELD_READONLY} aria-readonly="true">
                      {formatPkrAmount(catalog_price)}
                    </div>
                  </FormField>
                ) : null}
                <FormField
                  label="Discount %"
                  helperText={has_catalog_price ? undefined : 'Price not on catalogue — only discount % can be set here'}
                >
                  <input
                    type="number"
                    min={0}
                    max={100}
                    inputMode="numeric"
                    value={discount_pct}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setDiscountPct('');
                        return;
                      }
                      const n = Number(raw);
                      if (!Number.isFinite(n)) return;
                      setDiscountPct(String(Math.max(0, Math.min(100, n))));
                    }}
                    onBlur={() => {
                      if (discount_pct === '' || !Number.isFinite(Number(discount_pct))) {
                        setDiscountPct('0');
                      }
                    }}
                    className={FIELD_INPUT}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={reset_draft}
                  className="text-xs font-semibold text-content-muted hover:text-content transition"
                >
                  {is_editing ? 'Cancel edit' : 'Clear selection'}
                </button>
                <button
                  type="button"
                  onClick={handle_add}
                  className="btn-primary text-xs min-h-[36px] px-4 inline-flex items-center gap-1.5"
                >
                  <Icon name={is_editing ? 'edit' : 'plus'} className="w-3.5 h-3.5" />
                  {is_editing ? 'Update item' : 'Add item for this shop'}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-content-subtle">
              Choose a battery / product above to set quantity and discount.
            </p>
          )}

          {shop_lines.length > 0 ? (
            <div className="space-y-1.5 pt-1 border-t border-default">
              {shop_lines.map((line) => {
                const editing_this = String(editing_line_id || '') === String(line.id);
                return (
                  <div
                    key={line.id}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                      editing_this
                        ? 'border-sky-500/50 bg-sky-950/25'
                        : 'border-default bg-surface-900/30'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-content truncate">{line.product_name}</div>
                      <div className="text-[11px] text-content-muted mt-0.5 flex flex-wrap gap-x-2">
                        <span>× {line.quantity}</span>
                        {Number(line.discount_pct) > 0 ? <span>−{line.discount_pct}%</span> : null}
                        <span className="font-mono">PKR {formatPkrAmount(line.line_total_pkr) ?? 0}</span>
                        <span className="text-sky-300">WO {line.manufacture_qty || line.quantity}</span>
                        {editing_this ? <span className="text-sky-300">Editing…</span> : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-sky-300 hover:bg-sky-500/10"
                      aria-label={`Edit ${line.product_name}`}
                      onClick={() => start_edit(line)}
                    >
                      <Icon name="edit" className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      className="shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10"
                      aria-label={`Remove ${line.product_name}`}
                      onClick={() => {
                        if (editing_this) reset_draft();
                        onRemoveLine(line.id);
                      }}
                    >
                      <Icon name="x" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * Retailer new-order: enable shops, pick catalogue products, quantity → Factory Pulse work order.
 */
export default function RetailerShopOrderSection({ vm }) {
  if (!vm.partner_id) {
    return <p className="text-xs text-slate-500">Select a partner first.</p>;
  }

  if (vm.site_options.length === 0) {
    return (
      <div className="rounded-lg border border-amber-700/40 bg-amber-950/20 px-3 py-3 text-xs text-amber-100 space-y-2.5">
        <p className="font-semibold text-amber-200">Shop required</p>
        <p className="text-amber-100/85 leading-relaxed">
          This retailer needs at least one shop before you can place an order.
        </p>
        {vm.add_site_href ? (
          <Link
            to={vm.add_site_href}
            className="btn-primary text-xs min-h-[30px] h-[30px] px-2.5 inline-flex items-center gap-1.5"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            {vm.add_site_label || 'Add shop'}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-content-muted leading-relaxed">
        Choose which shops are in this order, then add products by quantity.
        Each line creates a Factory Pulse work order — serials are attached as batteries complete.
      </p>
      <div className="space-y-3">
        {vm.site_options.map((shop) => (
          <ShopOrderCard
            key={shop.id}
            shop={shop}
            enabled={vm.enabled_shop_ids.includes(shop.id)}
            onToggle={vm.toggle_shop_enabled}
            catalog_products={vm.catalog_products}
            products_loading={vm.products_loading}
            order_lines={vm.order_lines}
            price_for_product={vm.price_for_product}
            onAddLine={vm.add_shop_order_line}
            onRemoveLine={vm.remove_order_line}
          />
        ))}
      </div>
    </div>
  );
}
