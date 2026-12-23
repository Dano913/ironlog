import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Edit3,
  Flame,
  Home,
  Pause,
  Play,
  Plus,
  Sparkles,
  StickyNote,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { useTimers } from '../context/useTimers';
import { DEFAULT_HOME_SCHEDULE, ROUTINE_COLOR_STYLES } from '../data/defaults';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  type RoutineCategory,
  type WorkoutExercise,
  type WorkoutSession,
} from '../types/gym';
import {
  addDaysISO,
  calcSessionCompletedSets,
  calcSessionVolume,
  detectSetPR,
  estimate1RM,
  formatDateEs,
  formatDuration,
  formatNumber,
  formatShortDate,
  getDayOfWeekMon0,
  getLastExercisePerformance,
  getWeekDates,
  toISODate,
} from '../utils/calculations';
import { ExerciseDemoModal, ExerciseThumb } from './ExerciseDemoModal';
import { ExercisePickerModal } from './ExercisePickerModal';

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
    setWorkoutRemainingSec,
    startExercisePhase,
    switchExercisePhase,
    toggleExerciseTimerPause,
    setExerciseRemainingSec,
  } = useTimers();

  const [workoutTab, setWorkoutTab] = useState<RoutineCategory>('gym');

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

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
    notes?: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openNotesMap, setOpenNotesMap] = useState<Record<string, boolean>>({});
  const [editingWorkoutMin, setEditingWorkoutMin] = useState<string | null>(null);
  const [editingExTimerId, setEditingExTimerId] = useState<string | null>(null);
  const [editingExMin, setEditingExMin] = useState('15');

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

  const sessionPRCount = useMemo(() => {
    if (!currentSession) return 0;
    let count = 0;
    for (const ex of currentSession.exercises) {
      const hasPR = ex.sets.some(
        (st) => detectSetPR(ex.exerciseId, st, currentSession.id, state.sessions).isAnyPR
      );
      if (hasPR) count++;
    }
    return count;
  }, [currentSession, state.sessions]);

  const handleStartRoutine = (routineId: string) => {
    const created = startSessionFromRoutine(selectedDate, routineId);
    setActiveSessionId(created.id);
  };

  const handleStartFree = () => {
    const created = startEmptySession(selectedDate, 'Entreno Libre');
    setActiveSessionId(created.id);
    setPickerOpen(true);
  };

  const workoutLive = currentSession ? getLiveWorkoutTimer(currentSession.id) : null;
  const isThisSessionTimerRunning = Boolean(
    currentSession && workoutTimer.sessionId === currentSession.id && workoutTimer.running
  );

  return (
    <div className="space-y-5 pb-44 md:pb-36">
      {/* Date Strip Header */}
      <div className="bg-zinc-900/80 border border-zinc-800/90 rounded-2xl p-3.5 sm:p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--accent-text)]" />
            <h2 className="text-sm sm:text-base font-semibold capitalize text-white">
              {formatDateEs(selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            {selectedDate === todayISO && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]">
                Hoy
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {selectedDate !== todayISO && (
              <button
                onClick={() => onChangeDate(todayISO)}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 mr-1 transition"
              >
                Ir a hoy
              </button>
            )}
            <button
              onClick={() => onChangeDate(addDaysISO(selectedDate, -7))}
              className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition"
              title="Semana anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onChangeDate(addDaysISO(selectedDate, 7))}
              className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition"
              title="Semana siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDates.map((iso, idx) => {
            const dow = idx as 0 | 1 | 2 | 3 | 4 | 5 | 6;
            const isSelected = iso === selectedDate;
            const isToday = iso === todayISO;
            const dayNum = Number(iso.split('-')[2]);
            const status = sessionStatusByDate.get(iso);
            const hasScheduled = Boolean(state.weeklySchedule[dow] || homeSchedule[dow]);

            return (
              <button
                key={iso}
                onClick={() => onChangeDate(iso)}
                className={`flex flex-col items-center py-2 px-1 rounded-xl border transition ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                    : isToday
                    ? 'bg-zinc-800/90 text-white border-[var(--active-border)] hover:bg-zinc-800'
                    : 'bg-zinc-950/60 text-zinc-300 border-zinc-800/70 hover:border-zinc-700 hover:bg-zinc-800/60'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    isSelected ? 'text-zinc-900' : 'text-zinc-500'
                  }`}
                >
                  {DAY_NAMES_SHORT[dow]}
                </span>
                <span className="text-sm sm:text-base font-bold tabular-nums mt-0.5">{dayNum}</span>
                <div className="h-2 mt-1 flex items-center justify-center">
                  {status === 'completed' ? (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-zinc-950' : 'bg-[var(--accent)]'
                      }`}
                    />
                  ) : status === 'in_progress' ? (
                    <span
                      className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                        isSelected ? 'bg-zinc-950' : 'bg-amber-400'
                      }`}
                    />
                  ) : hasScheduled ? (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-zinc-900/50' : 'bg-zinc-600'
                      }`}
                    />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Tab Switcher: Gimnasio vs Casa y Cardio */}
      <div className="grid grid-cols-2 gap-2 bg-zinc-900/90 border border-zinc-800 p-1.5 rounded-2xl">
        <button
          onClick={() => {
            setWorkoutTab('gym');
            setActiveSessionId(null);
          }}
          className={`flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            workoutTab === 'gym'
              ? 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)] shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Dumbbell className="w-4 h-4 shrink-0" />
            <span className="truncate">Gimnasio</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0">
            {gymDaySessions.some((s) => s.status === 'completed') ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            ) : scheduledGymRoutine ? (
              <span className="hidden sm:inline text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-950/70 text-zinc-300 max-w-[110px] truncate">
                {scheduledGymRoutine.name.replace(/^D\d\s*·\s*/i, '')}
              </span>
            ) : (
              <span className="text-[11px] font-normal text-zinc-500">Libre</span>
            )}
          </span>
        </button>

        <button
          onClick={() => {
            setWorkoutTab('home');
            setActiveSessionId(null);
          }}
          className={`flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            workoutTab === 'home'
              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate">Casa y Cardio</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0">
            {homeDaySessions.some((s) => s.status === 'completed') ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
            ) : scheduledHomeRoutine ? (
              <span className="hidden sm:inline text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-950/70 text-zinc-300 max-w-[115px] truncate">
                {scheduledHomeRoutine.name.replace(/^[^\p{L}\p{N}]+/u, '')}
              </span>
            ) : (
              <span className="text-[11px] font-normal text-zinc-500">Libre</span>
            )}
          </span>
        </button>
      </div>

      {/* Multiple sessions switcher */}
      {visibleDaySessions.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {visibleDaySessions.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSessionId(s.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap transition ${
                currentSession?.id === s.id
                  ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {s.routineName} {s.status === 'completed' ? '✓' : '· En curso'}
            </button>
          ))}
        </div>
      )}

      {/* CASE 1: No workout started yet */}
      {!currentSession ? (
        <div className="space-y-4">
          {scheduledRoutine ? (
            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-[var(--surface)] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                      Programado para {DAY_NAMES_FULL[selectedDow]}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        ROUTINE_COLOR_STYLES[scheduledRoutine.color].dot
                      }`}
                    />
                  </div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {scheduledRoutine.name}
                  </h3>
                  {scheduledRoutine.description && (
                    <p className="text-sm text-zinc-400">{scheduledRoutine.description}</p>
                  )}
                </div>
                <button
                  onClick={() => handleStartRoutine(scheduledRoutine.id)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-sm transition cursor-pointer shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Iniciar entreno
                </button>
              </div>

              <div className="mt-5 pt-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {scheduledRoutine.exercises.map((re, idx) => {
                  const ex = exerciseMap.get(re.exerciseId);
                  const lastPerf = getLastExercisePerformance(re.exerciseId, '', state.sessions);
                  const displayWeight = lastPerf?.sets[0]?.weight ?? re.targetWeight;
                  return (
                    <div
                      key={re.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/60 border border-zinc-800/70 text-sm gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ExerciseThumb
                          exerciseId={re.exerciseId}
                          exerciseName={ex?.name ?? 'Ejercicio'}
                          size="sm"
                          onOpen={(id, name) =>
                            setDemoTarget({ exerciseId: id, exerciseName: name, notes: re.notes })
                          }
                        />
                        <span className="text-xs font-bold text-zinc-500 w-4">{idx + 1}.</span>
                        <span className="text-zinc-200 font-medium truncate">
                          {ex?.name ?? 'Ejercicio'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        {displayWeight !== undefined && displayWeight > 0 && (
                          <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-[var(--active)] text-[var(--accent-text)]">
                            {displayWeight} {unit}
                          </span>
                        )}
                        <span className="text-xs text-zinc-400">
                          {re.targetSets} × {re.targetReps}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-zinc-500 mt-3">
                Pulsa <strong className="text-zinc-300">Iniciar entreno</strong> para apuntar pesos
                ({unit}) y repeticiones serie a serie, o configura pesos base desde la pestaña{' '}
                <strong className="text-zinc-300">Semana → Editar rutina</strong>.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto mb-2">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">
                Día de descanso ({DAY_NAMES_FULL[selectedDow]})
              </h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                No tienes rutina asignada para hoy. Puedes recuperar energía o iniciar una sesión
                extra eligiendo una plantilla abajo.
              </p>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {workoutTab === 'gym'
                  ? 'Elegir otra rutina de gimnasio o entreno libre'
                  : 'Elegir otra rutina de casa / cardio o entreno libre'}
              </h4>
              <button
                onClick={handleStartFree}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:text-[var(--accent-text)] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Entreno libre
              </button>
            </div>
            {filteredRoutines.length === 0 && workoutTab === 'home' ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-5 text-center space-y-2.5">
                <p className="text-xs text-zinc-400">
                  Aún no has cargado tus rutinas de <strong className="text-white">Casa y Cardio</strong> (Kettlebell 10 kg, Bici Zona 2 y Fútbol Sala).
                </p>
                <button
                  onClick={() => applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-bold text-xs transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Cargar rutinas de Casa y Cardio
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredRoutines.map((rt) => {
                  const style = ROUTINE_COLOR_STYLES[rt.color];
                  return (
                    <button
                      key={rt.id}
                      onClick={() => handleStartRoutine(rt.id)}
                      className="group text-left p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 transition flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${style.badge}`}
                          >
                            {rt.exercises.length} ejercicios
                          </span>
                          <Play className="w-4 h-4 text-zinc-500 group-hover:text-[var(--accent-text)] transition" />
                        </div>
                        <h5 className="font-semibold text-white mt-2 group-hover:text-[var(--accent-text)] transition">
                          {rt.name}
                        </h5>
                        {rt.description && (
                          <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">
                            {rt.description}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* CASE 2: Active or Completed Session Logger */
        <div className="space-y-4">
          {/* Session Summary Header with Stopwatch 1 */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {currentSession.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                      En curso
                    </span>
                  )}

                  {/* Inline Countdown 1 Pill (editable!) */}
                  {editingWorkoutMin !== null ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const mins = Math.max(1, Math.min(300, parseInt(editingWorkoutMin, 10) || 90));
                        setWorkoutRemainingSec(mins * 60, currentSession.id);
                        setEditingWorkoutMin(null);
                      }}
                      className="inline-flex items-center gap-1 bg-zinc-950 border border-[var(--active-border)] rounded-full px-2 py-0.5"
                    >
                      <input
                        type="number"
                        min={1}
                        max={300}
                        value={editingWorkoutMin}
                        onChange={(e) => setEditingWorkoutMin(e.target.value)}
                        className="w-11 bg-transparent text-xs font-bold text-white text-center tabular-nums focus:outline-none"
                        autoFocus
                      />
                      <span className="text-[11px] text-zinc-400">min</span>
                      <button
                        type="submit"
                        className="text-[var(--accent-text)] hover:text-[var(--accent-text)] p-0.5"
                        title="Aplicar tiempo"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => toggleWorkoutTimer(currentSession.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border transition cursor-pointer ${
                          workoutLive?.isDone
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : isThisSessionTimerRunning
                            ? 'bg-[var(--active)] border-[var(--active-border)] text-[var(--accent-text)]'
                            : 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
                        }`}
                        title={
                          isThisSessionTimerRunning
                            ? 'Pausar temporizador del entreno'
                            : 'Iniciar / reanudar temporizador del entreno'
                        }
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {workoutLive?.isDone
                            ? '¡Tiempo!'
                            : formatDuration(workoutLive?.remainingSec ?? 0)}
                        </span>
                        {isThisSessionTimerRunning ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )}
                      </button>
                      <button
                        onClick={() =>
                          setEditingWorkoutMin(
                            String(Math.max(1, Math.round((workoutLive?.remainingSec ?? 5400) / 60)))
                          )
                        }
                        className="p-1 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-[var(--accent-text)] transition"
                        title="Editar duración del entreno"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={currentSession.routineName}
                  onChange={(e) =>
                    updateSession(currentSession.id, (s) => ({
                      ...s,
                      routineName: e.target.value,
                    }))
                  }
                  className="mt-1.5 bg-transparent text-xl sm:text-2xl font-bold text-white focus:outline-none focus:bg-zinc-800/70 rounded-lg px-1 -mx-1 w-full"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {currentSession.status === 'in_progress' ? (
                  <button
                    onClick={() => finishSession(currentSession.id)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-sm transition cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    Finalizar entreno
                  </button>
                ) : (
                  <button
                    onClick={() => reopenSession(currentSession.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-xs transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Reabrir
                  </button>
                )}

                {confirmDeleteId === currentSession.id ? (
                  <div className="flex items-center gap-1 bg-rose-500/15 border border-rose-500/40 rounded-xl px-2 py-1">
                    <button
                      onClick={() => {
                        deleteSession(currentSession.id);
                        setConfirmDeleteId(null);
                      }}
                      className="text-xs font-semibold text-rose-300 hover:text-rose-200 px-1.5 py-1"
                    >
                      Borrar
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-xs text-zinc-400 hover:text-white px-1.5 py-1"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(currentSession.id)}
                    className="p-2.5 rounded-xl bg-zinc-800/70 hover:bg-rose-500/15 hover:text-rose-400 text-zinc-400 transition"
                    title="Eliminar sesión"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Live KPI Row */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-zinc-800/80">
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/70 p-2.5 sm:p-3">
                <p className="text-[11px] text-zinc-500 font-medium">Series efectivas</p>
                <p className="text-lg sm:text-xl font-bold text-white tabular-nums mt-0.5">
                  {calcSessionCompletedSets(currentSession)}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/70 p-2.5 sm:p-3">
                <p className="text-[11px] text-zinc-500 font-medium">Volumen total</p>
                <p className="text-lg sm:text-xl font-bold text-[var(--accent-text)] tabular-nums mt-0.5">
                  {formatNumber(Math.round(calcSessionVolume(currentSession)))}{' '}
                  <span className="text-xs font-normal text-zinc-400">{unit}</span>
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950/70 border border-zinc-800/70 p-2.5 sm:p-3">
                <p className="text-[11px] text-zinc-500 font-medium">Récords (PR)</p>
                <p className="text-lg sm:text-xl font-bold text-amber-400 tabular-nums mt-0.5 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" />
                  {sessionPRCount}
                </p>
              </div>
            </div>
          </div>

          {/* Exercise Cards */}
          {currentSession.exercises.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center space-y-3">
              <Dumbbell className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm text-zinc-400">Todavía no hay ejercicios en esta sesión.</p>
              <button
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-sm transition"
              >
                <Plus className="w-4 h-4" />
                Añadir primer ejercicio
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {currentSession.exercises.map((wEx: WorkoutExercise) => {
                const exInfo = exerciseMap.get(wEx.exerciseId);
                const exName = exInfo?.name ?? 'Ejercicio';
                const lastPerf = getLastExercisePerformance(
                  wEx.exerciseId,
                  currentSession.id,
                  state.sessions
                );
                const bestToday1RM = wEx.sets.reduce((max, st) => {
                  if (!st.completed || st.isWarmup) return max;
                  return Math.max(max, estimate1RM(st.weight, st.reps));
                }, 0);

                const exTimes = getLiveExerciseTimer(
                  currentSession.id,
                  wEx.id,
                  wEx.targetDurationSec,
                  wEx.setTimeSec ?? 0,
                  wEx.restTimeSec ?? 0
                );
                const isRunningThisEx = exTimes.isActive && exerciseTimer.running;
                const isSetPhase = exTimes.isActive && exerciseTimer.phase === 'set';

                let workingSetCounter = 0;

                return (
                  <div
                    key={wEx.id}
                    className={`rounded-2xl border bg-zinc-900/75 overflow-hidden transition ${
                      isRunningThisEx
                        ? isSetPhase
                          ? 'border-[var(--active-border)]'
                          : 'border-sky-500/50 shadow-lg shadow-sky-950/30'
                        : 'border-zinc-800/90'
                    }`}
                  >
                    {/* Exercise Header */}
                    <div className="px-4 py-3.5 border-b border-zinc-800/80 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <ExerciseThumb
                            exerciseId={wEx.exerciseId}
                            exerciseName={exName}
                            size="md"
                            onOpen={(id, name) =>
                              setDemoTarget({ exerciseId: id, exerciseName: name, notes: wEx.notes })
                            }
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-base text-white">{exName}</h4>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">
                                {exInfo?.muscleGroup ?? 'General'}
                              </span>
                              {bestToday1RM > 0 && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--active)] text-[var(--accent-text)] tabular-nums">
                                  1RM est. {bestToday1RM} {unit}
                                </span>
                              )}
                            </div>
                            {lastPerf && (
                              <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5 flex-wrap">
                                <span className="text-zinc-500">
                                  Última vez ({formatShortDate(lastPerf.date)}):
                                </span>
                                <span className="tabular-nums text-zinc-300">
                                  {lastPerf.sets
                                    .slice(0, 4)
                                    .map((s) => `${s.weight}×${s.reps}`)
                                    .join(' · ')}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() =>
                              setOpenNotesMap((prev) => ({ ...prev, [wEx.id]: !prev[wEx.id] }))
                            }
                            className={`p-1.5 rounded-lg transition ${
                              wEx.notes || openNotesMap[wEx.id]
                                ? 'bg-[var(--active)] text-[var(--accent-text)]'
                                : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
                            }`}
                            title="Notas del ejercicio"
                          >
                            <StickyNote className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => removeExerciseFromSession(currentSession.id, wEx.id)}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Quitar ejercicio"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Countdown 2 Exercise Controls Row (Manual tap + editable time!) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/60">
                        <div className="flex items-center gap-2 text-xs tabular-nums flex-wrap">
                          {editingExTimerId === wEx.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const mins = Math.max(1, Math.min(180, parseInt(editingExMin, 10) || 15));
                                setExerciseRemainingSec(mins * 60, currentSession.id, wEx.id);
                                setEditingExTimerId(null);
                              }}
                              className="inline-flex items-center gap-1 bg-zinc-950 border border-sky-500/50 rounded-lg px-2 py-0.5"
                            >
                              <input
                                type="number"
                                min={1}
                                max={180}
                                value={editingExMin}
                                onChange={(e) => setEditingExMin(e.target.value)}
                                className="w-10 bg-transparent text-xs font-bold text-white text-center tabular-nums focus:outline-none"
                                autoFocus
                              />
                              <span className="text-[11px] text-zinc-400">min</span>
                              <button
                                type="submit"
                                className="text-[var(--accent-text)] hover:text-[var(--accent-text)] p-0.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingExMin(
                                  String(Math.max(1, Math.round(exTimes.remainingSec / 60)))
                                );
                                setEditingExTimerId(wEx.id);
                              }}
                              className={`inline-flex items-center gap-1 font-bold transition cursor-pointer ${
                                exTimes.isDone
                                  ? 'text-amber-400'
                                  : 'text-white hover:text-sky-300'
                              }`}
                              title="Pulsa para editar el tiempo de este ejercicio"
                            >
                              <Timer
                                className={`w-3.5 h-3.5 ${
                                  exTimes.isDone
                                    ? 'text-amber-400 animate-pulse'
                                    : isRunningThisEx
                                    ? isSetPhase
                                      ? 'text-[var(--accent-text)] animate-pulse'
                                      : 'text-sky-400 animate-pulse'
                                    : 'text-zinc-500'
                                }`}
                              />
                              <span>
                                {exTimes.isDone ? '¡Tiempo!' : formatDuration(exTimes.remainingSec)}
                              </span>
                              <Edit3 className="w-3 h-3 text-zinc-500" />
                            </button>
                          )}
                          <span className="text-zinc-500">
                            (S {formatDuration(exTimes.setSec)} · D{' '}
                            {formatDuration(exTimes.restSec)})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isRunningThisEx ? (
                            <>
                              <button
                                onClick={switchExercisePhase}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                  isSetPhase
                                    ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40'
                                    : 'bg-[var(--active)] hover:bg-[var(--accent)]/30 text-[var(--accent-text)] border border-[var(--active-border)]'
                                }`}
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                                {isSetPhase ? 'A descanso' : 'A serie'}
                              </button>
                              <button
                                onClick={toggleExerciseTimerPause}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition cursor-pointer"
                              >
                                <Pause className="w-3 h-3" />
                                Pausa
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() =>
                                  startExercisePhase(currentSession.id, wEx.id, exName, 'set')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--active)] hover:bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] text-xs font-bold transition cursor-pointer"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                Serie
                              </button>
                              <button
                                onClick={() =>
                                  startExercisePhase(currentSession.id, wEx.id, exName, 'rest')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-bold transition cursor-pointer"
                              >
                                <Timer className="w-3 h-3" />
                                Descanso
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Optional Notes */}
                    {(openNotesMap[wEx.id] || wEx.notes) && (
                      <div className="px-4 py-2.5 bg-zinc-950/50 border-b border-zinc-800/70">
                        <input
                          type="text"
                          value={wEx.notes ?? ''}
                          onChange={(e) =>
                            updateExerciseNotes(currentSession.id, wEx.id, e.target.value)
                          }
                          placeholder="Notas (ej. agarre ancho, pausa 1s, sensaciones...)"
                          className="w-full bg-transparent text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Sets Table */}
                    <div className="p-3 sm:p-4 space-y-2">
                      <div className="grid grid-cols-[40px_1fr_78px_68px_44px_32px] sm:grid-cols-[46px_1fr_96px_80px_48px_36px] gap-1.5 sm:gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        <span className="text-center">Serie</span>
                        <span>Anterior</span>
                        <span className="text-center">{unit.toUpperCase()}</span>
                        <span className="text-center">Reps</span>
                        <span className="text-center">OK</span>
                        <span />
                      </div>

                      {wEx.sets.map((set, idx) => {
                        if (!set.isWarmup) workingSetCounter++;
                        const prevRef = lastPerf?.sets[workingSetCounter - 1];
                        const prFlags = detectSetPR(
                          wEx.exerciseId,
                          set,
                          currentSession.id,
                          state.sessions
                        );

                        return (
                          <div
                            key={set.id}
                            className={`grid grid-cols-[40px_1fr_78px_68px_44px_32px] sm:grid-cols-[46px_1fr_96px_80px_48px_36px] gap-1.5 sm:gap-2 items-center rounded-xl px-1 py-1.5 transition ${
                              set.completed
                                ? prFlags.isAnyPR
                                  ? 'bg-amber-500/10 ring-1 ring-amber-500/30'
                                  : 'bg-[var(--active)]'
                                : 'bg-zinc-950/40'
                            }`}
                          >
                            <button
                              onClick={() =>
                                updateSet(currentSession.id, wEx.id, set.id, {
                                  isWarmup: !set.isWarmup,
                                })
                              }
                              title="Pulsa para alternar serie de calentamiento (C) / efectiva"
                              className={`h-8 w-8 mx-auto rounded-lg text-xs font-bold tabular-nums flex items-center justify-center transition ${
                                set.isWarmup
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : set.completed
                                  ? 'bg-[var(--active)] text-[var(--accent-text)]'
                                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                              }`}
                            >
                              {set.isWarmup ? 'C' : workingSetCounter}
                            </button>

                            <div className="min-w-0 flex items-center gap-1.5">
                              {prevRef && !set.isWarmup ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSet(currentSession.id, wEx.id, set.id, {
                                      weight: prevRef.weight,
                                      reps: prevRef.reps,
                                    })
                                  }
                                  className="text-xs text-zinc-400 hover:text-[var(--accent-text)] tabular-nums truncate transition"
                                  title="Pulsa para copiar peso y reps anteriores"
                                >
                                  {prevRef.weight} × {prevRef.reps}
                                </button>
                              ) : (
                                <span className="text-xs text-zinc-600">—</span>
                              )}
                              {prFlags.isAnyPR && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0"
                                  title={
                                    prFlags.isWeightPR && prFlags.is1RMPR
                                      ? '¡Nuevo PR de peso y 1RM!'
                                      : prFlags.isWeightPR
                                      ? '¡Nuevo PR de peso!'
                                      : '¡Nuevo PR de 1RM estimado!'
                                  }
                                >
                                  <Award className="w-3 h-3" />
                                  PR
                                </span>
                              )}
                            </div>

                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min="0"
                              value={set.weight === 0 ? '' : set.weight}
                              placeholder={unit}
                              onChange={(e) =>
                                updateSet(currentSession.id, wEx.id, set.id, {
                                  weight: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full bg-zinc-900 border border-zinc-700 focus:border-[var(--accent)] rounded-lg py-1.5 px-2 text-center text-sm font-semibold text-white placeholder:text-zinc-600 tabular-nums focus:outline-none"
                            />

                            <input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              value={set.reps === 0 ? '' : set.reps}
                              placeholder="0"
                              onChange={(e) =>
                                updateSet(currentSession.id, wEx.id, set.id, {
                                  reps: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              className="w-full bg-zinc-900 border border-zinc-800 focus:border-[var(--accent)] rounded-lg py-1.5 px-2 text-center text-sm font-semibold text-white tabular-nums focus:outline-none"
                            />

                            <button
                              onClick={() => {
                                updateSet(currentSession.id, wEx.id, set.id, {
                                  completed: !set.completed,
                                });
                              }}
                              className={`h-8 w-9 mx-auto rounded-lg flex items-center justify-center transition cursor-pointer ${
                                set.completed
                                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white'
                              }`}
                              title={set.completed ? 'Serie completada' : 'Marcar completada'}
                            >
                              <Check className="w-4 h-4 stroke-[2.75]" />
                            </button>

                            <button
                              onClick={() => removeSet(currentSession.id, wEx.id, set.id)}
                              disabled={wEx.sets.length <= 1 && idx === 0}
                              className="h-8 w-7 mx-auto rounded-lg flex items-center justify-center text-zinc-600 hover:text-rose-400 disabled:opacity-30 transition"
                              title="Eliminar serie"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      <div className="pt-1 flex items-center justify-between">
                        <button
                          onClick={() => addSetToExercise(currentSession.id, wEx.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 text-xs font-semibold text-zinc-200 transition"
                        >
                          <Plus className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          Añadir serie
                        </button>
                        <span className="text-[11px] text-zinc-500">
                          Toca el nº de serie para calentamiento (C)
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Exercise CTA */}
          <button
            onClick={() => setPickerOpen(true)}
            className="w-full py-3.5 rounded-2xl border border-dashed border-zinc-700 hover:border-[var(--active-border)] bg-zinc-900/40 hover:bg-[var(--active)] text-sm font-semibold text-zinc-300 hover:text-[var(--accent-text)] flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Añadir ejercicio a este entreno
          </button>

          {/* Session Notes */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
            <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5 mb-2">
              <Flame className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Notas generales de la sesión
            </label>
            <textarea
              rows={2}
              value={currentSession.notes ?? ''}
              onChange={(e) =>
                updateSession(currentSession.id, (s) => ({ ...s, notes: e.target.value }))
              }
              placeholder="¿Cómo te sentiste hoy? Energía, sueño, molestias, objetivos para la próxima..."
              className="w-full bg-zinc-950/70 border border-zinc-800 rounded-xl p-3 text-sm text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]/50 resize-none"
            />
          </div>
        </div>
      )}

      {/* Exercise Picker Modal */}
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

      {/* Exercise Technique GIF/Video Modal */}
      <ExerciseDemoModal target={demoTarget} onClose={() => setDemoTarget(null)} />
    </div>
  );
};
