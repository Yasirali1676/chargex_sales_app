import React, { useId } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { THEME_DARK, THEME_LIGHT } from '../../constants/themeConfig';

function IconSun({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function IconMoon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 14.5A8.5 8.5 0 1 1 9.5 3 7 7 0 0 0 21 14.5z"
      />
    </svg>
  );
}

/**
 * Accessible theme toggle — sun/moon switch for header and auth pages.
 */
export default function ThemeToggle({ className = '', compact = false }) {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();
  const labelId = useId();

  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-surface-600/70 bg-surface-800 text-secondary hover:text-primary hover:bg-surface-750 transition-all duration-250 ease-premium focus:outline-none focus-visible:ring-2 focus-visible:ring-chargex-red ${className}`}
        aria-label={label}
        title={label}
      >
        <span className="relative flex h-4 w-4 items-center justify-center">
          <IconSun
            className={`absolute w-4 h-4 transition-all duration-300 ease-premium ${
              isDark ? 'scale-0 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100 text-amber-500'
            }`}
          />
          <IconMoon
            className={`absolute w-4 h-4 transition-all duration-300 ease-premium ${
              isDark ? 'scale-100 rotate-0 opacity-100 text-sky-300' : 'scale-0 -rotate-90 opacity-0'
            }`}
          />
        </span>
      </button>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <span id={labelId} className="sr-only">
        Color theme
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-labelledby={labelId}
        aria-label={label}
        title={label}
        onClick={toggleTheme}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setTheme(THEME_LIGHT);
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            setTheme(THEME_DARK);
          }
        }}
        className="group relative inline-flex h-9 w-[4.25rem] items-center rounded-full border border-surface-600/70 bg-surface-800 p-1 shadow-soft transition-colors duration-250 ease-premium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-900"
      >
        <span
          className={`absolute inset-0 rounded-full transition-opacity duration-250 ${
            isDark ? 'bg-sky-500/10' : 'bg-amber-500/10'
          }`}
          aria-hidden="true"
        />
        <span
          className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-surface-750 text-primary shadow-soft transition-transform duration-300 ease-premium ${
            isDark ? 'translate-x-[1.85rem]' : 'translate-x-0'
          }`}
        >
          {isDark ? (
            <IconMoon className="w-3.5 h-3.5 text-sky-300" />
          ) : (
            <IconSun className="w-3.5 h-3.5 text-amber-500" />
          )}
        </span>
        <span className="sr-only">{theme === THEME_DARK ? 'Dark' : 'Light'} mode</span>
      </button>
    </div>
  );
}
