import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-3xl',
  '3xl': 'max-w-5xl',
  '4xl': 'max-w-6xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const FIELD_SELECTOR = 'input, textarea, select, [role="combobox"], [contenteditable="true"]';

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
  const close_btn = root.querySelector('[data-modal-close]');
  const field = nodes.find((el) => el !== close_btn && el.matches(FIELD_SELECTOR));
  if (field) return field;
  const next = nodes.find((el) => el !== close_btn);
  return next || root;
}

/**
 * Generic modal.
 *
 * Props:
 *   title         — header text
 *   onClose       — called on Escape / backdrop click / × button
 *   size          — 'sm' | 'md' | 'lg' | 'xl' | '2xl'  (default 'md')
 *   banner        — optional non-scrolling alert strip under the header
 *                   (always visible; not inside the scrollable body)
 *   headerActions — optional node rendered in the header before the close button
 *                   (e.g. Edit on a read-only view)
 *   footer        — optional sticky footer node (replaces the default footer area)
 *   scrollable    — if true (default) the body area scrolls; the header,
 *                   banner, and footer stay fixed.
 */
export default function Modal({
  title,
  onClose,
  children,
  size = 'md',
  banner = null,
  headerActions = null,
  footer,
  scrollable = true,
  /** Stack above another open modal (e.g. decision over view). */
  stacked = false,
}) {
  const panel_ref = useRef(null);
  const previous_focus_ref = useRef(null);
  const on_close_ref = useRef(onClose);
  const title_id = useId();
  on_close_ref.current = onClose;

  // Trap focus on mount only. Parents often pass an inline onClose, so depending
  // on it would re-focus the close button after every keystroke.
  useEffect(() => {
    previous_focus_ref.current = document.activeElement;
    const panel = panel_ref.current;
    const focus_frame = requestAnimationFrame(() => {
      initial_focus_node(panel)?.focus?.();
    });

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
      const prev = previous_focus_ref.current;
      if (prev && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, []);

  return createPortal(
    <div
      className={`modal-overlay fixed inset-0 flex items-center justify-center p-4 animate-fade-in ${stacked ? 'z-[90]' : 'z-[80]'}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panel_ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title_id}
        tabIndex={-1}
        className={`modal-panel rounded-2xl w-full ${SIZE_CLASSES[size] || SIZE_CLASSES.md}
                    animate-slide-up flex flex-col outline-none`}
        style={{ maxHeight: '92vh' }}
      >
        {/* ── Sticky header ── */}
        <div className="px-6 py-4 border-b border-default flex items-center justify-between gap-3 flex-shrink-0">
          <h3 id={title_id} className="text-content font-semibold text-base min-w-0 truncate">{title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              data-modal-close
              className="text-content-subtle hover:text-content w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-surface-750 transition-all p-0 leading-none"
            >
              <Icon name="x" className="w-3.5 h-3.5 block" />
            </button>
          </div>
        </div>

        {/* ── Non-scrolling feedback banner (always in view) ── */}
        {banner ? (
          <div className="px-6 pt-4 flex-shrink-0 border-b border-default">
            {banner}
          </div>
        ) : null}

        {/* ── Scrollable body ── */}
        <div className={`p-6 ${scrollable ? 'overflow-y-auto flex-1 min-h-0' : ''}`}>
          {children}
        </div>

        {/* ── Optional sticky footer ── */}
        {footer && (
          <div className="px-6 py-4 border-t border-default flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
