/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../data/defaults.ts';
import type { GymAppState, UserSettings } from '../types/gym';
import { SYNC_API_BASE, SYNC_SCHEMA_VERSION, encryptPayload } from './syncCrypto.ts';
import {
  decideAutoSyncAction,
  decodeSyncCode,
  encodeSyncCode,
  isSyncOnlySettingsPatch,
  normalizeSyncPassphrase,
  pullCloudSync,
  pushCloudSync,
  shouldScheduleAutoPush,
} from './sync.ts';

function makeState(
  overrides?: Partial<Omit<GymAppState, 'settings'>> & { settings?: Partial<UserSettings> }
): GymAppState {
  const base = createInitialState(false);
  return {
    ...base,
    ...overrides,
    settings: { ...base.settings, ...(overrides?.settings ?? {}) },
  };
}

/** Codifica texto en base64 a partir de UTF-8 (igual que encodeSyncCode). */
function toB64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

test('normalizeSyncPassphrase recorta y pasa a minúsculas', () => {
  assert.equal(normalizeSyncPassphrase('  MiClaveSecreta  '), 'miclavesecreta');
  assert.equal(normalizeSyncPassphrase('ABC'), 'abc');
  assert.equal(normalizeSyncPassphrase('Clave Con Espacios'), 'clave con espacios');
});

test('encodeSyncCode excluye syncKey y hace round-trip', async () => {
  const state = makeState({ settings: { syncKey: 'CLAVE-SECRETA-SYNC' } });
  state.routines[0] = { ...state.routines[0], name: 'Rutina-Marcador-123' };

  const code = await encodeSyncCode(state);
  assert.ok(code.startsWith('IRONLOG1:'));
  assert.ok(!code.includes('CLAVE-SECRETA-SYNC'));

  const decoded = await decodeSyncCode(code);
  assert.equal(decoded.settings.syncKey, undefined);
  assert.equal(decoded.routines[0].name, 'Rutina-Marcador-123');
  assert.equal(decoded.exercises.length, state.exercises.length);
  assert.equal(decoded.routines.length, state.routines.length);
});

test('decodeSyncCode acepta JSON crudo sin prefijo', async () => {
  const state = makeState();
  const decoded = await decodeSyncCode(JSON.stringify(state));
  assert.equal(decoded.version, state.version);
  assert.ok(Array.isArray(decoded.exercises));
});

test('decodeSyncCode decodifica códigos B64 sin compresión', async () => {
  const state = makeState();
  const code = `IRONLOG1:B64:${toB64(JSON.stringify(state))}`;
  const decoded = await decodeSyncCode(code);
  assert.equal(decoded.version, state.version);
  assert.ok(Array.isArray(decoded.exercises));
  assert.ok(Array.isArray(decoded.routines));
});

test('decodeSyncCode rechaza JSON crudo sin array de ejercicios', async () => {
  await assert.rejects(() => decodeSyncCode('{"routines":[]}'), /no válido/);
  await assert.rejects(() => decodeSyncCode('{"foo":123}'), /no válido/);
});

test('decodeSyncCode rechaza códigos con base64 corrupto o payload inválido', async () => {
  // base64 corrupto provoca un error de decodificación
  await assert.rejects(() => decodeSyncCode('IRONLOG1:B64:%%%'));
  // payload JSON sin arrays requeridos
  const bad = `IRONLOG1:B64:${toB64(JSON.stringify({ routines: [] }))}`;
  await assert.rejects(() => decodeSyncCode(bad), /no contiene datos válidos/);
});

test('decodeSyncCode rechaza schemaVersion no soportada en JSON crudo y IRONLOG1', async () => {
  const future = { ...makeState(), schemaVersion: 99 };
  await assert.rejects(() => decodeSyncCode(JSON.stringify(future)), /no soportada/);
  const code = `IRONLOG1:B64:${toB64(JSON.stringify(future))}`;
  await assert.rejects(() => decodeSyncCode(code), /no soportada/);
});

test('pushCloudSync exige frase de al menos 6 caracteres', async () => {
  const res = await pushCloudSync('tok', 'abc', makeState());
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /al menos 6/);
});

test('pullCloudSync exige frase de al menos 6 caracteres', async () => {
  const res = await pullCloudSync('tok', '   ab   ');
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /al menos 6/);
});

test('pushCloudSync cifra el payload y excluye datos en claro del cuerpo', async () => {
  const state = makeState({ settings: { syncKey: 'SECRETO-SYNC-MARCADOR' } });
  state.routines[0] = { ...state.routines[0], name: 'MARCADOR-PLANO-123' };

  const calls: Array<{ url: string; method: string | undefined; body: string }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, opts: RequestInit = {}) => {
    calls.push({ url: String(url), method: opts.method, body: String(opts.body ?? '') });
    return new Response(JSON.stringify({ ok: true, version: 7, updatedAt: '2026-12-23T00:00:00Z' }), {
      status: 200,
    });
  }) as typeof fetch;
  try {
    const res = await pushCloudSync('tok', 'clave-segura', state, 3);
    assert.equal(res.ok, true);
    assert.equal(res.version, 7);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${SYNC_API_BASE}/sync/ironlog`);
  assert.equal(calls[0].method, 'PUT');
  const body = JSON.parse(calls[0].body) as {
    schemaVersion: number;
    baseVersion: number;
    payload: { format: string; data: string };
  };
  assert.equal(body.schemaVersion, SYNC_SCHEMA_VERSION);
  assert.equal(body.baseVersion, 3);
  assert.equal(body.payload.format, 'pos-sync');
  assert.ok(!calls[0].body.includes('MARCADOR-PLANO-123'));
  assert.ok(!calls[0].body.includes('SECRETO-SYNC-MARCADOR'));
});

test('pushCloudSync propaga el conflicto 409 con la versión actual', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'conflict', currentVersion: 5 }), {
      status: 409,
    })) as typeof fetch;
  try {
    const res = await pushCloudSync('tok', 'clave-segura', makeState());
    assert.equal(res.ok, false);
    assert.equal(res.conflict, true);
    assert.equal(res.currentVersion, 5);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pullCloudSync devuelve notFound sin estado', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
  try {
    const res = await pullCloudSync('tok', 'clave-segura');
    assert.equal(res.ok, true);
    assert.equal(res.notFound, true);
    assert.equal(res.version, 0);
    assert.equal(res.state, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pullCloudSync descifra y devuelve el estado remoto', async () => {
  const remote = makeState();
  remote.version = 9;
  remote.routines[0] = { ...remote.routines[0], name: 'Rutina-Remota' };
  const passphrase = 'frase-de-sync';
  const envelope = await encryptPayload(remote, passphrase);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        app: 'ironlog',
        version: 9,
        schemaVersion: SYNC_SCHEMA_VERSION,
        payload: envelope,
        updatedAt: '2026-12-23T00:00:00Z',
      }),
      { status: 200 }
    )) as typeof fetch;
  try {
    const res = await pullCloudSync('tok', passphrase);
    assert.equal(res.ok, true);
    assert.equal(res.version, 9);
    assert.equal(res.legacyPlaintext, false);
    assert.equal(res.state?.routines[0].name, 'Rutina-Remota');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('pushCloudSync y pullCloudSync reportan errores de red', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('network down');
  }) as typeof fetch;
  try {
    const push = await pushCloudSync('tok', 'clave-segura', makeState());
    assert.equal(push.ok, false);
    assert.match(push.error ?? '', /Sin conexión/);

    const pull = await pullCloudSync('tok', 'clave-segura');
    assert.equal(pull.ok, false);
    assert.match(pull.error ?? '', /Sin conexión/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('isSyncOnlySettingsPatch distingue ajustes locales de sync frente a ajustes de entrenamiento', () => {
  assert.equal(isSyncOnlySettingsPatch({ syncKey: 'mi-clave' }), true);
  assert.equal(isSyncOnlySettingsPatch({ autoCloudSync: true }), true);
  assert.equal(isSyncOnlySettingsPatch({ syncKey: 'abc', autoCloudSync: false }), true);
  assert.equal(isSyncOnlySettingsPatch({}), false);
  assert.equal(isSyncOnlySettingsPatch({ weightUnit: 'lb' }), false);
  assert.equal(isSyncOnlySettingsPatch({ syncKey: 'abc', weeklyGoalDays: 5 }), false);
});

test('decideAutoSyncAction evita que un dispositivo vacío recién emparejado sobrescriba sesiones remotas', () => {
  const emptyLocal = makeState({ updatedAt: Date.now(), sessions: [], bodyLogs: [] });
  const remoteWithSession = makeState({
    updatedAt: Date.now() - 60_000,
    sessions: [
      {
        id: 'ws_1',
        date: '2026-12-26',
        startedAt: 1,
        routineName: 'Torso F2',
        exercises: [],
        status: 'completed',
      },
    ],
  });

  // Primera sincronización en pestaña (knownRemoteVersion === null): siempre descarga remoto si local está vacío
  assert.equal(decideAutoSyncAction(emptyLocal, remoteWithSession, null), 'pull');

  // Si ya estaba sincronizada esta pestaña y el usuario borró sesiones a propósito después, respeta updatedAt
  assert.equal(decideAutoSyncAction(emptyLocal, remoteWithSession, 9), 'push');

  // Con sesiones en ambos lados, decide por updatedAt
  const newerLocal = { ...remoteWithSession, updatedAt: (remoteWithSession.updatedAt ?? 0) + 10_000 };
  assert.equal(decideAutoSyncAction(newerLocal, remoteWithSession, null), 'push');
  assert.equal(decideAutoSyncAction(remoteWithSession, newerLocal, null), 'pull');
  assert.equal(decideAutoSyncAction(remoteWithSession, remoteWithSession, 9), 'noop');
});

test('shouldScheduleAutoPush bloquea auto-push antes del primer sync o sin cambios de datos', () => {
  const base = {
    autoCloudSync: true,
    syncKey: 'clave-segura',
    token: 'tok-123',
    knownRemoteVersion: 12 as number | null,
    stateUpdatedAt: 2000,
    lastSyncedUpdatedAt: 1000 as number | null,
  };

  assert.equal(shouldScheduleAutoPush(base), true);
  // Sin primer sync/pull en la pestaña: nunca hace auto-push
  assert.equal(shouldScheduleAutoPush({ ...base, knownRemoteVersion: null }), false);
  // Sin cambio real en updatedAt (p.ej. al teclear syncKey o cambiar autoCloudSync): no hace push
  assert.equal(shouldScheduleAutoPush({ ...base, lastSyncedUpdatedAt: 2000 }), false);
  // Estado inicial vacío (updatedAt === 0): no hace push
  assert.equal(shouldScheduleAutoPush({ ...base, stateUpdatedAt: 0 }), false);
  // Auto-sync desactivado o clave corta o sin token: no hace push
  assert.equal(shouldScheduleAutoPush({ ...base, autoCloudSync: false }), false);
  assert.equal(shouldScheduleAutoPush({ ...base, syncKey: '123' }), false);
  assert.equal(shouldScheduleAutoPush({ ...base, token: '' }), false);
});
