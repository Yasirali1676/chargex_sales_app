/**
 * PartnersLayout — Partner management module shell.
 *
 * Sidebar entry "Partners" with Directory and KYC tabs.
 */

import React from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePermissions } from '../../../hooks/usePermissions';
import { run_partners_csv_export } from '../../../viewmodels/useRetailersViewModel';
import {
  fetchDirectorySummary,
  DIRECTORY_SUMMARY_QUERY_KEY,
} from '../../../models/retailerModel';
import { getSessionUser } from '../../../lib/apiClient';
import OnboardingGuide from '../../components/OnboardingGuide';
import PartnerOnboardingCta from '../../components/PartnerOnboardingCta';
import Icon from '../../components/Icon';

const PARTNER_TABS = [
  { to: '/partners', label: 'Directory', icon: 'store', module: 'PARTNERS' },
  { to: '/partners/kyc', label: 'KYC & Verifications', icon: 'checkCircle', module: 'KYC' },
];

export default function PartnersLayout() {
  const perms = usePermissions();
  const location = useLocation();
  const user = getSessionUser();
  const visibleTabs = PARTNER_TABS.filter((tab) => perms.can_read(tab.module));
  // Exact /partners only — do not treat /partners/kyc, /partners/onboard, detail, or legacy /partners/retailers as Directory
  const isDirectory = location.pathname === '/partners' || location.pathname === '/partners/';
  const isOnboard = location.pathname === '/partners/onboard' || location.pathname.startsWith('/partners/onboard/');
  const pathParts = location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const partnersSegment = pathParts[1];
  const isDetail = pathParts[0] === 'partners'
    && Boolean(partnersSegment)
    && !['kyc', 'onboard', 'retailers'].includes(partnersSegment);
  const hideShellChrome = isOnboard || isDetail;
  const canExportPartners = perms.can_read('PARTNERS') || perms.can_write('PARTNERS');
  const canOnboardPartner = perms.can_write('PARTNERS');

  const { data: summary } = useQuery({
    queryKey: DIRECTORY_SUMMARY_QUERY_KEY,
    queryFn: fetchDirectorySummary,
    staleTime: 30000,
    enabled: !hideShellChrome && (perms.can_read('PARTNERS') || perms.can_read('KYC')),
  });

  const total_partners = Number(summary?.total_partners) || 0;
  const pending_kyc = Number(summary?.pending_kyc) || 0;

  return (
    <div className="partners-module flex flex-col min-h-full w-full bg-[#070B12]">
      {/* Onboard + partner detail use their own headers — hide Directory/KYC shell chrome */}
      {!hideShellChrome && (
        <div className="w-full flex-shrink-0 px-8 pt-5 pb-0 border-b border-[#141B2D] bg-[#070B12]/80 backdrop-blur-md sticky top-0 z-20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-extrabold text-white tracking-tight">Partners</h1>
                <span className="px-2 py-0.5 rounded-full bg-[#0C1222] border border-[#18233B] text-slate-300 text-[11px] font-mono">
                  {total_partners} {total_partners === 1 ? 'Account' : 'Accounts'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 capitalize">
                Manage I Retailers, distributors, corporate buyers, installers, and onboarding workflows.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {isDirectory && canExportPartners && (
                <button
                  type="button"
                  onClick={() => run_partners_csv_export()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0C1222] border border-[#18233B] hover:border-slate-500 hover:bg-[#121A2E] text-xs font-semibold text-slate-200 transition"
                >
                  <Icon name="download" className="w-4 h-4 text-slate-400" />
                  Export CSV
                </button>
              )}
              {canOnboardPartner && (
                <PartnerOnboardingCta label="Onboard Partner" variant="primary" />
              )}
            </div>
          </div>

          <nav className="flex w-full items-center gap-1" data-onboarding="partners-tabs">
            {visibleTabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end
                className={({ isActive }) =>
                  `group flex items-center gap-2 pb-3 px-3 text-xs font-semibold border-b-2 -mb-px transition duration-150 whitespace-nowrap ${
                    isActive
                      ? 'text-red-400 border-red-500'
                      : 'text-slate-400 border-transparent hover:text-slate-200'
                  }`
                }
              >
                <Icon name={tab.icon} className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.to === '/partners' && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-red-500/10 text-red-400 border border-red-500/20">
                    {total_partners}
                  </span>
                )}
                {tab.to === '/partners/kyc' && pending_kyc > 0 && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30">
                    {pending_kyc} Pending
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      )}

      <div className="flex-1 w-full min-h-0">
        <Outlet />
      </div>
      <OnboardingGuide ready={!perms.is_loading} user={user} tourId="partners" />
    </div>
  );
}
