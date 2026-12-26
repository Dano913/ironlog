/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../data/defaults.ts';
import { normalizeState } from './state.ts';
import type { GymAppState, RoutineTemplate, WeeklySchedule } from '../types/gym';

test('normalizeState preserva homeSchedule en el round-trip', () => {
  const base = createInitialState(false);
  const homeSchedule: WeeklySchedule = {
    0: 'rt_home_kb',
    1: null,
    2: 'rt_home_futsal',
    3: 'rt_home_kb',
    4: null,
    5: 'rt_home_bike',
    6: null,
  };
  const source: GymAppState = { ...base, homeSchedule: { ...homeSchedule } };
  // Simula el round-trip de persistencia (localStorage / exportBackupJSON).
  const parsed = JSON.parse(JSON.stringify(source)) as Partial<GymAppState>;
  const normalized = normalizeState(parsed);
  assert.deepEqual(normalized.homeSchedule, homeSchedule);
});

test('normalizeState conserva rutinas personalizadas del usuario', () => {
  const base = createInitialState(false);
  const custom: RoutineTemplate = {
    id: 'rt_custom_propia',
    name: 'Mi Rutina',
    color: 'sky',
    exercises: [],
  };
  const normalized = normalizeState({ ...base, routines: [...base.routines, custom] });
  assert.ok(normalized.routines.some((r) => r.id === 'rt_custom_propia'));
  assert.ok(normalized.routines.some((r) => r.id === base.routines[0].id));
});

test('normalizeState excluye syncKey de los datos parseados', () => {
  const base = createInitialState(false);
  const normalized = normalizeState({
    settings: { ...base.settings, syncKey: 'clave-no-debe-importarse' },
  });
  assert.equal(normalized.settings.syncKey, '');
});

test('normalizeState conserva syncKey solo desde preserveSyncSettings', () => {
  const base = createInitialState(false);
  const normalized = normalizeState(
    { settings: { ...base.settings, syncKey: 'clave-no-debe-importarse' } },
    { ...base.settings, syncKey: 'clave-de-sesion', autoCloudSync: true }
  );
  assert.equal(normalized.settings.syncKey, 'clave-de-sesion');
  assert.equal(normalized.settings.autoCloudSync, true);
});

test('createInitialState vacío y normalizeState sin updatedAt arrancan en 0 para no pisar datos remotos', () => {
  assert.equal(createInitialState(false).updatedAt, 0);
  assert.ok((createInitialState(true).updatedAt ?? 0) > 0);
  assert.equal(normalizeState({}).updatedAt, 0);
  assert.equal(normalizeState({ updatedAt: 123456 }).updatedAt, 123456);
});
