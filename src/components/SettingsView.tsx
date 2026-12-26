import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  Moon,
  RefreshCw,
  RotateCcw,
  Share2,
  Sun,
  Trash2,
  Unlink,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { useTheme } from '../context/useTheme';
import { toISODate } from '../utils/calculations';
import { decodeSyncCode, encodeSyncCode, SYNC_APP_ID } from '../utils/sync';
import {
  SESSION_KEYS,
  isRememberDeviceEnabled,
  pairSyncDevice,
  readSyncSecret,
  setRememberDeviceEnabled,
  writeSyncSecret,
} from '../utils/syncCrypto';

interface SettingsViewProps {
  canInstallPWA: boolean;
  onInstallPWA: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = () => {
  const {
    state,
    cloudSyncStatus,
    cloudSyncMessage,
    syncCloud,
    disconnectCloudSync,
    updateSettings,
    exportBackupJSON,
    importBackupJSON,
    applyImportedState,
    clearDemoHistoryOnly,
    resetAllData,
  } = useGym();
  const { theme, setTheme } = useTheme();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState<'none' | 'history'>('none');
  const [pasteCode, setPasteCode] = useState('');
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [paired, setPaired] = useState(Boolean(readSyncSecret(SESSION_KEYS.syncToken).trim()));
  const [rememberDevice, setRememberDevice] = useState<boolean>(isRememberDeviceEnabled);
  const [syncPanelOpen, setSyncPanelOpen] = useState<boolean>(
    () =>
      !readSyncSecret(SESSION_KEYS.syncToken).trim() ||
      (state.settings.syncKey?.trim().length ?? 0) < 6 ||
      cloudSyncStatus === 'error'
  );
  const [copiedCode, setCopiedCode] = useState(false);

  const handleExport = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kova-backup-${toISODate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', msg: 'Respaldo JSON descargado correctamente.' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJSON(String(reader.result ?? ''));
      if (res.ok) {
        setFeedback({ type: 'ok', msg: 'Datos restaurados desde el archivo JSON.' });
      } else {
        setFeedback({ type: 'err', msg: res.error ?? 'Error al importar.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopySyncCode = async () => {
    try {
      const code = await encodeSyncCode(state);
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setFeedback({
        type: 'ok',
        msg: 'Código copiado. Pégalo en tu otro dispositivo para clonar tus datos.',
      });
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setFeedback({ type: 'err', msg: 'No se pudo copiar al portapapeles.' });
    }
  };

  const handleShareSyncCode = async () => {
    try {
      const code = await encodeSyncCode(state);
      if (navigator.share) {
        await navigator.share({
          title: 'Respaldo Kova',
          text: code,
        });
        setFeedback({ type: 'ok', msg: 'Código compartido.' });
      } else {
        await navigator.clipboard.writeText(code);
        setFeedback({
          type: 'ok',
          msg: 'Código copiado al portapapeles.',
        });
      }
    } catch {
      // User cancelled share sheet
    }
  };

  const handleApplySyncCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteCode.trim()) return;
    try {
      const parsed = await decodeSyncCode(pasteCode);
      applyImportedState(parsed);
      setPasteCode('');
      setFeedback({ type: 'ok', msg: 'Datos cargados correctamente desde el código.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Código de sincronización inválido.',
      });
    }
  };

  const handleCloudAction = async (mode: 'push' | 'pull' | 'auto') => {
    const res = await syncCloud(mode);
    setFeedback({ type: res.ok ? 'ok' : 'err', msg: res.msg });
  };

  const handleApplyPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairCodeInput.trim()) return;
    const result = await pairSyncDevice(pairCodeInput.trim());
    if (!result.ok || !result.token) {
      setFeedback({ type: 'err', msg: result.error ?? 'No se pudo emparejar el dispositivo.' });
      return;
    }
    writeSyncSecret(SESSION_KEYS.syncToken, result.token);
    setPaired(true);
    setPairCodeInput('');
    const scopes = result.scopes?.length ? result.scopes.join(', ') : 'sin alcances';
    setFeedback({
      type: 'ok',
      msg: `Dispositivo emparejado (${scopes}). Introduce tu clave de cifrado y pulsa Sincronizar.`,
    });
  };

  const handleToggleRememberDevice = () => {
    const next = !rememberDevice;
    setRememberDeviceEnabled(next);
    if (next && state.settings.syncKey?.trim()) {
      writeSyncSecret(SESSION_KEYS.syncPassphrase, state.settings.syncKey.trim());
    }
    setRememberDevice(next);
    setFeedback({
      type: 'ok',
      msg: next
        ? 'Dispositivo recordado: el token y la clave se conservarán al cerrar y reabrir Kova.'
        : 'Credenciales borradas del almacenamiento permanente (solo activas en esta pestaña).',
    });
  };

  const handleDisconnect = () => {
    disconnectCloudSync();
    setPaired(false);
    setRememberDevice(false);
    setPairCodeInput('');
    setFeedback({
      type: 'ok',
      msg: 'Dispositivo desvinculado y credenciales eliminadas de este navegador.',
    });
  };

  return (
    <div className="space-y-4 pb-28 md:pb-12 max-w-3xl">
      {feedback && (
        <div
          className="px-4 py-2.5 rounded-[var(--radius)] border text-xs sm:text-sm flex items-center justify-between gap-2"
          style={
            feedback.type === 'ok'
              ? {
                  backgroundColor: 'var(--active)',
                  borderColor: 'var(--active-border)',
                  color: 'var(--accent-text)',
                }
              : {
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger)',
                }
          }
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback.msg}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* 1. Sincronización esquemática (Personal OS, plegable) */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setSyncPanelOpen((v) => !v)}
          aria-expanded={syncPanelOpen}
          className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[var(--surface-2)]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[var(--accent-text)]" />
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Sincronización Personal OS
            </h3>
            <span className="text-[11px] text-[var(--text-dim)]">({SYNC_APP_ID})</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border ${
                paired
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-dim)]'
              }`}
            >
              {paired ? 'Vinculado' : 'Sin vincular'}
            </span>
            {cloudSyncMessage && (
              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded-[var(--radius-sm)] border"
                style={
                  cloudSyncStatus === 'error'
                    ? {
                        backgroundColor: 'var(--danger-bg)',
                        borderColor: 'var(--danger-border)',
                        color: 'var(--danger)',
                      }
                    : {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {cloudSyncMessage}
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                syncPanelOpen ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {syncPanelOpen && (
          <div className="p-4 space-y-4 border-t border-[var(--border)]">
          {/* Paso 1: Emparejar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--text)]">
                1. Dispositivo
              </label>
              <code className="text-[10px] text-[var(--text-dim)] truncate">
                pos sync pair --device &quot;...&quot; --scope ironlog
              </code>
            </div>
            <form onSubmit={(e) => void handleApplyPair(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={pairCodeInput}
                onChange={(e) => setPairCodeInput(e.target.value)}
                placeholder={
                  paired
                    ? rememberDevice
                      ? 'Emparejado en este dispositivo (nuevo código opcional)'
                      : 'Emparejado en esta pestaña (nuevo código opcional)'
                    : 'Código XXXX-XXXX-XXXX'
                }
                className="flex-1 h-9 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-xs sm:text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="px-3.5 h-9 rounded-[var(--radius-sm)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
                >
                  Emparejar
                </button>
                {(paired || Boolean(state.settings.syncKey?.trim())) && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1 px-3 h-9 rounded-[var(--radius-sm)] border text-xs font-semibold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Desvincular
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Paso 2: Clave de cifrado */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--text)]">
                2. Clave de cifrado (AES-GCM)
              </label>
              <span className="text-[10px] text-[var(--text-dim)]">
                {rememberDevice ? 'Guardada en este dispositivo' : 'Solo vive en esta pestaña'}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={state.settings.syncKey ?? ''}
                onChange={(e) => updateSettings({ syncKey: e.target.value })}
                placeholder="Misma clave personal en móvil y PC"
                className="flex-1 h-9 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-xs sm:text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  updateSettings({ autoCloudSync: !state.settings.autoCloudSync })
                }
                aria-pressed={Boolean(state.settings.autoCloudSync)}
                className={`px-3.5 h-9 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                  state.settings.autoCloudSync
                    ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                Auto-sync: {state.settings.autoCloudSync ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text)]">
                  Recordar este dispositivo
                </p>
                <p className="text-[11px] text-[var(--text-dim)]">
                  {rememberDevice
                    ? 'Mantiene el vínculo y la clave en este navegador al cerrar y reabrir Kova.'
                    : 'Al cerrar la pestaña tendrás que volver a emparejar e introducir la clave.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleRememberDevice}
                aria-pressed={rememberDevice}
                className={`px-3.5 h-8 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                  rememberDevice
                    ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {rememberDevice ? 'Recordado' : 'Activar'}
              </button>
            </div>
          </div>

          {/* Paso 3: Acciones */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)] block">3. Acciones</span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleCloudAction('auto')}
                disabled={cloudSyncStatus === 'syncing'}
                className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                Sincronizar
              </button>
              <button
                type="button"
                onClick={() => void handleCloudAction('push')}
                disabled={cloudSyncStatus === 'syncing'}
                className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                Subir
              </button>
              <button
                type="button"
                onClick={() => void handleCloudAction('pull')}
                disabled={cloudSyncStatus === 'syncing'}
                className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <CloudDownload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                Descargar
              </button>
            </div>
          </div>

          {/* Transferencia rápida por código (plegada) */}
          <details className="pt-2 border-t border-[var(--border)] group">
            <summary className="list-none flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer select-none py-1">
              <span>Transferencia rápida por código (sin servidor)</span>
              <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
            </summary>

            <div className="pt-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySyncCode()}
                  className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--active-border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
                >
                  {copiedCode ? (
                    <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  )}
                  {copiedCode ? 'Código copiado' : 'Copiar código'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareSyncCode()}
                  className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--active-border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  Compartir
                </button>
              </div>

              <form onSubmit={(e) => void handleApplySyncCode(e)} className="flex gap-2">
                <input
                  type="text"
                  value={pasteCode}
                  onChange={(e) => setPasteCode(e.target.value)}
                  placeholder="Pega aquí un código IRONLOG1:..."
                  className="flex-1 h-9 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-xs text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer shrink-0"
                >
                  Cargar
                </button>
              </form>
            </div>
          </details>
          </div>
        )}
      </div>

      {/* 2. Preferencias de entrenamiento y apariencia */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--text)]">Preferencias</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Tema */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">Apariencia</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`h-9 rounded-[var(--radius-sm)] text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Oscuro
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`h-9 rounded-[var(--radius-sm)] text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Claro beige
              </button>
            </div>
          </div>

          {/* Unidad de peso */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">Unidad de peso</label>
            <div className="grid grid-cols-2 gap-2">
              {(['kg', 'lb'] as const).map((u) => (
                <button
                  type="button"
                  key={u}
                  onClick={() => updateSettings({ weightUnit: u })}
                  className={`h-9 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                    state.settings.weightUnit === u
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {u === 'kg' ? 'Kilogramos (kg)' : 'Libras (lb)'}
                </button>
              ))}
            </div>
          </div>

          {/* Objetivo semanal */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Objetivo días / semana
            </label>
            <div className="flex gap-1.5">
              {[2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => updateSettings({ weeklyGoalDays: d })}
                  className={`flex-1 h-9 rounded-[var(--radius-sm)] text-xs font-semibold border tabular-nums transition-colors cursor-pointer ${
                    state.settings.weeklyGoalDays === d
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Aviso sonoro */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Aviso sonoro al llegar a 00:00
            </label>
            <button
              type="button"
              onClick={() =>
                updateSettings({ restSoundEnabled: !state.settings.restSoundEnabled })
              }
              className={`w-full h-9 px-3 rounded-[var(--radius-sm)] text-xs font-semibold border inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                state.settings.restSoundEnabled
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {state.settings.restSoundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  Activado
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  Silenciado
                </>
              )}
            </button>
          </div>

          {/* Temporizador entreno */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Temporizador entreno (defecto)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[60, 75, 90, 120].map((mins) => (
                <button
                  type="button"
                  key={mins}
                  onClick={() => updateSettings({ defaultWorkoutSec: mins * 60 })}
                  className={`h-9 rounded-[var(--radius-sm)] text-xs font-semibold border tabular-nums transition-colors cursor-pointer ${
                    (state.settings.defaultWorkoutSec ?? 5400) === mins * 60
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          {/* Temporizador por ejercicio */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Temporizador ejercicio (defecto)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 12, 15, 20].map((mins) => (
                <button
                  type="button"
                  key={mins}
                  onClick={() => updateSettings({ defaultExerciseSec: mins * 60 })}
                  className={`h-9 rounded-[var(--radius-sm)] text-xs font-semibold border tabular-nums transition-colors cursor-pointer ${
                    (state.settings.defaultExerciseSec ?? 900) === mins * 60
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Copia de seguridad y reinicio (plegado en <details>) */}
      <details className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden group">
        <summary className="list-none px-4 py-3 flex items-center justify-between gap-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]/40 transition-colors cursor-pointer select-none">
          <span className="inline-flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--text-muted)]" />
            Copia de seguridad (.json) y reinicio
          </span>
          <ChevronDown className="w-4 h-4 text-[var(--text-dim)] transition-transform group-open:rotate-180" />
        </summary>

        <div className="p-4 pt-3 border-t border-[var(--border)] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--active-border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[var(--accent-text)]" />
              Exportar respaldo (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 h-10 px-4 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--active-border)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[var(--text-muted)]" />
              Importar respaldo (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>

          <div className="pt-3 border-t border-[var(--border)] space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-dim)]">
              Zona de reinicio
            </p>
            <div className="flex flex-wrap gap-2">
              {confirmReset === 'history' ? (
                <div
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-[var(--radius-sm)] border text-xs"
                  style={{
                    backgroundColor: 'var(--warning-bg)',
                    borderColor: 'var(--warning-border)',
                    color: 'var(--warning)',
                  }}
                >
                  <span>¿Borrar historial de entrenos y medidas (manteniendo rutinas)?</span>
                  <button
                    type="button"
                    onClick={() => {
                      clearDemoHistoryOnly();
                      setConfirmReset('none');
                      setFeedback({
                        type: 'ok',
                        msg: 'Historial borrado. Tus rutinas y plan semanal se mantienen.',
                      });
                    }}
                    className="px-2.5 py-1 rounded bg-[var(--accent)] text-[var(--on-accent)] font-semibold cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset('none')}
                    className="px-2 py-1 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset('history')}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--warning-border)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Borrar historial (mantener rutinas)
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  resetAllData(false);
                  setFeedback({ type: 'ok', msg: 'Plan de 4 días restaurado en limpio.' });
                }}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar plan 4 días
              </button>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
