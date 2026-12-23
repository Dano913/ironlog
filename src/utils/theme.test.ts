/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  THEME_STORAGE_KEY,
  getThemeColor,
  normalizeTheme,
  readStoredTheme,
  writeStoredTheme,
} from './theme.ts';

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('normalizeTheme devuelve dark por defecto y acepta light', () => {
  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme(''), 'dark');
  assert.equal(normalizeTheme(null), 'dark');
  assert.equal(normalizeTheme('beige'), 'dark');
});

test('getThemeColor devuelve negro en oscuro y beige en claro', () => {
  assert.equal(getThemeColor('dark'), THEME_COLOR_DARK);
  assert.equal(getThemeColor('light'), THEME_COLOR_LIGHT);
});

test('readStoredTheme y writeStoredTheme persisten la preferencia sin fallar', () => {
  const store = makeMemoryStorage();
  assert.equal(readStoredTheme(store), 'dark');

  writeStoredTheme('light', store);
  assert.equal(store.getItem(THEME_STORAGE_KEY), 'light');
  assert.equal(readStoredTheme(store), 'light');

  writeStoredTheme('dark', store);
  assert.equal(readStoredTheme(store), 'dark');
});

test('readStoredTheme tolera errores de almacenamiento y devuelve dark', () => {
  const broken = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(readStoredTheme(broken), 'dark');
  assert.doesNotThrow(() => writeStoredTheme('light', broken));
});
