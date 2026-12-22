import type { GymAppState } from '../types/gym';
import {
  SYNC_SCHEMA_VERSION,
  assertSupportedSchemaVersion,
  decryptRemoteJson,
  serializeEncryptedJson,
} from './syncCrypto';

const SYNC_PREFIX = 'IRONLOG1:';
const REMOTE_SYNC_URL = 'https://ironlog-dano.netlify.app/api/sync';

/** Normaliza la frase para hash y cifrado (el hash existente ya era case-insensitive). */
export function normalizeSyncPassphrase(syncKey: string): string {
  return syncKey.trim().toLowerCase();
}

function sanitizeState(state: GymAppState): GymAppState & { schemaVersion: number } {
  return {
    ...state,
    schemaVersion: SYNC_SCHEMA_VERSION,
    settings: { ...state.settings, syncKey: undefined },
  };
}

function getSyncEndpoint(): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('netlify.app')) {
    return '/api/sync';
  }
  return REMOTE_SYNC_URL;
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
  if (!parsed || !Array.isArray(parsed.exercises) || !Array.isArray(parsed.routines)) {
    throw new Error('El código no contiene datos válidos de IronLog.');
  }
  return parsed;
}

/** Computes a SHA-256 hex key from the user's personal sync phrase */
export async function hashSyncKey(syncKey: string): Promise<string> {
  const normalized = normalizeSyncPassphrase(syncKey);
  const data = new TextEncoder().encode(`ironlog-v2:${normalized}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface CloudSyncResult {
  ok: boolean;
  state?: GymAppState;
  notFound?: boolean;
  unavailable?: boolean;
  legacyPlaintext?: boolean;
  error?: string;
}

export async function pushCloudSync(syncKey: string, state: GymAppState): Promise<CloudSyncResult> {
  if (syncKey.trim().length < 6) {
    return { ok: false, error: 'Usa una clave personal de al menos 6 caracteres.' };
  }
  const passphrase = normalizeSyncPassphrase(syncKey);
  const payload: GymAppState = {
    ...sanitizeState(state),
    updatedAt: state.updatedAt ?? Date.now(),
  };

  let body: string;
  try {
    body = await serializeEncryptedJson(payload, passphrase);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'No se pudo cifrar el contenido.',
    };
  }

  try {
    const hash = await hashSyncKey(syncKey);
    const res = await fetch(getSyncEndpoint(), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Sync-Hash': hash,
      },
      body,
    });

    if (res.status === 404) {
      return {
        ok: false,
        unavailable: true,
        error: 'La nube automática funciona al desplegar la app en Netlify.',
      };
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, error: txt || `Error de servidor (${res.status})` };
    }
    return { ok: true };
  } catch {
    return { ok: false, unavailable: true, error: 'Sin conexión con el servidor de sincronización.' };
  }
}

export async function pullCloudSync(syncKey: string): Promise<CloudSyncResult> {
  if (syncKey.trim().length < 6) {
    return { ok: false, error: 'Usa una clave personal de al menos 6 caracteres.' };
  }
  const passphrase = normalizeSyncPassphrase(syncKey);

  let res: Response;
  try {
    const hash = await hashSyncKey(syncKey);
    res = await fetch(getSyncEndpoint(), {
      method: 'GET',
      headers: { 'X-Sync-Hash': hash },
    });
  } catch {
    return { ok: false, unavailable: true, error: 'Sin conexión con el servidor de sincronización.' };
  }

  if (res.status === 404) {
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      return { ok: true, notFound: true };
    }
    return {
      ok: false,
      unavailable: true,
      error: 'La nube automática funciona al desplegar la app en Netlify.',
    };
  }
  if (!res.ok) {
    return { ok: false, error: `Error al descargar (${res.status})` };
  }

  const raw = await res.text();
  let remote: GymAppState;
  let legacyPlaintext = false;
  try {
    const parsed = await decryptRemoteJson<GymAppState>(raw, passphrase);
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
  return { ok: true, state: remote, legacyPlaintext };
}
