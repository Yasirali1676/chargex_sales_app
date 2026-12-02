/**
 * SuccessToast — fixed top-right success notice (auto-dismiss).
 */
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

export default function SuccessToast({
  message,
  title = 'Success',
  durationMs = 5000,
  onClose,
  variant = 'success',
}) {
  useEffect(() => {
    if (!message || !onClose) return undefined;
    const timer = window.setTimeout(() => onClose(), durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onClose]);

  if (!message || typeof document === 'undefined') return null;

  const isError = variant === 'error';
  const borderClass = isError
    ? 'border-red-300 dark:border-red-500/35'
    : 'border-emerald-300 dark:border-emerald-500/35';
  const iconWrapClass = isError
    ? 'bg-red-100 border-red-200 text-red-700 dark:bg-red-500/15 dark:border-red-500/25 dark:text-red-400'
    : 'bg-emerald-100 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400';
  const titleClass = 'text-slate-900 dark:text-white capitalize';
  const messageClass = isError
    ? 'text-red-800 dark:text-red-200/90 capitalize'
    : 'text-emerald-800 dark:text-emerald-200/90 capitalize';
  const barTrackClass = isError
    ? 'bg-red-200 dark:bg-red-500/20'
    : 'bg-emerald-200 dark:bg-emerald-500/20';
  const barFillClass = isError
    ? 'bg-red-600 dark:bg-red-400/80'
    : 'bg-emerald-600 dark:bg-emerald-400/80';

  return createPortal(
    <div
      className="fixed top-4 right-4 z-[100] w-[min(22rem,calc(100vw-2rem))] animate-slide-up"
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div className={`rounded-xl border ${borderClass} bg-white dark:bg-surface-850 shadow-xl shadow-black/10 dark:shadow-black/40 overflow-hidden`}>
        <div className="flex items-start gap-3 px-4 py-3.5">
          <div className={`mt-0.5 w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${iconWrapClass}`}>
            <Icon name={isError ? 'warning' : 'checkCircle'} className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold ${titleClass}`}>{title}</p>
            <p className={`text-xs mt-0.5 leading-relaxed ${messageClass}`}>{message}</p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-surface-700 transition-colors flex-shrink-0"
              aria-label="Dismiss"
            >
              <Icon name="x" className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className={`h-0.5 ${barTrackClass}`}>
          <div
            className={`h-full ${barFillClass} origin-left`}
            style={{
              animation: `toastProgress ${Math.max(durationMs, 1)}ms linear forwards`,
            }}
          />
        </div>
      </div>
      <style>{`
        @keyframes toastProgress {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
      `}</style>
    </div>,
    document.body,
  );
}
