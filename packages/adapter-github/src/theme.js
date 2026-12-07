// @ts-check

/** @typedef {'light' | 'dark'} WiremarkTheme */

/**
 * Map GitHub's `<html data-color-mode>` to a wiremark theme.
 * "auto" (and pages without the attribute, e.g. raw views) follow the OS.
 * @param {string | undefined} colorMode
 * @param {boolean} prefersDark
 * @returns {WiremarkTheme}
 */
export function resolveTheme(colorMode, prefersDark) {
  if (colorMode === 'light') return 'light';
  if (colorMode === 'dark') return 'dark';
  return prefersDark ? 'dark' : 'light';
}
