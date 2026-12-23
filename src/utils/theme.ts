export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'kova_theme';
export const THEME_COLOR_DARK = '#0a0a0a';
export const THEME_COLOR_LIGHT = '#f5f0e6';

export function normalizeTheme(value: unknown): ThemeMode {
  return value === 'light' ? 'light' : 'dark';
}

export function getThemeColor(theme: ThemeMode): string {
  return theme === 'light' ? THEME_COLOR_LIGHT : THEME_COLOR_DARK;
}

export function readStoredTheme(storage?: Pick<Storage, 'getItem'> | null): ThemeMode {
  try {
    const store = storage !== undefined ? storage : typeof localStorage !== 'undefined' ? localStorage : null;
    if (!store) return 'dark';
    return normalizeTheme(store.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'dark';
  }
}

export function writeStoredTheme(
  theme: ThemeMode,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage !== undefined ? storage : typeof localStorage !== 'undefined' ? localStorage : null;
    if (!store) return;
    store.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors (private mode / quota)
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', getThemeColor(theme));
  }
}
