import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { useAuthViewModel } from '../../viewmodels/useAuthViewModel';
import { getSessionToken, getSessionUser } from '../../lib/apiClient';
import { session_role_label } from '../../lib/session_role';
import { usePermissions } from '../../hooks/usePermissions';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import Icon from './Icon';
import Modal from './Modal';

const NAV_ITEMS = [
  { to: '/dashboard',  icon: 'zap',        tone: 'text-red-600 dark:text-red-400',     hover: 'group-hover:text-red-700 dark:group-hover:text-red-300',     label: 'Dashboard',  end: true,  module: 'DASHBOARD' },
  { to: '/partners',   icon: 'users',      tone: 'text-amber-600 dark:text-amber-400',   hover: 'group-hover:text-amber-700 dark:group-hover:text-amber-300',   label: 'Partners',   end: false, anyModules: ['PARTNERS', 'KYC'] },
  { to: '/orders',     icon: 'clipboard',  tone: 'text-sky-600 dark:text-sky-400',     hover: 'group-hover:text-sky-700 dark:group-hover:text-sky-300',     label: 'Orders',     end: true,  module: 'ORDERS' },
  { to: '/invoices',   icon: 'creditCard', tone: 'text-sky-600 dark:text-sky-400',     hover: 'group-hover:text-sky-700 dark:group-hover:text-sky-300',     label: 'Invoices',   end: true,  anyModules: ['LEDGER', 'INVOICES'] },
  { to: '/inventory',  icon: 'package',    tone: 'text-amber-600 dark:text-amber-500',   hover: 'group-hover:text-amber-700 dark:group-hover:text-amber-400',   label: 'Inventory',  end: true,  module: 'INVENTORY' },
  { to: '/product-catalog', icon: 'layers', tone: 'text-cyan-600 dark:text-cyan-400', hover: 'group-hover:text-cyan-700 dark:group-hover:text-cyan-300', label: 'Products', end: true, anyModules: ['PRODUCTS', 'INVENTORY'] },
  { to: '/prospects',  icon: 'trendingUp', tone: 'text-emerald-600 dark:text-emerald-400', hover: 'group-hover:text-emerald-700 dark:group-hover:text-emerald-300', label: 'Leads Management', end: true,  module: 'PROSPECTS' },
  { to: '/deliveries', icon: 'truck',      tone: 'text-orange-600 dark:text-orange-400',  hover: 'group-hover:text-orange-700 dark:group-hover:text-orange-300',  label: 'Deliveries', end: true,  module: 'DISPATCH' },
  {
    to: '/settings',
    icon: 'settings',
    tone: 'text-violet-600 dark:text-violet-400',
    hover: 'group-hover:text-violet-700 dark:group-hover:text-violet-300',
    label: 'Settings',
    end: false,
    anyModules: ['ORGANIZATION', 'INVITATIONS', 'API_KEYS', 'PRICE_LISTS', 'ONBOARDING_FORM'],
    alsoWriteModules: ['PARTNERS'],
  },
];

function NavItem({ to, icon, tone, hover, label, end, isCollapsed }) {
  const link_ref = useRef(null);
  const [tooltip_pos, set_tooltip_pos] = useState(null);

  useEffect(() => {
    set_tooltip_pos(null);
  }, [isCollapsed]);

  function show_collapsed_tooltip() {
    if (!isCollapsed || !link_ref.current) return;
    const rect = link_ref.current.getBoundingClientRect();
    set_tooltip_pos({
      top: rect.top + rect.height / 2,
      left: rect.right + 8,
    });
  }

  function hide_collapsed_tooltip() {
    set_tooltip_pos(null);
  }

  return (
    <>
      <NavLink
        ref={link_ref}
        to={to}
        end={end}
        title={isCollapsed ? label : undefined}
        onMouseEnter={show_collapsed_tooltip}
        onMouseLeave={hide_collapsed_tooltip}
        onFocus={show_collapsed_tooltip}
        onBlur={hide_collapsed_tooltip}
        className={({ isActive }) =>
          `group relative flex items-center ${isCollapsed ? 'justify-center' : 'justify-between px-3.5'} py-2.5 rounded-xl text-sm font-medium transition-all duration-250 ease-premium ${
            isActive
              ? 'text-content dark:text-white bg-gradient-to-r from-chargex-red/20 to-chargex-red/5 border border-chargex-red/40 shadow-sm shadow-red-950/40'
              : 'text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <div className={`flex items-center ${isCollapsed ? '' : 'space-x-3'}`}>
              <span className={`relative ${isCollapsed ? 'w-9 h-9 flex items-center justify-center rounded-xl' : ''} transition-transform duration-200 group-hover:scale-110`}>
                <Icon
                  name={icon}
                  className={`w-4 h-4 transition-colors duration-200 ${isActive ? 'text-chargex-red' : `${tone} ${hover}`}`}
                />
              </span>
              {!isCollapsed && <span className="truncate">{label}</span>}
            </div>
            {isActive && !isCollapsed && (
              <span className="w-1.5 h-1.5 rounded-full bg-chargex-red shadow-[0_0_8px_rgba(220,38,38,0.7)]" />
            )}
          </>
        )}
      </NavLink>
      {tooltip_pos && createPortal(
        <span
          className="pointer-events-none fixed z-50 -translate-y-1/2 px-2.5 py-1.5 bg-surface-800 text-slate-200 text-xs rounded-lg whitespace-nowrap shadow-lg border border-surface-700/60"
          style={{ top: tooltip_pos.top, left: tooltip_pos.left }}
        >
          {label}
        </span>,
        document.body
      )}
    </>
  );
}

function nav_item_visible(item, perms) {
  if (item.anyModules && perms.can_any_read(item.anyModules)) return true;
  if (item.alsoWriteModules && perms.can_any_write(item.alsoWriteModules)) return true;
  if (item.module && perms.can_read(item.module)) return true;
  return false;
}

export default function Layout() {
  const { handle_logout } = useAuthViewModel();
  const perms = usePermissions();
  const user = getSessionUser();
  const role_label = session_role_label(user, getSessionToken());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const visibleNav = NAV_ITEMS.filter((item) => nav_item_visible(item, perms));
  const homePath = perms.first_home_path() || '/dashboard';
  const showNotifications = perms.can_read('NOTIFICATIONS');

  const initials = (user?.name?.[0] ?? user?.email?.[0] ?? 'A').toUpperCase();

  function open_logout_confirm() {
    if (logoutBusy) return;
    setLogoutConfirmOpen(true);
  }

  async function confirm_logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await handle_logout();
    } finally {
      setLogoutBusy(false);
      setLogoutConfirmOpen(false);
    }
  }

  useEffect(() => {
    const mainContent = document.querySelector('main');
    if (!mainContent) return;

    const handleScroll = () => {
      setIsScrolled(mainContent.scrollTop > 10);
    };

    mainContent.addEventListener('scroll', handleScroll);
    return () => mainContent.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="flex h-screen bg-surface-900 overflow-hidden relative transition-colors duration-250 ease-premium">
      <div className="pointer-events-none absolute inset-0 dashboard-atmosphere z-0" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 landing-hero-grid opacity-30 z-0" aria-hidden="true" />
      <aside
        className={`${sidebarOpen ? 'w-64' : 'w-20'} portal-sidebar min-w-0 overflow-x-hidden flex-shrink-0 backdrop-blur-xl flex flex-col transition-all duration-350 ease-premium z-20`}
      >
        <div className={`px-3 py-4 border-b border-surface-700 relative ${sidebarOpen ? 'flex items-center gap-2' : 'flex flex-col items-center gap-3'}`}>
          <div className="absolute inset-0 bg-gradient-to-r from-chargex-red/5 via-transparent to-transparent opacity-50 pointer-events-none" />
          {sidebarOpen ? (
            <Link
              to={homePath}
              className="relative flex-shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
              title="Go to home"
              aria-label="ChargeX Sales Portal — Home"
            >
              <span className="flex items-center gap-2">
                <img
                  src="/chargex-x-icon.png"
                  alt=""
                  className="h-10 w-10 object-contain flex-shrink-0"
                  draggable={false}
                />
                <span className="flex flex-col min-w-0 leading-none">
                  <span className="text-[15px] font-bold tracking-tight text-content">
                    Charge<span className="text-chargex-red">X</span>
                  </span>
                  <span className="mt-0.5 text-[8px] font-semibold tracking-[0.16em] uppercase text-content-muted">
                    Sales Portal
                  </span>
                  <span className="mt-0.5 block h-0.5 w-full rounded-full bg-chargex-red" />
                </span>
              </span>
            </Link>
          ) : (
            <Link
              to={homePath}
              className="relative flex-shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
              title="Go to home"
              aria-label="ChargeX — Home"
            >
              <img
                src="/chargex-x-icon.png"
                alt="ChargeX"
                className="h-9 w-9 object-contain"
                draggable={false}
              />
            </Link>
          )}
          {showNotifications && (
            <div className={`relative flex-shrink-0 ${sidebarOpen ? 'ml-auto' : ''}`}>
              <NotificationBell />
            </div>
          )}
          <div className={`relative flex-shrink-0 ${sidebarOpen && !showNotifications ? 'ml-auto' : ''}`}>
            <ThemeToggle compact />
          </div>
        </div>

        <nav className={`flex-1 min-h-0 min-w-0 py-4 space-y-1 overflow-y-auto overflow-x-hidden ${sidebarOpen ? 'px-3' : 'px-2'}`}>
          {visibleNav.map((item, index) => (
            <div key={item.to} className="animate-in" style={{ animationDelay: `${index * 0.02}s` }}>
              <NavItem {...item} isCollapsed={!sidebarOpen} />
            </div>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-surface-700 space-y-3">
          <button
            onClick={() => setSidebarOpen(o => !o)}
            className={`w-full flex items-center ${sidebarOpen ? 'gap-2 px-3' : 'justify-center'} py-2.5 rounded-xl text-content-muted hover:text-content hover:bg-brand-500/10 text-xs font-medium transition-all duration-250`}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            <span className={`transition-transform duration-250 ${sidebarOpen ? '' : 'rotate-180'}`}>
              <Icon name="chevronLeft" className="w-3.5 h-3.5" />
            </span>
            {sidebarOpen && <span>Collapse</span>}
          </button>

          {sidebarOpen && (
            <div className="flex items-center gap-3 px-3 py-3 rounded-xl bg-surface-850 border border-surface-700 transition-all duration-250 hover:border-surface-600/60">
              <div className="w-9 h-9 rounded-full bg-red-950/80 border border-red-800/60 flex items-center justify-center text-red-300 text-xs font-bold flex-shrink-0 shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-slate-100 text-xs font-semibold truncate">{user?.name || user?.email}</p>
                {role_label ? (
                  <p className="text-slate-400 text-xs truncate">{role_label}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={open_logout_confirm}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
              >
                <Icon name="logout" className="w-4 h-4" />
              </button>
            </div>
          )}

          {!sidebarOpen && (
            <div className="flex justify-center">
              <div
                role="button"
                tabIndex={0}
                className="w-10 h-10 rounded-full bg-red-950/80 border border-red-800/60 flex items-center justify-center text-red-300 text-xs font-bold cursor-pointer hover:bg-red-900/60 transition-colors duration-200"
                onClick={open_logout_confirm}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open_logout_confirm();
                  }
                }}
                title={`${user?.name || user?.email} — Click to sign out`}
                aria-label="Sign out"
              >
                {initials}
              </div>
            </div>
          )}
        </div>
      </aside>

      {logoutConfirmOpen ? (
        <Modal
          title="Confirm Sign Out"
          onClose={() => {
            if (!logoutBusy) setLogoutConfirmOpen(false);
          }}
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Sign out of <strong className="text-white">ChargeX Sales Portal</strong>?
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              You will need to sign in again to continue working.
            </p>
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={logoutBusy}
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={logoutBusy}
                onClick={confirm_logout}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {logoutBusy ? 'Signing out…' : 'Sign Out'}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      <main className="flex-1 min-w-0 overflow-y-auto relative z-10 bg-transparent">
        <div
          className={`absolute top-0 left-0 right-0 h-16 pointer-events-none transition-opacity duration-300 z-10 ${
            isScrolled ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background: 'linear-gradient(to bottom, rgb(var(--surface-900) / 0.95) 0%, transparent 100%)',
          }}
        />
        <div className="min-h-full flex flex-col w-full min-w-0">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
