import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { attachFactoryWorkOrders, createPO } from '../models/orderModel';
import { fetchPartnerById } from '../models/retailerModel';
import { fetchPartnerBalance } from '../models/ledgerModel';
import { fetchProductCatalog } from '../models/productCatalogModel';
import { fetchOrderCatalog } from '../models/priceListModel';
import { fetchStockSummary } from '../models/inventoryModel';
import { createWorkOrder } from '../models/workOrderModel';
import { BATTERY_PO_CATALOG } from '../constants/batteryPoCatalog';
import { formatEntityOption } from '../lib/entitySearchOptions';
import { resolvePartnerCredit } from '../lib/partnerCredit';
import { resolvePartnerKyc } from '../lib/partnerKyc';

function plus_days_iso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Normalize MES due_date (ISO datetime or date) to YYYY-MM-DD for attach API. */
function to_date_only(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return fallback;
}

function map_variant_key(product) {
  const hay = `${product?.product_code || ''} ${product?.name || ''} ${product?.family || ''} ${product?.sku_code || ''}`.toUpperCase();
  // Price-list variants are 5KW / 7KW / 14KW. Catalogue often uses KV (not KW), X5 / X7 / X14, Ah labels.
  if (/\b14\s*K[WV]\b|\b14K[WV]\b|\bX\s*14\b|\bCX\s*[-_]?14\b|\b280\s*AH\b/.test(hay)) return '14KW';
  if (/\b7\s*K[WV]\b|\b7K[WV]\b|\bX\s*7\b|\bCX\s*[-_]?7\b|\b150\s*AH\b/.test(hay)) return '7KW';
  if (/\b5\s*K[WV]\b|\b5K[WV]\b|\bX\s*5\b|\bCX\s*[-_]?5\b|\b100\s*AH\b/.test(hay)) return '5KW';
  // X8 / Chargex 8 / CHX8 — no dedicated price-list row yet; keep stable key for the line.
  if (/\bX\s*8\b|\bCHX\s*8\b|\bCHX8\b|\bCHARGEX\s*8\b|\b168\s*AH\b|\b8\s*K[WV]\b|\b8K[WV]\b/.test(hay)) {
    return 'X8';
  }
  return String(product?.product_code || product?.id || 'CUSTOM').toUpperCase();
}

function extract_product_price(product) {
  if (!product) return null;
  const candidates = [
    product.unit_price_pkr,
    product.default_unit_price_pkr,
    product.list_price_pkr,
    product.selling_price_pkr,
    product.price_pkr,
    product.unit_price,
    product.price,
  ];
  for (const raw of candidates) {
    if (raw == null || raw === '') continue;
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function calc_line_total(qty, unit_price, discount_pct) {
  const base = Number(qty) * Number(unit_price || 0);
  const disc = base * (Number(discount_pct) || 0) / 100;
  return Math.round((base - disc) * 100) / 100;
}

function site_kind_for_partner_type(partner_type) {
  const t = String(partner_type || '').toUpperCase();
  if (t === 'DISTRIBUTOR') return 'warehouse';
  if (t === 'CORPORATE') return 'office';
  if (t === 'RETAILER') return 'shop';
  return 'site';
}

/** These partner types must have at least one site before an order can be placed. */
const SITE_MANDATORY_TYPES = new Set(['RETAILER', 'DISTRIBUTOR', 'CORPORATE']);

function site_action_label(site_kind) {
  if (site_kind === 'warehouse') return 'Add warehouse';
  if (site_kind === 'office') return 'Add office';
  if (site_kind === 'shop') return 'Add shop';
  return 'Add site';
}

function build_add_site_href(partner_id, partner_type) {
  if (!partner_id) return null;
  const type = String(partner_type || 'RETAILER').toUpperCase();
  const params = new URLSearchParams({
    type,
    tab: 'sites',
    add_site: '1',
  });
  return `/partners/${partner_id}?${params.toString()}`;
}

export function useNewOrderViewModel() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qc = useQueryClient();
  const prefills_applied_ref = useRef(false);

  const query_partner_id = String(searchParams.get('partner_id') || '').trim();
  const query_partner_type = String(searchParams.get('type') || '').trim().toUpperCase();
  const from_partner = String(searchParams.get('from') || '').trim().toLowerCase() === 'partner';

  const [partner_id, setPartnerId] = useState(() => query_partner_id);
  const [partner_option, setPartnerOption] = useState(null);
  const [partner_locked, setPartnerLocked] = useState(() => Boolean(query_partner_id && from_partner));
  const [site_id, setSiteId] = useState('');
  const [enabled_shop_ids, setEnabledShopIds] = useState([]);
  const [order_lines, setOrderLines] = useState([]);
  const [draft_product_key, setDraftProductKey] = useState('');
  const [draft_quantity, setDraftQuantity] = useState(1);
  const [discount_pct, setDiscountPct] = useState(0);
  const [form_error, setFormError] = useState(null);
  const [toast, setToast] = useState(null);
  const [show_validation, setShowValidation] = useState(false);
  const [payment_type, setPaymentType] = useState('FULL');
  const [advance_payment_pkr, setAdvancePaymentPkr] = useState('');

  function clear_toast() {
    setToast(null);
  }

  function flash_error(message, title = 'Check required fields') {
    const msg = String(message || '').trim() || 'Please fix the highlighted fields.';
    setFormError(msg);
    setToast({ title, message: msg, variant: 'error' });
  }

  function flash_success(message, title = 'Success') {
    const msg = String(message || '').trim();
    if (!msg) return;
    setFormError(null);
    setToast({ title, message: msg, variant: 'success' });
  }

  const { data: partner_detail } = useQuery({
    queryKey: ['sp', 'partners', 'detail', partner_id],
    queryFn: () => fetchPartnerById(partner_id),
    enabled: Boolean(partner_id),
    staleTime: 30000,
  });

  const { data: partner_balance } = useQuery({
    queryKey: ['sp', 'ledger', 'balance', partner_id],
    queryFn: () => fetchPartnerBalance(partner_id),
    enabled: Boolean(partner_id),
    staleTime: 30000,
    retry: false,
  });

  // Prefill partner when opened from a partner profile (?partner_id=&from=partner).
  useEffect(() => {
    if (prefills_applied_ref.current) return;
    if (!query_partner_id) return;
    prefills_applied_ref.current = true;
    setPartnerId(query_partner_id);
    if (from_partner) setPartnerLocked(true);
  }, [query_partner_id, from_partner]);

  // Keep PartnerSelect option in sync once partner detail loads.
  useEffect(() => {
    if (!partner_detail?._id) return;
    const detail_id = String(partner_detail._id);
    if (detail_id !== String(partner_id)) return;
    const next_option = formatEntityOption(
      partner_detail,
      String(partner_detail.customer_type || 'RETAILER').toUpperCase(),
    );
    setPartnerOption((prev) => {
      if (prev?.value === next_option.value && prev?.meta?.display_name) return prev;
      return next_option;
    });
  }, [partner_detail, partner_id]);

  const { data: products_data, isLoading: products_loading } = useQuery({
    queryKey: ['sp', 'product-catalog', 'new-order'],
    queryFn: () => fetchProductCatalog({ page: 1, page_size: 100, status: 'active' }),
    staleTime: 30000,
    retry: 1,
  });

  const partner_type = String(
    partner_option?.meta?.partner_type
    || partner_option?.meta?.customer_type
    || partner_detail?.customer_type
    || query_partner_type
    || 'RETAILER',
  ).toUpperCase();

  const site_kind = site_kind_for_partner_type(partner_type);
  const site_label = site_kind === 'warehouse'
    ? 'Warehouse'
    : site_kind === 'office'
      ? 'Office'
      : site_kind === 'shop'
        ? 'Shop'
        : 'Site';

  const { data: order_catalog } = useQuery({
    queryKey: ['sp', 'order-catalog', partner_type],
    queryFn: () => fetchOrderCatalog(partner_type),
    staleTime: 15000,
    retry: 1,
  });

  // Inventory stock valuation prices (by SKU / name) — used when catalogue has no own price.
  const { data: stock_summary } = useQuery({
    queryKey: ['sp', 'inventory', 'stock-summary', 'new-order-prices'],
    queryFn: () => fetchStockSummary(),
    staleTime: 60000,
    retry: 1,
  });

  const price_variants = useMemo(
    () => order_catalog?.variants || BATTERY_PO_CATALOG.variants,
    [order_catalog],
  );

  const inventory_price_index = useMemo(() => {
    const by_sku = new Map();
    const by_name = new Map();
    const rows = Array.isArray(stock_summary?.sku_position) ? stock_summary.sku_position : [];
    for (const row of rows) {
      const price = Number(row?.unit_price_pkr);
      if (!Number.isFinite(price) || price <= 0) continue;
      const sku = String(row.sku_code || '').trim().toUpperCase();
      const name = String(row.name || '').trim().toUpperCase();
      if (sku) by_sku.set(sku, price);
      if (name) by_name.set(name, price);
    }
    return { by_sku, by_name };
  }, [stock_summary]);

  function resolve_product_price(product_like) {
    if (!product_like) return 0;
    const own = extract_product_price(product_like);
    if (own != null) return own;

    const variant_key = product_like.variant_key || map_variant_key(product_like);
    const by_variant = price_variants.find((v) => v.variant_key === variant_key);
    if (by_variant) {
      const n = Number(by_variant.default_unit_price_pkr ?? by_variant.unit_price_pkr);
      if (Number.isFinite(n) && n > 0) return n;
    }

    const code = String(product_like.product_code || product_like.sku_code || '').toUpperCase();
    const by_sku = price_variants.find((v) => String(v.sku_code || '').toUpperCase() === code);
    if (by_sku) {
      const n = Number(by_sku.default_unit_price_pkr ?? by_sku.unit_price_pkr);
      if (Number.isFinite(n) && n > 0) return n;
    }

    // Inventory stock summary valuation (when SKU / name is priced).
    if (code && inventory_price_index.by_sku.has(code)) {
      return inventory_price_index.by_sku.get(code);
    }
    const name = String(product_like.name || product_like.product_name || '').trim().toUpperCase();
    if (name && inventory_price_index.by_name.has(name)) {
      return inventory_price_index.by_name.get(name);
    }
    // Soft match inventory rows by mapped variant (e.g. Chargex Battery 5KV → 5KW → CX-BATT-5KW).
    if (variant_key && variant_key !== 'CUSTOM' && variant_key !== 'X8') {
      const inv_sku = `CX-BATT-${variant_key}`;
      if (inventory_price_index.by_sku.has(inv_sku)) {
        return inventory_price_index.by_sku.get(inv_sku);
      }
      const catalog_sku = price_variants.find((v) => v.variant_key === variant_key);
      const catalog_code = String(catalog_sku?.sku_code || '').toUpperCase();
      if (catalog_code && inventory_price_index.by_sku.has(catalog_code)) {
        return inventory_price_index.by_sku.get(catalog_code);
      }
    }

    return 0;
  }

  const catalog_products = useMemo(() => {
    const items = (products_data?.items || []).filter((p) => String(p.status || '').toLowerCase() !== 'draft');
    if (items.length > 0) {
      return items.map((p) => {
        const variant_key = map_variant_key(p);
        const mapped = { ...p, variant_key };
        return {
          key: p.product_code || p.id,
          product_code: p.product_code,
          name: p.name || p.product_code,
          family: p.family || '',
          category: p.category || '',
          variant_key,
          // MES catalogue UUID — used as work-order product_id (X5 / X7 / X8 / X14 each have their own).
          id: p.id || null,
          product_id: p.id || null,
          unit_price_pkr: resolve_product_price(mapped),
        };
      });
    }
    return price_variants.map((v) => ({
      key: v.sku_code || v.variant_key,
      product_code: v.sku_code,
      name: v.product_name || v.label,
      family: '',
      category: 'battery',
      variant_key: v.variant_key,
      id: v.variant_key,
      unit_price_pkr: Number(v.default_unit_price_pkr ?? v.unit_price_pkr) || 0,
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- resolve_product_price closes over price_variants + inventory index
  }, [products_data, price_variants, inventory_price_index]);

  function price_for_product(product) {
    return resolve_product_price(product);
  }

  const draft_product = catalog_products.find((p) => p.key === draft_product_key) || null;
  const draft_unit_price = price_for_product(draft_product);

  const site_options = useMemo(() => {
    if (!partner_id || !partner_detail) return [];
    if (partner_type === 'DISTRIBUTOR') {
      const list = Array.isArray(partner_detail.warehouses) ? partner_detail.warehouses : [];
      return list.map((w, idx) => ({
        id: String(w._id || w.id || `wh-${idx}`),
        name: w.warehouse_name || w.name || `Warehouse ${idx + 1}`,
        city: w.city || '',
        is_primary: Boolean(w.is_primary),
        kind: 'warehouse',
      }));
    }
    if (partner_type === 'RETAILER' || partner_type === 'CORPORATE') {
      const list = Array.isArray(partner_detail.shops) ? partner_detail.shops : [];
      const noun = partner_type === 'CORPORATE' ? 'Office' : 'Shop';
      return list.map((s, idx) => ({
        id: String(s._id || s.id || `shop-${idx}`),
        name: s.shop_name || s.name || `${noun} ${idx + 1}`,
        city: s.city || '',
        is_primary: Boolean(s.is_primary),
        kind: partner_type === 'CORPORATE' ? 'office' : 'shop',
      }));
    }
    // Installer / End User — use shops if present, otherwise no site step.
    const list = Array.isArray(partner_detail.shops) ? partner_detail.shops : [];
    return list.map((s, idx) => ({
      id: String(s._id || s.id || `site-${idx}`),
      name: s.shop_name || s.name || `Site ${idx + 1}`,
      city: s.city || '',
      is_primary: Boolean(s.is_primary),
      kind: 'site',
    }));
  }, [partner_id, partner_detail, partner_type]);

  const site_mandatory = Boolean(partner_id) && SITE_MANDATORY_TYPES.has(partner_type);
  const has_required_site = site_options.length > 0;
  // Must pick a site when sites exist; blocked entirely when mandatory type has none.
  const site_required = site_mandatory && has_required_site;
  const missing_required_site = site_mandatory && !has_required_site;
  const add_site_href = missing_required_site
    ? build_add_site_href(partner_id, partner_type)
    : null;
  const add_site_label = site_action_label(site_kind);
  const is_retailer = Boolean(partner_id) && partner_type === 'RETAILER';
  const is_installer = Boolean(partner_id) && partner_type === 'INSTALLER';

  useEffect(() => {
    if (!site_options.length) {
      setSiteId('');
      return;
    }
    const still_valid = site_options.some((s) => s.id === site_id);
    if (!still_valid) {
      const primary = site_options.find((s) => s.is_primary) || site_options[0];
      setSiteId(primary.id);
    }
  }, [site_options, site_id]);

  useEffect(() => {
    if (!is_retailer) {
      setEnabledShopIds((prev) => (prev.length ? [] : prev));
      return;
    }
    const ids = site_options.map((s) => s.id);
    setEnabledShopIds((prev) => {
      if (!ids.length) return prev.length ? [] : prev;
      if (!prev.length) return ids;
      if (prev.length === ids.length && ids.every((id) => prev.includes(id))) return prev;
      const kept = ids.filter((id) => prev.includes(id));
      return kept.length ? kept : ids;
    });
  }, [is_retailer, site_options]);

  const selected_site = site_options.find((s) => s.id === site_id) || null;
  const enabled_shops = useMemo(
    () => site_options.filter((s) => enabled_shop_ids.includes(s.id)),
    [site_options, enabled_shop_ids],
  );

  // Quantity-only orders: full line qty becomes a Factory Pulse work order (serials later).
  const ship_now = 0;
  const manufacture_qty = Math.max(0, Number(draft_quantity) || 0);
  const draft_work_order = draft_product && manufacture_qty > 0
    ? {
      quantity: manufacture_qty,
      product_name: draft_product?.name || '',
      product_code: draft_product?.product_code || '',
      note: 'Work order will be created on submit. Serials are assigned in Factory Pulse.',
    }
    : null;

  const line_subtotal = useMemo(
    () => order_lines.reduce((sum, line) => sum + (Number(line.quantity) * Number(line.unit_price_pkr || 0)), 0),
    [order_lines],
  );
  const discount_amount = useMemo(
    () => order_lines.reduce((sum, line) => {
      const base = Number(line.quantity) * Number(line.unit_price_pkr || 0);
      return sum + (base * (Number(line.discount_pct) || 0) / 100);
    }, 0),
    [order_lines],
  );
  const grand_total = Math.round((line_subtotal - discount_amount) * 100) / 100;

  const work_order_stubs = useMemo(
    () => order_lines
      .filter((l) => Number(l.manufacture_qty) > 0)
      .map((l) => ({
        quantity: l.manufacture_qty,
        product_name: l.product_name,
        product_code: l.sku_code,
        product_id: l.product_id || null,
        note: 'Work order will be created on submit.',
      })),
    [order_lines],
  );

  function select_partner(id, option) {
    if (partner_locked && id && String(id) !== String(partner_id)) return;
    setPartnerId(id || '');
    setPartnerOption(option || null);
    setSiteId('');
    setEnabledShopIds([]);
    setOrderLines([]);
    setDraftProductKey('');
    setDraftQuantity(1);
    setDiscountPct(0);
    setFormError(null);
    if (!id) setPartnerLocked(false);
  }

  function unlock_partner() {
    setPartnerLocked(false);
  }

  function toggle_shop_enabled(shop_id) {
    setEnabledShopIds((prev) => {
      if (prev.includes(shop_id)) {
        setOrderLines((lines) => lines.filter((l) => l.site_id !== shop_id));
        return prev.filter((id) => id !== shop_id);
      }
      return [...prev, shop_id];
    });
  }

  function select_draft_product(key) {
    setDraftProductKey(key);
    setDraftQuantity(1);
  }

  function bump_draft_quantity(delta) {
    setDraftQuantity((q) => Math.max(1, (Number(q) || 1) + delta));
  }

  function add_order_line() {
    setFormError(null);
    if (!partner_id) {
      flash_error('Select a partner first.');
      return;
    }
    if (site_required && !site_id) {
      flash_error(`Select a ${site_label.toLowerCase()} first.`);
      return;
    }
    if (!draft_product) {
      flash_error('Select a product from the dropdown.');
      return;
    }
    if (!Number.isInteger(Number(draft_quantity)) || Number(draft_quantity) < 1) {
      flash_error('Quantity must be at least 1.');
      return;
    }
    if (order_lines.some((l) => l.product_key === draft_product.key)) {
      flash_error('That product is already on the order. Remove it first or change quantity on the line.');
      return;
    }

    const qty = Number(draft_quantity);
    const line_discount = Math.max(0, Math.min(100, Number(discount_pct) || 0));
    setOrderLines((prev) => [
      ...prev,
      {
        id: `${draft_product.key}-${Date.now()}`,
        product_key: draft_product.key,
        product_id: draft_product.id || draft_product.product_id || null,
        variant_key: draft_product.variant_key,
        product_name: draft_product.name,
        sku_code: draft_product.product_code,
        quantity: qty,
        unit_price_pkr: draft_unit_price,
        discount_pct: line_discount,
        selected_serials: [],
        selected_stock_ids: [],
        ship_now: 0,
        manufacture_qty: qty,
        site_id: selected_site?.id || '',
        site_name: selected_site?.name || '',
        line_total_pkr: calc_line_total(qty, draft_unit_price, line_discount),
      },
    ]);
    setDraftProductKey('');
    setDraftQuantity(1);
    setDiscountPct(0);
    flash_success(
      `${draft_product.name} × ${qty} added (work order for ${qty}).`,
      'Item added',
    );
  }

  /** Retailer shop card — add a line tagged to a specific shop. */
  function add_shop_order_line({
    site,
    product,
    quantity,
    discount_pct: line_disc,
    replace_line_id = null,
  }) {
    setFormError(null);
    if (!partner_id) {
      flash_error('Select a partner first.');
      return false;
    }
    if (!site?.id) {
      flash_error('Select a shop first.');
      return false;
    }
    if (!product?.key) {
      flash_error('Select a product for this shop.');
      return false;
    }
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
      flash_error('Quantity must be at least 1.');
      return false;
    }
    const replace_id = replace_line_id ? String(replace_line_id) : null;
    if (order_lines.some(
      (l) => l.product_key === product.key
        && l.site_id === site.id
        && String(l.id) !== replace_id,
    )) {
      flash_error('That product is already on this shop. Remove it first.');
      return false;
    }

    const qty = Number(quantity);
    // Never accept a typed price — catalogue / inventory only.
    const resolved_price = price_for_product(product) || 0;
    const disc = Math.max(0, Math.min(100, Number(line_disc) || 0));
    const next_line = {
      id: replace_id || `${site.id}-${product.key}-${Date.now()}`,
      product_key: product.key,
      product_id: product.id || product.product_id || null,
      variant_key: product.variant_key,
      product_name: product.name,
      sku_code: product.product_code,
      quantity: qty,
      unit_price_pkr: resolved_price,
      discount_pct: disc,
      selected_serials: [],
      selected_stock_ids: [],
      ship_now: 0,
      manufacture_qty: qty,
      site_id: site.id,
      site_name: site.name,
      site_city: site.city || '',
      line_total_pkr: calc_line_total(qty, resolved_price, disc),
    };

    setOrderLines((prev) => {
      if (replace_id) {
        const idx = prev.findIndex((l) => String(l.id) === replace_id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = next_line;
          return copy;
        }
        return prev.filter((l) => String(l.id) !== replace_id).concat(next_line);
      }
      return [...prev, next_line];
    });
    flash_success(
      replace_id
        ? `${product.name} × ${qty} updated for ${site.name} (work order for ${qty}).`
        : `${product.name} × ${qty} added for ${site.name} (work order for ${qty}).`,
      replace_id ? 'Item updated' : 'Item added',
    );
    return true;
  }

  function remove_order_line(line_id) {
    setOrderLines((prev) => prev.filter((l) => l.id !== line_id));
  }

  const create_mut = useMutation({
    mutationFn: async (payload) => {
      const {
        _wo_lines,
        ...po_payload
      } = payload;
      const order = await createPO(po_payload);
      const order_id = order?._id || order?.id || null;
      const po_ref = order?.po_number
        || order?.order_number
        || order?.po_code
        || (order_id ? `PO-${String(order_id)}` : `PO-${Date.now()}`);

      // Full ordered qty → Factory Pulse work order (serials assigned later as units complete).
      const wo_lines = (_wo_lines || []).filter(
        (l) => Number(l.manufacture_qty) > 0 && l.product_id,
      );
      const default_wo_due = plus_days_iso(14);

      const work_orders = [];
      const wo_errors = [];
      for (const line of wo_lines) {
        try {
          const auto_notes = [
            `Sales Portal · ${line.product_name || line.sku_code || 'product'}`,
            line.site_name ? `Shop: ${line.site_name}` : null,
            `Work order qty ${line.manufacture_qty}`,
            `Ref ${po_ref}`,
          ].filter(Boolean).join(' · ');
          const wo = await createWorkOrder({
            product_id: line.product_id,
            quantity_ordered: Number(line.manufacture_qty),
            priority: 'high',
            due_date: default_wo_due,
            customer_reference: po_ref,
            is_stock_wo: false,
            source: 'sales_portal',
            notes: auto_notes,
          });
          // MES returns DB_DATA as the WO document (id + order_number WO-…).
          // Backend wrapper may nest under work_order.
          const wo_doc = wo?.work_order || wo || {};
          const wo_id = wo_doc.id || wo_doc.work_order_id || null;
          const wo_number = wo_doc.order_number || wo_doc.work_order_number || null;
          if (!wo_id && !wo_number) {
            const label = line.product_name || line.sku_code || 'product';
            console.error('useNewOrderViewModel | WO response missing id/order_number', wo);
            wo_errors.push({
              kind: 'create',
              label,
              message: `Factory Pulse WO for ${label} returned no id.`,
            });
            continue;
          }
          work_orders.push({
            id: wo_id,
            work_order_id: wo_id,
            order_number: wo_number,
            work_order_number: wo_number,
            barcode: wo_doc.barcode || wo_number || null,
            status: wo_doc.status || null,
            priority: wo_doc.priority || 'high',
            product_id: wo_doc.product_id || line.product_id || null,
            product_code: wo_doc.product_code || line.sku_code || null,
            product_name: line.product_name || wo_doc.product_name || null,
            quantity_ordered: Number(wo_doc.quantity_ordered ?? line.manufacture_qty) || 0,
            due_date: to_date_only(wo_doc.due_date, default_wo_due),
            customer_reference: wo_doc.customer_reference || po_ref,
            source: wo_doc.source || 'sales_portal',
            is_stock_wo: false,
            site_name: line.site_name || null,
          });
        } catch (err) {
          const label = line.product_name || line.sku_code || 'product';
          const api_msg = err?.response?.data?.ERROR_DESCRIPTION
            || err?.response?.data?.message
            || err?.message
            || 'Work order create failed';
          console.error('useNewOrderViewModel | createWorkOrder failed', label, api_msg, err);
          wo_errors.push({ kind: 'create', label, message: api_msg });
        }
      }

      // Persist each Factory Pulse WO on the PO for later batch lookup.
      if (order_id && work_orders.length > 0) {
        try {
          await attachFactoryWorkOrders(order_id, work_orders);
        } catch (err) {
          const status = err?.response?.status;
          const api_msg = err?.response?.data?.ERROR_DESCRIPTION
            || err?.response?.data?.message
            || err?.message
            || 'Failed to save work orders on order';
          const hint = status === 404
            ? 'Attach API not found — restart the Partner Portal backend.'
            : api_msg;
          console.error('useNewOrderViewModel | attachFactoryWorkOrders failed', status, hint, err);
          wo_errors.push({ kind: 'attach', label: 'attach', message: hint });
        }
      }

      return {
        order,
        order_id,
        po_ref,
        work_orders,
        wo_errors,
      };
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['sp', 'orders'] });
      qc.invalidateQueries({ queryKey: ['sp', 'partners', 'detail', partner_id] });
      qc.invalidateQueries({ queryKey: ['sp', 'ledger', 'balance', partner_id] });
      qc.invalidateQueries({ queryKey: ['sp', 'partners', 'credit-summary', partner_id] });
      const order_id = result?.order_id || null;
      const po_ref = result?.po_ref || (order_id ? `PO-${String(order_id).slice(-8).toUpperCase()}` : 'order');
      const short_po = String(po_ref).length > 28
        ? `${String(po_ref).slice(0, 12)}…${String(po_ref).slice(-8)}`
        : String(po_ref);
      const wo_count = result?.work_orders?.length || 0;
      const wo_fail = result?.wo_errors?.length || 0;
      const wo_units = (result?.work_orders || []).reduce(
        (sum, w) => sum + (Number(w.quantity_ordered) || Number(w.quantity) || 0),
        0,
      );
      const fail_detail = (result?.wo_errors || [])
        .map((e) => (typeof e === 'string' ? e : e?.message))
        .filter(Boolean)
        .slice(0, 2)
        .join(' · ');

      let title = 'Order sent to factory';
      let message = `${short_po} created.`;
      let variant = 'success';

      if (wo_count > 0 && wo_fail === 0) {
        title = 'Sent to factory';
        message = `${short_po} · ${wo_count} work order${wo_count === 1 ? '' : 's'} (${wo_units} unit${wo_units === 1 ? '' : 's'}).`;
      } else if (wo_count > 0 && wo_fail > 0) {
        const attach_fail = (result?.wo_errors || []).some(
          (e) => e === 'attach' || e?.kind === 'attach',
        );
        title = attach_fail
          ? 'Order created — WO not saved on PO'
          : 'Order created — partial WO failure';
        message = fail_detail
          || `${short_po} · ${wo_count} work order${wo_count === 1 ? '' : 's'} ok, ${wo_fail} failed.`;
        variant = 'error';
      } else if (wo_fail > 0) {
        title = 'Order created — work order failed';
        message = fail_detail || `${short_po} created, but work order creation failed.`;
        variant = 'error';
      }

      navigate('/orders', {
        replace: true,
        state: {
          created_order_id: order_id,
          toast: { title, message, variant },
        },
      });
    },
    onError: (err) => {
      flash_error(
        err.response?.data?.ERROR_DESCRIPTION || err.message || 'Failed to create order.',
        'Order failed',
      );
    },
  });

  function submit() {
    setShowValidation(true);
    setFormError(null);
    if (!partner_id) {
      flash_error('Select a partner.');
      return;
    }
    if (missing_required_site) {
      flash_error(
        `This ${partner_type.toLowerCase()} needs at least one ${site_label.toLowerCase()} before you can place an order.`,
        `${site_label} required`,
      );
      return;
    }
    if (is_retailer) {
      if (site_options.length > 0 && enabled_shop_ids.length === 0) {
        flash_error('Include at least one shop in this order.');
        return;
      }
    } else if (site_required && !selected_site) {
      flash_error(`Select a ${site_label.toLowerCase()}.`);
      return;
    }
    if (order_lines.length === 0) {
      flash_error('Add at least one product line to the order.');
      return;
    }
    if (is_retailer && site_options.length > 0 && order_lines.some((l) => !l.site_id)) {
      flash_error('Every product line must be assigned to a shop.');
      return;
    }

    const pay_type_raw = String(payment_type || 'FULL').trim().toUpperCase();
    const pay_type = ['FULL', 'CREDIT', 'PARTIAL'].includes(pay_type_raw) ? pay_type_raw : 'FULL';
    const partner_terms = partner_detail?.payment_terms
      || partner_detail?.contractual_terms?.payment_terms
      || null;

    const credit_meta = resolvePartnerCredit(partner_detail);
    const kyc_meta = resolvePartnerKyc(partner_detail);
    const credit_limit = credit_meta.approved ? credit_meta.limit : 0;
    const ledger_used = Number(partner_balance?.balance_due_pkr ?? partner_balance?.balance_pkr);
    const manual_used = Math.max(0, Number(partner_detail?.credit_manual_used_pkr) || 0);
    const credit_used = Number.isFinite(ledger_used)
      ? Math.max(0, ledger_used) + manual_used
      : manual_used;
    const credit_available = credit_meta.approved
      ? Math.max(0, credit_limit - credit_used)
      : 0;

    let advance_to_send = undefined;
    let credit_applied = 0;

    // CREDIT / PARTIAL need approved KYC + approved credit. FULL skips both.
    if (partner_type !== 'INSTALLER' && (pay_type === 'CREDIT' || pay_type === 'PARTIAL')) {
      if (!kyc_meta.approved) {
        flash_error(
          kyc_meta.status === 'PENDING'
            ? 'Partner KYC is not approved yet. Switch to full payment, or wait for an admin to approve KYC.'
            : 'Partner KYC is required for credit orders. Switch to full payment, or complete and approve KYC first.',
          'KYC not approved',
        );
        return;
      }
      if (!credit_meta.approved) {
        flash_error(
          credit_meta.status === 'PENDING'
            ? 'Partner credit is not approved yet. Switch to full payment, or wait for an admin to approve credit.'
            : 'Partner has no approved credit. Switch to full payment, or request/approve a credit limit first.',
          'Credit not approved',
        );
        return;
      }

      if (pay_type === 'CREDIT') {
        credit_applied = grand_total;
        if (grand_total > credit_available) {
          const over_by = Math.round((grand_total - credit_available) * 100) / 100;
          flash_error(
            `Order total PKR ${grand_total.toLocaleString('en-PK')} exceeds available credit PKR ${credit_available.toLocaleString('en-PK')} by PKR ${over_by.toLocaleString('en-PK')}. Decrease quantity, use Partial with advance, or update the credit limit.`,
            'Amount exceeds available credit',
          );
          return;
        }
      } else {
        const min_advance = Math.max(0, Math.round((grand_total - credit_available) * 100) / 100);
        const advance_raw = Number(advance_payment_pkr);
        if (!Number.isFinite(advance_raw) || advance_raw < 0) {
          flash_error(
            'Enter how much to pay now (advance payment) for partial payment.',
            'Advance payment required',
          );
          return;
        }
        const advance = Math.round(Math.min(grand_total, Math.max(0, advance_raw)) * 100) / 100;
        if (advance < min_advance) {
          flash_error(
            `Available credit is PKR ${credit_available.toLocaleString('en-PK')}. Pay at least PKR ${min_advance.toLocaleString('en-PK')} as advance.`,
            'Advance payment too low',
          );
          return;
        }
        credit_applied = Math.round(Math.max(0, grand_total - advance) * 100) / 100;
        if (credit_applied <= 0) {
          flash_error(
            'Partial payment must leave a credit remainder. Use Full payment if paying the entire order now.',
            'Use full payment',
          );
          return;
        }
        if (credit_applied > credit_available) {
          flash_error(
            `Credit portion PKR ${credit_applied.toLocaleString('en-PK')} exceeds available credit PKR ${credit_available.toLocaleString('en-PK')}.`,
            'Amount exceeds available credit',
          );
          return;
        }
        advance_to_send = advance;
      }
    }

    const missing_product_id = order_lines.filter(
      (l) => Number(l.manufacture_qty) > 0 && !l.product_id,
    );
    if (missing_product_id.length > 0) {
      flash_error(
        `Missing catalogue product id for: ${missing_product_id.map((l) => l.product_name).join(', ')}. Re-select those products from the catalogue.`,
        'Work order blocked',
      );
      return;
    }

    create_mut.mutate({
      partner_type,
      partner_id,
      order_type: 'STANDARD',
      currency: 'PKR',
      payment_type: pay_type,
      payment_terms: (pay_type === 'CREDIT' || pay_type === 'PARTIAL') ? partner_terms : null,
      ...(pay_type === 'PARTIAL' ? { advance_payment_pkr: advance_to_send } : {}),
      // No free-text notes on create — line items + state carry the order.
      notes: null,
      lines: order_lines.map((line) => ({
        variant_key: line.variant_key,
        product_name: line.product_name
          + (line.site_name ? ` · ${line.site_name}` : ''),
        sku_code: line.sku_code,
        quantity: Number(line.quantity),
        uom: 'PCS',
        unit_price_pkr: Number(line.unit_price_pkr) || 0,
        discount_pct: Number(line.discount_pct) || 0,
        tax_pct: 0,
      })),
      // Internal only — stripped before createPO; used by mutationFn for Factory Pulse WOs.
      _wo_lines: order_lines
        .filter((l) => Number(l.manufacture_qty) > 0)
        .map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          sku_code: l.sku_code,
          quantity: Number(l.quantity),
          ship_now: 0,
          manufacture_qty: Number(l.manufacture_qty) || Number(l.quantity),
          site_name: l.site_name || '',
        })),
    });
  }

  return {
    partner_id,
    partner_option,
    partner_type,
    partner_detail,
    partner_balance,
    partner_locked,
    from_partner,
    unlock_partner,
    is_retailer,
    is_installer,
    payment_type,
    setPaymentType,
    advance_payment_pkr,
    setAdvancePaymentPkr,
    payment_breakdown: (() => {
      const credit_meta = resolvePartnerCredit(partner_detail);
      const credit_limit = credit_meta.approved ? credit_meta.limit : 0;
      const ledger_used = Number(partner_balance?.balance_due_pkr ?? partner_balance?.balance_pkr);
      const manual_used = Math.max(0, Number(partner_detail?.credit_manual_used_pkr) || 0);
      const credit_used = Number.isFinite(ledger_used)
        ? Math.max(0, ledger_used) + manual_used
        : manual_used;
      const credit_available = credit_meta.approved
        ? Math.max(0, credit_limit - credit_used)
        : 0;
      const pay = String(payment_type || 'FULL').toUpperCase();
      const min_advance = Math.max(0, Math.round((grand_total - credit_available) * 100) / 100);
      const advance_raw = Number(advance_payment_pkr);
      const advance = Number.isFinite(advance_raw) && advance_raw >= 0
        ? Math.round(Math.min(grand_total, advance_raw) * 100) / 100
        : (pay === 'PARTIAL' ? min_advance : 0);
      const on_credit = pay === 'CREDIT'
        ? grand_total
        : (pay === 'PARTIAL' ? Math.max(0, Math.round((grand_total - advance) * 100) / 100) : 0);
      const kyc_meta = resolvePartnerKyc(partner_detail);
      return {
        credit_approved: credit_meta.approved,
        kyc_approved: kyc_meta.approved,
        kyc_status: kyc_meta.status,
        credit_available,
        min_advance,
        advance,
        on_credit,
        order_total: grand_total,
      };
    })(),
    select_partner,
    site_options,
    site_required,
    site_mandatory,
    missing_required_site,
    add_site_href,
    add_site_label,
    site_label,
    site_kind,
    site_id,
    setSiteId,
    selected_site,
    enabled_shop_ids,
    enabled_shops,
    toggle_shop_enabled,
    catalog_products,
    products_loading,
    price_for_product,
    draft_product_key,
    select_draft_product,
    draft_product,
    draft_unit_price,
    draft_quantity,
    setDraftQuantity,
    bump_draft_quantity,
    ship_now,
    manufacture_qty,
    draft_work_order,
    add_order_line,
    add_shop_order_line,
    order_lines,
    remove_order_line,
    discount_pct,
    setDiscountPct,
    line_subtotal,
    discount_amount,
    grand_total,
    work_order_stubs,
    form_error,
    toast,
    clear_toast,
    show_validation,
    submit,
    is_busy: create_mut.isPending,
    cancel: () => {
      if (from_partner && partner_id) {
        navigate(`/partners/${partner_id}?tab=orders`);
        return;
      }
      navigate('/orders');
    },
  };
}
