/**
 * Theme system constants — ChargeX Sales Portal
 * Single source of truth for theme preference keys and values.
 */

export const THEME_STORAGE_KEY = 'sales-portal-theme';

export const THEME_LIGHT = 'light';
export const THEME_DARK = 'dark';

/** Valid persisted theme values */
export const THEME_VALUES = Object.freeze([THEME_LIGHT, THEME_DARK]);

export function isValidTheme(value) {
  return THEME_VALUES.includes(value);
}
