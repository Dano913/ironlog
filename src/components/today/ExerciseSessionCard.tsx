import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  StickyNote,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Exercise,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '../../types/gym';
import {
  detectSetPR,
  estimate1RM,
  formatDuration,
  formatShortDate,
  getLastExercisePerformance,
} from '../../utils/calculations';
import { ExerciseThumb } from '../ExerciseDemoModal';

interface LiveExerciseTimerView {
  isActive: boolean;
  remainingSec: number;
  setSec: number;
  restSec: number;
  isDone: boolean;
}

interface ExerciseSessionCardProps {
  sessionId: string;
  sessionStatus: 'in_progress' | 'completed';
  workoutExercise: WorkoutExercise;
  exerciseInfo?: Exercise;
  sessions: WorkoutSession[];
  unit: 'kg' | 'lb';
  autoRest: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  exTimes: LiveExerciseTimerView;
  isRunningThisEx: boolean;
  isSetPhase: boolean;
  onStartPhase: (phase: 'set' | 'rest') => void;
  onSwitchPhase: () => void;
  onTogglePause: () => void;
  onSetRemainingSec: (sec: number) => void;
  onUpdateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  onAddSet: () => void;
  onRemoveSet: (setId: string) => void;
  onUpdateNotes: (notes: string) => void;
  onRemoveExercise: () => void;
  onOpenDemo: (target: { exerciseId: string; exerciseName: string; notes?: string }) => void;
}

export const ExerciseSessionCard: React.FC<ExerciseSessionCardProps> = ({
  sessionId,
  sessionStatus,
  workoutExercise: wEx,
  exerciseInfo,
  sessions,
  unit,
  autoRest,
  collapsed,
  onToggleCollapse,
  exTimes,
  isRunningThisEx,
  isSetPhase,
  onStartPhase,
  onSwitchPhase,
  onTogglePause,
  onSetRemainingSec,
  onUpdateSet,
  onAddSet,
  onRemoveSet,
  onUpdateNotes,
  onRemoveExercise,
  onOpenDemo,
}) => {
  const [notesOpen, setNotesOpen] = useState(false);
  const [timerControlsOpen, setTimerControlsOpen] = useState(false);
  const [editingTimerMin, setEditingTimerMin] = useState<string | null>(null);
  const [editingSets, setEditingSets] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const exName = exerciseInfo?.name ?? 'Ejercicio';
  const lastPerf = getLastExercisePerformance(wEx.exerciseId, sessionId, sessions);

  const workingSets = wEx.sets.filter((s) => !s.isWarmup);
  const completedWorkingSets = workingSets.filter((s) => s.completed).length;
  const allWorkingDone = workingSets.length > 0 && completedWorkingSets === workingSets.length;
  const nextPendingSetId = wEx.sets.find((s) => !s.completed)?.id;

  const bestToday1RM = wEx.sets.reduce((max, st) => {
    if (!st.completed || st.isWarmup) return max;
    return Math.max(max, estimate1RM(st.weight, st.reps));
  }, 0);

  const hasExercisePR = wEx.sets.some(
    (st) => detectSetPR(wEx.exerciseId, st, sessionId, sessions).isAnyPR
  );

  const showTimerRow = isRunningThisEx || timerControlsOpen;
  const hasTimerActivity = isRunningThisEx || exTimes.setSec > 0 || exTimes.restSec > 0;

  const workingIndexBySetId = new Map<string, number>();
  let runningWorkingIndex = 0;
  for (const st of wEx.sets) {
    if (!st.isWarmup) {
      runningWorkingIndex += 1;
      workingIndexBySetId.set(st.id, runningWorkingIndex);
    }
  }

  // Vista plegada a 1 línea (ideal al completar el ejercicio)
  if (collapsed) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] transition-colors">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-2)]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {allWorkingDone ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-[var(--border-strong)] shrink-0 ml-1" />
            )}
            <span className="font-semibold text-sm text-[var(--text)] truncate">{exName}</span>
            <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
              {completedWorkingSets}/{workingSets.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {bestToday1RM > 0 && (
              <span className="hidden sm:inline text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--text-muted)] tabular-nums">
                1RM {bestToday1RM} {unit}
              </span>
            )}
            {hasExercisePR && (
              <span
                className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded border"
                style={{
                  backgroundColor: 'var(--warning-bg)',
                  borderColor: 'var(--warning-border)',
                  color: 'var(--warning)',
                }}
              >
                <Award className="w-3 h-3" />
                PR
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-[var(--text-dim)]" />
          </div>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-[var(--radius-lg)] border bg-[var(--surface)] overflow-hidden transition-colors ${
        isRunningThisEx
          ? isSetPhase
            ? 'border-[var(--active-border)]'
            : 'border-[var(--border-strong)]'
          : 'border-[var(--border)]'
      }`}
    >
      {/* Cabecera del ejercicio */}
      <div className="px-3.5 sm:px-4 py-3 border-b border-[var(--border)] space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <ExerciseThumb
              exerciseId={wEx.exerciseId}
              exerciseName={exName}
              size="md"
              onOpen={(id, name) =>
                onOpenDemo({ exerciseId: id, exerciseName: name, notes: wEx.notes })
              }
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="text-left font-semibold text-base text-[var(--text)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                >
                  {exName}
                </button>
                <span
                  className={`text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums ${
                    allWorkingDone
                      ? 'bg-[var(--active)] text-[var(--accent-text)]'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                  }`}
                >
                  {completedWorkingSets}/{workingSets.length}
                </span>
                {bestToday1RM > 0 && (
                  <span className="text-[11px] font-medium text-[var(--text-dim)] tabular-nums">
                    1RM {bestToday1RM} {unit}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap mt-0.5 text-xs text-[var(--text-dim)]">
                <span>{exerciseInfo?.muscleGroup ?? 'General'}</span>
                {lastPerf && (
                  <>
                    <span>·</span>
                    <span className="truncate">
                      Última ({formatShortDate(lastPerf.date)}):{' '}
                      <span className="tabular-nums text-[var(--text-muted)]">
                        {lastPerf.sets
                          .slice(0, 3)
                          .map((s) => `${s.weight}×${s.reps}`)
                          .join(' · ')}
                      </span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Controles compactos de cabecera */}
          <div className="flex items-center gap-1 shrink-0 relative">
            <button
              type="button"
              onClick={() => setTimerControlsOpen((v) => !v)}
              aria-expanded={showTimerRow}
              className={`h-8 px-2 rounded-[var(--radius-sm)] inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                isRunningThisEx || showTimerRow
                  ? 'bg-[var(--active)] text-[var(--accent-text)]'
                  : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
              }`}
              title="Cronómetro del ejercicio"
            >
              <Timer className="w-3.5 h-3.5" />
              {hasTimerActivity && (
                <span className="tabular-nums text-[11px]">
                  {exTimes.isDone ? '0:00' : formatDuration(exTimes.remainingSec)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className={`w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center transition-colors cursor-pointer ${
                wEx.notes || notesOpen
                  ? 'bg-[var(--active)] text-[var(--accent-text)]'
                  : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
              }`}
              title="Notas del ejercicio"
              aria-label="Notas del ejercicio"
            >
              <StickyNote className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              title="Plegar ejercicio"
              aria-label="Plegar ejercicio"
            >
              <ChevronUp className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              title="Más opciones"
              aria-label="Más opciones del ejercicio"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-9 z-20 w-44 rounded-[var(--radius)] border border-[var(--border-strong)] bg-[var(--surface)] py-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSets((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-2)] flex items-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  {editingSets ? 'Dejar de editar series' : 'Eliminar series'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRemoveExercise();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-[var(--danger-bg)] flex items-center gap-2 cursor-pointer"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar ejercicio
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Barra de temporizador por ejercicio (plegada salvo activo o abierta manualmente) */}
        {showTimerRow && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border)]">
            <div className="flex items-center gap-2 text-xs tabular-nums flex-wrap">
              {editingTimerMin !== null ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const mins = Math.max(1, Math.min(180, parseInt(editingTimerMin, 10) || 15));
                    onSetRemainingSec(mins * 60);
                    setEditingTimerMin(null);
                  }}
                  className="inline-flex items-center gap-1 bg-[var(--bg)] border border-[var(--active-border)] rounded-[var(--radius-sm)] px-2 py-0.5"
                >
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={editingTimerMin}
                    onChange={(e) => setEditingTimerMin(e.target.value)}
                    className="w-10 bg-transparent text-xs font-bold text-[var(--text)] text-center tabular-nums focus:outline-none"
                    autoFocus
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">min</span>
                  <button
                    type="submit"
                    className="text-[var(--accent-text)] p-0.5 cursor-pointer"
                    aria-label="Aplicar tiempo"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setEditingTimerMin(String(Math.max(1, Math.round(exTimes.remainingSec / 60))))
                  }
                  className="inline-flex items-center gap-1.5 font-semibold transition-colors cursor-pointer text-[var(--text)] hover:text-[var(--accent-text)]"
                  title="Pulsa para editar la duración de este ejercicio"
                >
                  <Timer
                    className="w-3.5 h-3.5"
                    style={{
                      color: exTimes.isDone
                        ? 'var(--warning)'
                        : isRunningThisEx
                        ? 'var(--accent-text)'
                        : 'var(--text-dim)',
                    }}
                  />
                  <span style={{ color: exTimes.isDone ? 'var(--warning)' : undefined }}>
                    {exTimes.isDone ? '¡Tiempo!' : formatDuration(exTimes.remainingSec)}
                  </span>
                  <Edit3 className="w-3 h-3 text-[var(--text-dim)]" />
                </button>
              )}
              <span className="text-[var(--text-dim)]">
                S {formatDuration(exTimes.setSec)} · D {formatDuration(exTimes.restSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {isRunningThisEx ? (
                <>
                  <button
                    type="button"
                    onClick={onSwitchPhase}
                    className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                      isSetPhase
                        ? 'bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text)] border-[var(--border-strong)]'
                        : 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                    }`}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    {isSetPhase ? 'A descanso' : 'A serie'}
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text)] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Pause className="w-3 h-3" />
                    Pausa
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onStartPhase('set')}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Serie
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartPhase('rest')}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Timer className="w-3 h-3 text-[var(--text-muted)]" />
                    Descanso
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Notas del ejercicio */}
      {(notesOpen || Boolean(wEx.notes)) && (
        <div className="px-3.5 sm:px-4 py-2 bg-[var(--bg)] border-b border-[var(--border)]">
          <input
            type="text"
            value={wEx.notes ?? ''}
            onChange={(e) => onUpdateNotes(e.target.value)}
            placeholder="Notas del ejercicio (agarre, tempo, sensaciones...)"
            className="w-full bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
          />
        </div>
      )}

      {/* Tabla de series ergonómica (5 columnas limpias; borrar solo en modo edición) */}
      <div className="p-3 sm:p-3.5 space-y-1.5">
        <div
          className={`grid gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)] ${
            editingSets
              ? 'grid-cols-[36px_1fr_76px_64px_40px_32px] sm:grid-cols-[40px_1fr_92px_76px_44px_32px]'
              : 'grid-cols-[36px_1fr_84px_72px_44px] sm:grid-cols-[40px_1fr_96px_80px_48px]'
          }`}
        >
          <span className="text-center">#</span>
          <span>Anterior</span>
          <span className="text-center">{unit.toUpperCase()}</span>
          <span className="text-center">Reps</span>
          <span className="text-center">OK</span>
          {editingSets && <span />}
        </div>

        {wEx.sets.map((set, idx) => {
          const workingNum = workingIndexBySetId.get(set.id) ?? 0;
          const prevRef = workingNum > 0 ? lastPerf?.sets[workingNum - 1] : undefined;
          const prFlags = detectSetPR(wEx.exerciseId, set, sessionId, sessions);
          const isNextPending = sessionStatus === 'in_progress' && set.id === nextPendingSetId;

          return (
            <div
              key={set.id}
              className={`grid gap-2 items-center rounded-[var(--radius)] px-1 py-1.5 border transition-colors ${
                editingSets
                  ? 'grid-cols-[36px_1fr_76px_64px_40px_32px] sm:grid-cols-[40px_1fr_92px_76px_44px_32px]'
                  : 'grid-cols-[36px_1fr_84px_72px_44px] sm:grid-cols-[40px_1fr_96px_80px_48px]'
              } ${
                set.completed
                  ? prFlags.isAnyPR
                    ? 'border-[var(--warning-border)] bg-[var(--warning-bg)]'
                    : 'border-[var(--active-border)]/60 bg-[var(--active)]/65'
                  : isNextPending
                  ? 'border-[var(--border-strong)] bg-[var(--surface-2)]/70'
                  : 'border-transparent bg-transparent'
              }`}
            >
              {/* Nº de serie / Calentamiento (C) */}
              <button
                type="button"
                onClick={() => onUpdateSet(set.id, { isWarmup: !set.isWarmup })}
                title="Pulsa para alternar calentamiento (C) o serie efectiva"
                className="h-9 w-9 mx-auto rounded-[var(--radius-sm)] text-xs font-bold tabular-nums flex items-center justify-center border transition-colors cursor-pointer"
                style={
                  set.isWarmup
                    ? {
                        backgroundColor: 'var(--warning-bg)',
                        borderColor: 'var(--warning-border)',
                        color: 'var(--warning)',
                      }
                    : set.completed
                    ? {
                        backgroundColor: 'var(--active)',
                        borderColor: 'var(--active-border)',
                        color: 'var(--accent-text)',
                      }
                    : {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {set.isWarmup ? 'C' : workingNum}
              </button>

              {/* Referencia anterior (copia en 1 toque) + PR */}
              <div className="min-w-0 flex items-center gap-1.5">
                {prevRef && !set.isWarmup ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSet(set.id, {
                        weight: prevRef.weight,
                        reps: prevRef.reps,
                      })
                    }
                    className="inline-flex items-center px-2 py-1 rounded-[var(--radius-sm)] text-xs text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--active)] tabular-nums truncate transition-colors cursor-pointer"
                    title="Pulsa para copiar peso y repeticiones anteriores"
                  >
                    {prevRef.weight} × {prevRef.reps}
                  </button>
                ) : (
                  <span className="text-xs text-[var(--text-dim)] px-2">—</span>
                )}
                {prFlags.isAnyPR && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0"
                    style={{
                      backgroundColor: 'var(--warning-bg)',
                      borderColor: 'var(--warning-border)',
                      color: 'var(--warning)',
                    }}
                    title={
                      prFlags.isWeightPR && prFlags.is1RMPR
                        ? 'Nuevo PR de peso y 1RM'
                        : prFlags.isWeightPR
                        ? 'Nuevo PR de peso'
                        : 'Nuevo PR de 1RM estimado'
                    }
                  >
                    <Award className="w-3 h-3" />
                    PR
                  </span>
                )}
              </div>

              {/* Peso */}
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                aria-label={`Peso serie ${idx + 1}`}
                value={set.weight === 0 ? '' : set.weight}
                placeholder={prevRef && !set.isWarmup ? String(prevRef.weight) : unit}
                onChange={(e) =>
                  onUpdateSet(set.id, {
                    weight: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-center text-sm font-semibold text-[var(--text)] placeholder:text-[var(--text-dim)] tabular-nums focus:outline-none transition-colors"
              />

              {/* Repeticiones */}
              <input
                type="number"
                inputMode="numeric"
                min="0"
                aria-label={`Repeticiones serie ${idx + 1}`}
                value={set.reps === 0 ? '' : set.reps}
                placeholder={prevRef && !set.isWarmup ? String(prevRef.reps) : '0'}
                onChange={(e) =>
                  onUpdateSet(set.id, {
                    reps: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-center text-sm font-semibold text-[var(--text)] placeholder:text-[var(--text-dim)] tabular-nums focus:outline-none transition-colors"
              />

              {/* Marcar serie completada (+ auto-descanso si está activo) */}
              <button
                type="button"
                onClick={() => {
                  const nextCompleted = !set.completed;
                  onUpdateSet(set.id, { completed: nextCompleted });
                  if (nextCompleted && autoRest && sessionStatus === 'in_progress') {
                    onStartPhase('rest');
                  }
                }}
                className={`h-10 w-10 mx-auto rounded-[var(--radius-sm)] border flex items-center justify-center transition-colors cursor-pointer ${
                  set.completed
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--active-border)] hover:text-[var(--text)]'
                }`}
                title={set.completed ? 'Serie completada' : 'Marcar serie completada'}
                aria-label={set.completed ? 'Desmarcar serie' : 'Completar serie'}
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
              </button>

              {/* Borrar serie (solo visible en modo edición para evitar toques accidentales) */}
              {editingSets && (
                <button
                  type="button"
                  onClick={() => onRemoveSet(set.id)}
                  disabled={wEx.sets.length <= 1 && idx === 0}
                  className="h-9 w-8 mx-auto rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] disabled:opacity-30 transition-colors cursor-pointer"
                  title="Eliminar serie"
                  aria-label="Eliminar serie"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}

        {/* Pie compacto de la tabla */}
        <div className="pt-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onAddSet}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Añadir serie
          </button>

          {editingSets && (
            <button
              type="button"
              onClick={() => setEditingSets(false)}
              className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              Listo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
