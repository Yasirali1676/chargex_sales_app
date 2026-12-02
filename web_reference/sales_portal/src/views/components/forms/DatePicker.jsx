/**
 * DatePicker — themed calendar with month + year dropdowns (no native date drill-down).
 * Value is always ISO `yyyy-MM-dd` (or '').
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import Icon from '../Icon';
import { joinClasses } from './formUtils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parse_iso_date(value) {
  if (!value || typeof value !== 'string') return null;
  const parsed = parseISO(value.slice(0, 10));
  return isValid(parsed) ? startOfDay(parsed) : null;
}

function to_iso(date) {
  if (!date || !isValid(date)) return '';
  return format(date, 'yyyy-MM-dd');
}

function display_label(value, placeholder) {
  const date = parse_iso_date(value);
  if (!date) return placeholder || 'Select date';
  return format(date, 'dd/MM/yyyy');
}

function year_options(center_year, min_date, max_date) {
  const min_y = min_date ? min_date.getFullYear() : center_year - 40;
  const max_y = max_date ? max_date.getFullYear() : center_year + 20;
  const years = [];
  for (let y = max_y; y >= min_y; y -= 1) years.push(y);
  return years;
}

function is_disabled_day(day, min_date, max_date) {
  if (min_date && isBefore(day, min_date)) return true;
  if (max_date && isAfter(day, max_date)) return true;
  return false;
}

export default function DatePicker({
  id,
  name,
  value = '',
  onChange,
  onBlur,
  disabled = false,
  required = false,
  placeholder = 'dd/mm/yyyy',
  min,
  max,
  clearable = true,
  className,
  inputClassName,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}) {
  const auto_id = useId();
  const field_id = id || auto_id;
  const root_ref = useRef(null);
  const button_ref = useRef(null);
  const panel_ref = useRef(null);

  const selected = useMemo(() => parse_iso_date(value), [value]);
  const min_date = useMemo(() => parse_iso_date(min), [min]);
  const max_date = useMemo(() => parse_iso_date(max), [max]);

  const [open, setOpen] = useState(false);
  /** Exclusive header menu: null | 'month' | 'year' */
  const [header_menu, setHeaderMenu] = useState(null);
  const [view_month, setViewMonth] = useState(() => selected || startOfDay(new Date()));
  const [panel_style, setPanelStyle] = useState(null);
  const header_list_ref = useRef(null);

  useEffect(() => {
    if (!open) {
      setHeaderMenu(null);
      return;
    }
    setViewMonth(selected || startOfDay(new Date()));
  }, [open, selected]);

  useEffect(() => {
    if (!header_menu || !header_list_ref.current) return;
    const active = header_list_ref.current.querySelector('[data-active="true"]');
    active?.scrollIntoView({ block: 'center' });
  }, [header_menu, view_month]);

  useEffect(() => {
    if (!open) return undefined;

    function position_panel() {
      const trigger = button_ref.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const panel_w = Math.max(rect.width, 288);
      const gap = 6;
      const prefer_below = rect.bottom + 320 + gap < window.innerHeight;
      const top = prefer_below ? rect.bottom + gap : Math.max(8, rect.top - 320 - gap);
      let left = rect.left;
      if (left + panel_w > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - panel_w - 8);
      }
      setPanelStyle({
        position: 'fixed',
        top,
        left,
        width: panel_w,
        zIndex: 9999,
      });
    }

    position_panel();
    const frame = requestAnimationFrame(position_panel);
    window.addEventListener('resize', position_panel);
    window.addEventListener('scroll', position_panel, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', position_panel);
      window.removeEventListener('scroll', position_panel, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function on_pointer_down(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (root_ref.current?.contains(target)) return;
      if (panel_ref.current?.contains(target)) return;
      setOpen(false);
    }
    function on_key_down(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', on_pointer_down);
    document.addEventListener('keydown', on_key_down);
    return () => {
      document.removeEventListener('mousedown', on_pointer_down);
      document.removeEventListener('keydown', on_key_down);
    };
  }, [open]);

  function emit(next_iso) {
    if (!onChange) return;
    onChange({
      target: {
        name: name || '',
        value: next_iso,
        type: 'date',
      },
      currentTarget: {
        name: name || '',
        value: next_iso,
      },
    });
  }

  function pick_day(day) {
    if (is_disabled_day(day, min_date, max_date)) return;
    emit(to_iso(day));
    setOpen(false);
    onBlur?.({ target: { name: name || '', value: to_iso(day) } });
  }

  function clear_value(event) {
    event.stopPropagation();
    emit('');
    setOpen(false);
  }

  function go_today() {
    const today = startOfDay(new Date());
    if (is_disabled_day(today, min_date, max_date)) return;
    setViewMonth(today);
    emit(to_iso(today));
    setOpen(false);
  }

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(view_month));
    const end = endOfWeek(endOfMonth(view_month));
    return eachDayOfInterval({ start, end });
  }, [view_month]);

  const years = useMemo(
    () => year_options(view_month.getFullYear(), min_date, max_date),
    [view_month, min_date, max_date],
  );

  const has_value = Boolean(selected);
  const label = display_label(value, placeholder);

  return (
    <div ref={root_ref} className={joinClasses('relative', className)}>
      <button
        ref={button_ref}
        type="button"
        id={field_id}
        name={name}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-required={required || undefined}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={joinClasses(
          'input w-full flex items-center gap-2 text-left cursor-pointer',
          !has_value && 'text-content-subtle',
          inputClassName,
        )}
      >
        <Icon name="calendar" className="w-4 h-4 text-content-subtle shrink-0" />
        <span className="flex-1 truncate font-medium tabular-nums">{label}</span>
        {clearable && has_value && !disabled ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Clear date"
            className="inline-flex items-center justify-center w-5 h-5 rounded text-content-subtle hover:text-content hover:bg-surface-700/60"
            onClick={clear_value}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') clear_value(e);
            }}
          >
            <Icon name="x" className="w-3.5 h-3.5" />
          </span>
        ) : null}
      </button>

      {open && createPortal(
        <div
          ref={panel_ref}
          role="dialog"
          aria-label="Choose date"
          style={panel_style || { position: 'fixed', visibility: 'hidden' }}
          className="rounded-xl border border-default bg-surface-850 shadow-2xl shadow-black/20 dark:shadow-black/50 p-3 space-y-3"
        >
          <div className="relative z-10 flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous month"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-default bg-surface-900 text-content-muted hover:text-content hover:border-brand-500/40"
              onClick={() => {
                setHeaderMenu(null);
                setViewMonth((m) => addMonths(m, -1));
              }}
            >
              <Icon name="chevronLeft" className="w-4 h-4" />
            </button>

            <div className="relative flex-1 min-w-0">
              <button
                type="button"
                aria-label="Month"
                aria-expanded={header_menu === 'month'}
                aria-haspopup="listbox"
                className="w-full flex items-center justify-between gap-1 bg-surface-900 border border-default rounded-lg px-2 py-1.5 text-xs font-semibold text-content hover:border-brand-500/40 focus:outline-none focus:border-red-500/50"
                onClick={() => setHeaderMenu((m) => (m === 'month' ? null : 'month'))}
              >
                <span className="truncate">{MONTHS[view_month.getMonth()]}</span>
                <Icon name="chevronDown" className="w-3 h-3 text-content-subtle shrink-0" />
              </button>
              {header_menu === 'month' ? (
                <ul
                  ref={header_list_ref}
                  role="listbox"
                  aria-label="Select month"
                  className="absolute left-0 top-full z-50 mt-1 w-full max-h-36 overflow-y-auto rounded-xl border border-default bg-surface-850 py-1 shadow-xl"
                >
                  {MONTHS.map((label_month, idx) => {
                    const active = idx === view_month.getMonth();
                    return (
                      <li key={label_month} role="option" aria-selected={active}>
                        <button
                          type="button"
                          data-active={active ? 'true' : undefined}
                          className={joinClasses(
                            'w-full px-2.5 py-1.5 text-left text-xs font-semibold transition',
                            active
                              ? 'bg-red-600 text-white'
                              : 'text-content-muted hover:bg-brand-500/10 hover:text-content',
                          )}
                          onClick={() => {
                            setViewMonth((m) => new Date(m.getFullYear(), idx, 1));
                            setHeaderMenu(null);
                          }}
                        >
                          {label_month}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>

            <div className="relative w-[5.5rem] shrink-0">
              <button
                type="button"
                aria-label="Year"
                aria-expanded={header_menu === 'year'}
                aria-haspopup="listbox"
                className="w-full flex items-center justify-between gap-1 bg-surface-900 border border-default rounded-lg px-2 py-1.5 text-xs font-semibold text-content hover:border-brand-500/40 focus:outline-none focus:border-red-500/50"
                onClick={() => setHeaderMenu((m) => (m === 'year' ? null : 'year'))}
              >
                <span className="tabular-nums">{view_month.getFullYear()}</span>
                <Icon name="chevronDown" className="w-3 h-3 text-content-subtle shrink-0" />
              </button>
              {header_menu === 'year' ? (
                <ul
                  ref={header_list_ref}
                  role="listbox"
                  aria-label="Select year"
                  className="absolute right-0 top-full z-50 mt-1 w-full max-h-36 overflow-y-auto rounded-xl border border-default bg-surface-850 py-1 shadow-xl"
                >
                  {years.map((year) => {
                    const active = year === view_month.getFullYear();
                    return (
                      <li key={year} role="option" aria-selected={active}>
                        <button
                          type="button"
                          data-active={active ? 'true' : undefined}
                          className={joinClasses(
                            'w-full px-2.5 py-1.5 text-left text-xs font-semibold tabular-nums transition',
                            active
                              ? 'bg-red-600 text-white'
                              : 'text-content-muted hover:bg-brand-500/10 hover:text-content',
                          )}
                          onClick={() => {
                            setViewMonth((m) => new Date(year, m.getMonth(), 1));
                            setHeaderMenu(null);
                          }}
                        >
                          {year}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>

            <button
              type="button"
              aria-label="Next month"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-default bg-surface-900 text-content-muted hover:text-content hover:border-brand-500/40"
              onClick={() => {
                setHeaderMenu(null);
                setViewMonth((m) => addMonths(m, 1));
              }}
            >
              <Icon name="chevronRight" className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-content-subtle py-1">
                {d}
              </div>
            ))}
            {days.map((day) => {
              const in_month = isSameMonth(day, view_month);
              const is_selected = selected && isSameDay(day, selected);
              const is_today = isSameDay(day, new Date());
              const day_disabled = is_disabled_day(day, min_date, max_date);
              return (
                <button
                  key={to_iso(day)}
                  type="button"
                  disabled={day_disabled}
                  onClick={() => pick_day(day)}
                  className={joinClasses(
                    'h-8 rounded-lg text-xs font-medium tabular-nums transition',
                    !in_month && 'text-content-subtle/50',
                    in_month && !is_selected && 'text-content hover:bg-brand-500/10',
                    is_today && !is_selected && 'ring-1 ring-inset ring-default',
                    is_selected && 'bg-red-600 text-white shadow-sm shadow-red-950/30',
                    day_disabled && 'opacity-30 cursor-not-allowed hover:bg-transparent',
                  )}
                >
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-default">
            {clearable ? (
              <button
                type="button"
                className="text-xs font-semibold text-content-muted hover:text-content px-2 py-1"
                onClick={(e) => clear_value(e)}
              >
                Clear
              </button>
            ) : <span />}
            <button
              type="button"
              className="text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-500 px-2 py-1"
              onClick={go_today}
            >
              Today
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
