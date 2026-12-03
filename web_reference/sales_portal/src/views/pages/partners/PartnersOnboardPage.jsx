/**
 * PartnersOnboardPage — Partners → Onboard
 * Partner-type tabs; reuses RetailerOneIdRegistrationForm (APIs / OneID unchanged).
 * Tab label "I Retailer" is UI-only — API key remains RETAILER (individual retailer).
 */

import React, { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import RetailerOneIdRegistrationForm from '../../components/RetailerOneIdRegistrationForm';
import Icon from '../../components/Icon';

const DEFAULT_PARTNER_TYPE = 'RETAILER';

const ONBOARD_TYPE_TABS = [
  {
    key: 'RETAILER',
    label: 'I Retailer',
    icon: 'store',
    description: 'Individual Retailer — OneID Portal Login',
  },
  {
    key: 'DISTRIBUTOR',
    label: 'Distributor',
    icon: 'truck',
    description: 'Channel Distributor — OneID Portal Login',
  },
  {
    key: 'CORPORATE',
    label: 'Corporate',
    icon: 'building',
    description: 'Business Procurement — OneID Login',
  },
  {
    key: 'INSTALLER',
    label: 'Installer',
    icon: 'wrench',
    description: 'Field Installer — OneID, CNIC, Location',
  },
  {
    key: 'END_USER',
    label: 'End User',
    icon: 'user',
    description: 'Walk-In / Local Record Only',
  },
];

const VALID_TYPE_KEYS = new Set(ONBOARD_TYPE_TABS.map((t) => t.key));

function normalizePartnerType(raw) {
  const key = String(raw || '').trim().toUpperCase();
  return VALID_TYPE_KEYS.has(key) ? key : DEFAULT_PARTNER_TYPE;
}

export default function PartnersOnboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeType = useMemo(
    () => normalizePartnerType(searchParams.get('type') || searchParams.get('customer_type')),
    [searchParams],
  );

  useEffect(() => {
    const rawType = searchParams.get('type');
    const rawAlt = searchParams.get('customer_type');
    if (rawType === activeType && !rawAlt) return;

    const next = new URLSearchParams(searchParams);
    next.set('type', activeType);
    next.delete('customer_type');
    setSearchParams(next, { replace: true });
  }, [activeType, searchParams, setSearchParams]);

  function selectType(typeKey) {
    const nextKey = normalizePartnerType(typeKey);
    if (nextKey === activeType) return;
    const next = new URLSearchParams(searchParams);
    next.set('type', nextKey);
    next.delete('customer_type');
    setSearchParams(next, { replace: false });
  }

  return (
    <div className="px-8 py-6 space-y-5 w-full max-w-5xl">
      <div className="min-w-0 space-y-3">
        <Link
          to="/partners"
          className="group inline-flex items-center gap-1 w-fit text-sm text-slate-400 underline underline-offset-[3px] decoration-slate-600 hover:text-red-300 hover:decoration-red-400/80 transition-colors duration-200"
        >
          <Icon
            name="arrowLeft"
            className="w-4 h-4 text-slate-500 group-hover:text-red-400 transition-all duration-200 group-hover:-translate-x-0.5"
          />
          <span className="capitalize">Back To Partners</span>
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Onboard Partner</h1>
          <p className="text-slate-400 text-sm mt-1 leading-relaxed capitalize">
            Choose a partner type, look up the profile, then complete registration. I Retailer,
            Distributor, Corporate, and Installer use OneID; End User remains local-only.
          </p>
        </div>
      </div>

      <nav
        className="flex flex-wrap gap-1 p-1 rounded-xl bg-surface-850 border border-surface-700"
        aria-label="Partner type"
        data-onboarding="partners-onboard-types"
      >
        {ONBOARD_TYPE_TABS.map((tab) => {
          const isActive = tab.key === activeType;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => selectType(tab.key)}
              aria-pressed={isActive}
              className={`group flex-1 min-w-[8.5rem] flex items-start gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors duration-150 ${
                isActive
                  ? 'bg-red-50 border border-red-500/40 text-content dark:bg-red-600/15 dark:text-white'
                  : 'border border-transparent text-content-muted hover:text-content hover:bg-surface-750 dark:hover:bg-surface-750/80'
              }`}
            >
              <Icon
                name={tab.icon}
                className={`w-4 h-4 mt-0.5 flex-shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-content-subtle group-hover:text-content'
                }`}
              />
              <span className="min-w-0">
                <span className={`block text-xs font-semibold ${isActive ? 'text-red-700 dark:text-white' : 'text-inherit'}`}>
                  {tab.label}
                </span>
                <span
                  className={`block text-[10px] leading-snug mt-0.5 capitalize ${
                    isActive ? 'text-red-700/70 dark:text-slate-400' : 'text-content-subtle'
                  }`}
                >
                  {tab.description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <RetailerOneIdRegistrationForm
        key={activeType}
        partnerType={activeType}
        hideTypePicker
      />
    </div>
  );
}
