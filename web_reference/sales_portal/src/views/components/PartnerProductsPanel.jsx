import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchOrders } from '../../models/orderModel';
import { fetchProductCatalog } from '../../models/productCatalogModel';
import { fetchOrderCatalog } from '../../models/priceListModel';
import { BATTERY_PO_CATALOG } from '../../constants/batteryPoCatalog';
import { formatPkrAmount } from '../../lib/formValidation';
import EmptyState from './EmptyState';
import Icon from './Icon';

function map_variant_key(product) {
  const hay = `${product?.product_code || ''} ${product?.name || ''} ${product?.product_name || ''} ${product?.sku_code || ''} ${product?.variant_key || ''} ${product?.family || ''}`.toUpperCase();
  // Catalogue often uses KV (not KW) and X5 / X7 / X14 / CHX8 style codes.
  if (/\b14\s*K[WV]\b|\b14K[WV]\b|\bX\s*14\b|\bCX\s*[-_]?14\b|\b280\s*AH\b/.test(hay)) return '14KW';
  if (/\b7\s*K[WV]\b|\b7K[WV]\b|\bX\s*7\b|\bCX\s*[-_]?7\b|\b150\s*AH\b/.test(hay)) return '7KW';
  if (/\b5\s*K[WV]\b|\b5K[WV]\b|\bX\s*5\b|\bCX\s*[-_]?5\b|\b100\s*AH\b/.test(hay)) return '5KW';
  if (/\bX\s*8\b|\bCHX\s*8\b|\bCHX8\b|\bCHARGEX\s*8\b|\b168\s*AH\b|\b8\s*K[WV]\b|\b8K[WV]\b/.test(hay)) {
    return 'X8';
  }
  const explicit = String(product?.variant_key || '').trim().toUpperCase();
  if (explicit) return explicit;
  return String(product?.product_code || product?.sku_code || product?.id || 'CUSTOM').toUpperCase();
}

function format_money(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  const formatted = formatPkrAmount(n);
  return formatted == null ? null : `PKR ${formatted}`;
}

function format_when(value) {
  if (!value) return null;
  return new Date(value).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function ProductCard({
  title,
  subtitle,
  meta,
  badge,
  badgeTone = 'slate',
  cta,
  dashed = false,
}) {
  const badgeCls = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    slate: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-surface-700/50 dark:text-slate-300 dark:border-surface-600/40',
    amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  }[badgeTone] || 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-surface-700/50 dark:text-slate-300 dark:border-surface-600/40';

  return (
    <div className={`rounded-xl border bg-surface-850 p-4 flex flex-col gap-3 ${
      dashed ? 'border-dashed border-default' : 'border-default'
    }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-content truncate">{title}</p>
          {subtitle ? (
            <p className="text-[11px] text-content-subtle font-mono mt-0.5 truncate">{subtitle}</p>
          ) : null}
        </div>
        {badge ? (
          <span className={`shrink-0 inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls}`}>
            {badge}
          </span>
        ) : null}
      </div>
      {meta ? (
        <p className="text-xs text-content-muted leading-relaxed">{meta}</p>
      ) : null}
      {cta || null}
    </div>
  );
}

/**
 * Partner detail → Products tab.
 * Top: variants already ordered by this partner.
 * Below: other ChargeX catalogue options they have not ordered yet.
 */
function new_order_href(partnerId, partnerType) {
  const params = new URLSearchParams();
  if (partnerId) params.set('partner_id', String(partnerId));
  if (partnerType) params.set('type', String(partnerType).toUpperCase());
  params.set('from', 'partner');
  const qs = params.toString();
  return qs ? `/orders/new?${qs}` : '/orders/new';
}

export default function PartnerProductsPanel({
  partnerId,
  partnerType,
  partnerName,
  canWriteOrders = false,
  enabled = true,
}) {
  const create_href = new_order_href(partnerId, partnerType);
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['sp', 'orders', 'partner-products', partnerId],
    queryFn: () => fetchOrders({
      page: 1,
      page_size: 100,
      partner_id: partnerId,
      sort_by: 'created_at',
      sort_dir: 'desc',
    }),
    enabled: Boolean(partnerId) && enabled,
    staleTime: 30000,
  });

  const { data: catalogData, isLoading: catalogLoading } = useQuery({
    queryKey: ['sp', 'product-catalog', 'partner-products'],
    queryFn: () => fetchProductCatalog({ page: 1, page_size: 100 }),
    enabled,
    staleTime: 60000,
    retry: 1,
  });

  const { data: priceCatalog } = useQuery({
    queryKey: ['sp', 'order-catalog', partnerType || 'RETAILER'],
    queryFn: () => fetchOrderCatalog(partnerType || 'RETAILER'),
    enabled,
    staleTime: 60000,
    retry: 1,
  });

  const used = useMemo(() => {
    const map = new Map();
    (ordersData?.items || []).forEach((order) => {
      (order.lines || []).forEach((line) => {
        const key = map_variant_key(line);
        if (!key || key === 'CUSTOM') {
          const fallback = String(line.sku_code || line.product_name || '').trim();
          if (!fallback) return;
        }
        const id = key === 'CUSTOM'
          ? `SKU:${String(line.sku_code || line.product_name).toUpperCase()}`
          : key;
        const prev = map.get(id) || {
          key: id,
          variant_key: key === 'CUSTOM' ? null : key,
          product_name: line.product_name || line.sku_code || id,
          sku_code: line.sku_code || null,
          units: 0,
          order_ids: new Set(),
          last_ordered_at: null,
          last_unit_price_pkr: null,
        };
        prev.units += Number(line.quantity) || 0;
        if (order._id) prev.order_ids.add(String(order._id));
        const when = order.created_at || order.updated_at;
        if (when && (!prev.last_ordered_at || new Date(when) > new Date(prev.last_ordered_at))) {
          prev.last_ordered_at = when;
          prev.last_unit_price_pkr = Number(line.unit_price_pkr) || prev.last_unit_price_pkr;
          prev.product_name = line.product_name || prev.product_name;
          prev.sku_code = line.sku_code || prev.sku_code;
        }
        map.set(id, prev);
      });
    });
    return [...map.values()]
      .map((row) => ({
        ...row,
        order_count: row.order_ids.size,
      }))
      .sort((a, b) => b.units - a.units);
  }, [ordersData]);

  const usedKeys = useMemo(() => {
    const set = new Set();
    used.forEach((row) => {
      if (row.variant_key) set.add(row.variant_key);
      if (row.sku_code) set.add(String(row.sku_code).toUpperCase());
      set.add(row.key);
    });
    return set;
  }, [used]);

  const available = useMemo(() => {
    const price_variants = priceCatalog?.variants || BATTERY_PO_CATALOG.variants;
    const mes_items = (catalogData?.items || []).filter(
      (p) => String(p.status || '').toLowerCase() !== 'draft',
    );

    const by_key = new Map();

    const upsert = (raw) => {
      const key = map_variant_key(raw);
      if (!key) return;
      if (usedKeys.has(key) || usedKeys.has(String(raw.sku_code || '').toUpperCase())) return;
      if (by_key.has(key)) return;
      const price = Number(
        raw.default_unit_price_pkr
        ?? raw.unit_price_pkr
        ?? raw.list_price_pkr
        ?? raw.price
        ?? 0,
      );
      by_key.set(key, {
        key,
        variant_key: key,
        product_name: raw.product_name || raw.name || raw.label || key,
        sku_code: raw.sku_code || raw.product_code || null,
        unit_price_pkr: Number.isFinite(price) && price > 0 ? price : null,
        source: raw.source || 'catalogue',
      });
    };

    price_variants.forEach((v) => upsert({ ...v, source: 'price_list' }));
    mes_items.forEach((p) => upsert({ ...p, source: 'mes' }));

    // Always offer core ChargeX battery classes if missing.
    BATTERY_PO_CATALOG.variants.forEach((v) => upsert({ ...v, source: 'core' }));

    return [...by_key.values()].sort((a, b) => String(a.product_name).localeCompare(String(b.product_name)));
  }, [catalogData, priceCatalog, usedKeys]);

  const loading = ordersLoading || catalogLoading;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-content capitalize">Product Catalogue</h2>
          <p className="text-xs text-content-muted mt-0.5 max-w-xl">
            ChargeX battery SKUs for this partner — which types they already order, and which are still available to offer.
          </p>
        </div>
        {canWriteOrders ? (
          <Link
            to={create_href}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-600 border border-red-500/40 self-start"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            New Order
          </Link>
        ) : null}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 skeleton rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                Already Availed
              </h3>
              <span className="text-[10px] font-mono text-content-subtle px-1.5 py-0.5 rounded border border-default bg-surface-850">
                {used.length}
              </span>
            </div>

            {used.length === 0 ? (
              <div className="rounded-xl border border-dashed border-default bg-surface-850 p-5">
                <EmptyState
                  icon="zap"
                  title="No SKUs Availed Yet"
                  description="Once this partner has orders, the battery SKUs they use will show up here."
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {used.map((row) => (
                  <ProductCard
                    key={row.key}
                    title={row.product_name}
                    subtitle={row.sku_code || row.variant_key || null}
                    badge="Availed"
                    badgeTone="emerald"
                    meta={[
                      `${row.units.toLocaleString('en-PK')} unit${row.units === 1 ? '' : 's'} across ${row.order_count} order${row.order_count === 1 ? '' : 's'}`,
                      row.last_ordered_at ? `Last ${format_when(row.last_ordered_at)}` : null,
                      format_money(row.last_unit_price_pkr) ? `Last price ${format_money(row.last_unit_price_pkr)}` : null,
                    ].filter(Boolean).join(' · ')}
                    cta={canWriteOrders ? (
                      <Link
                        to={create_href}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        Order again
                        <Icon name="arrowRight" className="w-3 h-3" />
                      </Link>
                    ) : null}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                Available To Offer
              </h3>
              <span className="text-[10px] font-mono text-content-subtle px-1.5 py-0.5 rounded border border-default bg-surface-850">
                {available.length}
              </span>
            </div>
            <p className="text-xs text-content-muted -mt-1">
              ChargeX battery SKUs this partner has not ordered yet — useful for upsell conversations.
            </p>

            {available.length === 0 ? (
              <div className="rounded-xl border border-default bg-surface-850 p-4">
                <p className="text-sm text-content-muted">
                  This partner already covers every listed catalogue class.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {available.map((row) => (
                  <ProductCard
                    key={row.key}
                    title={row.product_name}
                    subtitle={row.sku_code || row.variant_key}
                    badge="Can Offer"
                    badgeTone="sky"
                    dashed
                    meta={format_money(row.unit_price_pkr)
                      ? `List from ${format_money(row.unit_price_pkr)}`
                      : 'Price set when you create an order'}
                    cta={canWriteOrders ? (
                      <Link
                        to={create_href}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                      >
                        Suggest on new order
                        <Icon name="arrowRight" className="w-3 h-3" />
                      </Link>
                    ) : null}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
