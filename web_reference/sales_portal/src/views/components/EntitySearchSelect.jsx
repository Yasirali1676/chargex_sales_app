/**
 * EntitySearchSelect — Searchable async select for retailers.
 */

import React, { useCallback, useMemo } from 'react';
import AsyncSelect from 'react-select/async';
import { searchPartners, searchRetailers, searchRetailersNeedingKyc } from '../../lib/entitySearchOptions';
import { SEARCH_SELECT_STYLES, COMPACT_SELECT_STYLES } from '../../lib/searchSelectStyles';
import { PartnerSelectOption, PartnerSelectSingleValue } from './PartnerSelectOption';

export default function EntitySearchSelect({
  entityType = 'RETAILER',
  value,
  selectedOption = null,
  onChange,
  onSelect,
  isClearable = true,
  isDisabled = false,
  compact = false,
  placeholder = 'Search retailers by name, email, or company…',
  className = '',
  inputId,
  /** When true, only retailers with kyc_status=NOT_SUBMITTED are listed. */
  needingKycOnly = false,
  loadOptionsFn = null,
  components: componentsProp = null,
}) {
  const loadOptions = useCallback(
    (inputValue) => {
      if (typeof loadOptionsFn === 'function') return loadOptionsFn(inputValue);
      if (needingKycOnly) return searchRetailersNeedingKyc(inputValue);
      return searchRetailers(inputValue);
    },
    [loadOptionsFn, needingKycOnly]
  );

  const resolvedValue = useMemo(() => {
    if (!value) return null;
    if (selectedOption?.value === value) return selectedOption;
    return { value, label: selectedOption?.label || value };
  }, [value, selectedOption]);

  const handleChange = (option) => {
    const next_value = option?.value ?? null;
    onChange?.(next_value, option);
    onSelect?.(option ?? null);
  };

  return (
    <div className={className}>
      <AsyncSelect
        key={`${entityType}-${needingKycOnly ? 'need-kyc' : 'all'}`}
        inputId={inputId}
        // Do not cache Start KYC options — eligibility changes as applications are created.
        cacheOptions={!needingKycOnly}
        defaultOptions
        loadOptions={loadOptions}
        value={resolvedValue}
        onChange={handleChange}
        isClearable={isClearable}
        isDisabled={isDisabled}
        placeholder={placeholder}
        components={componentsProp || undefined}
        menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
        menuPosition="fixed"
        noOptionsMessage={({ inputValue }) =>
          inputValue
            ? `No matches for "${inputValue}"`
            : (needingKycOnly ? 'No partners need KYC right now' : 'Type to search…')
        }
        loadingMessage={() => 'Searching…'}
        styles={{
          ...(compact ? COMPACT_SELECT_STYLES : SEARCH_SELECT_STYLES),
          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
          option: (base, state) => ({
            ...(compact ? COMPACT_SELECT_STYLES : SEARCH_SELECT_STYLES).option(base, state),
            // Allow multi-line partner rows (name + contact + badge).
            paddingTop: componentsProp ? 8 : base.paddingTop,
            paddingBottom: componentsProp ? 8 : base.paddingBottom,
          }),
        }}
        classNamePrefix="entity-select"
      />
    </div>
  );
}

/** Retailer-only picker. */
export function RetailerSelect(props) {
  return (
    <EntitySearchSelect
      entityType="RETAILER"
      placeholder="Search retailers…"
      {...props}
    />
  );
}

/** Retailer/Corporate partners that do not yet have a KYC application. */
export function RetailerNeedingKycSelect(props) {
  return (
    <RetailerSelect
      needingKycOnly
      placeholder="Search Retailer or Corporate needing KYC…"
      {...props}
    />
  );
}

/**
 * Partner picker for orders/invoices.
 * Default: all partner types. Pass partnerType to scope (RETAILER, DISTRIBUTOR, …).
 * Search matches name / email / phone / city (server-side).
 */
export function PartnerSelect({ partnerType, placeholder, ...props }) {
  const type = partnerType ? String(partnerType).trim().toUpperCase() : '';
  const loadOptionsFn = useCallback(
    (inputValue) => searchPartners(inputValue, {
      customer_type: type || 'ALL',
    }),
    [type],
  );
  return (
    <EntitySearchSelect
      entityType={type || 'PARTNER'}
      placeholder={placeholder || 'Search by name, email, or number…'}
      loadOptionsFn={loadOptionsFn}
      components={{
        Option: PartnerSelectOption,
        SingleValue: PartnerSelectSingleValue,
      }}
      {...props}
    />
  );
}
