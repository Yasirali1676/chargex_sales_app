import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

const WIDTH_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function is_visible_focusable(el) {
  if (!el || el.getAttribute('aria-hidden') === 'true') return false;
  return el.offsetParent !== null || el === document.activeElement;
}

function focusable_nodes(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)).filter(is_visible_focusable);
}

function initial_focus_node(root) {
  if (!root) return null;
  const nodes = focusable_nodes(root);
  const close_btn = root.querySelector('[data-drawer-close]');
  const next = nodes.find((el) => el !== close_btn);
  return next || close_btn || root;
}

/**
 * Right-side drawer (industry-standard slide-over).
 *
 * Props:
 *   title       — header text
 *   subtitle    — optional muted line under the title
 *   onClose     — Escape / backdrop / ×
 *   width       — 'sm' | 'md' | 'lg' | 'xl' (default 'lg')
 *   footer      — sticky footer
 *   headerExtra — optional node beside the title (badges, etc.)
 */
export default function SideDrawer({
  title,
  subtitle = null,
  onClose,
  children,
  width = 'lg',
  footer = null,
  headerExtra = null,
}) {
  const panel_ref = useRef(null);
  const previous_focus_ref = useRef(null);
  const on_close_ref = useRef(onClose);
  const title_id = useId();
  on_close_ref.current = onClose;

  useEffect(() => {
    previous_focus_ref.current = document.activeElement;
    const panel = panel_ref.current;
    const focus_frame = requestAnimationFrame(() => {
      initial_focus_node(panel)?.focus?.();
    });

    const previous_overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handle_key(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        on_close_ref.current?.();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable_nodes(panel);
      if (!items.length) {
        e.preventDefault();
        panel?.focus?.();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handle_key);
    return () => {
      cancelAnimationFrame(focus_frame);
      window.removeEventListener('keydown', handle_key);
      document.body.style.overflow = previous_overflow;
      const prev = previous_focus_ref.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end" role="presentation">
      <button
        type="button"
        aria-label="Close drawer backdrop"
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fade-in border-0 cursor-default"
        onClick={onClose}
      />
      <div
        ref={panel_ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title_id}
        tabIndex={-1}
        className={`relative h-full w-full ${WIDTH_CLASSES[width] || WIDTH_CLASSES.lg}
          flex flex-col outline-none animate-drawer-in
          bg-surface-800 border-l border-default shadow-2xl shadow-black/40`}
      >
        <div className="flex-shrink-0 px-5 sm:px-6 py-4 border-b border-default bg-surface-750/90">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h3 id={title_id} className="text-content font-semibold text-base tracking-tight capitalize">
                {title}
              </h3>
              {subtitle ? (
                <p className="text-xs text-content-muted leading-relaxed capitalize">{subtitle}</p>
              ) : null}
              {headerExtra ? <div className="pt-2">{headerExtra}</div> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              data-drawer-close
              className="shrink-0 text-content-muted hover:text-content w-8 h-8 inline-flex items-center justify-center rounded-lg
                border border-transparent hover:border-default hover:bg-brand-500/10 transition-colors"
            >
              <Icon name="x" className="w-4 h-4 block" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5 bg-surface-800">
          {children}
        </div>

        {footer ? (
          <div className="flex-shrink-0 px-5 sm:px-6 py-4 border-t border-default bg-surface-750/80">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
