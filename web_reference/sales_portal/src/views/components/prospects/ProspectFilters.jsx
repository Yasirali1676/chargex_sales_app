import React, { useMemo } from 'react';
import Icon from '../Icon';
import DarkSelect from '../DarkSelect';
import { PROSPECT_STATUS_OPTIONS, prospectStatusLabel } from './ProspectStatusBadge';

export const PROSPECT_TYPE_OPTIONS = [
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'CORPORATE', label: 'Corporate' },
  { value: 'INSTALLER', label: 'Installer' },
  { value: 'END_USER', label: 'End User' },
];

export const FOLLOW_UP_OPTIONS = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'ANY', label: 'Any follow-up' },
];

/**
 * Search + list filters wired to useProspectsViewModel setters.
 * Query param names match backend list validation (search, status, prospect_type, city, follow_up).
 */
export default function ProspectFilters({
  search = '',
  onSearchChange,
  prospect_type = '',
  onProspectTypeChange,
  status = '',
  onStatusChange,
  city = '',
  onCityChange,
  follow_up = '',
  onFollowUpChange,
  onRefresh,
  isRefreshing = false,
}) {
  const typeOptions = useMemo(
    () => PROSPECT_TYPE_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
    [],
  );
  const statusOptions = useMemo(
    () => PROSPECT_STATUS_OPTIONS.map((key) => ({
      value: key,
      label: prospectStatusLabel(key),
    })),
    [],
  );
  const followUpOptions = useMemo(
    () => FOLLOW_UP_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
    [],
  );

  return (
    <div className="flex flex-col gap-3" data-purpose="prospect-filters">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative w-full lg:flex-1 lg:min-w-[18rem] lg:max-w-xl">
          <Icon
            name="search"
            className="w-3.5 h-3.5 text-content-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search by business name, contact, phone, or email…"
            className="w-full h-9 pl-9 pr-4 bg-surface-850 border border-default focus:border-red-500/55 rounded-lg text-xs text-content placeholder:text-content-subtle focus:outline-none transition"
            aria-label="Search leads"
          />
        </div>
        {typeof onRefresh === 'function' && (
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-surface-850 border border-default text-content-muted hover:text-content hover:border-brand-500/40 transition shrink-0 self-start"
            title="Refresh"
            aria-label="Refresh leads"
          >
            <Icon name="refresh" className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <DarkSelect
          size="sm"
          value={prospect_type}
          onChange={(next) => onProspectTypeChange?.(next || '')}
          options={typeOptions}
          placeholder="All types"
          isSearchable={false}
          isClearable={Boolean(prospect_type)}
          aria-label="Lead type"
        />

        <DarkSelect
          size="sm"
          value={status}
          onChange={(next) => onStatusChange?.(next || '')}
          options={statusOptions}
          placeholder="All statuses"
          isSearchable={false}
          isClearable={Boolean(status)}
          aria-label="Lead status"
        />

        <input
          type="text"
          value={city}
          onChange={(e) => onCityChange?.(e.target.value)}
          placeholder="City"
          className="w-full h-9 px-3 bg-surface-850 border border-default focus:border-red-500/55 rounded-lg text-xs text-content placeholder:text-content-subtle focus:outline-none transition"
          aria-label="City filter"
        />

        <DarkSelect
          size="sm"
          value={follow_up}
          onChange={(next) => onFollowUpChange?.(next || '')}
          options={followUpOptions}
          placeholder="All follow-ups"
          isSearchable={false}
          isClearable={Boolean(follow_up)}
          aria-label="Follow-up filter"
        />
      </div>
    </div>
  );
}
