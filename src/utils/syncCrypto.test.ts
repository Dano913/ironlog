/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SYNC_API_BASE,
  REMEMBER_DEVICE_KEY,
  SESSION_KEYS,
  SYNC_API_BASE,
  resolveSyncApiBase,
  pairSyncDevice,
  syncApiGet,
  syncApiPut,
  SYNC_ENVELOPE_FORMAT,
  SYNC_SCHEMA_VERSION,
  assertSupportedSchemaVersion,
  clearAllSyncSecrets,
  decryptEnvelope,
  decryptRemoteJson,
  encryptPayload,
  isRememberDeviceEnabled,
  isSyncEnvelope,
  readSyncSecret,
  serializeEncryptedJson,
  setRememberDeviceEnabled,
  writeSyncSecret,
} from './syncCrypto.ts';

test('cifrado AES-GCM ida y vuelta sin exponer datos en claro', async () => {
  const payload = { schemaVersion: 1, module: 'shifts', note: 'Nómina secreta' };
  const envelope = await encryptPayload(payload, 'frase-super-secreta');
  assert.equal(envelope.format, SYNC_ENVELOPE_FORMAT);
  assert.equal(envelope.schemaVersion, SYNC_SCHEMA_VERSION);
  assert.equal(envelope.alg, 'AES-GCM');
  assert.equal(isSyncEnvelope(envelope), true);
  const serialized = JSON.stringify(envelope);
  assert.ok(!serialized.includes('Nómina secreta'));
  assert.ok(!serialized.includes('shifts'));
  const decrypted = await decryptEnvelope<typeof payload>(envelope, 'frase-super-secreta');
  assert.deepEqual(decrypted, payload);
});

test('cifrado usa sal e IV únicos en cada operación', async () => {
  const [a, b] = await Promise.all([
    encryptPayload({ x: 1 }, 'misma-frase'),
    encryptPayload({ x: 1 }, 'misma-frase'),
  ]);
  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.data, b.data);
});

test('frase incorrecta o sobre manipulado falla', async () => {
  const envelope = await encryptPayload({ ok: true }, 'frase-correcta');
  await assert.rejects(() => decryptEnvelope(envelope, 'frase-incorrecta'), /incorrecta|corruptos/);
  const tampered = { ...envelope, data: bytesToTampered(envelope.data) };
  await assert.rejects(() => decryptEnvelope(tampered, 'frase-correcta'), /incorrecta|corruptos/);
});

function bytesToTampered(b64: string): string {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  bytes[0] = bytes[0] ^ 0xff;
  return btoa(String.fromCharCode(...bytes));
}

test('serializeEncryptedJson y decryptRemoteJson con formato moderno', async () => {
  const payload = { schemaVersion: 1, transactions: [] };
  const content = await serializeEncryptedJson(payload, 'frase');
  const result = await decryptRemoteJson<typeof payload>(content, 'frase');
  assert.equal(result.encrypted, true);
  assert.equal(result.legacyPlaintext, false);
  assert.deepEqual(result.data, payload);
});

test('decryptRemoteJson acepta payload legacy en claro para migración', async () => {
  const legacy = JSON.stringify({ module: 'shifts', shifts: [] });
  const result = await decryptRemoteJson<{ module: string; shifts: unknown[] }>(legacy, '');
  assert.equal(result.encrypted, false);
  assert.equal(result.legacyPlaintext, true);
  assert.equal(result.data.module, 'shifts');
});

test('decryptRemoteJson exige frase si el contenido está cifrado', async () => {
  const content = await serializeEncryptedJson({ x: 1 }, 'frase');
  await assert.rejects(() => decryptRemoteJson(content, ''), /frase de cifrado/i);
});

test('schemaVersion rechaza versiones futuras y acepta legacy sin campo', () => {
  assert.doesNotThrow(() => assertSupportedSchemaVersion({}));
  assert.doesNotThrow(() => assertSupportedSchemaVersion({ schemaVersion: 1 }));
  assert.throws(() => assertSupportedSchemaVersion({ schemaVersion: 2 }), /no soportada/);
});

test('resolveSyncApiBase acepta override sin barra final y cae al valor por defecto', () => {
  assert.equal(resolveSyncApiBase('https://sync.example.test:8443///'), 'https://sync.example.test:8443');
  assert.equal(resolveSyncApiBase('   '), DEFAULT_SYNC_API_BASE);
  assert.equal(resolveSyncApiBase(''), DEFAULT_SYNC_API_BASE);
});


test('cliente API de sync: pairing, GET, PUT y conflicto', async () => {
  const calls: Array<{ url: string; opts: RequestInit }> = [];
  const responses = [
    new Response(JSON.stringify({ ok: true, deviceId: 'dev_1', deviceName: 'Móvil', scopes: ['shifts'], token: 'tok' }), { status: 200 }),
    new Response(JSON.stringify({ app: 'shifts', version: 2, schemaVersion: 1, payload: { x: 1 }, updatedAt: '2026-12-22T00:00:00Z' }), { status: 200 }),
    new Response(JSON.stringify({ ok: true, app: 'shifts', version: 3, updatedAt: '2026-12-22T00:01:00Z' }), { status: 200 }),
    new Response(JSON.stringify({ error: 'conflict', currentVersion: 3 }), { status: 409 }),
  ];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, opts: RequestInit = {}) => {
    calls.push({ url: String(url), opts });
    const next = responses.shift();
    if (!next) throw new Error('sin respuesta simulada');
    return next;
  }) as typeof fetch;
  try {
    const paired = await pairSyncDevice('ABCD-EFGH-JKLM', 'Móvil');
    assert.equal(paired.ok, true);
    assert.equal(paired.token, 'tok');
    assert.equal(calls[0].url, `${SYNC_API_BASE}/auth/pair`);
    assert.equal(calls[0].opts.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0].opts.body)), { code: 'ABCD-EFGH-JKLM', deviceName: 'Móvil' });

    const got = await syncApiGet('tok', 'shifts');
    assert.equal(got.ok, true);
    assert.equal(got.version, 2);
    assert.equal(calls[1].url, `${SYNC_API_BASE}/sync/shifts`);
    assert.equal((calls[1].opts.headers as Record<string, string>).Authorization, 'Bearer tok');

    const put = await syncApiPut('tok', 'shifts', 1, { x: 2 }, 2);
    assert.equal(put.ok, true);
    assert.equal(put.version, 3);
    assert.deepEqual(JSON.parse(String(calls[2].opts.body)), { schemaVersion: 1, payload: { x: 2 }, baseVersion: 2 });

    const conflict = await syncApiPut('tok', 'shifts', 1, { x: 2 }, 1);
    assert.equal(conflict.ok, false);
    assert.equal(conflict.conflict, true);
    assert.equal(conflict.currentVersion, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('recordar dispositivo persiste token/frase en localStorage y los borra al desactivar o desvincular', () => {
  const prevSession = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const prevLocal = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memSession = createMemoryStorage();
  const memLocal = createMemoryStorage();
  Object.defineProperty(globalThis, 'sessionStorage', { value: memSession, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: memLocal, configurable: true });

  try {
    assert.equal(isRememberDeviceEnabled(), false);
    writeSyncSecret(SESSION_KEYS.syncToken, 'tok-abc');
    writeSyncSecret(SESSION_KEYS.syncPassphrase, 'clave-123');
    // Sin recordar: solo en sessionStorage, no en localStorage
    assert.equal(memSession.getItem(SESSION_KEYS.syncToken), 'tok-abc');
    assert.equal(memLocal.getItem(SESSION_KEYS.syncToken), null);

    // Al activar recordar dispositivo, migra token y frase a localStorage
    setRememberDeviceEnabled(true);
    assert.equal(isRememberDeviceEnabled(), true);
    assert.equal(memLocal.getItem(REMEMBER_DEVICE_KEY), '1');
    assert.equal(memLocal.getItem(SESSION_KEYS.syncToken), 'tok-abc');
    assert.equal(memLocal.getItem(SESSION_KEYS.syncPassphrase), 'clave-123');

    // Simula cerrar y reabrir la pestaña (sessionStorage vacío)
    memSession.clear();
    assert.equal(readSyncSecret(SESSION_KEYS.syncToken), 'tok-abc');
    assert.equal(readSyncSecret(SESSION_KEYS.syncPassphrase), 'clave-123');

    // Al desactivar recordar, borra localStorage pero conserva la pestaña actual
    setRememberDeviceEnabled(false);
    assert.equal(isRememberDeviceEnabled(), false);
    assert.equal(memLocal.getItem(SESSION_KEYS.syncToken), null);
    assert.equal(memLocal.getItem(SESSION_KEYS.syncPassphrase), null);
    assert.equal(readSyncSecret(SESSION_KEYS.syncToken), 'tok-abc');

    // clearAllSyncSecrets borra ambos almacenamientos
    setRememberDeviceEnabled(true);
    clearAllSyncSecrets();
    assert.equal(isRememberDeviceEnabled(), false);
    assert.equal(readSyncSecret(SESSION_KEYS.syncToken), '');
    assert.equal(readSyncSecret(SESSION_KEYS.syncPassphrase), '');
    assert.equal(memLocal.getItem(SESSION_KEYS.syncToken), null);
  } finally {
    if (prevSession) Object.defineProperty(globalThis, 'sessionStorage', prevSession);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
    if (prevLocal) Object.defineProperty(globalThis, 'localStorage', prevLocal);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
