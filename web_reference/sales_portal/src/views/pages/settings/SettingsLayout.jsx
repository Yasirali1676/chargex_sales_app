/**
 * SettingsLayout — Settings module shell with sub-navigation tabs.
 */

import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { usePermissions } from '../../../hooks/usePermissions';
import Icon from '../../components/Icon';

const SETTINGS_TABS = [
  { to: '/settings/organization',      label: 'Organization',      shortLabel: 'Org',       icon: 'building', tone: 'text-sky-400',     module: 'ORGANIZATION' },
  { to: '/settings/invitations',       label: 'Team Invitations',  shortLabel: 'Invites',   icon: 'mail',     tone: 'text-amber-400',   module: 'INVITATIONS' },
  { to: '/settings/api-keys',          label: 'API Keys',          shortLabel: 'API Keys',  icon: 'key',      tone: 'text-violet-400',  module: 'API_KEYS' },
  { to: '/settings/price-lists',       label: 'Price Lists',       shortLabel: 'Prices',    icon: 'dollar',   tone: 'text-emerald-400', module: 'PRICE_LISTS' },
  { to: '/settings/register-customer', label: 'Register Partner', shortLabel: 'Register',  icon: 'lock',     tone: 'text-pink-400',    module: 'PARTNERS', access: 'write' },
  { to: '/settings/form-builder',      label: 'KYC Form Builder',  shortLabel: 'KYC Form',  icon: 'note',     tone: 'text-cyan-400',    module: 'ONBOARDING_FORM' },
  { to: '/settings/kyc-document-types', label: 'KYC Document Types', shortLabel: 'Doc Types', icon: 'fileText', tone: 'text-teal-400',    module: 'ONBOARDING_FORM' },
];

export default function SettingsLayout() {
  const perms = usePermissions();
  const visibleTabs = SETTINGS_TABS.filter((tab) => (
    tab.access === 'write'
      ? perms.can_any_write(tab.anyModules || (tab.module ? [tab.module] : []))
      : perms.can_read(tab.module)
  ));

  return (
    <div className="settings-shell">
      <div className="settings-shell-header">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Settings</h1>
          <p className="text-slate-400 text-sm mt-0.5 leading-relaxed max-w-3xl">
            Organization profile, team access, API keys, and partner onboarding configuration.
          </p>
        </div>

        <div className="settings-tabs-wrap">
          <nav className="settings-tabs" aria-label="Settings sections">
            {visibleTabs.map(tab => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end
                title={tab.label}
                className={({ isActive }) =>
                  `settings-tab ${isActive ? 'settings-tab--active' : 'settings-tab--idle'}`
                }
              >
                <span className={`flex-shrink-0 ${tab.tone || 'text-slate-300'}`}>
                  <Icon name={tab.icon} className="w-4 h-4" />
                </span>
                <span className="sm:hidden truncate">{tab.shortLabel}</span>
                <span className="hidden sm:inline truncate">{tab.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      <div className="settings-content">
        <Outlet />
      </div>
    </div>
  );
}
