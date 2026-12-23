import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  Dumbbell,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Smartphone,
  Trash2,
  Unlink,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { MUSCLE_GROUPS, type MuscleGroup } from '../types/gym';
import { toISODate } from '../utils/calculations';
import { decodeSyncCode, encodeSyncCode, SYNC_APP_ID } from '../utils/sync';
import {
  SESSION_KEYS,
  pairSyncDevice,
  readSessionValue,
  writeSessionValue,
} from '../utils/syncCrypto';

interface SettingsViewProps {
  canInstallPWA: boolean;
  onInstallPWA: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ canInstallPWA, onInstallPWA }) => {
  const {
    state,
    cloudSyncStatus,
    cloudSyncMessage,
    syncCloud,
    disconnectCloudSync,
    updateSettings,
    addCustomExercise,
    deleteCustomExercise,
    exportBackupJSON,
    importBackupJSON,
    applyImportedState,
    clearDemoHistoryOnly,
    resetAllData,
  } = useGym();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState<MuscleGroup>('Pecho');
  const [newExEquip, setNewExEquip] = useState('');
  const [confirmReset, setConfirmReset] = useState<'none' | 'history'>('none');
  const [pasteCode, setPasteCode] = useState('');
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [paired, setPaired] = useState(Boolean(readSessionValue(SESSION_KEYS.syncToken).trim()));
  const [copiedCode, setCopiedCode] = useState(false);

  const customExercises = state.exercises.filter((e) => e.custom);

  const handleExport = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ironlog-backup-${toISODate()}.json`;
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
        msg: 'Código de sincronización copiado. Pégalo en tu móvil o PC para clonar tus datos.',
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
          msg: 'Código copiado al portapapeles (listo para pegar por WhatsApp/Telegram).',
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
      setFeedback({ type: 'ok', msg: '¡Sincronizado! Todos los datos del código se han cargado.' });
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
    writeSessionValue(SESSION_KEYS.syncToken, result.token);
    updateSettings({ autoCloudSync: true });
    setPaired(true);
    setPairCodeInput('');
    const scopes = result.scopes?.length ? result.scopes.join(', ') : 'sin alcances';
    setFeedback({
      type: 'ok',
      msg: `Dispositivo emparejado (${scopes}). Configura la clave de cifrado y pulsa Sincronizar.`,
    });
  };

  const handleDisconnect = () => {
    disconnectCloudSync();
    setPaired(false);
    setPairCodeInput('');
    setFeedback({
      type: 'ok',
      msg: 'Dispositivo desvinculado. Token y clave de cifrado eliminados de esta pestaña.',
    });
  };

  const handleAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    addCustomExercise(newExName, newExMuscle, newExEquip);
    setNewExName('');
    setNewExEquip('');
    setFeedback({ type: 'ok', msg: 'Ejercicio personalizado añadido a tu catálogo.' });
  };

  return (
    <div className="space-y-6 pb-24 md:pb-10 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-[var(--accent-text)]" />
          Ajustes, Móvil y Sincronización
        </h2>
        <p className="text-xs text-zinc-400 mt-0.5">
          Instala Kova en tu teléfono y mantén tus entrenos sincronizados entre móvil y PC.
        </p>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback.msg}
          </span>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Install on Mobile (PWA) */}
      <div className="rounded-2xl border border-[var(--active-border)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--active)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Acceso directo en tu Móvil</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Añade Kova a tu pantalla de inicio con su propio icono. Los datos se guardan en local en tu navegador (sin service worker offline).
              </p>
            </div>
          </div>
          {canInstallPWA && (
            <button
              onClick={onInstallPWA}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-xs transition cursor-pointer shrink-0"
            >
              Instalar ahora
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-300 pt-1">
          <div className="rounded-xl bg-zinc-950/60 border border-zinc-800/80 p-3">
            <p className="font-semibold text-[var(--accent-text)] mb-1">Android (Chrome)</p>
            <p className="text-zinc-400">
              Abre el enlace en Chrome → menú <strong>⋮</strong> → <strong>Instalar aplicación</strong>.
            </p>
          </div>
          <div className="rounded-xl bg-zinc-950/60 border border-zinc-800/80 p-3">
            <p className="font-semibold text-sky-400 mb-1">iPhone (Safari)</p>
            <p className="text-zinc-400">
              Abre el enlace en Safari → botón <strong>Compartir</strong> →{' '}
              <strong>Añadir a pantalla de inicio</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Cloud Sync (Mobile <-> PC) */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-sky-400" />
            Sincronización Personal OS (Móvil ↔ PC)
          </h3>
          {cloudSyncMessage && (
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                cloudSyncStatus === 'synced'
                  ? 'bg-[var(--active)] text-[var(--accent-text)]'
                  : cloudSyncStatus === 'error'
                  ? 'bg-rose-500/15 text-rose-300'
                  : 'bg-sky-500/15 text-sky-300'
              }`}
            >
              {cloudSyncMessage}
            </span>
          )}
        </div>

        <p className="text-xs text-zinc-400">
          Sincroniza con el <strong>servicio propio de Personal OS</strong> (HTTPS por Tailscale, app <code>{SYNC_APP_ID}</code>).
          Empareja este dispositivo con un código de un solo uso generado en el PC:
          <code> pos sync pair --device "..." --scope ironlog</code>. Elige una
          <strong className="text-zinc-200">clave personal de cifrado</strong> (la misma en tu móvil y en tu PC);
          los datos se cifran AES-GCM en cliente. Tanto el token de dispositivo como la clave viven solo en esta
          pestaña (sessionStorage); al cerrarla tendrás que introducirlos de nuevo.
        </p>

        <div className="space-y-3">
          <form onSubmit={(e) => void handleApplyPair(e)} className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={pairCodeInput}
              onChange={(e) => setPairCodeInput(e.target.value)}
              placeholder={paired ? 'Dispositivo emparejado (nuevo código opcional)' : 'Código de emparejamiento XXXX-XXXX-XXXX'}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500/60"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100 transition cursor-pointer shrink-0"
            >
              Emparejar
            </button>
            {(paired || Boolean(state.settings.syncKey?.trim())) && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold text-rose-300 transition cursor-pointer shrink-0"
              >
                <Unlink className="w-3.5 h-3.5" />
                Desvincular
              </button>
            )}
          </form>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={state.settings.syncKey ?? ''}
              onChange={(e) => updateSettings({ syncKey: e.target.value })}
              placeholder="Clave personal de cifrado (solo en esta pestaña)"
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500/60"
            />
            <button
              type="button"
              onClick={() =>
                updateSettings({ autoCloudSync: !state.settings.autoCloudSync })
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
                state.settings.autoCloudSync
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {state.settings.autoCloudSync ? 'Auto-sync: ON' : 'Auto-sync: OFF'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleCloudAction('auto')}
              disabled={cloudSyncStatus === 'syncing'}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-xs font-semibold text-sky-300 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
              Sincronizar
            </button>
            <button
              type="button"
              onClick={() => handleCloudAction('push')}
              disabled={cloudSyncStatus === 'syncing'}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Subir
            </button>
            <button
              type="button"
              onClick={() => handleCloudAction('pull')}
              disabled={cloudSyncStatus === 'syncing'}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition cursor-pointer disabled:opacity-50"
            >
              <CloudDownload className="w-3.5 h-3.5 text-sky-400" />
              Descargar
            </button>
          </div>
        </div>

        {feedback && (
          <p className={`text-xs ${feedback.type === 'ok' ? 'text-[var(--accent-text)]' : 'text-rose-300'}`}>
            {feedback.msg}
          </p>
        )}

        {/* Instant Sync Code (offline/direct) */}
        <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
          <p className="text-xs font-semibold text-zinc-300">
            Transferencia rápida por código (WhatsApp / Telegram / Portapapeles)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopySyncCode}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-[var(--active-border)] text-xs font-semibold text-zinc-200 transition cursor-pointer"
            >
              {copiedCode ? (
                <ClipboardCheck className="w-4 h-4 text-[var(--accent-text)]" />
              ) : (
                <Copy className="w-4 h-4 text-[var(--accent-text)]" />
              )}
              {copiedCode ? '¡Código copiado!' : 'Copiar código de mis datos'}
            </button>
            <button
              type="button"
              onClick={handleShareSyncCode}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-sky-500/40 text-xs font-semibold text-zinc-200 transition cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-sky-400" />
              Compartir por app (móvil)
            </button>
          </div>

          <form onSubmit={handleApplySyncCode} className="flex gap-2">
            <input
              type="text"
              value={pasteCode}
              onChange={(e) => setPasteCode(e.target.value)}
              placeholder="Pega aquí un código IRONLOG1:... de otro dispositivo"
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-xs transition cursor-pointer shrink-0"
            >
              Cargar
            </button>
          </form>
        </div>
      </div>

      {/* General Preferences */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-5">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          Preferencias de Entrenamiento
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">Unidad de peso</label>
            <div className="grid grid-cols-2 gap-2">
              {(['kg', 'lb'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => updateSettings({ weightUnit: u })}
                  className={`py-2 rounded-xl text-sm font-semibold border transition ${
                    state.settings.weightUnit === u
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {u === 'kg' ? 'Kilogramos (kg)' : 'Libras (lb)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              Objetivo de días / semana
            </label>
            <div className="flex gap-1.5">
              {[2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  onClick={() => updateSettings({ weeklyGoalDays: d })}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border tabular-nums transition ${
                    state.settings.weeklyGoalDays === d
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              Temporizador entreno (por defecto)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[60, 75, 90, 120].map((mins) => (
                <button
                  key={mins}
                  onClick={() => updateSettings({ defaultWorkoutSec: mins * 60 })}
                  className={`py-2 rounded-xl text-xs font-semibold border tabular-nums transition ${
                    (state.settings.defaultWorkoutSec ?? 5400) === mins * 60
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              Temporizador por ejercicio (defecto)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 12, 15, 20].map((mins) => (
                <button
                  key={mins}
                  onClick={() => updateSettings({ defaultExerciseSec: mins * 60 })}
                  className={`py-2 rounded-xl text-xs font-semibold border tabular-nums transition ${
                    (state.settings.defaultExerciseSec ?? 900) === mins * 60
                      ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-zinc-300">
              Aviso sonoro al llegar a 00:00
            </label>
            <button
              onClick={() =>
                updateSettings({ restSoundEnabled: !state.settings.restSoundEnabled })
              }
              className={`w-full py-2 px-3 rounded-xl text-sm font-semibold border flex items-center justify-center gap-2 transition ${
                state.settings.restSoundEnabled
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              {state.settings.restSoundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4" />
                  Sonido activado
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" />
                  Silenciado
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Custom Exercise Manager */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[var(--accent-text)]" />
            Catálogo de Ejercicios ({state.exercises.length})
          </h3>
        </div>

        <form onSubmit={handleAddExercise} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            required
            value={newExName}
            onChange={(e) => setNewExName(e.target.value)}
            placeholder="Nombre de nuevo ejercicio..."
            className="sm:col-span-5 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
          />
          <select
            value={newExMuscle}
            onChange={(e) => setNewExMuscle(e.target.value as MuscleGroup)}
            className="sm:col-span-3 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-sm text-zinc-200 focus:outline-none focus:border-[var(--accent)]"
          >
            {MUSCLE_GROUPS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newExEquip}
            onChange={(e) => setNewExEquip(e.target.value)}
            placeholder="Equipo (opc.)"
            className="sm:col-span-2 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear
          </button>
        </form>

        {customExercises.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-xs text-zinc-500">Tus ejercicios personalizados:</p>
            <div className="divide-y divide-zinc-800/70 rounded-xl border border-zinc-800 bg-zinc-950/60">
              {customExercises.map((ex) => (
                <div
                  key={ex.id}
                  className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <span className="font-medium text-zinc-200">{ex.name}</span>
                    <span className="text-xs text-zinc-500 ml-2">
                      {ex.muscleGroup}
                      {ex.equipment ? ` · ${ex.equipment}` : ''}
                    </span>
                  </div>
                  <button
                    onClick={() => deleteCustomExercise(ex.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Backup & Data Management */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-400" />
          Copia de Seguridad en Archivo (.json)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={handleExport}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-[var(--active-border)] hover:text-[var(--accent-text)] text-sm font-semibold text-zinc-200 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[var(--accent-text)]" />
            Exportar respaldo (.json)
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-sky-500/50 hover:text-sky-300 text-sm font-semibold text-zinc-200 transition cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sky-400" />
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

        <div className="pt-3 border-t border-zinc-800/80 space-y-2.5">
          <p className="text-xs text-zinc-500">Zona de reinicio</p>
          <div className="flex flex-wrap gap-2">
            {confirmReset === 'history' ? (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
                <span className="text-amber-200">
                  ¿Borrar historial de entrenos y medidas (manteniendo rutinas)?
                </span>
                <button
                  onClick={() => {
                    clearDemoHistoryOnly();
                    setConfirmReset('none');
                    setFeedback({
                      type: 'ok',
                      msg: 'Historial borrado. Tus rutinas y plan semanal se mantienen.',
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 font-bold"
                >
                  Confirmar
                </button>
                <button
                  onClick={() => setConfirmReset('none')}
                  className="px-2 py-1 text-zinc-400 hover:text-white"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset('history')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-amber-500/40 text-xs font-medium text-amber-300 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Borrar historial (mantener rutinas)
              </button>
            )}

            <button
              onClick={() => {
                resetAllData(false);
                setFeedback({ type: 'ok', msg: 'Plan de 4 días restaurado en limpio.' });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-300 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar plan 4 días de fábrica
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
