import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Dumbbell,
  Edit2,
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

const ROUTINE_COLORS: RoutineColor[] = ['rose', 'amber', 'orange', 'violet', 'sky', 'emerald'];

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
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [expandedRoutines, setExpandedRoutines] = useState<Record<string, boolean>>({});
  const [editingRoutine, setEditingRoutine] = useState<RoutineTemplate | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [demoTarget, setDemoTarget] = useState<{
    exerciseId: string;
    exerciseName: string;
    notes?: string;
  } | null>(null);

  const todayISO = toISODate();
  const currentWeekDates = useMemo(() => getWeekDates(todayISO), [todayISO]);

  const activeSchedule =
    scheduleTab === 'gym' ? state.weeklySchedule : (state.homeSchedule ?? DEFAULT_HOME_SCHEDULE);

  const filteredRoutines = useMemo(
    () => state.routines.filter((rt) => (rt.category ?? 'gym') === scheduleTab),
    [state.routines, scheduleTab]
  );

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

  const openNewRoutine = () => {
    setEditingRoutine({
      id: uid('rt'),
      name: '',
      description: '',
      color: 'rose',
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
    <div className="space-y-4 pb-28 md:pb-12">
      {/* Resumen semanal compacto + selector Gimnasio / Casa y Cardio */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                Esta semana
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--text)] tabular-nums mt-0.5">
                {weekStats.completedDays} / {state.settings.weeklyGoalDays} días completados
              </h2>
            </div>

            <div className="flex items-center gap-5 text-xs tabular-nums">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[var(--text-dim)]">Volumen</span>
                <span className="text-sm font-bold text-[var(--accent-text)]">
                  {formatNumber(weekStats.totalVolume)}{' '}
                  <span className="text-[11px] font-normal text-[var(--text-muted)]">{unit}</span>
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[var(--text-dim)]">Series</span>
                <span className="text-sm font-bold text-[var(--text)]">{weekStats.totalSets}</span>
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        {/* Switcher integrado: Gimnasio | Casa y Cardio */}
        <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--surface-2)]/50">
          <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Categoría del plan">
            <button
              type="button"
              role="tab"
              aria-selected={scheduleTab === 'gym'}
              onClick={() => {
                setScheduleTab('gym');
                setPresetsOpen(false);
              }}
              className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                scheduleTab === 'gym'
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border-transparent'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5 shrink-0" />
              <span>Gimnasio</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scheduleTab === 'home'}
              onClick={() => {
                setScheduleTab('home');
                setPresetsOpen(false);
              }}
              className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                scheduleTab === 'home'
                  ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                  : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border-transparent'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>Casa y Cardio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horario semanal en 7 filas compactas (L–D) */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Horario semanal · {scheduleTab === 'gym' ? 'Gimnasio' : 'Casa y Cardio'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setPresetsOpen((v) => !v)}
            aria-expanded={presetsOpen}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Plantillas</span>
            {presetsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Presets plegables */}
        {presetsOpen && (
          <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg)] flex flex-wrap gap-1.5">
            {scheduleTab === 'gym' ? (
              SCHEDULE_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => {
                    applySchedulePreset(
                      preset.schedule,
                      preset.id === 'hybrid_def_4' ? DEFAULT_HOME_SCHEDULE : undefined
                    );
                    setPresetsOpen(false);
                  }}
                  className="px-3 h-8 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--active-border)] hover:text-[var(--accent-text)] text-xs font-medium text-[var(--text)] transition-colors cursor-pointer"
                  title={preset.subtitle}
                >
                  {preset.name.split('(')[0].trim()}
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => {
                  applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE);
                  setPresetsOpen(false);
                }}
                className="px-3 h-8 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--active-border)] hover:text-[var(--accent-text)] text-xs font-medium text-[var(--text)] transition-colors cursor-pointer"
                title="Carga KB 10 kg (J·V·D), Bici Z2 (M·S) y Fútbol Sala (L·X)"
              >
                Cargar Casa y Cardio (KB + Bici + Fútbol)
              </button>
            )}
          </div>
        )}

        {/* 7 filas L–D */}
        <div className="divide-y divide-[var(--border)]">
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
                className={`px-3.5 sm:px-4 py-2.5 flex items-center gap-2.5 sm:gap-3 transition-colors ${
                  isToday ? 'bg-[var(--active)]/40' : ''
                }`}
              >
                {/* Día */}
                <div className="w-14 sm:w-16 shrink-0 flex items-center gap-1.5">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${
                      isToday ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {DAY_NAMES_SHORT[dow]}
                  </span>
                  <span className="text-xs text-[var(--text-dim)] tabular-nums">{dayNum}</span>
                </div>

                {/* Selector de rutina */}
                <div className="flex-1 min-w-0 flex items-center gap-2">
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
                    className="w-full h-9 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2.5 text-xs sm:text-sm font-medium text-[var(--text)] focus:outline-none transition-colors cursor-pointer"
                  >
                    <option value="">Descanso</option>
                    {filteredRoutines.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name}
                      </option>
                    ))}
                  </select>

                  {routine && (
                    <span className="hidden md:inline text-[11px] text-[var(--text-dim)] tabular-nums shrink-0 w-12 text-right">
                      {routine.exercises.length} ej.
                    </span>
                  )}
                </div>

                {/* Estado + acceso rápido */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {completedSession && (
                    <CheckCircle2
                      className="w-4 h-4 text-[var(--accent-text)] shrink-0"
                      aria-label="Completado"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenDay(iso)}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                    title={completedSession ? 'Ver registro del día' : 'Abrir día en Hoy'}
                  >
                    <span className="hidden sm:inline">{completedSession ? 'Ver' : 'Abrir'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mis rutinas en acordeón compacto */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              {scheduleTab === 'gym' ? 'Rutinas de Gimnasio' : 'Rutinas de Casa y Cardio'}
            </h3>
            <p className="text-xs text-[var(--text-dim)]">
              Toca una rutina para ver o revisar sus ejercicios
            </p>
          </div>
          <button
            type="button"
            onClick={openNewRoutine}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva rutina
          </button>
        </div>

        {filteredRoutines.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center space-y-3">
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              No tienes rutinas en{' '}
              <strong className="text-[var(--text)]">
                {scheduleTab === 'gym' ? 'Gimnasio' : 'Casa y Cardio'}
              </strong>
              .
            </p>
            {scheduleTab === 'home' && (
              <button
                type="button"
                onClick={() => applySchedulePreset(state.weeklySchedule, DEFAULT_HOME_SCHEDULE)}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cargar rutinas de Casa y Cardio
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredRoutines.map((rt) => {
              const isOpen = Boolean(expandedRoutines[rt.id]);
              const assignedDays = ([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).filter(
                (d) => activeSchedule[d] === rt.id
              );

              return (
                <div
                  key={rt.id}
                  className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                >
                  {/* Fila principal del acordeón */}
                  <div className="px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRoutines((prev) => ({ ...prev, [rt.id]: !prev[rt.id] }))
                      }
                      aria-expanded={isOpen}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer group"
                    >
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-sm text-[var(--text)] group-hover:text-[var(--accent-text)] truncate transition-colors">
                            {rt.name}
                          </h4>
                          <span className="text-[11px] text-[var(--text-dim)] tabular-nums shrink-0">
                            {rt.exercises.length} ej.
                          </span>
                        </div>
                        {(assignedDays.length > 0 || rt.description) && (
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            {assignedDays.map((d) => (
                              <span
                                key={d}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--active)] text-[var(--accent-text)]"
                              >
                                {DAY_NAMES_SHORT[d]}
                              </span>
                            ))}
                            {rt.description && (
                              <span className="text-xs text-[var(--text-dim)] truncate">
                                {rt.description}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingRoutine(JSON.parse(JSON.stringify(rt)))}
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        title="Editar rutina"
                        aria-label={`Editar ${rt.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateRoutine(rt.id)}
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        title="Duplicar rutina"
                        aria-label={`Duplicar ${rt.name}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRoutine(rt.id)}
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                        title="Eliminar rutina"
                        aria-label={`Eliminar ${rt.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRoutines((prev) => ({ ...prev, [rt.id]: !prev[rt.id] }))
                        }
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        aria-label={isOpen ? 'Plegar ejercicios' : 'Ver ejercicios'}
                      >
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Lista de ejercicios (solo si está desplegada) */}
                  {isOpen && (
                    <div className="px-3.5 sm:px-4 pb-3.5 pt-2 border-t border-[var(--border)] bg-[var(--bg)]/50 space-y-1.5">
                      {rt.exercises.length === 0 ? (
                        <p className="text-xs text-[var(--text-dim)] py-1">
                          Sin ejercicios añadidos.
                        </p>
                      ) : (
                        rt.exercises.map((re, idx) => {
                          const ex = exerciseMap.get(re.exerciseId);
                          const lastPerf = getLastExercisePerformance(
                            re.exerciseId,
                            '',
                            state.sessions
                          );
                          const displayWeight = lastPerf?.sets[0]?.weight ?? re.targetWeight;
                          return (
                            <div
                              key={re.id}
                              className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <ExerciseThumb
                                  exerciseId={re.exerciseId}
                                  exerciseName={ex?.name ?? 'Ejercicio'}
                                  size="sm"
                                  onOpen={(id, name) =>
                                    setDemoTarget({
                                      exerciseId: id,
                                      exerciseName: name,
                                      notes: re.notes,
                                    })
                                  }
                                />
                                <span className="text-[var(--text-dim)] tabular-nums w-4">
                                  {idx + 1}.
                                </span>
                                <span className="text-[var(--text)] font-medium truncate">
                                  {ex?.name ?? 'Ejercicio'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                {displayWeight !== undefined && displayWeight > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--active)] text-[var(--accent-text)] font-semibold">
                                    {displayWeight} {unit}
                                  </span>
                                )}
                                <span className="text-[var(--text-muted)]">
                                  {re.targetSets} × {re.targetReps}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Editor de Rutina */}
      {editingRoutine && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
          <form
            onSubmit={handleSaveRoutine}
            className="bg-[var(--surface)] border border-[var(--border-strong)] rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)] w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[var(--accent-text)]" />
                <h3 className="font-semibold text-base text-[var(--text)]">
                  {routineMap.has(editingRoutine.id) ? 'Editar rutina' : 'Nueva rutina'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer"
                aria-label="Cerrar editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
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
                    className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                    Etiqueta
                  </label>
                  <div className="flex items-center gap-2 h-10">
                    {ROUTINE_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setEditingRoutine({ ...editingRoutine, color: c })}
                        aria-label={`Color ${c}`}
                        className={`w-6 h-6 rounded-full transition cursor-pointer ${
                          ROUTINE_COLOR_STYLES[c].dot
                        } ${
                          editingRoutine.color === c
                            ? 'ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]'
                            : 'opacity-50 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Descripción (opcional)
                </label>
                <input
                  type="text"
                  value={editingRoutine.description ?? ''}
                  onChange={(e) =>
                    setEditingRoutine({ ...editingRoutine, description: e.target.value })
                  }
                  placeholder="Ej. Enfoque en pecho superior y hombro lateral"
                  className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
                />
              </div>

              {/* Ejercicios de la rutina */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                    Ejercicios ({editingRoutine.exercises.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Añadir ejercicio
                  </button>
                </div>

                {editingRoutine.exercises.length === 0 ? (
                  <div className="rounded-[var(--radius)] border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-dim)]">
                    Pulsa &quot;Añadir ejercicio&quot; para montar tu rutina.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {editingRoutine.exercises.map((re) => {
                      const ex = exerciseMap.get(re.exerciseId);
                      return (
                        <div
                          key={re.id}
                          className="p-3 rounded-[var(--radius)] bg-[var(--bg)] border border-[var(--border)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--text)]">
                              {ex?.name ?? 'Ejercicio'}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeEditingExercise(re.id)}
                              className="text-[var(--text-dim)] hover:text-[var(--danger)] p-1 cursor-pointer"
                              aria-label="Quitar ejercicio"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="text-[10px] text-[var(--accent-text)] font-semibold block mb-0.5">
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
                                className="w-full h-8 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-xs font-semibold text-[var(--text)] tabular-nums focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[var(--text-dim)] block mb-0.5">
                                Series
                              </label>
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
                                className="w-full h-8 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-xs text-[var(--text)] tabular-nums focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[var(--text-dim)] block mb-0.5">
                                Reps obj.
                              </label>
                              <input
                                type="text"
                                value={re.targetReps}
                                onChange={(e) =>
                                  updateEditingExercise(re.id, { targetReps: e.target.value })
                                }
                                placeholder="8-10"
                                className="w-full h-8 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-xs text-[var(--text)] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[var(--text-dim)] block mb-0.5">
                                Tiempo (min)
                              </label>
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
                                className="w-full h-8 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-2 text-xs text-[var(--text)] tabular-nums focus:outline-none"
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

            <div className="px-5 py-3.5 border-t border-[var(--border)] flex justify-end gap-2 bg-[var(--bg)]/60">
              <button
                type="button"
                onClick={() => setEditingRoutine(null)}
                className="px-4 h-9 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer"
              >
                Guardar rutina
              </button>
            </div>
          </form>
        </div>
      )}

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

      <ExerciseDemoModal target={demoTarget} onClose={() => setDemoTarget(null)} />
    </div>
  );
};
