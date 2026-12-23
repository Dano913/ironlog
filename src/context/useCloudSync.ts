import { useCallback, useEffect, useRef, useState } from 'react';
import type { GymAppState } from '../types/gym';
import { normalizeState } from '../utils/state';
import { pullCloudSync, pushCloudSync } from '../utils/sync';
import { SESSION_KEYS, readSessionValue, writeSessionValue } from '../utils/syncCrypto';
import type { CloudSyncStatus } from './useGym';

export const LEGACY_SYNC_KEY_SESSION = 'pos_kova_sync_key';

interface UseCloudSyncOptions {
  state: GymAppState;
  stateRef: React.RefObject<GymAppState>;
  setStateRaw: React.Dispatch<React.SetStateAction<GymAppState>>;
  setState: (updater: GymAppState | ((prev: GymAppState) => GymAppState)) => void;
}

export function useCloudSync({
  state,
  stateRef,
  setStateRaw,
  setState,
}: UseCloudSyncOptions) {
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const skipNextAutoPushRef = useRef(true);
  const syncVersionRef = useRef<number | null>(null);

  const disconnectCloudSync = useCallback(() => {
    writeSessionValue(SESSION_KEYS.syncToken, '');
    writeSessionValue(SESSION_KEYS.syncPassphrase, '');
    writeSessionValue(LEGACY_SYNC_KEY_SESSION, '');
    syncVersionRef.current = null;
    skipNextAutoPushRef.current = true;
    setCloudSyncStatus('idle');
    setCloudSyncMessage(null);
    setLastSyncedAt(null);
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, syncKey: '', autoCloudSync: false },
    }));
  }, [setState]);

  const syncCloud = useCallback(
    async (mode: 'push' | 'pull' | 'auto'): Promise<{ ok: boolean; msg: string }> => {
      const current = stateRef.current;
      const key = current.settings.syncKey?.trim() ?? '';
      const token = readSessionValue(SESSION_KEYS.syncToken).trim();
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

      setCloudSyncStatus('syncing');
      setCloudSyncMessage('Sincronizando...');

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

      const remoteUpdated = pulled.state.updatedAt ?? 0;
      const localUpdated = current.updatedAt ?? 0;

      if (mode === 'pull' || remoteUpdated > localUpdated) {
        skipNextAutoPushRef.current = true;
        syncVersionRef.current = pulled.version ?? null;
        setStateRaw(normalizeState(pulled.state, current.settings));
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

      if (mode === 'auto' && localUpdated > remoteUpdated) {
        const pushed = await pushCloudSync(token, key, current, pulled.version ?? 0);
        if (pushed.ok) {
          syncVersionRef.current = pushed.version ?? syncVersionRef.current;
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
      skipNextAutoPushRef.current = true;
      setCloudSyncStatus('synced');
      setLastSyncedAt(Date.now());
      setCloudSyncMessage('Al día');
      return { ok: true, msg: 'Tus datos ya están al día.' };
    },
    [setStateRaw, stateRef]
  );

  useEffect(() => {
    if (
      stateRef.current.settings.autoCloudSync &&
      (stateRef.current.settings.syncKey?.trim().length ?? 0) >= 6 &&
      readSessionValue(SESSION_KEYS.syncToken).trim()
    ) {
      void syncCloud('auto');
    }
  }, [syncCloud, stateRef]);

  useEffect(() => {
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }
    if (
      !state.settings.autoCloudSync ||
      (state.settings.syncKey?.trim().length ?? 0) < 6 ||
      !readSessionValue(SESSION_KEYS.syncToken).trim()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncCloud('push');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, syncCloud]);

  return {
    cloudSyncStatus,
    cloudSyncMessage,
    lastSyncedAt,
    syncCloud,
    disconnectCloudSync,
  };
}
