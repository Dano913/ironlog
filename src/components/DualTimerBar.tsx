import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Edit2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { useTimers } from '../context/useTimers';
import { formatDuration } from '../utils/calculations';
import { computeClampedExerciseDelta } from '../utils/timers';

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DualTimerBar: React.FC = () => {
  const {
    timerBarOpen,
    setTimerBarOpen,
    workoutTimer,
    exerciseTimer,
    timerNowMs,
    getLiveWorkoutTimer,
    toggleWorkoutTimer,
    resetWorkoutTimer,
    setWorkoutRemainingSec,
    adjustWorkoutRemainingSec,
    switchExercisePhase,
    toggleExerciseTimerPause,
    resetExerciseTimer,
    setExerciseRemainingSec,
    adjustExerciseRemainingSec,
  } = useTimers();

  // Compacta (1 línea) por defecto; expandible para editar tiempos y reiniciar
  const [expanded, setExpanded] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(false);
  const [workoutMinInput, setWorkoutMinInput] = useState('90');
  const [editingExercise, setEditingExercise] = useState(false);
  const [exMinInput, setExMinInput] = useState('15');
  const [exSecInput, setExSecInput] = useState('00');

  if (!timerBarOpen) return null;

  const wLive = getLiveWorkoutTimer();
  const wPct =
    wLive.targetSec > 0
      ? Math.min(100, Math.max(0, (wLive.remainingSec / wLive.targetSec) * 100))
      : 0;

  const exSnap = computeClampedExerciseDelta(exerciseTimer, timerNowMs);
  const exSetSec = exSnap.nextSet;
  const exRestSec = exSnap.nextRest;
  const exRemainingSec = exSnap.remaining;
  const exLapSec = exSnap.nextLap;
  const exDone = exSnap.isDone;
  const exPct =
    exerciseTimer.targetSec > 0
      ? Math.min(100, Math.max(0, (exRemainingSec / exerciseTimer.targetSec) * 100))
      : 0;

  const isSetPhase = exerciseTimer.phase === 'set';
  const isRestPhase = exerciseTimer.phase === 'rest';

  const openWorkoutEdit = () => {
    setWorkoutMinInput(String(Math.max(1, Math.round(wLive.remainingSec / 60))));
    setEditingWorkout(true);
    setExpanded(true);
  };

  const submitWorkoutEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(300, parseInt(workoutMinInput, 10) || 90));
    setWorkoutRemainingSec(mins * 60);
    setEditingWorkout(false);
  };

  const openExerciseEdit = () => {
    const mins = Math.floor(exRemainingSec / 60);
    const secs = exRemainingSec % 60;
    setExMinInput(String(mins));
    setExSecInput(String(secs).padStart(2, '0'));
    setEditingExercise(true);
    setExpanded(true);
  };

  const submitExerciseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.min(180, parseInt(exMinInput, 10) || 0));
    const secs = Math.max(0, Math.min(59, parseInt(exSecInput, 10) || 0));
    const total = Math.max(30, mins * 60 + secs);
    setExerciseRemainingSec(total);
    setEditingExercise(false);
  };

  return (
    <div className="fixed bottom-[4.5rem] md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-2xl">
      <div
        className="rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--surface)] overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        {/* Fila compacta principal (siempre visible, 1 línea limpia) */}
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          {/* Bloque compacto Entreno */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => toggleWorkoutTimer()}
              aria-label={workoutTimer.running ? 'Pausar entreno' : 'Iniciar entreno'}
              title={workoutTimer.running ? 'Pausar entreno' : 'Iniciar / reanudar entreno'}
              className={`w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                workoutTimer.running
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] border-transparent text-[var(--on-accent)]'
              }`}
            >
              {workoutTimer.running ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: wLive.isDone
                      ? 'var(--warning)'
                      : workoutTimer.running
                      ? 'var(--accent)'
                      : 'var(--border-strong)',
                  }}
                />
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] hidden sm:inline">
                  Entreno
                </span>
              </div>
              <span
                className="text-sm sm:text-base font-bold tabular-nums leading-tight block"
                style={{ color: wLive.isDone ? 'var(--warning)' : 'var(--text)' }}
              >
                {wLive.isDone ? '00:00' : formatCountdown(wLive.remainingSec)}
              </span>
            </div>
          </div>

          <span className="h-6 w-px bg-[var(--border)] shrink-0" />

          {/* Bloque compacto Ejercicio + cambio de fase */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={toggleExerciseTimerPause}
              aria-label={exerciseTimer.running ? 'Pausar ejercicio' : 'Iniciar ejercicio'}
              title={exerciseTimer.running ? 'Pausar ejercicio' : 'Iniciar / reanudar ejercicio'}
              className={`w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                exerciseTimer.running
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border-[var(--border)] text-[var(--text)]'
              }`}
            >
              {exerciseTimer.running ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] truncate max-w-[90px] sm:max-w-[150px]">
                  {exerciseTimer.phase === 'idle'
                    ? exerciseTimer.exerciseName
                    : isSetPhase
                    ? `Serie · ${formatDuration(exLapSec)}`
                    : `Desc. · ${formatDuration(exLapSec)}`}
                </span>
              </div>
              <span
                className="text-sm sm:text-base font-bold tabular-nums leading-tight block"
                style={{ color: exDone ? 'var(--warning)' : 'var(--text)' }}
              >
                {exDone ? '00:00' : formatCountdown(exRemainingSec)}
              </span>
            </div>

            <button
              type="button"
              onClick={switchExercisePhase}
              title={
                exerciseTimer.phase === 'idle'
                  ? 'Empezar serie'
                  : isSetPhase
                  ? 'Cambiar a descanso'
                  : 'Cambiar a serie'
              }
              className="ml-auto inline-flex items-center gap-1 px-2.5 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[11px] font-semibold text-[var(--text)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeftRight className="w-3 h-3 text-[var(--accent-text)]" />
              <span className="hidden xs:inline sm:inline">
                {exerciseTimer.phase === 'idle'
                  ? 'Serie'
                  : isSetPhase
                  ? 'Descanso'
                  : 'Serie'}
              </span>
            </button>
          </div>

          {/* Expandir / Cerrar */}
          <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-[var(--border)]">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Compactar temporizadores' : 'Expandir controles y edición'}
              className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            >
              {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setTimerBarOpen(false)}
              title="Ocultar barra de temporizadores"
              aria-label="Ocultar barra de temporizadores"
              className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Panel expandido para editar tiempos y reiniciar */}
        {expanded && (
          <div className="border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)] bg-[var(--surface-2)]">
            {/* Panel Entreno */}
            <div className="flex flex-col justify-between">
              <div className="h-0.5 w-full bg-[var(--border)]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${wLive.isDone ? 100 : wPct}%`,
                    backgroundColor: wLive.isDone ? 'var(--warning)' : 'var(--accent)',
                  }}
                />
              </div>

              <div className="px-3.5 py-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                      {wLive.isDone ? (
                        <BellRing className="w-3.5 h-3.5" style={{ color: 'var(--warning)' }} />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      )}
                      <span>Entreno total</span>
                    </div>

                    {editingWorkout ? (
                      <form onSubmit={submitWorkoutEdit} className="flex items-center gap-1.5 mt-1.5">
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={workoutMinInput}
                          onChange={(e) => setWorkoutMinInput(e.target.value)}
                          className="w-16 bg-[var(--surface)] border border-[var(--active-border)] rounded-[var(--radius-sm)] px-2 py-1 text-sm font-bold text-[var(--text)] text-center tabular-nums"
                          autoFocus
                        />
                        <span className="text-xs text-[var(--text-muted)]">min</span>
                        <button
                          type="submit"
                          title="Guardar"
                          className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--on-accent)] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingWorkout(false)}
                          title="Cancelar"
                          className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={openWorkoutEdit}
                        className="group flex items-center gap-1.5 mt-1 cursor-pointer text-left"
                        title="Editar duración restante del entreno"
                      >
                        <span
                          className="text-xl font-bold tabular-nums leading-tight"
                          style={{ color: wLive.isDone ? 'var(--warning)' : 'var(--text)' }}
                        >
                          {wLive.isDone ? '¡Tiempo!' : formatCountdown(wLive.remainingSec)}
                        </span>
                        <Edit2 className="w-3.5 h-3.5 text-[var(--text-dim)] group-hover:text-[var(--accent-text)] transition-colors" />
                      </button>
                    )}

                    <p className="text-[11px] text-[var(--text-dim)] tabular-nums mt-0.5">
                      Transcurrido {formatCountdown(wLive.elapsedSec)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => resetWorkoutTimer()}
                    title="Reiniciar temporizador del entreno"
                    className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustWorkoutRemainingSec(-300)}
                    className="flex-1 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                    5 min
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustWorkoutRemainingSec(300)}
                    className="flex-1 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    5 min
                  </button>
                  <button
                    type="button"
                    onClick={openWorkoutEdit}
                    className="px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--accent-text)] transition-colors cursor-pointer"
                  >
                    Editar
                  </button>
                </div>
              </div>
            </div>

            {/* Panel Ejercicio */}
            <div className="flex flex-col justify-between">
              <div className="h-0.5 w-full bg-[var(--border)]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${exDone ? 100 : exPct}%`,
                    backgroundColor: exDone
                      ? 'var(--warning)'
                      : isRestPhase
                      ? 'var(--info)'
                      : 'var(--accent)',
                  }}
                />
              </div>

              <div className="px-3.5 py-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                      {exDone ? (
                        <BellRing className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--warning)' }} />
                      ) : (
                        <Dumbbell className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" />
                      )}
                      <span className="truncate">{exerciseTimer.exerciseName}</span>
                    </div>

                    {editingExercise ? (
                      <form onSubmit={submitExerciseEdit} className="flex items-center gap-1 mt-1.5">
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={exMinInput}
                          onChange={(e) => setExMinInput(e.target.value)}
                          className="w-12 bg-[var(--surface)] border border-[var(--active-border)] rounded-[var(--radius-sm)] px-1.5 py-1 text-sm font-bold text-[var(--text)] text-center tabular-nums"
                          autoFocus
                        />
                        <span className="text-[var(--text-muted)] font-bold">:</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={exSecInput}
                          onChange={(e) => setExSecInput(e.target.value)}
                          className="w-12 bg-[var(--surface)] border border-[var(--active-border)] rounded-[var(--radius-sm)] px-1.5 py-1 text-sm font-bold text-[var(--text)] text-center tabular-nums"
                        />
                        <button
                          type="submit"
                          title="Guardar"
                          className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--on-accent)] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingExercise(false)}
                          title="Cancelar"
                          className="p-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={openExerciseEdit}
                        className="group flex items-center gap-1.5 mt-1 cursor-pointer text-left"
                        title="Editar duración restante del ejercicio"
                      >
                        <span
                          className="text-xl font-bold tabular-nums leading-tight"
                          style={{ color: exDone ? 'var(--warning)' : 'var(--text)' }}
                        >
                          {exDone ? '¡Tiempo!' : formatCountdown(exRemainingSec)}
                        </span>
                        <Edit2 className="w-3.5 h-3.5 text-[var(--text-dim)] group-hover:text-[var(--accent-text)] transition-colors" />
                      </button>
                    )}

                    <p className="text-[11px] text-[var(--text-dim)] tabular-nums mt-0.5">
                      Series {formatDuration(exSetSec)} · Desc. {formatDuration(exRestSec)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={resetExerciseTimer}
                    title="Reiniciar tiempo del ejercicio"
                    className="p-2 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustExerciseRemainingSec(-60)}
                    className="flex-1 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    -1 min
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustExerciseRemainingSec(60)}
                    className="flex-1 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    +1 min
                  </button>
                  <button
                    type="button"
                    onClick={openExerciseEdit}
                    className="px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[11px] font-semibold text-[var(--accent-text)] transition-colors cursor-pointer"
                  >
                    Editar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
