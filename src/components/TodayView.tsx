import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Dumbbell,
  Edit3,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  StickyNote,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { useTimers } from '../context/useTimers';
import { DEFAULT_HOME_SCHEDULE } from '../data/defaults';
import {
  type RoutineCategory,
  type WorkoutExercise,
  type WorkoutSession,
} from '../types/gym';
import {
  calcSessionCompletedSets,
  calcSessionVolume,
  detectSetPR,
  formatDuration,
  formatNumber,
  getDayOfWeekMon0,
  getWeekDates,
  toISODate,
} from '../utils/calculations';
import { ExerciseDemoModal } from './ExerciseDemoModal';
import { ExercisePickerModal } from './ExercisePickerModal';
import { ExerciseSessionCard } from './today/ExerciseSessionCard';
import { TodayHeaderBar } from './today/TodayHeaderBar';
import { TodayPreWorkout } from './today/TodayPreWorkout';

const AUTO_REST_KEY = 'kova_auto_rest';

function readAutoRestPref(): boolean {
  try {
    const raw = window.localStorage.getItem(AUTO_REST_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return true;
}

interface TodayViewProps {
  selectedDate: string;
  onChangeDate: (iso: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ selectedDate, onChangeDate }) => {
  const {
    state,
    exerciseMap,
    routineMap,
    startSessionFromRoutine,
    startEmptySession,
    applySchedulePreset,
    finishSession,
    reopenSession,
    deleteSession,
    addExerciseToSession,
    removeExerciseFromSession,
    addSetToExercise,
    updateSet,
    removeSet,
    updateExerciseNotes,
    updateSession,
  } = useGym();
  const {
    workoutTimer,
    exerciseTimer,
    getLiveWorkoutTimer,
    getLiveExerciseTimer,
    toggleWorkoutTimer,
    startExercisePhase,
    switchExercisePhase,
    toggleExerciseTimerPause,
    setExerciseRemainingSec,
  } = useTimers();

  const [workoutTab, setWorkoutTab] = useState<RoutineCategory>('gym');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
    notes?: string;
  } | null>(null);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sessionNotesOpen, setSessionNotesOpen] = useState(false);
  const [collapsedExercises, setCollapsedExercises] = useState<Record<string, boolean>>({});
  const [autoRest, setAutoRest] = useState<boolean>(readAutoRestPref);

  const todayISO = toISODate();
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const selectedDow = getDayOfWeekMon0(selectedDate);
  const homeSchedule = state.homeSchedule ?? DEFAULT_HOME_SCHEDULE;
  const scheduledGymRoutineId = state.weeklySchedule[selectedDow];
  const scheduledGymRoutine = scheduledGymRoutineId
    ? routineMap.get(scheduledGymRoutineId)
    : undefined;
  const scheduledHomeRoutineId = homeSchedule[selectedDow];
  const scheduledHomeRoutine = scheduledHomeRoutineId
    ? routineMap.get(scheduledHomeRoutineId)
    : undefined;
  const scheduledRoutine = workoutTab === 'gym' ? scheduledGymRoutine : scheduledHomeRoutine;

  const daySessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => b.startedAt - a.startedAt),
    [state.sessions, selectedDate]
  );

  const gymDaySessions = useMemo(
    () =>
      daySessions.filter((s) => {
        const rt = s.routineId ? routineMap.get(s.routineId) : undefined;
        return (rt?.category ?? 'gym') === 'gym';
      }),
    [daySessions, routineMap]
  );

  const homeDaySessions = useMemo(
    () =>
      daySessions.filter((s) => {
        const rt = s.routineId ? routineMap.get(s.routineId) : undefined;
        return rt?.category === 'home';
      }),
    [daySessions, routineMap]
  );

  const visibleDaySessions = workoutTab === 'gym' ? gymDaySessions : homeDaySessions;

  const filteredRoutines = useMemo(
    () => state.routines.filter((rt) => (rt.category ?? 'gym') === workoutTab),
    [state.routines, workoutTab]
  );

  const currentSession: WorkoutSession | undefined = useMemo(() => {
    if (activeSessionId) {
      const found = visibleDaySessions.find((s) => s.id === activeSessionId);
      if (found) return found;
    }
    return visibleDaySessions[0];
  }, [visibleDaySessions, activeSessionId]);

  const sessionStatusByDate = useMemo(() => {
    const map = new Map<string, 'completed' | 'in_progress'>();
    for (const s of state.sessions) {
      const existing = map.get(s.date);
      if (s.status === 'completed' || !existing) {
        map.set(s.date, s.status);
      }
    }
    return map;
  }, [state.sessions]);

  const unit = state.settings.weightUnit;

  const sessionStats = useMemo(() => {
    if (!currentSession) {
      return {
        completedSets: 0,
        totalWorkingSets: 0,
        volume: 0,
        prCount: 0,
        completedExerciseIds: [] as string[],
      };
    }
    let totalWorkingSets = 0;
    let prCount = 0;
    const completedExerciseIds: string[] = [];

    for (const ex of currentSession.exercises) {
      const working = ex.sets.filter((st) => !st.isWarmup);
      totalWorkingSets += working.length;
      if (working.length > 0 && working.every((st) => st.completed)) {
        completedExerciseIds.push(ex.id);
      }
      const hasPR = ex.sets.some(
        (st) => detectSetPR(ex.exerciseId, st, currentSession.id, state.sessions).isAnyPR
      );
      if (hasPR) prCount++;
    }

    return {
      completedSets: calcSessionCompletedSets(currentSession),
      totalWorkingSets,
      volume: Math.round(calcSessionVolume(currentSession)),
      prCount,
      completedExerciseIds,
    };
  }, [currentSession, state.sessions]);

  const toggleAutoRest = () => {
    setAutoRest((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_REST_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleStartRoutine = (routineId: string) => {
    const created = startSessionFromRoutine(selectedDate, routineId);
    setActiveSessionId(created.id);
    setSessionMenuOpen(false);
  };

  const handleStartFree = () => {
    const created = startEmptySession(selectedDate, 'Entreno Libre');
    setActiveSessionId(created.id);
    setPickerOpen(true);
    setSessionMenuOpen(false);
  };

  const workoutLive = currentSession ? getLiveWorkoutTimer(currentSession.id) : null;
  const isThisSessionTimerRunning = Boolean(
    currentSession && workoutTimer.sessionId === currentSession.id && workoutTimer.running
  );

  const progressPct =
    sessionStats.totalWorkingSets > 0
      ? Math.min(100, Math.round((sessionStats.completedSets / sessionStats.totalWorkingSets) * 100))
      : 0;

  const allCompletedCollapsed =
    sessionStats.completedExerciseIds.length > 0 &&
    sessionStats.completedExerciseIds.every((id) => Boolean(collapsedExercises[id]));

  const handleToggleCollapseCompleted = () => {
    const nextState = !allCompletedCollapsed;
    setCollapsedExercises((prev) => {
      const copy = { ...prev };
      for (const id of sessionStats.completedExerciseIds) {
        copy[id] = nextState;
      }
      return copy;
    });
  };

  return (
    <div className="space-y-4 pb-36 md:pb-28">
      <TodayHeaderBar
        selectedDate={selectedDate}
        todayISO={todayISO}
        weekDates={weekDates}
        onChangeDate={onChangeDate}
        sessionStatusByDate={sessionStatusByDate}
        weeklySchedule={state.weeklySchedule}
        homeSchedule={homeSchedule}
        workoutTab={workoutTab}
        onChangeTab={(tab) => {
          setWorkoutTab(tab);
          setActiveSessionId(null);
          setSessionMenuOpen(false);
          setConfirmDeleteId(null);
        }}
        gymCompletedToday={gymDaySessions.some((s) => s.status === 'completed')}
        homeCompletedToday={homeDaySessions.some((s) => s.status === 'completed')}
        scheduledGymRoutine={scheduledGymRoutine}
        scheduledHomeRoutine={scheduledHomeRoutine}
        visibleDaySessions={visibleDaySessions}
        currentSessionId={currentSession?.id}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setSessionMenuOpen(false);
          setConfirmDeleteId(null);
        }}
      />

      {!currentSession ? (
        <TodayPreWorkout
          selectedDow={selectedDow}
          workoutTab={workoutTab}
          scheduledRoutine={scheduledRoutine}
          filteredRoutines={filteredRoutines}
          exerciseMap={exerciseMap}
          sessions={state.sessions}
          unit={unit}
          onStartRoutine={handleStartRoutine}
          onStartFree={handleStartFree}
          onLoadHomePreset={() => applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE)}
          onOpenDemo={setDemoTarget}
        />
      ) : (
        <div className="space-y-4">
          {/* Resumen compacto de sesión */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {currentSession.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]">
                      <CheckCircle2 className="w-3 h-3" />
                      Completado
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                      style={{
                        backgroundColor: 'var(--warning-bg)',
                        borderColor: 'var(--warning-border)',
                        color: 'var(--warning)',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--warning)' }}
                      />
                      En curso
                    </span>
                  )}

                  {/* Chip compacto del temporizador de sesión */}
                  <button
                    type="button"
                    onClick={() => toggleWorkoutTimer(currentSession.id)}
                    className={`inline-flex items-center gap-1.5 px-2 h-6 rounded-[var(--radius-sm)] text-[11px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                      workoutLive?.isDone
                        ? 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]'
                        : isThisSessionTimerRunning
                        ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                    title={
                      isThisSessionTimerRunning
                        ? 'Pausar temporizador del entreno'
                        : 'Iniciar / reanudar temporizador del entreno'
                    }
                  >
                    <Clock className="w-3 h-3" />
                    <span>
                      {workoutLive?.isDone
                        ? '00:00'
                        : formatDuration(workoutLive?.remainingSec ?? 0)}
                    </span>
                    {isThisSessionTimerRunning ? (
                      <Pause className="w-2.5 h-2.5" />
                    ) : (
                      <Play className="w-2.5 h-2.5 fill-current" />
                    )}
                  </button>

                  {/* Toggle compacto de Auto-descanso al marcar OK */}
                  {currentSession.status === 'in_progress' && (
                    <button
                      type="button"
                      onClick={toggleAutoRest}
                      aria-pressed={autoRest}
                      className={`inline-flex items-center gap-1 px-2 h-6 rounded-[var(--radius-sm)] text-[11px] font-medium border transition-colors cursor-pointer ${
                        autoRest
                          ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                          : 'bg-transparent border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'
                      }`}
                      title="Inicia automáticamente la fase de descanso al marcar una serie completada"
                    >
                      <Timer className="w-3 h-3" />
                      Auto-descanso
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  aria-label="Nombre de la sesión"
                  value={currentSession.routineName}
                  onChange={(e) =>
                    updateSession(currentSession.id, (s) => ({
                      ...s,
                      routineName: e.target.value,
                    }))
                  }
                  className="bg-transparent text-lg sm:text-xl font-bold text-[var(--text)] focus:outline-none focus:bg-[var(--surface-2)] rounded-[var(--radius-sm)] px-1.5 -mx-1.5 w-full transition-colors"
                />
              </div>

              {/* Acción principal + menú secundario aislado */}
              <div className="flex items-center gap-2 shrink-0 relative">
                {currentSession.status === 'in_progress' ? (
                  <button
                    type="button"
                    onClick={() => finishSession(currentSession.id)}
                    className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    Finalizar entreno
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => reopenSession(currentSession.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text)] font-medium text-xs transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Reabrir
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSessionMenuOpen((v) => !v);
                    setConfirmDeleteId(null);
                  }}
                  aria-expanded={sessionMenuOpen}
                  aria-label="Opciones de sesión"
                  title="Opciones de sesión"
                  className="w-9 h-9 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {sessionMenuOpen && (
                  <div className="absolute right-0 top-11 z-20 w-52 rounded-[var(--radius)] border border-[var(--border-strong)] bg-[var(--surface)] py-1">
                    {sessionStats.completedExerciseIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          handleToggleCollapseCompleted();
                          setSessionMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-2)] flex items-center gap-2 cursor-pointer"
                      >
                        {allCompletedCollapsed ? (
                          <ChevronsUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronsDownUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                        {allCompletedCollapsed ? 'Expandir completados' : 'Plegar completados'}
                      </button>
                    )}

                    {confirmDeleteId === currentSession.id ? (
                      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[var(--danger-bg)]">
                        <span className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                          ¿Eliminar?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              deleteSession(currentSession.id);
                              setConfirmDeleteId(null);
                              setSessionMenuOpen(false);
                            }}
                            className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--on-accent)] text-[11px] font-semibold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded bg-[var(--surface-2)] text-[var(--text-muted)] text-[11px] font-medium cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(currentSession.id)}
                        className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-[var(--danger-bg)] flex items-center gap-2 cursor-pointer"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Eliminar sesión
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Progreso de series + tira KPI sobria */}
            <div className="space-y-2.5 pt-2.5 border-t border-[var(--border)]">
              <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="flex items-center gap-4 sm:gap-6 flex-wrap tabular-nums">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--text-dim)]">Series</span>
                    <span className="font-bold text-sm text-[var(--text)]">
                      {sessionStats.completedSets}
                      {sessionStats.totalWorkingSets > 0 && (
                        <span className="text-[var(--text-dim)] font-medium">
                          /{sessionStats.totalWorkingSets}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--text-dim)]">Volumen</span>
                    <span className="font-bold text-sm text-[var(--accent-text)]">
                      {formatNumber(sessionStats.volume)}{' '}
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">
                        {unit}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[var(--text-dim)]">PRs</span>
                    <span
                      className="font-bold text-sm inline-flex items-center gap-1"
                      style={{
                        color: sessionStats.prCount > 0 ? 'var(--warning)' : 'var(--text-muted)',
                      }}
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      {sessionStats.prCount}
                    </span>
                  </div>
                </div>

                {sessionStats.completedExerciseIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleCollapseCompleted}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    {allCompletedCollapsed ? (
                      <>
                        <ChevronsUpDown className="w-3.5 h-3.5" />
                        Expandir hechos
                      </>
                    ) : (
                      <>
                        <ChevronsDownUp className="w-3.5 h-3.5" />
                        Plegar hechos ({sessionStats.completedExerciseIds.length})
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Lista de ejercicios */}
          {currentSession.exercises.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center space-y-3">
              <Dumbbell className="w-7 h-7 text-[var(--text-dim)] mx-auto" />
              <p className="text-sm text-[var(--text-muted)]">
                Todavía no hay ejercicios en esta sesión.
              </p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Añadir primer ejercicio
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {currentSession.exercises.map((wEx: WorkoutExercise) => {
                const exInfo = exerciseMap.get(wEx.exerciseId);
                const exName = exInfo?.name ?? 'Ejercicio';
                const exTimes = getLiveExerciseTimer(
                  currentSession.id,
                  wEx.id,
                  wEx.targetDurationSec,
                  wEx.setTimeSec ?? 0,
                  wEx.restTimeSec ?? 0
                );
                const isRunningThisEx = exTimes.isActive && exerciseTimer.running;
                const isSetPhase = exTimes.isActive && exerciseTimer.phase === 'set';

                return (
                  <ExerciseSessionCard
                    key={wEx.id}
                    sessionId={currentSession.id}
                    sessionStatus={currentSession.status}
                    workoutExercise={wEx}
                    exerciseInfo={exInfo}
                    sessions={state.sessions}
                    unit={unit}
                    autoRest={autoRest}
                    collapsed={Boolean(collapsedExercises[wEx.id])}
                    onToggleCollapse={() =>
                      setCollapsedExercises((prev) => ({
                        ...prev,
                        [wEx.id]: !prev[wEx.id],
                      }))
                    }
                    exTimes={exTimes}
                    isRunningThisEx={isRunningThisEx}
                    isSetPhase={isSetPhase}
                    onStartPhase={(phase) =>
                      startExercisePhase(currentSession.id, wEx.id, exName, phase)
                    }
                    onSwitchPhase={switchExercisePhase}
                    onTogglePause={toggleExerciseTimerPause}
                    onSetRemainingSec={(sec) =>
                      setExerciseRemainingSec(sec, currentSession.id, wEx.id)
                    }
                    onUpdateSet={(setId, patch) =>
                      updateSet(currentSession.id, wEx.id, setId, patch)
                    }
                    onAddSet={() => addSetToExercise(currentSession.id, wEx.id)}
                    onRemoveSet={(setId) => removeSet(currentSession.id, wEx.id, setId)}
                    onUpdateNotes={(notes) => updateExerciseNotes(currentSession.id, wEx.id, notes)}
                    onRemoveExercise={() => removeExerciseFromSession(currentSession.id, wEx.id)}
                    onOpenDemo={setDemoTarget}
                  />
                );
              })}
            </div>
          )}

          {/* Añadir ejercicio */}
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full h-11 rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] hover:border-[var(--active-border)] bg-[var(--surface)] hover:bg-[var(--active)] text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--accent-text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Añadir ejercicio
          </button>

          {/* Notas generales de la sesión (plegadas si están vacías) */}
          {sessionNotesOpen || Boolean(currentSession.notes?.trim()) ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  Notas generales de la sesión
                </label>
                {!currentSession.notes?.trim() && (
                  <button
                    type="button"
                    onClick={() => setSessionNotesOpen(false)}
                    className="text-[11px] text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
                  >
                    Ocultar
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={currentSession.notes ?? ''}
                onChange={(e) =>
                  updateSession(currentSession.id, (s) => ({ ...s, notes: e.target.value }))
                }
                placeholder="Energía, sueño, molestias, sensaciones o ajustes para la próxima..."
                className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius)] p-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--accent)] resize-none transition-colors"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSessionNotesOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-dim)] hover:text-[var(--text)] px-1 transition-colors cursor-pointer"
            >
              <StickyNote className="w-3.5 h-3.5" />
              Añadir nota de sesión
            </button>
          )}
        </div>
      )}

      {/* Modales */}
      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        excludeIds={currentSession?.exercises.map((e) => e.exerciseId) ?? []}
        onSelect={(ex) => {
          if (currentSession) {
            addExerciseToSession(currentSession.id, ex.id);
          }
        }}
      />

      <ExerciseDemoModal target={demoTarget} onClose={() => setDemoTarget(null)} />
    </div>
  );
};
