import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/apiClient';
import { NOTIFICATION_CATEGORY_ICON, NOTIFICATION_CATEGORY_TONE, notification_invoice_key } from '../../lib/notificationLinks';
import Icon, { IconWell } from './Icon';
import NotificationRecordView from './NotificationRecordView';

const fetchCount = () => apiClient.get('/admin/sp/notifications/count').then(r => r.data.DB_DATA);
const fetchNotifs = () => apiClient.get('/admin/sp/notifications', { params: { limit: 20 } }).then(r => r.data.DB_DATA);
const markRead    = (id) => apiClient.patch(`/admin/sp/notifications/${id}/read`).then(r => r.data.DB_DATA);
const markAll     = () => apiClient.patch('/admin/sp/notifications/read-all').then(r => r.data.DB_DATA);

export default function NotificationBell() {
  const qc  = useQueryClient();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(null);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const PANEL_WIDTH = 340;
  const PANEL_GAP = 10;
  const VIEWPORT_PADDING = 12;
  const [panelStyle, setPanelStyle] = useState({
    top: 0,
    left: 0,
    width: PANEL_WIDTH,
    arrowLeft: PANEL_WIDTH / 2,
    openAbove: false,
  });

  const { data: countData } = useQuery({
    queryKey: ['notif_count_admin'],
    queryFn:  fetchCount,
    refetchInterval: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['notifs_admin'],
    queryFn:  fetchNotifs,
    enabled:  open,
    retry: 1,
  });

  const readMut    = useMutation({ mutationFn: markRead,  onSuccess: () => { qc.invalidateQueries(['notifs_admin']); qc.invalidateQueries(['notif_count_admin']); } });
  const readAllMut = useMutation({ mutationFn: markAll,   onSuccess: () => { qc.invalidateQueries(['notifs_admin']); qc.invalidateQueries(['notif_count_admin']); } });

  useEffect(() => {
    if (!open) return undefined;

    function updatePanelPosition() {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      const panelWidth = PANEL_WIDTH;
      const panelMaxHeight = 420;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Anchor below the bell; extend right into main content (sidebar bell is narrower than panel).
      let left = rect.left;
      if (left + panelWidth > viewportWidth - VIEWPORT_PADDING) {
        left = viewportWidth - panelWidth - VIEWPORT_PADDING;
      }
      left = Math.max(VIEWPORT_PADDING, left);

      let top = rect.bottom + PANEL_GAP;
      let openAbove = false;
      if (top + panelMaxHeight > viewportHeight - VIEWPORT_PADDING) {
        const aboveTop = rect.top - panelMaxHeight - PANEL_GAP;
        if (aboveTop >= VIEWPORT_PADDING) {
          top = aboveTop;
          openAbove = true;
        } else {
          top = Math.max(VIEWPORT_PADDING, viewportHeight - panelMaxHeight - VIEWPORT_PADDING);
        }
      }

      const bellCenterX = rect.left + rect.width / 2;
      const arrowLeft = Math.min(panelWidth - 24, Math.max(24, bellCenterX - left));

      setPanelStyle({
        top,
        left,
        width: panelWidth,
        arrowLeft,
        openAbove,
      });
    }

    updatePanelPosition();
    window.addEventListener('resize', updatePanelPosition);
    window.addEventListener('scroll', updatePanelPosition, true);

    return () => {
      window.removeEventListener('resize', updatePanelPosition);
      window.removeEventListener('scroll', updatePanelPosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    function handleOutsideClick(e) {
      const target = e.target;
      if (
        buttonRef.current?.contains(target)
        || panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const count = countData?.unread_count || 0;
  const items = data?.items || [];
  const loadError = error?.response?.data?.ERROR_DESCRIPTION || error?.message || null;

  const panel = open ? createPortal(
    <>
      <div
        className="fixed inset-0 z-[9998]"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Notifications"
        className="fixed z-[9999] animate-fade-in"
        style={{
          top: panelStyle.top,
          left: panelStyle.left,
          width: panelStyle.width,
        }}
      >
        <div
          className={`absolute w-3 h-3 rotate-45 bg-surface-800 border-slate-700/60 z-10 ${
            panelStyle.openAbove
              ? 'bottom-[-6px] border-r border-b'
              : 'top-[-6px] border-l border-t'
          }`}
          style={{ left: panelStyle.arrowLeft - 6 }}
        />
        <div className="relative bg-surface-800/95 backdrop-blur-xl border border-slate-700/60 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.65)] overflow-hidden ring-1 ring-white/5">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-700/40 bg-gradient-to-r from-surface-850/95 to-surface-800/90">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Notifications</span>
              {count > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full bg-brand-500/20 text-brand-300 text-[10px] font-bold">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </div>
            {count > 0 && (
              <button
                type="button"
                onClick={() => readAllMut.mutate()}
                className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[min(24rem,calc(100vh-8rem))] overflow-y-auto overscroll-contain">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400 text-sm animate-pulse">Loading notifications…</div>
            ) : isError ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-red-400 text-sm">{loadError || 'Failed to load notifications.'}</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors"
                >
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto mb-3">
                  <IconWell name="bell" tone="amber" size="lg" className="mx-auto" />
                </div>
                <p className="text-slate-200 text-sm font-medium">You&apos;re all caught up</p>
                <p className="text-xs text-slate-500 mt-1.5 max-w-[240px] mx-auto leading-relaxed">
                  New order, payment, and KYC alerts will appear here.
                </p>
              </div>
            ) : (
              items.map(n => (
                <div
                  key={n._id}
                  onClick={() => {
                    if (!n.is_read) readMut.mutate(n._id);
                    setOpen(false);
                    setViewing({
                      invoice_key: notification_invoice_key(n),
                      title: n.title,
                      body: n.body,
                      created_at: n.created_at,
                    });
                  }}
                  className={`flex gap-3 px-4 py-3.5 border-b border-slate-700/20 cursor-pointer transition-colors last:border-b-0 ${n.is_read ? 'hover:bg-slate-700/20' : 'bg-brand-900/15 hover:bg-brand-900/25'}`}
                >
                  <span className="flex-shrink-0 mt-0.5">
                    <IconWell
                      name={NOTIFICATION_CATEGORY_ICON[n.category] || 'bell'}
                      tone={NOTIFICATION_CATEGORY_TONE[n.category] || 'amber'}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm font-medium leading-tight ${n.is_read ? 'text-slate-300' : 'text-white'}`}>{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand-400 flex-shrink-0 mt-1.5 shadow-[0_0_6px_rgba(239,25,38,0.6)]" />}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-slate-600 mt-1.5">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>,
    document.body,
  ) : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(o => !o)}
        className={`group relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200 ${
          open
            ? 'text-amber-700 dark:text-amber-300 bg-amber-500/15 ring-1 ring-amber-500/30'
            : 'text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-500/10'
        }`}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Icon name="bell" className="w-5 h-5 group-hover:scale-110 transition-transform" />
        {count > 0 && (
          <span className="absolute top-0 right-0 w-5 h-5 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {panel}
      {viewing ? (
        <NotificationRecordView item={viewing} onClose={() => setViewing(null)} />
      ) : null}
    </>
  );
}
