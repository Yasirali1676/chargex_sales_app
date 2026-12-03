import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useNewOrderViewModel } from '../../viewmodels/useNewOrderViewModel';
import { PartnerSelect } from '../components/EntitySearchSelect';
import Icon from '../components/Icon';
import DarkSelect from '../components/DarkSelect';
import RetailerShopOrderSection from '../components/RetailerShopOrderSection';
import SuccessToast from '../components/SuccessToast';
import {
  FormError,
  FormField,
  FormInput,
} from '../components/forms';
import { formatPkrAmount } from '../../lib/formValidation';
import {
  partner_type_badge_class,
  partner_type_label,
} from '../../lib/entitySearchOptions';
import { creditStatusTone, resolvePartnerCredit } from '../../lib/partnerCredit';
import { kycStatusTone, resolvePartnerKyc } from '../../lib/partnerKyc';
import { formatPaymentTermsLabel } from '../../lib/paymentTermsOptions';

function format_pkr_label(value) {
  const formatted = formatPkrAmount(value);
  return formatted == null ? '—' : `PKR ${formatted}`;
}

function PartnerOrderSummary({ vm }) {
  const partner = vm.partner_detail;
  if (!vm.partner_id) return null;
  if (!partner) {
    return (
      <section className="rounded-xl border border-default bg-surface-850 p-4 sm:p-5">
        <div className="h-16 skeleton rounded-lg" />
      </section>
    );
  }

  const name = partner.company_name || partner.full_name || vm.partner_option?.meta?.display_name || 'Partner';
  const type = String(vm.partner_type || partner.customer_type || 'RETAILER').toUpperCase();
  const typeLabel = partner_type_label(type);
  const isActive = partner.is_active !== false;
  const phone = partner.phone || partner.phone_number || null;
  const city = partner.city || null;
  const email = partner.email || null;
  const isInstaller = type === 'INSTALLER';

  const creditMeta = resolvePartnerCredit(partner);
  const kycMeta = resolvePartnerKyc(partner);
  const creditLimit = creditMeta.approved ? creditMeta.limit : 0;
  const balance = vm.partner_balance;
  const ledgerUsed = Number(balance?.balance_due_pkr ?? balance?.balance_pkr);
  const manualUsed = Math.max(0, Number(partner.credit_manual_used_pkr) || 0);
  const creditUsed = Number.isFinite(ledgerUsed)
    ? Math.max(0, ledgerUsed) + manualUsed
    : (manualUsed > 0 ? manualUsed : null);
  const creditAvailable = !creditMeta.approved
    ? null
    : (creditUsed == null ? null : Math.max(0, creditLimit - creditUsed));
  const settlementLabel = formatPaymentTermsLabel(
    partner.payment_terms || partner.contractual_terms?.payment_terms,
  );

  const initials = String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'P';

  return (
    <section className="rounded-xl border border-default bg-surface-850 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-surface-900 border border-default flex items-center justify-center text-sm font-bold text-content shrink-0">
            {initials}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-content truncate">{name}</h2>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${partner_type_badge_class(type)}`}>
                {typeLabel}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                isActive
                  ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40'
                  : 'text-slate-300 bg-slate-500/15 border-slate-500/40'
              }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-content-muted">
              {phone ? <span>{phone}</span> : null}
              {email ? <span className="truncate max-w-[14rem]">{email}</span> : null}
              {city ? <span>{city}</span> : null}
            </div>
          </div>
        </div>
        <Link
          to={`/partners/${vm.partner_id}`}
          className="self-start inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-content-muted border border-default bg-surface-900/50 hover:border-brand-500/40 transition"
        >
          View profile
          <Icon name="arrowRight" className="w-3 h-3" />
        </Link>
      </div>

      {!isInstaller ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${kycStatusTone(kycMeta.status)}`}>
              {kycMeta.label}
            </span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${creditStatusTone(creditMeta.status)}`}>
              {creditMeta.label}
            </span>
            {creditMeta.status === 'PENDING' && creditMeta.requested > 0 ? (
              <span className="text-[11px] text-content-muted">
                Requested {format_pkr_label(creditMeta.requested)}
              </span>
            ) : null}
          </div>
          {!kycMeta.approved ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              KYC not approved yet. Full payment orders are allowed; Credit and Partial stay blocked until an admin approves KYC.
            </div>
          ) : null}
          {!creditMeta.approved ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              Credit not approved yet. Full payment orders are allowed; Credit and Partial stay blocked until an admin approves credit on the partner profile.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-default bg-surface-900/40 px-3 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-content-subtle">Credit limit</div>
                <div className="text-sm font-bold text-content mt-0.5">{format_pkr_label(creditLimit)}</div>
              </div>
              <div className="rounded-lg border border-default bg-surface-900/40 px-3 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-content-subtle">Credit used</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">
                  {creditUsed == null ? '—' : format_pkr_label(creditUsed)}
                </div>
              </div>
              <div className="rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 col-span-2 sm:col-span-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-content-subtle">Available</div>
                <div className="text-sm font-bold text-emerald-300 mt-0.5">
                  {creditAvailable == null ? '—' : format_pkr_label(creditAvailable)}
                </div>
              </div>
            </div>
          )}
          {settlementLabel && settlementLabel !== '—' ? (
            <p className="text-[11px] text-content-muted">
              Settlement terms: <span className="text-content">{settlementLabel}</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const TAB_IDLE =
  'px-3 py-1.5 rounded-lg text-xs font-semibold border border-default bg-surface-850 text-content-muted hover:border-brand-500/40 transition';
const TAB_ACTIVE =
  'px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-500/50 bg-red-600/15 text-content shadow-sm';
const CTRL_H = 'h-11';
const QTY_BTN =
  `${CTRL_H} w-9 sm:w-10 shrink-0 inline-flex items-center justify-center rounded-lg text-sm font-bold border border-default bg-surface-850 text-content hover:border-brand-500/40 transition disabled:opacity-40`;
const QTY_INPUT =
  `${CTRL_H} w-12 sm:w-14 shrink-0 bg-surface-850 border border-default rounded-lg px-1.5 text-center text-sm text-content font-mono focus:outline-none focus:border-red-500/55 disabled:opacity-40`;
const DISCOUNT_INPUT =
  `${CTRL_H} w-full bg-surface-850 border border-default rounded-lg px-2 text-center text-sm text-content font-mono focus:outline-none focus:border-red-500/55 disabled:opacity-40`;
const PRICE_READONLY =
  `${CTRL_H} w-full bg-surface-900/60 border border-default/80 border-dashed rounded-lg px-3 text-sm text-content font-mono cursor-default flex items-center`;

function SectionCard({ title, action, children }) {
  return (
    <section className="rounded-xl border border-default bg-surface-850 p-4 sm:p-5 space-y-4">
      {(title || action) ? (
        <div className="flex items-center justify-between gap-3">
          {title ? <h2 className="text-sm font-bold text-content tracking-tight">{title}</h2> : <span />}
          {action || null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function ProductQtyRow({ vm }) {
  const product_options = useMemo(
    () => (vm.catalog_products || []).map((p) => ({ value: p.key, label: p.name })),
    [vm.catalog_products],
  );
  const disabled = vm.products_loading || product_options.length === 0;
  const draft_ready = Boolean(vm.draft_product_key);

  return (
    <div className="flex flex-wrap items-end gap-2 sm:gap-3">
      <FormField label="Product" className="w-full min-w-0 basis-full sm:basis-0 sm:flex-[1.4] sm:min-w-[12rem]">
        <DarkSelect
          value={vm.draft_product_key || ''}
          onChange={(next) => vm.select_draft_product(next)}
          options={product_options}
          placeholder={vm.products_loading ? 'Loading products…' : 'Select product…'}
          isDisabled={disabled}
          isClearable
          isLoading={vm.products_loading}
          className="w-full"
        />
      </FormField>

      <FormField label="Qty" className="shrink-0">
        <div className={`flex items-center gap-1 ${CTRL_H}`}>
          <button
            type="button"
            onClick={() => vm.bump_draft_quantity(-1)}
            className={QTY_BTN}
            aria-label="Decrease quantity"
            disabled={!draft_ready || vm.draft_quantity <= 1}
          >
            −
          </button>
          <input
            type="number"
            min={1}
            value={vm.draft_quantity}
            onChange={(e) => vm.setDraftQuantity(Math.max(1, Number(e.target.value) || 1))}
            className={QTY_INPUT}
            disabled={!draft_ready}
            aria-label="Quantity"
          />
          <button
            type="button"
            onClick={() => vm.bump_draft_quantity(1)}
            className={QTY_BTN}
            aria-label="Increase quantity"
            disabled={!draft_ready}
          >
            +
          </button>
        </div>
      </FormField>

      <FormField label="Discount %" className="w-full min-w-[5.5rem] basis-full sm:basis-0 sm:flex-1">
        <input
          type="number"
          min={0}
          max={100}
          inputMode="numeric"
          value={vm.discount_pct === '' || vm.discount_pct == null ? '' : vm.discount_pct}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              vm.setDiscountPct('');
              return;
            }
            const n = Number(raw);
            if (!Number.isFinite(n)) return;
            vm.setDiscountPct(Math.max(0, Math.min(100, n)));
          }}
          onBlur={() => {
            if (vm.discount_pct === '' || vm.discount_pct == null || !Number.isFinite(Number(vm.discount_pct))) {
              vm.setDiscountPct(0);
            }
          }}
          className={`${DISCOUNT_INPUT} [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
          disabled={!draft_ready}
          aria-label="Discount percent for this product"
        />
      </FormField>
    </div>
  );
}

export default function NewOrderPage() {
  const vm = useNewOrderViewModel();
  const type_label = vm.partner_id
    ? String(vm.partner_type || 'partner').replace(/_/g, ' ').toLowerCase()
    : 'partner';
  const back_label = vm.from_partner ? 'Back to partner' : 'Back to orders';
  const partner_name = vm.partner_detail?.company_name
    || vm.partner_detail?.full_name
    || vm.partner_option?.meta?.display_name
    || null;

  return (
    <div className="flex flex-col min-h-full bg-surface-900">
      {vm.toast?.message ? (
        <SuccessToast
          title={vm.toast.title}
          message={vm.toast.message}
          variant={vm.toast.variant || 'success'}
          onClose={vm.clear_toast}
        />
      ) : null}
      <header className="w-full flex flex-col gap-2 px-8 py-3.5 border-b border-default bg-surface-900/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center flex-wrap gap-2 text-xs">
          {vm.from_partner && vm.partner_id ? (
            <>
              <Link to={`/partners/${vm.partner_id}?tab=orders`} className="text-content-muted hover:text-content transition">
                {partner_name || 'Partner'}
              </Link>
              <span className="text-content-subtle">/</span>
              <span className="text-content-muted">New order</span>
            </>
          ) : (
            <>
              <Link to="/orders" className="text-content-muted hover:text-content transition">Orders</Link>
              <span className="text-content-subtle">/</span>
              <span className="text-content-muted">{type_label}</span>
            </>
          )}
        </div>
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-content">
              New order
              {partner_name ? (
                <span className="text-content-muted font-semibold"> · {partner_name}</span>
              ) : null}
            </h1>
            <p className="text-xs text-content-muted mt-1 max-w-2xl">
              {vm.partner_id
                ? (vm.is_retailer
                  ? 'Choose shops, set quantities, and send work orders to Factory Pulse. Serials attach later as batteries complete.'
                  : `Choose ${vm.site_label.toLowerCase()}, set quantities, and send work orders to Factory Pulse. Serials attach later as batteries complete.`)
                : (vm.is_retailer
                  ? 'Pick the retailer, choose shops, set quantities, then send to Factory Pulse.'
                  : `Pick partner and ${vm.site_label.toLowerCase()}, set quantities, then send to Factory Pulse.`)}
            </p>
          </div>
          <button
            type="button"
            onClick={vm.cancel}
            className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-content-muted border border-default bg-surface-850 hover:border-brand-500/40"
          >
            <Icon name="chevronLeft" className="w-3.5 h-3.5" />
            {back_label}
          </button>
        </div>
      </header>

      <div className="px-8 py-6 space-y-5 w-full max-w-none">
        <FormError message={vm.form_error} />

        <PartnerOrderSummary vm={vm} />

        <SectionCard
          title="Partner *"
          action={vm.partner_locked ? (
            <button
              type="button"
              onClick={vm.unlock_partner}
              className="text-[11px] font-semibold text-content-muted hover:text-content transition"
            >
              Change partner
            </button>
          ) : null}
        >
          <PartnerSelect
            value={vm.partner_id || null}
            selectedOption={vm.partner_option}
            placeholder="Search by name, email, or number…"
            onChange={(id, opt) => vm.select_partner(id, opt)}
            isDisabled={vm.partner_locked}
            isClearable={!vm.partner_locked}
          />
          {vm.partner_locked ? (
            <p className="text-[11px] text-content-subtle">
              Attached from partner profile. Use Change partner to pick someone else.
            </p>
          ) : null}
          {vm.show_validation && !vm.partner_id ? (
            <p className="text-[11px] text-red-400">Select a partner to continue.</p>
          ) : null}

          {!vm.is_retailer && vm.partner_id && vm.site_options.length > 0 ? (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {vm.site_label} *
              </p>
              <p className="text-[11px] text-slate-500">
                Order lines will be assigned to the selected {vm.site_label.toLowerCase()}.
              </p>
              <div className="flex flex-wrap gap-2">
                {vm.site_options.map((site) => (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => vm.setSiteId(site.id)}
                    className={vm.site_id === site.id ? TAB_ACTIVE : TAB_IDLE}
                  >
                    {site.name}
                    {site.city ? ` — ${site.city}` : ''}
                    {site.is_primary ? ' (primary)' : ''}
                  </button>
                ))}
              </div>
              {vm.show_validation && vm.site_required && !vm.site_id ? (
                <p className="text-[11px] text-red-400">Select a {vm.site_label.toLowerCase()}.</p>
              ) : null}
            </div>
          ) : null}

          {!vm.is_retailer && vm.missing_required_site ? (
            <div className="rounded-lg border border-amber-700/40 bg-amber-950/20 px-3 py-3 text-xs text-amber-100 space-y-2.5 mt-2">
              <p className="font-semibold text-amber-200">
                {vm.site_label} required
              </p>
              <p className="text-amber-100/85 leading-relaxed">
                This {type_label} needs at least one {vm.site_label.toLowerCase()} before you can place an order.
              </p>
              {vm.add_site_href ? (
                <Link
                  to={vm.add_site_href}
                  className="btn-primary text-xs min-h-[30px] h-[30px] px-2.5 inline-flex items-center gap-1.5"
                >
                  <Icon name="plus" className="w-3.5 h-3.5" />
                  {vm.add_site_label}
                </Link>
              ) : null}
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title={vm.is_retailer ? 'Shops & products' : 'Products'}>
          {vm.is_retailer ? (
            <RetailerShopOrderSection vm={vm} />
          ) : !vm.partner_id ? (
            <p className="text-xs text-slate-500">Select a partner first.</p>
          ) : vm.missing_required_site ? (
            <p className="text-xs text-slate-500">
              Add a {vm.site_label.toLowerCase()} for this partner first, then return to build the order.
            </p>
          ) : (
            <>
              <ProductQtyRow vm={vm} />

              {vm.draft_product ? (
                <div className="rounded-lg border border-default bg-surface-900/40 p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-content">{vm.draft_product.name}</div>
                      <div className="text-[11px] font-mono text-content-muted mt-0.5">
                        {vm.draft_product.product_code || vm.draft_product.variant_key || '—'}
                        {' · '}
                        {vm.draft_unit_price > 0
                          ? `PKR ${formatPkrAmount(vm.draft_unit_price)} / unit`
                          : 'Catalogue price not set'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={vm.add_order_line}
                      className="btn-primary text-xs min-h-[36px] px-4 inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Icon name="plus" className="w-3.5 h-3.5" />
                      Add to order
                    </button>
                  </div>

                  {vm.draft_unit_price > 0 ? (
                    <FormField label="Unit price (PKR)" helperText="From inventory / catalogue">
                      <div className={PRICE_READONLY} aria-readonly="true">
                        {formatPkrAmount(vm.draft_unit_price)}
                      </div>
                    </FormField>
                  ) : null}

                  <div className="rounded-lg border border-sky-700/35 bg-sky-950/25 px-3 py-2.5 text-xs text-sky-100 space-y-1">
                    <p className="font-semibold text-sky-200">
                      Work order · {vm.manufacture_qty} unit{vm.manufacture_qty === 1 ? '' : 's'}
                    </p>
                    <p className="text-sky-100/80 leading-relaxed">
                      Full quantity becomes a Factory Pulse work order. Serials are assigned later as each battery is completed.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  {vm.products_loading
                    ? 'Loading products…'
                    : 'Choose a product to set quantity for the work order.'}
                </p>
              )}

              {vm.order_lines.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-default">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-content-subtle">Order lines</p>
                  <div className="hidden sm:grid sm:grid-cols-[minmax(0,1.6fr)_4.5rem_5rem_6.5rem_minmax(6rem,1fr)_2rem] gap-x-3 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <span>Product</span>
                    <span className="text-right">Qty</span>
                    <span className="text-right">Disc</span>
                    <span className="text-right">Total</span>
                    <span>Work order</span>
                    <span className="sr-only">Remove</span>
                  </div>
                  <div className="space-y-1.5">
                    {vm.order_lines.map((line) => (
                      <div
                        key={line.id}
                        className="rounded-lg border border-default bg-surface-900/30 px-3 py-2.5"
                      >
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.6fr)_4.5rem_5rem_6.5rem_minmax(6rem,1fr)_2rem] sm:items-center sm:gap-x-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-content truncate">{line.product_name}</div>
                            <div className="text-[11px] font-mono text-content-subtle mt-0.5">
                              {line.sku_code || line.variant_key || '—'}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:block sm:text-right">
                            <span className="text-[10px] uppercase tracking-wider text-content-subtle sm:hidden">Qty</span>
                            <span className="text-sm font-semibold tabular-nums text-content">{line.quantity}</span>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:block sm:text-right">
                            <span className="text-[10px] uppercase tracking-wider text-content-subtle sm:hidden">Disc</span>
                            <span className="text-sm tabular-nums text-content-muted">
                              {Number(line.discount_pct) > 0 ? `−${line.discount_pct}%` : '—'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:block sm:text-right">
                            <span className="text-[10px] uppercase tracking-wider text-content-subtle sm:hidden">Total</span>
                            <span className="text-sm font-mono font-semibold text-content tabular-nums">
                              PKR {formatPkrAmount(line.line_total_pkr) ?? 0}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:justify-start min-w-0">
                            <span className="text-[10px] uppercase tracking-wider text-content-subtle sm:hidden">Work order</span>
                            <span
                              className="inline-flex items-center gap-1.5 rounded-md border border-sky-600/40 bg-sky-950/40 px-2 py-1 text-[11px] font-semibold text-sky-200"
                              title={`${line.manufacture_qty || line.quantity} unit(s) work order`}
                            >
                              <span className="uppercase tracking-wide text-sky-300/90">WO</span>
                              <span className="tabular-nums">{line.manufacture_qty || line.quantity}</span>
                            </span>
                          </div>

                          <div className="flex justify-end sm:justify-center">
                            <button
                              type="button"
                              className="shrink-0 p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10"
                              aria-label={`Remove ${line.product_name}`}
                              onClick={() => vm.remove_order_line(line.id)}
                            >
                              <Icon name="x" className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Select another product above to add more lines.
                  </p>
                </div>
              ) : null}

            </>
          )}
        </SectionCard>

        {vm.work_order_stubs.length > 0 ? (
          <SectionCard
            title="Factory Pulse work orders"
            action={(
              <span className="text-[11px] text-sky-600 dark:text-sky-300/90 font-medium">
                {vm.work_order_stubs.length} work order{vm.work_order_stubs.length === 1 ? '' : 's'} on submit
              </span>
            )}
          >
            <div className="rounded-lg border border-sky-600/30 bg-sky-500/5 px-3 py-2 text-xs text-content-muted space-y-1">
              {vm.work_order_stubs.map((wo, idx) => (
                <div key={`${wo.product_code}-${idx}`}>
                  Will create: <span className="font-semibold text-content">{wo.quantity} × {wo.product_name}</span>
                  {wo.product_code ? (
                    <span className="font-mono text-content-subtle"> ({wo.product_code})</span>
                  ) : null}
                </div>
              ))}
              <p className="text-content-subtle pt-0.5 leading-relaxed">
                Order status starts as <span className="font-semibold text-content">Sent to factory</span>.
                Serials attach as each battery completes in Factory Pulse. Invoice is created later — not with this order.
              </p>
            </div>
          </SectionCard>
        ) : null}

        {!vm.is_installer ? (
          <SectionCard title="Payment">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                label="Payment type"
                helperText="Full skips credit. Credit uses the full order on partner credit. Partial = pay advance now + remainder on credit."
              >
                <DarkSelect
                  value={vm.payment_type || 'FULL'}
                  onChange={(next) => {
                    const value = next || 'FULL';
                    vm.setPaymentType(value);
                    if (value === 'PARTIAL') {
                      const min = Number(vm.payment_breakdown?.min_advance) || 0;
                      vm.setAdvancePaymentPkr(String(min));
                    } else {
                      vm.setAdvancePaymentPkr('');
                    }
                  }}
                  options={[
                    { value: 'FULL', label: 'Full payment' },
                    { value: 'CREDIT', label: 'Credit' },
                    { value: 'PARTIAL', label: 'Partial' },
                  ]}
                  isSearchable={false}
                  isClearable={false}
                />
              </FormField>
              {(vm.payment_type === 'CREDIT' || vm.payment_type === 'PARTIAL') ? (
                <FormField
                  label="Settlement terms"
                  helperText="From partner credit / onboarding — read only on this order."
                >
                  <div className={`${PRICE_READONLY} text-content-muted`}>
                    {formatPaymentTermsLabel(
                      vm.partner_detail?.payment_terms
                        || vm.partner_detail?.contractual_terms?.payment_terms,
                    )}
                  </div>
                </FormField>
              ) : null}
            </div>

            {vm.payment_type === 'PARTIAL' ? (
              <div className="mt-3 space-y-3">
                <FormField
                  label="Pay now (advance)"
                  helperText="Cash / advance paid now. Remainder is applied to partner credit."
                >
                  <FormInput
                    type="number"
                    min="0"
                    step="1"
                    value={vm.advance_payment_pkr}
                    onChange={(e) => vm.setAdvancePaymentPkr(e.target.value)}
                    placeholder="0"
                  />
                </FormField>
                <div className="rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3 text-content-muted">
                    <span>Order total</span>
                    <span className="font-mono text-content">
                      {format_pkr_label(vm.payment_breakdown?.order_total)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-content-muted">
                    <span>Available credit</span>
                    <span className="font-mono text-emerald-300">
                      {format_pkr_label(vm.payment_breakdown?.credit_available)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-content-muted">
                    <span>On credit (this order)</span>
                    <span className="font-mono text-amber-300">
                      {format_pkr_label(vm.payment_breakdown?.on_credit)}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-default flex justify-between gap-3">
                    <span className="font-semibold text-content">Advance payment required</span>
                    <span className="font-mono font-bold text-sky-300">
                      {format_pkr_label(
                        Math.max(
                          Number(vm.payment_breakdown?.min_advance) || 0,
                          Number(vm.payment_breakdown?.advance) || 0,
                        ),
                      )}
                    </span>
                  </div>
                  {(Number(vm.payment_breakdown?.min_advance) || 0) > 0 ? (
                    <p className="text-amber-100/90 pt-0.5">
                      You need to pay at least {format_pkr_label(vm.payment_breakdown.min_advance)} as
                      advance — available credit does not cover the full order.
                    </p>
                  ) : (
                    <p className="text-content-subtle pt-0.5">
                      Enter how much to pay now. The rest uses partner credit and is deducted from available credit when the order is created.
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            {vm.payment_type === 'CREDIT'
              && resolvePartnerKyc(vm.partner_detail || {}).approved
              && resolvePartnerCredit(vm.partner_detail || {}).approved ? (
              <div className="mt-3 rounded-lg border border-default bg-surface-900/40 px-3 py-2.5 text-xs text-content-muted">
                Full order {format_pkr_label(vm.grand_total)} will use partner credit and be deducted from
                available credit ({format_pkr_label(vm.payment_breakdown?.credit_available)}) when created.
              </div>
            ) : null}

            {(vm.payment_type === 'CREDIT' || vm.payment_type === 'PARTIAL')
              && !resolvePartnerKyc(vm.partner_detail || {}).approved ? (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                Credit / Partial needs approved KYC. Switch to full payment, or ask an admin to approve KYC.
              </div>
            ) : null}

            {(vm.payment_type === 'CREDIT' || vm.payment_type === 'PARTIAL')
              && resolvePartnerKyc(vm.partner_detail || {}).approved
              && !resolvePartnerCredit(vm.partner_detail || {}).approved ? (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                Credit / Partial needs approved credit. Switch to full payment, or ask an admin to approve credit on the partner profile.
              </div>
            ) : null}
          </SectionCard>
        ) : null}

        <SectionCard title="Order summary">
          <div className="space-y-2 text-sm">
            {!vm.is_retailer && vm.selected_site ? (
              <div className="text-xs text-slate-400 pb-1">
                {vm.site_label}: <span className="text-slate-200 font-medium">{vm.selected_site.name}</span>
                {vm.selected_site.city ? ` — ${vm.selected_site.city}` : ''}
              </div>
            ) : null}
            {vm.order_lines.length === 0 ? (
              <p className="text-xs text-slate-500">No product lines yet.</p>
            ) : (
              vm.order_lines.map((line) => (
                <div key={line.id} className="flex justify-between gap-3 text-slate-300">
                  <span className="truncate min-w-0">
                    {line.quantity} × {line.product_name}
                    {line.site_name ? (
                      <span className="text-slate-500"> · {line.site_name}</span>
                    ) : null}
                    <span className="text-sky-400/90"> · WO {line.manufacture_qty || line.quantity}</span>
                  </span>
                  <span className="font-mono shrink-0">PKR {formatPkrAmount(line.line_total_pkr) ?? 0}</span>
                </div>
              ))
            )}
            <div className="flex justify-between gap-3 text-slate-400">
              <span>Discount</span>
              <span className="font-mono">− PKR {formatPkrAmount(vm.discount_amount) ?? 0}</span>
            </div>
            {vm.work_order_stubs.length > 0 ? (
              <div className="rounded-lg border border-sky-600/30 bg-sky-500/5 px-3 py-2 text-xs text-content-muted space-y-1">
                {vm.work_order_stubs.map((wo, idx) => (
                  <div key={`${wo.product_code}-${idx}`}>
                    Work order on submit: {wo.quantity} × {wo.product_name}
                  </div>
                ))}
                <span className="block text-content-subtle">
                  Status after create: Sent to factory
                </span>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 pt-2 border-t border-default text-content font-bold">
              <span>Grand total</span>
              <span className="font-mono text-lg">PKR {formatPkrAmount(vm.grand_total) ?? 0}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={vm.cancel}
              className="btn-secondary min-h-[36px] h-9 px-4 py-1.5 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={vm.submit}
              disabled={vm.is_busy || vm.missing_required_site}
              className="btn-primary min-h-[36px] h-9 px-4 py-1.5 text-sm disabled:opacity-50"
              title={
                vm.missing_required_site
                  ? `Add a ${String(vm.site_label || 'site').toLowerCase()} before sending`
                  : undefined
              }
            >
              {vm.is_busy ? 'Sending…' : 'Send to factory'}
            </button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
