/**
 * Distributor onboarding sections — Business Profile + Warehouses.
 * Rendered inside RetailerOneIdRegistrationForm when partner type is DISTRIBUTOR.
 */
import React from 'react';
import Icon from './Icon';
import DarkSelect from './DarkSelect';
import LocationPinMap from './LocationPinMap';
import ShopPictureUploader from './ShopPictureUploader';
import { FormField, FormInput, FormSection } from './forms';
import {
  COVERAGE_SCOPE_OPTIONS,
  DELIVERY_FLEET_OPTIONS,
  PK_PROVINCE_OPTIONS,
  STORAGE_CAPACITY_UNITS,
} from '../../lib/distributorRegistration';
import { getCitiesForProvince } from '../../lib/pakistanCitiesByProvince';

const TAX_REG_NOT_REGISTERED = 'NOT_REGISTERED';
const TAX_REG_NTN = 'NTN';
const TAX_REG_FTN = 'FTN';

const TAX_REGISTRATION_OPTIONS = [
  { value: TAX_REG_NTN, label: 'NTN – National Tax Number' },
  { value: TAX_REG_FTN, label: 'FTN – Free Tax Number' },
  { value: TAX_REG_NOT_REGISTERED, label: 'Not Registered' },
];

function WizardProgress({ step, totalSteps = 4, stepLabels = [] }) {
  const steps = Math.max(1, Number(totalSteps) || 4);
  const labels = Array.isArray(stepLabels) && stepLabels.length > 0
    ? stepLabels.slice(0, steps)
    : Array.from({ length: steps }, (_, i) => `Step ${i + 1}`);
  const currentLabel = labels[Math.max(0, Math.min(steps, step) - 1)] || `Step ${step}`;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-white truncate min-w-0">{currentLabel}</p>
        <div className="flex gap-1.5 shrink-0" aria-hidden="true">
          {Array.from({ length: steps }, (_, i) => i + 1).map((n) => (
            <span
              key={n}
              className={`h-1.5 w-8 rounded-full ${step >= n ? 'bg-brand-500' : 'bg-surface-600'}`}
            />
          ))}
        </div>
      </div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Registration steps">
        {labels.map((label, index) => {
          const n = index + 1;
          const active = n === step;
          const done = n < step;
          return (
            <li
              key={`${n}-${label}`}
              className={`text-[10px] sm:text-[11px] px-2 py-1 rounded-md border leading-tight ${
                active
                  ? 'border-brand-500/50 bg-brand-500/15 text-brand-200'
                  : (done
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200/90'
                    : 'border-slate-600/40 bg-surface-900/40 text-slate-500')
              }`}
            >
              <span className="font-semibold tabular-nums">{n}.</span>{' '}{label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function DistributorBusinessProfileStep({
  form,
  onInput,
  handleBlur,
  handleSelectBlur,
  showFieldError,
  clearFieldError,
  businessTypeOptions,
  paymentTermsOptions,
  taxRegistrationType,
  onTaxRegistrationTypeChange,
  wizardTotalSteps,
  wizardStepLabels,
  onBack,
  onContinue,
  lookupHasOneId,
  lookupHasRetailerRole,
}) {
  return (
    <>
      <FormSection className="register-form-section">
        <WizardProgress step={2} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
        <h3 className="register-form-section-title">Distribution business</h3>
        <p className="text-xs text-slate-400 mb-3 normal-case">
          Distributors carry stock and credit, so documentation here is mandatory, not optional.
        </p>
        {lookupHasOneId && lookupHasRetailerRole && (
          <div
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200 text-xs leading-relaxed mb-3"
            role="status"
          >
            This OneID already holds a retailer role in ChargeEx. Adding a distributor role is allowed —
            it is created as a separate, independent role record and will be routed for admin approval.
          </div>
        )}
        <div className="register-form-grid">
          <FormInput
            label="Business name"
            required
            name="company_name"
            value={form.company_name}
            onChange={onInput}
            onBlur={handleBlur}
            error={showFieldError('company_name')}
            placeholder="e.g. Ahmed Traders"
          />
          <FormField
            label="Business type"
            required
            error={showFieldError('business_type')}
          >
            <DarkSelect
              name="business_type"
              value={form.business_type}
              onChange={onInput}
              onBlur={handleSelectBlur('business_type')}
              options={businessTypeOptions.map((o) => ({ value: o.key, label: o.label }))}
              placeholder="Select business type"
              isSearchable={false}
              hasError={Boolean(showFieldError('business_type'))}
            />
          </FormField>

          <FormField
            label="Tax registration type"
            optional
            helperText="Choose NTN, FTN, or Not Registered if the business has no FBR registration."
            error={showFieldError('tax_registration_type')}
          >
            <DarkSelect
              name="tax_registration_type"
              value={taxRegistrationType}
              onChange={(e) => {
                onTaxRegistrationTypeChange(e?.target?.value ?? e);
                clearFieldError('tax_registration_type');
                clearFieldError('ntn_number');
                clearFieldError('ftn_number');
              }}
              onBlur={handleSelectBlur('tax_registration_type')}
              options={TAX_REGISTRATION_OPTIONS}
              placeholder="Select tax registration type"
              isSearchable={false}
              hasError={Boolean(showFieldError('tax_registration_type'))}
            />
          </FormField>

          {taxRegistrationType === TAX_REG_NTN && (
            <FormInput
              label="NTN number"
              required
              helperText="For individuals, companies, and associations of persons registered with FBR."
              name="ntn_number"
              value={form.ntn_number}
              onChange={onInput}
              onBlur={handleBlur}
              error={showFieldError('ntn_number')}
              placeholder="e.g. 1234567-8"
            />
          )}

          {taxRegistrationType === TAX_REG_FTN && (
            <FormInput
              label="FTN number"
              required
              helperText="For eligible government departments, ministries, and other government entities."
              name="ftn_number"
              value={form.ftn_number}
              onChange={onInput}
              onBlur={handleBlur}
              error={showFieldError('ftn_number')}
              placeholder="Enter FTN number"
            />
          )}

          <FormInput
            label="Years in distribution business"
            optional
            name="years_in_distribution"
            value={form.years_in_distribution}
            onChange={onInput}
            onBlur={handleBlur}
            placeholder="e.g. 6 years"
            className="mt-1"
          />
        </div>
      </FormSection>

      <FormSection className="register-form-section">
        <div className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-4">
          <div className="space-y-1">
            <h4 className="text-sm font-medium text-white">Credit and settlement</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              How much credit they can use, and when they must pay ChargeX for stock.
            </p>
          </div>
          <div className="register-form-grid">
            <FormInput
              label="Requested credit limit (PKR)"
              name="credit_limit_pkr"
              type="number"
              min="0"
              value={form.credit_limit_pkr}
              onChange={onInput}
              onBlur={handleBlur}
              error={showFieldError('credit_limit_pkr')}
              placeholder="e.g. 2,000,000"
              optional
              helperText="Requested maximum outstanding balance. Not usable until an admin approves credit on the partner profile."
            />
            <FormField
              label="How they pay for stock"
              optional
              helperText="Settlement terms used when this partner orders on credit (partial payment)."
            >
              <DarkSelect
                name="payment_terms"
                value={form.payment_terms}
                onChange={onInput}
                options={paymentTermsOptions}
                placeholder="Choose when they settle invoices…"
                isSearchable={false}
                isClearable
                className="mt-0.5"
              />
            </FormField>
          </div>
        </div>
      </FormSection>

      <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
        <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={onBack}>
          Back
        </button>
        <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={onContinue}>
          Continue to coverage areas
        </button>
      </div>
    </>
  );
}

function CoverageInfoHint({ text }) {
  if (!text) return null;
  return (
    <div className="relative group shrink-0 self-center">
      <button
        type="button"
        className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label="Section help"
      >
        <Icon name="info" className="w-3.5 h-3.5" />
      </button>
      <div
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-30 mt-2 w-72 max-w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-surface-600/60 bg-surface-900 px-3 py-2.5 text-left opacity-0 invisible translate-y-1 shadow-xl transition-all group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0"
      >
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

export function DistributorCoverageAreasStep({
  coverageAreas,
  onCoverageChange,
  onAddCoverage,
  onRemoveCoverage,
  showFieldError,
  clearFieldError,
  countryOptions = [],
  countriesLoading = false,
  filterCountryOption,
  wizardTotalSteps,
  wizardStepLabels,
  onBack,
  onContinue,
}) {
  const coverageHelp =
    'One distributor can cover several cities, and within each city either the whole city or a named set of areas. Opening coverage in a new city later uses Add coverage area on this record, not a new onboarding.';

  return (
    <FormSection className="register-form-section" data-distributor-coverage-editor>
      <WizardProgress step={3} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
      <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
        <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
          Coverage areas
        </h3>
        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
          {coverageAreas.length} city/cities
        </span>
        <CoverageInfoHint text={coverageHelp} />
      </div>

      <div className="space-y-4 pt-3">
        {coverageAreas.map((area, index) => {
          const cityOptions = getCitiesForProvince(area.province).map((c) => ({
            value: c,
            label: c,
          }));
          return (
            <div
              key={area.client_key || `cov-${index}`}
              className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-300">City {index + 1}</p>
                {coverageAreas.length > 1 && (
                  <button
                    type="button"
                    className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5 text-rose-300 hover:text-rose-200"
                    onClick={() => onRemoveCoverage(index)}
                  >
                    <Icon name="trash" className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="register-form-grid">
                <FormField
                  label="Country"
                  required
                  error={showFieldError(`coverage_${index}_country_code`)}
                >
                  <DarkSelect
                    name={`coverage_${index}_country_code`}
                    value={area.country_code || 'PK'}
                    onChange={(e) => {
                      const code = e.target.value;
                      const selected = countryOptions.find((opt) => opt.value === code);
                      clearFieldError(`coverage_${index}_country_code`);
                      onCoverageChange(index, {
                        country_code: code,
                        country: selected?.label
                          ? String(selected.label).replace(/\s*\([A-Z]{2}\)\s*$/, '').trim()
                          : (area.country || ''),
                        province: '',
                        city: '',
                      });
                    }}
                    options={countryOptions}
                    placeholder={countriesLoading ? 'Loading…' : 'Select country'}
                    isLoading={countriesLoading}
                    isSearchable
                    filterOption={filterCountryOption}
                    hasError={Boolean(showFieldError(`coverage_${index}_country_code`))}
                  />
                </FormField>
                <FormField
                  label="Province"
                  required
                  error={showFieldError(`coverage_${index}_province`)}
                >
                  <DarkSelect
                    name={`coverage_${index}_province`}
                    value={area.province}
                    onChange={(e) => {
                      clearFieldError(`coverage_${index}_province`);
                      clearFieldError(`coverage_${index}_city`);
                      onCoverageChange(index, {
                        province: e.target.value,
                        city: '',
                      });
                    }}
                    options={PK_PROVINCE_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
                    placeholder="Select province"
                    isSearchable={false}
                    hasError={Boolean(showFieldError(`coverage_${index}_province`))}
                  />
                </FormField>
                <FormField
                  label="City"
                  required
                  error={showFieldError(`coverage_${index}_city`)}
                  className="sm:col-span-2"
                >
                  <DarkSelect
                    name={`coverage_${index}_city`}
                    value={area.city}
                    onChange={(e) => {
                      clearFieldError(`coverage_${index}_city`);
                      onCoverageChange(index, { city: e.target.value });
                    }}
                    options={cityOptions}
                    placeholder="City (e.g. Lahore)"
                    isSearchable
                    hasError={Boolean(showFieldError(`coverage_${index}_city`))}
                  />
                </FormField>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">Coverage scope</p>
                <div className="flex flex-wrap gap-2">
                  {COVERAGE_SCOPE_OPTIONS.map((opt) => {
                    const active = area.coverage_scope === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        className={`text-xs min-h-[36px] px-3 rounded-md border transition-colors ${
                          active
                            ? 'border-brand-500/50 bg-brand-500/15 text-brand-100'
                            : 'border-slate-600/50 bg-surface-900/40 text-slate-400 hover:text-slate-200'
                        }`}
                        onClick={() => onCoverageChange(index, { coverage_scope: opt.key })}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {area.coverage_scope === 'SPECIFIC_AREAS' && (
                <FormInput
                  label="Specific areas"
                  required
                  name={`coverage_${index}_specific_areas`}
                  value={area.specific_areas}
                  onChange={(e) => onCoverageChange(index, { specific_areas: e.target.value })}
                  error={showFieldError(`coverage_${index}_specific_areas`)}
                  placeholder="e.g. G7, I9, DHA Phase 5"
                  helperText="List named localities or sectors covered within this city, comma separated."
                />
              )}

              <FormInput
                label="Estimated retailers to service"
                optional
                name={`coverage_${index}_estimated_retailers`}
                type="number"
                min="0"
                value={area.estimated_retailers}
                onChange={(e) => onCoverageChange(index, { estimated_retailers: e.target.value })}
                placeholder="e.g. 40"
              />

              <div className="rounded-xl border border-surface-600/40 bg-surface-950/40 p-4 space-y-3">
                <p className="text-xs font-medium text-slate-300">Point of contact</p>
                <div className="register-form-grid">
                  <FormInput
                    label="POC full name"
                    required
                    name={`coverage_${index}_poc_fullname`}
                    value={area.poc_fullname}
                    onChange={(e) => {
                      clearFieldError(`coverage_${index}_poc_fullname`);
                      onCoverageChange(index, { poc_fullname: e.target.value });
                    }}
                    error={showFieldError(`coverage_${index}_poc_fullname`)}
                    placeholder="Ali Khan"
                  />
                  <FormInput
                    label="POC designation"
                    optional
                    name={`coverage_${index}_poc_designation`}
                    value={area.poc_designation}
                    onChange={(e) => onCoverageChange(index, { poc_designation: e.target.value })}
                    placeholder="City Manager"
                  />
                  <FormInput
                    label="POC phone"
                    optional
                    name={`coverage_${index}_poc_phone`}
                    type="tel"
                    value={area.poc_phone}
                    onChange={(e) => onCoverageChange(index, { poc_phone: e.target.value })}
                    placeholder="03…"
                  />
                  <FormInput
                    label="POC email"
                    optional
                    name={`coverage_${index}_poc_email`}
                    type="email"
                    value={area.poc_email}
                    onChange={(e) => {
                      clearFieldError(`coverage_${index}_poc_email`);
                      onCoverageChange(index, { poc_email: e.target.value });
                    }}
                    error={showFieldError(`coverage_${index}_poc_email`)}
                    placeholder="ali@example.com"
                  />
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          className="w-full min-h-[44px] rounded-xl border border-dashed border-brand-500/40 bg-brand-500/5 text-brand-200 text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-brand-500/10 transition-colors"
          onClick={onAddCoverage}
        >
          <Icon name="plus" className="w-4 h-4" />
          Add coverage area
        </button>
      </div>

      <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-4 w-full sm:justify-end">
        <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={onBack}>
          Back
        </button>
        <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={onContinue}>
          Continue to warehouses
        </button>
      </div>
    </FormSection>
  );
}

export function DistributorWarehousesStep({
  warehouses,
  onWarehouseChange,
  onAddWarehouse,
  onRemoveWarehouse,
  showFieldError,
  clearFieldError,
  countryOptions = [],
  countriesLoading = false,
  filterCountryOption,
  onboardWarehousesMax,
  setShopUploadBusy,
  wizardTotalSteps,
  wizardStepLabels,
  onBack,
  onContinue,
}) {
  const mapRefs = React.useRef({});
  const [mapGeoPendingByIndex, setMapGeoPendingByIndex] = React.useState({});
  const warehouseHelp =
    `Where stock physically sits and how it reaches shops — needed before any inventory can be assigned to this distributor. Add every warehouse now (min 1, max ${onboardWarehousesMax} during onboarding).`;

  return (
    <FormSection className="register-form-section" data-distributor-warehouses-editor>
      <WizardProgress step={4} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
      <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
        <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
          Warehouse & logistics
        </h3>
        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
          {warehouses.length} warehouse{warehouses.length === 1 ? '' : 's'}
        </span>
        <CoverageInfoHint text={warehouseHelp} />
      </div>

      <div className="space-y-4 pt-3">
        {warehouses.map((wh, index) => {
          const cityOptions = getCitiesForProvince(wh.province).map((c) => ({
            value: c,
            label: c,
          }));
          const mapPending = Boolean(mapGeoPendingByIndex[index]);
          return (
            <div
              key={wh.client_key || `wh-${index}`}
              className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-300">
                  Warehouse {index + 1}
                </p>
                {warehouses.length > 1 && (
                  <button
                    type="button"
                    className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5 text-rose-300 hover:text-rose-200"
                    onClick={() => onRemoveWarehouse(index)}
                  >
                    <Icon name="trash" className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="register-form-grid">
                <FormInput
                  label="Warehouse name"
                  optional
                  name={`warehouse_${index}_name`}
                  value={wh.warehouse_name}
                  onChange={(e) => onWarehouseChange(index, { warehouse_name: e.target.value })}
                  placeholder="e.g. Lahore main warehouse"
                />
                <FormField
                  label="Country"
                  required
                  error={showFieldError(`warehouse_${index}_country_code`)}
                >
                  <DarkSelect
                    name={`warehouse_${index}_country_code`}
                    value={wh.country_code || 'PK'}
                    onChange={(e) => {
                      const code = e.target.value;
                      const selected = countryOptions.find((opt) => opt.value === code);
                      clearFieldError(`warehouse_${index}_country_code`);
                      onWarehouseChange(index, {
                        country_code: code,
                        country: selected?.label
                          ? String(selected.label).replace(/\s*\([A-Z]{2}\)\s*$/, '').trim()
                          : (wh.country || ''),
                        province: '',
                        city: '',
                      });
                    }}
                    options={countryOptions}
                    placeholder={countriesLoading ? 'Loading…' : 'Select country'}
                    isLoading={countriesLoading}
                    isSearchable
                    filterOption={filterCountryOption}
                    hasError={Boolean(showFieldError(`warehouse_${index}_country_code`))}
                  />
                </FormField>
                <FormField
                  label="Province"
                  required
                  error={showFieldError(`warehouse_${index}_province`)}
                >
                  <DarkSelect
                    name={`warehouse_${index}_province`}
                    value={wh.province}
                    onChange={(e) => {
                      clearFieldError(`warehouse_${index}_province`);
                      clearFieldError(`warehouse_${index}_city`);
                      onWarehouseChange(index, {
                        province: e.target.value,
                        city: '',
                      });
                    }}
                    options={PK_PROVINCE_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
                    placeholder="Select province"
                    isSearchable={false}
                    hasError={Boolean(showFieldError(`warehouse_${index}_province`))}
                  />
                </FormField>
                <FormField
                  label="City"
                  required
                  error={showFieldError(`warehouse_${index}_city`)}
                >
                  <DarkSelect
                    name={`warehouse_${index}_city`}
                    value={wh.city}
                    onChange={(e) => {
                      clearFieldError(`warehouse_${index}_city`);
                      onWarehouseChange(index, { city: e.target.value });
                    }}
                    options={cityOptions}
                    placeholder="City (e.g. Lahore)"
                    isSearchable
                    hasError={Boolean(showFieldError(`warehouse_${index}_city`))}
                  />
                </FormField>
              </div>

              <FormInput
                label="Warehouse address"
                required
                name={`warehouse_${index}_address`}
                value={wh.address}
                onChange={(e) => {
                  clearFieldError(`warehouse_${index}_address`);
                  onWarehouseChange(index, { address: e.target.value });
                }}
                error={showFieldError(`warehouse_${index}_address`)}
                placeholder="Full warehouse street address"
              />

              <FormField
                label="Warehouse GPS location"
                required
                helperText="Pin where stock sits for field verification."
                error={showFieldError(`warehouse_${index}_location_pin`)}
              >
                <div className="space-y-3">
                  <button
                    type="button"
                    className="btn-secondary text-sm w-full sm:w-auto min-h-[44px] px-5 inline-flex items-center gap-2"
                    onClick={() => mapRefs.current[index]?.useCurrentLocation?.()}
                    disabled={mapPending}
                  >
                    <Icon name="store" className="w-4 h-4" />
                    {mapPending ? 'Locating…' : 'Pin warehouse GPS location'}
                  </button>
                  <LocationPinMap
                    ref={(node) => {
                      mapRefs.current[index] = node;
                    }}
                    lat={wh.lat}
                    lng={wh.lng}
                    onChange={({ lat, lng }) => {
                      clearFieldError(`warehouse_${index}_location_pin`);
                      onWarehouseChange(index, {
                        lat: lat == null ? '' : String(lat),
                        lng: lng == null ? '' : String(lng),
                      });
                    }}
                    onAddressResolved={(address) => {
                      if (!String(wh.address || '').trim() && address) {
                        onWarehouseChange(index, { address });
                      }
                    }}
                    onGeoPendingChange={(pending) => {
                      setMapGeoPendingByIndex((prev) => ({ ...prev, [index]: pending }));
                    }}
                    hideToolbar
                    hideHint
                  />
                </div>
              </FormField>

              <div className="register-form-grid">
                <FormInput
                  label="Storage capacity"
                  optional
                  name={`warehouse_${index}_storage_capacity`}
                  type="number"
                  min="0"
                  value={wh.storage_capacity}
                  onChange={(e) => onWarehouseChange(index, { storage_capacity: e.target.value })}
                  placeholder="e.g. 500"
                />
                <FormField label="Capacity unit" optional>
                  <DarkSelect
                    name={`warehouse_${index}_storage_capacity_unit`}
                    value={wh.storage_capacity_unit || 'BATTERY_UNITS'}
                    onChange={(e) => onWarehouseChange(index, { storage_capacity_unit: e.target.value })}
                    options={STORAGE_CAPACITY_UNITS.map((o) => ({ value: o.key, label: o.label }))}
                    isSearchable={false}
                  />
                </FormField>
                <FormInput
                  label="Warehouse staff count"
                  optional
                  name={`warehouse_${index}_staff_count`}
                  type="number"
                  min="0"
                  value={wh.staff_count}
                  onChange={(e) => onWarehouseChange(index, { staff_count: e.target.value })}
                  placeholder="e.g. 4"
                />
                <FormField label="Delivery fleet" optional>
                  <DarkSelect
                    name={`warehouse_${index}_delivery_fleet`}
                    value={wh.delivery_fleet || 'OWNS_VEHICLES'}
                    onChange={(e) => onWarehouseChange(index, { delivery_fleet: e.target.value })}
                    options={DELIVERY_FLEET_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
                    isSearchable={false}
                  />
                </FormField>
                {wh.delivery_fleet === 'OWNS_VEHICLES' && (
                  <FormInput
                    label="Fleet size (if owned)"
                    optional
                    name={`warehouse_${index}_fleet_size`}
                    value={wh.fleet_size}
                    onChange={(e) => onWarehouseChange(index, { fleet_size: e.target.value })}
                    placeholder="e.g. 2 pickups"
                    className="sm:col-span-2"
                  />
                )}
              </div>

              <ShopPictureUploader
                max={1}
                label="Warehouse photo"
                helperText="Upload photo for field verification. JPEG, PNG, WebP, or GIF."
                values={{ 1: wh.warehouse_photo }}
                optional
                error={showFieldError(`warehouse_${index}_warehouse_photo`)}
                onChange={(_slot, fileUrl) => {
                  onWarehouseChange(index, { warehouse_photo: fileUrl || '' });
                }}
                onBusyChange={setShopUploadBusy}
              />
            </div>
          );
        })}

        <button
          type="button"
          className="w-full min-h-[44px] rounded-xl border border-dashed border-brand-500/40 bg-brand-500/5 text-brand-200 text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-brand-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          onClick={onAddWarehouse}
          disabled={warehouses.length >= onboardWarehousesMax}
        >
          <Icon name="plus" className="w-4 h-4" />
          {warehouses.length >= onboardWarehousesMax
            ? `Maximum ${onboardWarehousesMax} warehouses`
            : 'Add warehouse'}
        </button>
      </div>

      <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-4 w-full sm:justify-end">
        <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={onBack}>
          Back
        </button>
        <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={onContinue}>
          Continue to KYC
        </button>
      </div>
    </FormSection>
  );
}
