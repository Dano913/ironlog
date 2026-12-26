import type { GymAppState, UserSettings } from '../types/gym';
import {
  SYNC_SCHEMA_VERSION,
  assertSupportedSchemaVersion,
  decryptRemoteJson,
  encryptPayload,
  syncApiGet,
  syncApiPut,
} from './syncCrypto.ts';

const SYNC_PREFIX = 'IRONLOG1:';
export const SYNC_APP_ID = 'ironlog';

/** Normaliza la frase para cifrado (mantiene la frase insensible a mayúsculas/espacios extremos). */
export function normalizeSyncPassphrase(syncKey: string): string {
  return syncKey.trim().toLowerCase();
}

const SYNC_ONLY_SETTING_KEYS = new Set<keyof UserSettings>(['syncKey', 'autoCloudSync']);

/**
 * Devuelve true cuando un parche de ajustes solo modifica configuración local de sync
 * (que no debe actualizar `state.updatedAt` ni disparar un auto-push).
 */
export function isSyncOnlySettingsPatch(patch: Partial<UserSettings>): boolean {
  const keys = Object.keys(patch) as (keyof UserSettings)[];
  return keys.length > 0 && keys.every((k) => SYNC_ONLY_SETTING_KEYS.has(k));
}

/**
 * Decide la dirección en una sincronización automática (`mode === 'auto'`).
 * Protege los datos remotos evitando que un dispositivo recién abierto sin historial
 * sobrescriba entrenamientos existentes en el servidor.
 */
export function decideAutoSyncAction(
  local: Pick<GymAppState, 'updatedAt' | 'sessions' | 'bodyLogs'>,
  remote: Pick<GymAppState, 'updatedAt' | 'sessions' | 'bodyLogs'>,
  knownRemoteVersion: number | null
): 'pull' | 'push' | 'noop' {
  const hasLocalHistory = local.sessions.length > 0 || local.bodyLogs.length > 0;
  const hasRemoteHistory = remote.sessions.length > 0 || remote.bodyLogs.length > 0;
  if (knownRemoteVersion === null && !hasLocalHistory && hasRemoteHistory) {
    return 'pull';
  }
  const remoteUpdated = remote.updatedAt ?? 0;
  const localUpdated = local.updatedAt ?? 0;
  if (remoteUpdated > localUpdated) return 'pull';
  if (localUpdated > remoteUpdated) return 'push';
  return 'noop';
}

/**
 * Determina si debe programarse un auto-push en segundo plano.
 * Exige haber sincronizado al menos una vez en la pestaña (`knownRemoteVersion !== null`)
 * y que realmente haya cambiado `state.updatedAt` desde la última sincronización.
 */
export function shouldScheduleAutoPush(opts: {
  autoCloudSync: boolean;
  syncKey: string;
  token: string;
  knownRemoteVersion: number | null;
  stateUpdatedAt: number;
  lastSyncedUpdatedAt: number | null;
}): boolean {
  if (!opts.autoCloudSync) return false;
  if (opts.syncKey.trim().length < 6) return false;
  if (!opts.token.trim()) return false;
  if (opts.knownRemoteVersion === null) return false;
  if (opts.stateUpdatedAt <= 0) return false;
  return opts.stateUpdatedAt !== opts.lastSyncedUpdatedAt;
}

function sanitizeState(state: GymAppState): GymAppState & { schemaVersion: number } {
  return {
    ...state,
    schemaVersion: SYNC_SCHEMA_VERSION,
    settings: { ...state.settings, syncKey: undefined },
  };
}

/**
 * Generates a compact UTF-8 safe base64 sync code (gzip-compressed when supported)
 * so the user can copy/paste or share their full gym database between mobile and PC.
 * La clave de sincronización nunca se incluye en el código.
 */
export async function encodeSyncCode(state: GymAppState): Promise<string> {
  const json = JSON.stringify(sanitizeState(state));
  const bytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      let binary = '';
      for (let i = 0; i < compressed.length; i++) binary += String.fromCharCode(compressed[i]);
      return `${SYNC_PREFIX}GZ:${btoa(binary)}`;
    } catch {
      // Fallback to plain base64
    }
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `${SYNC_PREFIX}B64:${btoa(binary)}`;
}

export async function decodeSyncCode(raw: string): Promise<GymAppState> {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(SYNC_PREFIX)) {
    // Also allow raw JSON pasted directly
    const parsed = JSON.parse(trimmed) as GymAppState;
    assertSupportedSchemaVersion(parsed);
    if (!parsed || !Array.isArray(parsed.exercises)) {
      throw new Error('Código de sincronización no válido.');
    }
    return parsed;
  }

  const body = trimmed.slice(SYNC_PREFIX.length);
  const isGz = body.startsWith('GZ:');
  const b64 = isGz ? body.slice(3) : body.startsWith('B64:') ? body.slice(4) : body;

  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  let jsonText: string;
  if (isGz) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Tu navegador no soporta descompresión gzip.');
    }
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    jsonText = await new Response(ds.readable).text();
  } else {
    jsonText = new TextDecoder().decode(bytes);
  }

  const parsed = JSON.parse(jsonText) as GymAppState;
  assertSupportedSchemaVersion(parsed);
  if (!parsed || !Array.isArray(parsed.exercises) || !Array.isArray(parsed.routines)) {
    throw new Error('El código no contiene datos válidos de IronLog.');
  }
  return parsed;
}

export interface CloudSyncResult {
  ok: boolean;
  state?: GymAppState;
  version?: number;
  notFound?: boolean;
  legacyPlaintext?: boolean;
  conflict?: boolean;
  currentVersion?: number;
  error?: string;
}

export async function pushCloudSync(
  token: string,
  syncKey: string,
  state: GymAppState,
  baseVersion?: number
): Promise<CloudSyncResult> {
  if (syncKey.trim().length < 6) {
    return { ok: false, error: 'Usa una clave personal de al menos 6 caracteres.' };
  }
  const passphrase = normalizeSyncPassphrase(syncKey);
  const payload: GymAppState & { schemaVersion: number } = {
    ...sanitizeState(state),
    updatedAt: state.updatedAt ?? Date.now(),
  };

  let envelope: unknown;
  try {
    envelope = await encryptPayload(payload, passphrase);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No se pudo cifrar el contenido.',
    };
  }

  const res = await syncApiPut(token, SYNC_APP_ID, SYNC_SCHEMA_VERSION, envelope, baseVersion);
  if (!res.ok) {
    return {
      ok: false,
      conflict: res.conflict,
      currentVersion: res.currentVersion,
      error: res.error,
    };
  }
  return { ok: true, version: res.version };
}

export async function pullCloudSync(
  token: string,
  syncKey: string
): Promise<CloudSyncResult> {
  if (syncKey.trim().length < 6) {
    return { ok: false, error: 'Usa una clave personal de al menos 6 caracteres.' };
  }
  const passphrase = normalizeSyncPassphrase(syncKey);

  const res = await syncApiGet(token, SYNC_APP_ID);
  if (!res.ok) return { ok: false, error: res.error };
  if (res.notFound) return { ok: true, notFound: true, version: 0 };

  let remote: GymAppState;
  let legacyPlaintext = false;
  try {
    const parsed = await decryptRemoteJson<GymAppState>(
      JSON.stringify(res.payload),
      passphrase
    );
    assertSupportedSchemaVersion(parsed.data);
    remote = parsed.data;
    legacyPlaintext = parsed.legacyPlaintext;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Los datos remotos no se pudieron descifrar.',
    };
  }
  if (!remote || !Array.isArray(remote.exercises) || !Array.isArray(remote.routines)) {
    return { ok: false, error: 'Los datos remotos no tienen formato válido.' };
  }
  return { ok: true, state: remote, version: res.version, legacyPlaintext };
}
