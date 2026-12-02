/**
 * SearchableSelect — reusable theme-aware dropdown (react-select).
 *
 * - Menu border/radius matches the control
 * - When searchable, a search input sits above the option list
 * - Menu open state is controlled so focusing the menu search does not auto-close
 * - size: "md" (forms) | "sm" (filter bars)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Select, { components } from 'react-select';
import { SEARCH_SELECT_STYLES, COMPACT_SELECT_STYLES } from '../../lib/searchSelectStyles';
import Icon from './Icon';

const DEFAULT_SEARCH_THRESHOLD = 1;

function normalizeOptions(options) {
  return (options || []).map((opt) => (
    typeof opt === 'string'
      ? { value: opt, label: opt }
      : { value: opt.value, label: opt.label ?? String(opt.value ?? '') }
  ));
}

function buildStyles({ hasError, size }) {
  const baseStyles = size === 'sm' ? COMPACT_SELECT_STYLES : SEARCH_SELECT_STYLES;

  return {
    ...baseStyles,
    control: (base, state) => {
      const focused = state.isFocused || state.menuIsOpen;
      let borderColor = 'rgb(var(--border-default) / 0.7)';
      if (hasError) borderColor = 'rgba(239, 68, 68, 0.5)';
      else if (focused) borderColor = 'rgba(220, 38, 38, 0.55)';

      const sized = baseStyles.control(base, state);
      return {
        ...sized,
        height: sized.height || sized.minHeight,
        flexWrap: 'nowrap',
        borderColor,
        boxShadow: hasError
          ? '0 0 0 3px rgba(239, 68, 68, 0.12)'
          : focused
            ? '0 0 0 3px rgba(220, 38, 38, 0.15)'
            : (sized.boxShadow || 'inset 0 2px 4px 0 rgb(15 23 42 / 0.04)'),
        '&:hover': {
          borderColor: hasError
            ? 'rgba(239, 68, 68, 0.5)'
            : focused
              ? 'rgba(220, 38, 38, 0.55)'
              : 'rgb(var(--border-strong) / 0.6)',
        },
      };
    },
    menu: (base) => ({
      ...baseStyles.menu(base),
      border: '1px solid rgba(220, 38, 38, 0.55)',
      borderRadius: '0.5rem',
      marginTop: 4,
      marginBottom: 4,
      backgroundColor: 'rgb(var(--surface-800))',
      boxShadow: 'var(--shadow-card)',
      overflow: 'hidden',
      zIndex: 50,
    }),
    menuList: (base) => ({
      ...baseStyles.menuList(base),
      padding: 0,
      maxHeight: size === 'sm' ? 220 : 280,
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 10000,
    }),
    option: (base, state) => ({
      ...baseStyles.option(base, state),
      fontSize: size === 'sm' ? '0.75rem' : '0.875rem',
      margin: '0 4px',
      width: 'calc(100% - 8px)',
    }),
    placeholder: (base) => ({
      ...baseStyles.placeholder(base),
      fontSize: size === 'sm' ? '0.75rem' : '0.875rem',
      textTransform: 'capitalize',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      maxWidth: '100%',
    }),
    singleValue: (base) => ({
      ...baseStyles.singleValue(base),
      fontSize: size === 'sm' ? '0.75rem' : '0.875rem',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      maxWidth: '100%',
    }),
    input: (base) => ({
      ...baseStyles.input(base),
      // Keep control input for a11y/focus, but hide it — search lives in the menu
      opacity: 0,
      width: 0,
      maxWidth: 0,
      margin: 0,
      padding: 0,
      position: 'absolute',
    }),
  };
}

function MenuListWithSearch(props) {
  const { selectProps, children } = props;
  const size = selectProps.selectSize || 'md';
  const showSearch = Boolean(selectProps.isSearchable);
  const searchRef = selectProps.menuSearchRef;

  return (
    <components.MenuList {...props}>
      {showSearch && (
        <div
          className="sticky top-0 z-10 px-2 pt-2 pb-1.5 bg-[rgb(var(--surface-800))] border-b border-[rgb(var(--border-default)/0.55)]"
          onMouseDown={(e) => {
            // Keep select from treating this as an outside/blur close
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <div className="relative">
            <Icon
              name="search"
              className="w-3.5 h-3.5 text-content-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchRef}
              type="text"
              value={selectProps.inputValue || ''}
              onChange={(e) => {
                selectProps.onInputChange(e.target.value, { action: 'input-change' });
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  selectProps.onMenuClose?.();
                  return;
                }
                // Allow typing without react-select stealing keys
                e.stopPropagation();
              }}
              placeholder="Search…"
              aria-label="Search options"
              className={`w-full rounded-md bg-[rgb(var(--surface-750))] border border-[rgb(var(--border-default)/0.7)] text-content placeholder:text-content-subtle focus:outline-none focus:border-red-500/60 pl-8 pr-2 ${
                size === 'sm' ? 'py-1.5 text-xs' : 'py-2 text-sm'
              }`}
            />
          </div>
        </div>
      )}
      <div className={showSearch ? 'p-1 pt-1.5' : 'p-1'}>
        {children}
      </div>
    </components.MenuList>
  );
}

const selectComponents = {
  MenuList: MenuListWithSearch,
};

export default function SearchableSelect({
  options = [],
  value,
  onChange,
  name,
  onBlur,
  placeholder = 'Select…',
  isClearable = false,
  isDisabled = false,
  isLoading = false,
  /** When omitted, search enables once options.length >= searchThreshold */
  isSearchable,
  searchThreshold = DEFAULT_SEARCH_THRESHOLD,
  size = 'md',
  hasError = false,
  filterOption,
  inputId,
  className = '',
  menuPlacement = 'auto',
}) {
  const wrapRef = useRef(null);
  const menuSearchRef = useRef(null);
  const [menuIsOpen, setMenuIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');

  const normalizedOptions = useMemo(() => normalizeOptions(options), [options]);
  const selected = useMemo(() => {
    if (value === null || value === undefined || value === '') {
      return normalizedOptions.find((o) => o.value === '') || null;
    }
    return normalizedOptions.find((o) => String(o.value) === String(value)) || null;
  }, [normalizedOptions, value]);

  const searchable = typeof isSearchable === 'boolean'
    ? isSearchable
    : normalizedOptions.length >= searchThreshold;

  const styles = useMemo(
    () => buildStyles({ hasError, size }),
    [hasError, size],
  );

  function closeMenu() {
    setMenuIsOpen(false);
    setInputValue('');
  }

  useEffect(() => {
    if (!menuIsOpen) return undefined;

    function handlePointerDown(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (wrapRef.current?.contains(target)) return;
      if (target.closest?.('.sp-select__menu')) return;
      closeMenu();
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') closeMenu();
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuIsOpen]);

  // Focus menu search after open — safe because menuIsOpen is controlled
  useEffect(() => {
    if (!menuIsOpen || !searchable) return undefined;
    const frame = window.requestAnimationFrame(() => {
      menuSearchRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [menuIsOpen, searchable]);

  function handleChange(opt) {
    const nextValue = opt == null ? '' : opt.value;
    if (onChange) {
      if (name) onChange({ target: { name, value: nextValue } });
      else onChange(nextValue);
    }
    closeMenu();
  }

  function handleInputChange(next, meta) {
    if (meta.action === 'input-change') {
      setInputValue(next);
      return;
    }
    // Ignore react-select clearing input on blur/close — we own that state
  }

  return (
    <div ref={wrapRef} className={className || undefined}>
      <Select
        inputId={inputId}
        classNamePrefix="sp-select"
        options={normalizedOptions}
        value={selected}
        onChange={handleChange}
        onBlur={onBlur}
        placeholder={placeholder}
        isClearable={isClearable}
        isDisabled={isDisabled}
        isLoading={isLoading}
        isSearchable={searchable}
        filterOption={filterOption}
        styles={styles}
        components={selectComponents}
        selectSize={size}
        menuSearchRef={menuSearchRef}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        menuIsOpen={menuIsOpen}
        onMenuOpen={() => setMenuIsOpen(true)}
        onMenuClose={() => {
          // Ignore blur-driven closes; outside click / select / Escape call closeMenu()
        }}
        menuPlacement={menuPlacement}
        menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
        menuPosition="fixed"
        closeMenuOnSelect
        blurInputOnSelect={false}
        tabSelectsValue={false}
        noOptionsMessage={({ inputValue: q }) => (
          q ? `No matches for “${q}”` : 'No options'
        )}
      />
    </div>
  );
}
