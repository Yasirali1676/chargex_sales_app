import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  THEME_DARK,
  THEME_LIGHT,
  THEME_STORAGE_KEY,
  isValidTheme,
} from '../constants/themeConfig';

const ThemeContext = createContext(null);

const MEDIA_QUERY_DARK = '(prefers-color-scheme: dark)';

/**
 * OS preference helper (optional). Portal defaults to light unless the user
 * has explicitly saved a theme — dark is opt-in via the theme toggle.
 */
export function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return THEME_LIGHT;
  return window.matchMedia(MEDIA_QUERY_DARK).matches ? THEME_DARK : THEME_LIGHT;
}

export function getStoredTheme() {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Light-first: stored preference wins; otherwise bright / white canvas. */
export function resolveInitialTheme() {
  return getStoredTheme() ?? THEME_LIGHT;
}

function applyThemeClass(theme) {
  const root = document.documentElement;
  const isDark = theme === THEME_DARK;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  root.dataset.theme = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#0F0F0F' : '#ffffff');
  }
}

function persistTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore quota / private mode */
  }
}

/**
 * Centralized light/dark theme provider.
 * Persists when the user explicitly chooses a theme.
 * Default canvas is light; dark is optional via ThemeToggle.
 */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => resolveInitialTheme());

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  const setTheme = useCallback((next) => {
    if (!isValidTheme(next)) return;
    persistTheme(next);
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === THEME_DARK ? THEME_LIGHT : THEME_DARK;
      persistTheme(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === THEME_DARK,
      isLight: theme === THEME_LIGHT,
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
