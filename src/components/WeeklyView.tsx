import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Copy,
  Dumbbell,
  Edit2,
  Flame,
  Home,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { DEFAULT_HOME_SCHEDULE, ROUTINE_COLOR_STYLES, SCHEDULE_PRESETS } from '../data/defaults';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  type DayOfWeek,
  type RoutineCategory,
  type RoutineColor,
  type RoutineExercise,
  type RoutineTemplate,
} from '../types/gym';
import {
  calcSessionCompletedSets,
  calcSessionVolume,
  formatNumber,
  getLastExercisePerformance,
  getWeekDates,
  toISODate,
  uid,
} from '../utils/calculations';
import { ExerciseDemoModal, ExerciseThumb } from './ExerciseDemoModal';
import { ExercisePickerModal } from './ExercisePickerModal';

interface WeeklyViewProps {
  onOpenDay: (iso: string) => void;
}

const ROUTINE_COLORS: RoutineColor[] = ['emerald', 'sky', 'amber', 'rose', 'violet', 'orange'];

export const WeeklyView: React.FC<WeeklyViewProps> = ({ onOpenDay }) => {
  const {
    state,
    exerciseMap,
    routineMap,
    setDaySchedule,
    setHomeDaySchedule,
    applySchedulePreset,
    saveRoutine,
    deleteRoutine,
    duplicateRoutine,
  } = useGym();

  const [scheduleTab, setScheduleTab] = useState<RoutineCategory>('gym');

  const todayISO = toISODate();
  const currentWeekDates = useMemo(() => getWeekDates(todayISO), [todayISO]);

  const activeSchedule =
    scheduleTab === 'gym' ? state.weeklySchedule : (state.homeSchedule ?? DEFAULT_HOME_SCHEDULE);

  const filteredRoutines = useMemo(
    () => state.routines.filter((rt) => (rt.category ?? 'gym') === scheduleTab),
    [state.routines, scheduleTab]
  );

  // Weekly stats for current Mon..Sun
  const weekStats = useMemo(() => {
    const dateSet = new Set(currentWeekDates);
    const weekSessions = state.sessions.filter(
      (s) => dateSet.has(s.date) && s.status === 'completed'
    );
    const completedDays = new Set(weekSessions.map((s) => s.date)).size;
    const totalVolume = weekSessions.reduce((acc, s) => acc + calcSessionVolume(s), 0);
    const totalSets = weekSessions.reduce((acc, s) => acc + calcSessionCompletedSets(s), 0);
    const byDateGym = new Map<string, (typeof weekSessions)[number]>();
    const byDateHome = new Map<string, (typeof weekSessions)[number]>();
    for (const s of weekSessions) {
      const rt = s.routineId ? routineMap.get(s.routineId) : undefined;
      if (rt?.category === 'home') {
        byDateHome.set(s.date, s);
      } else {
        byDateGym.set(s.date, s);
      }
    }
    return {
      sessionsCount: weekSessions.length,
      completedDays,
      totalVolume: Math.round(totalVolume),
      totalSets,
      byDateGym,
      byDateHome,
    };
  }, [state.sessions, currentWeekDates, routineMap]);

  // Routine editor state
  const [editingRoutine, setEditingRoutine] = useState<RoutineTemplate | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
    notes?: string;
  } | null>(null);

  const openNewRoutine = () => {
    setEditingRoutine({
      id: uid('rt'),
      name: '',
      description: '',
      color: scheduleTab === 'home' ? 'sky' : 'emerald',
      category: scheduleTab,
      exercises: [],
    });
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoutine || !editingRoutine.name.trim()) return;
    saveRoutine({
      ...editingRoutine,
      name: editingRoutine.name.trim(),
      description: editingRoutine.description?.trim() || undefined,
    });
    setEditingRoutine(null);
  };

  const updateEditingExercise = (reId: string, patch: Partial<RoutineExercise>) => {
    setEditingRoutine((prev) =>
      prev
        ? {
            ...prev,
            exercises: prev.exercises.map((ex) => (ex.id === reId ? { ...ex, ...patch } : ex)),
          }
        : prev
    );
  };

  const removeEditingExercise = (reId: string) => {
    setEditingRoutine((prev) =>
      prev ? { ...prev, exercises: prev.exercises.filter((ex) => ex.id !== reId) } : prev
    );
  };

  const unit = state.settings.weightUnit;
  const goalPct = Math.min(
    100,
    Math.round((weekStats.completedDays / Math.max(1, state.settings.weeklyGoalDays)) * 100)
  );

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      {/* Weekly Overview Banner */}
      <div className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-950 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[var(--accent-text)] text-xs font-semibold uppercase tracking-wider">
              <CalendarDays className="w-4 h-4" />
              Resumen de esta semana
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
              {weekStats.completedDays} de {state.settings.weeklyGoalDays} días completados
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div>
              <p className="text-xs text-zinc-500">Volumen semanal</p>
              <p className="text-lg font-bold text-[var(--accent-text)] tabular-nums">
                {formatNumber(weekStats.totalVolume)} {unit}
              </p>
            </div>
            <div className="h-8 w-px bg-zinc-800" />
            <div>
              <p className="text-xs text-zinc-500">Series efectivas</p>
              <p className="text-lg font-bold text-white tabular-nums">{weekStats.totalSets}</p>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2-Tab Switcher: Gimnasio vs Casa y Cardio */}
      <div className="grid grid-cols-2 gap-2 bg-zinc-900/90 border border-zinc-800 p-1.5 rounded-2xl">
        <button
          onClick={() => setScheduleTab('gym')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            scheduleTab === 'gym'
              ? 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)] shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Gimnasio</span>
        </button>
        <button
          onClick={() => setScheduleTab('home')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            scheduleTab === 'home'
              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Casa y Cardio</span>
        </button>
      </div>

      {/* 7-Day Weekly Planner */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">
              {scheduleTab === 'gym'
                ? 'Planificación Semanal · Gimnasio'
                : 'Planificación Semanal · Casa y Cardio'}
            </h3>
            <p className="text-xs text-zinc-400">
              {scheduleTab === 'gym'
                ? 'Asigna una rutina de gimnasio a cada día o carga un plan predefinido'
                : 'Organiza tus sesiones de Kettlebell 10 kg, Bici Zona 2 y Fútbol Sala'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {scheduleTab === 'gym' ? (
              SCHEDULE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() =>
                    applySchedulePreset(
                      preset.schedule,
                      preset.id === 'hybrid_def_4' ? DEFAULT_HOME_SCHEDULE : undefined
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-[var(--active-border)] hover:text-[var(--accent-text)] text-xs font-medium text-zinc-300 transition flex items-center gap-1 cursor-pointer"
                  title={preset.subtitle}
                >
                  <Sparkles className="w-3 h-3 text-[var(--accent-text)]" />
                  {preset.name.split('(')[0].trim()}
                </button>
              ))
            ) : (
              <button
                onClick={() => applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-sky-500/40 hover:text-sky-300 text-xs font-medium text-zinc-300 transition flex items-center gap-1 cursor-pointer"
                title="Carga KB 10 kg (J·V·D), Bici Z2 (M·S) y Fútbol Sala (L·X)"
              >
                <Sparkles className="w-3 h-3 text-sky-400" />
                Cargar Casa y Cardio (KB + Bici + Fútbol)
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-2.5">
          {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((dow) => {
            const iso = currentWeekDates[dow];
            const isToday = iso === todayISO;
            const assignedId = activeSchedule[dow];
            const routine = assignedId ? routineMap.get(assignedId) : undefined;
            const completedSession = (
              scheduleTab === 'gym' ? weekStats.byDateGym : weekStats.byDateHome
            ).get(iso);
            const dayNum = Number(iso.split('-')[2]);

            return (
              <div
                key={dow}
                className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition ${
                  isToday
                    ? scheduleTab === 'gym'
                      ? 'bg-zinc-900 border-[var(--active-border)]'
                      : 'bg-zinc-900 border-sky-500/50 shadow-lg shadow-sky-950/30'
                    : 'bg-zinc-900/70 border-zinc-800/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isToday
                          ? scheduleTab === 'gym'
                            ? 'text-[var(--accent-text)]'
                            : 'text-sky-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {DAY_NAMES_SHORT[dow]}
                    </span>
                    <span className="text-xs text-zinc-500 tabular-nums">{dayNum}</span>
                  </div>
                  {completedSession ? (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-text)]"
                      title="Entreno completado"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                  ) : isToday ? (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        scheduleTab === 'gym'
                          ? 'bg-[var(--active)] text-[var(--accent-text)]'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      HOY
                    </span>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <select
                    value={assignedId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      if (scheduleTab === 'gym') {
                        setDaySchedule(dow, val);
                      } else {
                        setHomeDaySchedule(dow, val);
                      }
                    }}
                    aria-label={`Rutina para ${DAY_NAMES_FULL[dow]}`}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-100 focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="">Descanso</option>
                    {filteredRoutines.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                  </select>

                  {routine ? (
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          ROUTINE_COLOR_STYLES[routine.color].dot
                        }`}
                      />
                      <span className="truncate">{routine.exercises.length} ejercicios</span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-zinc-500">Recuperación activa</p>
                  )}
                </div>

                <button
                  onClick={() => onOpenDay(iso)}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-800 text-xs font-medium text-zinc-300 hover:text-white flex items-center justify-between transition"
                >
                  <span>{completedSession ? 'Ver registro' : 'Abrir día'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Routine Templates Section */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">
              {scheduleTab === 'gym' ? 'Mis Rutinas de Gimnasio' : 'Mis Rutinas de Casa y Cardio'}
            </h3>
            <p className="text-xs text-zinc-400">
              {scheduleTab === 'gym'
                ? 'Crea y personaliza tus días de gimnasio reutilizables'
                : 'Edita tus sesiones de Kettlebell 10 kg, movilidad, bici o fútbol sala'}
            </p>
          </div>
          <button
            onClick={openNewRoutine}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva rutina
          </button>
        </div>

        {filteredRoutines.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-center space-y-3">
            <p className="text-sm text-zinc-400">
              Todavía no tienes rutinas en{' '}
              <strong className="text-white">
                {scheduleTab === 'gym' ? 'Gimnasio' : 'Casa y Cardio'}
              </strong>
              .
            </p>
            {scheduleTab === 'home' && (
              <button
                onClick={() => applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-bold text-xs transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cargar rutinas de Casa y Cardio (KB + Bici + Fútbol)
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredRoutines.map((rt) => {
              const style = ROUTINE_COLOR_STYLES[rt.color];
              const assignedDays = ([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).filter(
                (d) => activeSchedule[d] === rt.id
              );
            return (
              <div
                key={rt.id}
                className="rounded-2xl border border-zinc-800/90 bg-zinc-900/75 p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`w-2.5 h-2.5 rounded-full ${style.dot}`} />
                        <h4 className="font-bold text-base text-white">{rt.name}</h4>
                      </div>
                      {rt.description && (
                        <p className="text-xs text-zinc-400 mt-1">{rt.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setEditingRoutine(JSON.parse(JSON.stringify(rt)))}
                        className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition"
                        title="Editar rutina"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => duplicateRoutine(rt.id)}
                        className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition"
                        title="Duplicar rutina"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteRoutine(rt.id)}
                        className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-rose-500/20 hover:text-rose-400 text-zinc-400 transition"
                        title="Eliminar rutina"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Assigned days pills */}
                  {assignedDays.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                      <Flame className="w-3 h-3 text-zinc-500" />
                      {assignedDays.map((d) => (
                        <span
                          key={d}
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${style.badge}`}
                        >
                          {DAY_NAMES_SHORT[d]}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Exercises list */}
                  <div className="mt-3 space-y-1.5">
                    {rt.exercises.map((re) => {
                      const ex = exerciseMap.get(re.exerciseId);
                      const lastPerf = getLastExercisePerformance(re.exerciseId, '', state.sessions);
                      const displayWeight = lastPerf?.sets[0]?.weight ?? re.targetWeight;
                      return (
                        <div
                          key={re.id}
                          className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/60 gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ExerciseThumb
                              exerciseId={re.exerciseId}
                              exerciseName={ex?.name ?? 'Ejercicio'}
                              size="sm"
                              onOpen={(id, name) =>
                                setDemoTarget({ exerciseId: id, exerciseName: name, notes: re.notes })
                              }
                            />
                            <span className="text-zinc-200 truncate">{ex?.name ?? 'Ejercicio'}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            {displayWeight !== undefined && displayWeight > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--active)] text-[var(--accent-text)] font-semibold">
                                {displayWeight} {unit}
                              </span>
                            ) : (
                              <span className="text-zinc-600">— {unit}</span>
                            )}
                            <span className="text-zinc-400">
                              {re.targetSets} × {re.targetReps}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {rt.exercises.length === 0 && (
                      <p className="text-xs text-zinc-500 italic">Sin ejercicios añadidos</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* Routine Editor Modal */}
      {editingRoutine && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveRoutine}
            className="bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-5 h-5 text-[var(--accent-text)]" />
                <h3 className="font-bold text-base text-white">
                  {routineMap.has(editingRoutine.id) ? 'Editar rutina' : 'Nueva rutina'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Nombre de la rutina *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRoutine.name}
                    onChange={(e) =>
                      setEditingRoutine({ ...editingRoutine, name: e.target.value })
                    }
                    placeholder="Ej. Empuje A, Pierna Fuerza..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Color</label>
                  <div className="flex items-center gap-2 h-[38px]">
                    {ROUTINE_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setEditingRoutine({ ...editingRoutine, color: c })}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition ${
                          ROUTINE_COLOR_STYLES[c].dot
                        } ${
                          editingRoutine.color === c
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900 scale-110'
                            : 'opacity-60 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Descripción (opcional)
                </label>
                <input
                  type="text"
                  value={editingRoutine.description ?? ''}
                  onChange={(e) =>
                    setEditingRoutine({ ...editingRoutine, description: e.target.value })
                  }
                  placeholder="Ej. Enfoque en pecho superior y hombro lateral"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              {/* Exercises inside routine */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Ejercicios ({editingRoutine.exercises.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--active)] text-[var(--accent-text)] hover:bg-[var(--active)] text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Añadir ejercicio
                  </button>
                </div>

                {editingRoutine.exercises.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                    Pulsa &quot;Añadir ejercicio&quot; para montar tu rutina.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {editingRoutine.exercises.map((re) => {
                      const ex = exerciseMap.get(re.exerciseId);
                      return (
                        <div
                          key={re.id}
                          className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-zinc-100">
                              {ex?.name ?? 'Ejercicio'}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeEditingExercise(re.id)}
                              className="text-zinc-500 hover:text-rose-400 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="text-[10px] text-[var(--accent-text)] font-semibold block">
                                Peso ({unit})
                              </label>
                              <input
                                type="number"
                                step="0.5"
                                min={0}
                                value={re.targetWeight ?? ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  updateEditingExercise(re.id, {
                                    targetWeight: Number.isFinite(val) && val > 0 ? val : undefined,
                                  });
                                }}
                                className="w-full bg-zinc-900 border border-zinc-700 focus:border-[var(--accent)] rounded-lg px-2 py-1 text-xs font-semibold text-white tabular-nums focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-zinc-500 block">Series</label>
                              <input
                                type="number"
                                min={1}
                                max={15}
                                value={re.targetSets}
                                onChange={(e) =>
                                  updateEditingExercise(re.id, {
                                    targetSets: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-zinc-500 block">Reps obj.</label>
                              <input
                                type="text"
                                value={re.targetReps}
                                onChange={(e) =>
                                  updateEditingExercise(re.id, { targetReps: e.target.value })
                                }
                                placeholder="8-10"
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-zinc-500 block">Tiempo (min)</label>
                              <input
                                type="number"
                                min={1}
                                max={90}
                                value={Math.round(
                                  (re.targetDurationSec ??
                                    state.settings.defaultExerciseSec ??
                                    900) / 60
                                )}
                                onChange={(e) =>
                                  updateEditingExercise(re.id, {
                                    targetDurationSec:
                                      Math.max(1, parseInt(e.target.value, 10) || 15) * 60,
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs text-white tabular-nums"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-zinc-800 flex justify-end gap-2 bg-zinc-950/60">
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="px-4 py-2 rounded-xl text-sm text-zinc-400 hover:text-white transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-sm transition cursor-pointer"
              >
                Guardar rutina
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Exercise Picker for Routine Builder */}
      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Añadir ejercicio a la rutina"
        excludeIds={editingRoutine?.exercises.map((e) => e.exerciseId) ?? []}
        onSelect={(ex) => {
          setEditingRoutine((prev) =>
            prev
              ? {
                  ...prev,
                  exercises: [
                    ...prev.exercises,
                    {
                      id: uid('re'),
                      exerciseId: ex.id,
                      targetSets: 3,
                      targetReps: '8-12',
                      defaultRestSec: state.settings.defaultRestSec,
                    },
                  ],
                }
              : prev
          );
        }}
      />

      {/* Exercise Technique GIF/Video Modal */}
      <ExerciseDemoModal target={demoTarget} onClose={() => setDemoTarget(null)} />
    </div>
  );
};
