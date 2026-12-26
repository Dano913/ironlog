import { useCallback, useEffect, useRef, useState } from 'react';
import type { GymAppState } from '../types/gym';
import { normalizeState } from '../utils/state';
import {
  decideAutoSyncAction,
  pullCloudSync,
  pushCloudSync,
  shouldScheduleAutoPush,
} from '../utils/sync';
import {
  SESSION_KEYS,
  clearAllSyncSecrets,
  readSyncSecret,
  writeSessionValue,
} from '../utils/syncCrypto';
import type { CloudSyncStatus } from './useGym';

export const LEGACY_SYNC_KEY_SESSION = 'pos_kova_sync_key';

interface UseCloudSyncOptions {
  state: GymAppState;
  stateRef: React.RefObject<GymAppState>;
  setStateRaw: React.Dispatch<React.SetStateAction<GymAppState>>;
}

export function useCloudSync({
  state,
  stateRef,
  setStateRaw,
}: UseCloudSyncOptions) {
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const syncVersionRef = useRef<number | null>(null);
  const lastSyncedUpdatedAtRef = useRef<number | null>(state.updatedAt ?? 0);
  const inFlightRef = useRef(false);
  const lastAutoRefreshMsRef = useRef(0);

  const disconnectCloudSync = useCallback(() => {
    clearAllSyncSecrets();
    writeSessionValue(LEGACY_SYNC_KEY_SESSION, '');
    syncVersionRef.current = null;
    lastSyncedUpdatedAtRef.current = null;
    setCloudSyncStatus('idle');
    setCloudSyncMessage(null);
    setLastSyncedAt(null);
    setStateRaw((prev) => ({
      ...prev,
      settings: { ...prev.settings, syncKey: '', autoCloudSync: false },
    }));
  }, [setStateRaw]);

  const syncCloud = useCallback(
    async (mode: 'push' | 'pull' | 'auto'): Promise<{ ok: boolean; msg: string }> => {
      if (inFlightRef.current) {
        return { ok: false, msg: 'Sincronización ya en curso.' };
      }
      const current = stateRef.current;
      const key = current.settings.syncKey?.trim() ?? '';
      const token = readSyncSecret(SESSION_KEYS.syncToken).trim();
      if (!token) {
        const msg = 'Empareja este dispositivo en Ajustes con un código de un solo uso.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(msg);
        return { ok: false, msg };
      }
      if (key.length < 6) {
        const msg = 'Introduce una clave de sincronización (mín. 6 caracteres).';
        setCloudSyncStatus('error');
        setCloudSyncMessage(msg);
        return { ok: false, msg };
      }

      inFlightRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncMessage('Sincronizando...');

      try {
        if (mode === 'push') {
          if (syncVersionRef.current === null) {
            const probe = await pullCloudSync(token, key);
            if (probe.ok) {
              syncVersionRef.current = probe.notFound ? 0 : (probe.version ?? 0);
            } else {
              setCloudSyncStatus('error');
              setCloudSyncMessage(probe.error ?? 'Error de conexión');
              return { ok: false, msg: probe.error ?? 'Error al conectar con Personal OS.' };
            }
          }
          const res = await pushCloudSync(token, key, current, syncVersionRef.current ?? 0);
          if (res.ok) {
            syncVersionRef.current = res.version ?? syncVersionRef.current;
            lastSyncedUpdatedAtRef.current = current.updatedAt ?? 0;
            lastAutoRefreshMsRef.current = Date.now();
            setCloudSyncStatus('synced');
            setLastSyncedAt(Date.now());
            setCloudSyncMessage('Subido a Personal OS');
            return { ok: true, msg: 'Datos subidos a Personal OS correctamente.' };
          }
          setCloudSyncStatus('error');
          setCloudSyncMessage(res.error ?? 'Error al subir');
          return { ok: false, msg: res.error ?? 'No se pudo subir a Personal OS.' };
        }

        const pulled = await pullCloudSync(token, key);
        if (!pulled.ok) {
          setCloudSyncStatus('error');
          setCloudSyncMessage(pulled.error ?? 'Error de conexión');
          return { ok: false, msg: pulled.error ?? 'Error al conectar con Personal OS.' };
        }

        if (pulled.notFound || !pulled.state) {
          if (mode === 'auto') {
            const pushed = await pushCloudSync(token, key, current, 0);
            if (pushed.ok) {
              syncVersionRef.current = pushed.version ?? null;
              lastSyncedUpdatedAtRef.current = current.updatedAt ?? 0;
              lastAutoRefreshMsRef.current = Date.now();
              setCloudSyncStatus('synced');
              setLastSyncedAt(Date.now());
              setCloudSyncMessage('Primera copia subida');
              return { ok: true, msg: 'Primera copia subida a Personal OS.' };
            }
            setCloudSyncStatus('error');
            setCloudSyncMessage(pushed.error ?? 'Error al subir');
            return { ok: false, msg: pushed.error ?? 'Error al subir.' };
          }
          setCloudSyncStatus('idle');
          setCloudSyncMessage('No hay datos guardados aún con esta clave');
          return { ok: false, msg: 'No existen datos en Personal OS con esa clave todavía.' };
        }

        const action =
          mode === 'pull'
            ? 'pull'
            : decideAutoSyncAction(current, pulled.state, syncVersionRef.current);

        if (action === 'pull') {
          const normalized = normalizeState(pulled.state, current.settings);
          syncVersionRef.current = pulled.version ?? null;
          lastSyncedUpdatedAtRef.current = normalized.updatedAt ?? 0;
          lastAutoRefreshMsRef.current = Date.now();
          setStateRaw(normalized);
          setCloudSyncStatus('synced');
          setLastSyncedAt(Date.now());
          setCloudSyncMessage(
            pulled.legacyPlaintext
              ? 'Actualizado (se migrará a cifrado al subir)'
              : 'Actualizado desde Personal OS'
          );
          return {
            ok: true,
            msg: pulled.legacyPlaintext
              ? 'Datos descargados; pulsa Subir para migrarlos a formato cifrado.'
              : 'Datos descargados y sincronizados desde Personal OS.',
          };
        }

        if (action === 'push') {
          const pushed = await pushCloudSync(token, key, current, pulled.version ?? 0);
          if (pushed.ok) {
            syncVersionRef.current = pushed.version ?? syncVersionRef.current;
            lastSyncedUpdatedAtRef.current = current.updatedAt ?? 0;
            lastAutoRefreshMsRef.current = Date.now();
            setCloudSyncStatus('synced');
            setLastSyncedAt(Date.now());
            setCloudSyncMessage('Sincronizado');
            return { ok: true, msg: 'Sincronizado con Personal OS.' };
          }
          setCloudSyncStatus('error');
          setCloudSyncMessage(pushed.error ?? 'Error al subir');
          return { ok: false, msg: pushed.error ?? 'Error al subir.' };
        }

        syncVersionRef.current = pulled.version ?? syncVersionRef.current;
        lastSyncedUpdatedAtRef.current = current.updatedAt ?? 0;
        lastAutoRefreshMsRef.current = Date.now();
        setCloudSyncStatus('synced');
        setLastSyncedAt(Date.now());
        setCloudSyncMessage('Al día');
        return { ok: true, msg: 'Tus datos ya están al día.' };
      } finally {
        inFlightRef.current = false;
      }
    },
    [setStateRaw, stateRef]
  );

  useEffect(() => {
    if (
      stateRef.current.settings.autoCloudSync &&
      (stateRef.current.settings.syncKey?.trim().length ?? 0) >= 6 &&
      readSyncSecret(SESSION_KEYS.syncToken).trim()
    ) {
      void syncCloud('auto');
    }
  }, [syncCloud, stateRef]);

  // Refresca desde el servidor al volver a la pestaña/app si Auto-sync está activo
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastAutoRefreshMsRef.current < 15_000) return;
      const cur = stateRef.current;
      if (
        !cur.settings.autoCloudSync ||
        (cur.settings.syncKey?.trim().length ?? 0) < 6 ||
        !readSyncSecret(SESSION_KEYS.syncToken).trim()
      ) {
        return;
      }
      void syncCloud('auto');
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [syncCloud, stateRef]);

  useEffect(() => {
    if (
      !shouldScheduleAutoPush({
        autoCloudSync: Boolean(state.settings.autoCloudSync),
        syncKey: state.settings.syncKey ?? '',
        token: readSyncSecret(SESSION_KEYS.syncToken),
        knownRemoteVersion: syncVersionRef.current,
        stateUpdatedAt: state.updatedAt ?? 0,
        lastSyncedUpdatedAt: lastSyncedUpdatedAtRef.current,
      })
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncCloud('push');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state.updatedAt, state.settings.autoCloudSync, state.settings.syncKey, syncCloud]);

  return {
    cloudSyncStatus,
    cloudSyncMessage,
    lastSyncedAt,
    syncCloud,
    disconnectCloudSync,
  };
}
