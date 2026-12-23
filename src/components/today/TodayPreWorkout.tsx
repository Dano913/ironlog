import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Play, Plus, Sparkles } from 'lucide-react';
import { ROUTINE_COLOR_STYLES } from '../../data/defaults';
import {
  DAY_NAMES_FULL,
  type DayOfWeek,
  type Exercise,
  type RoutineCategory,
  type RoutineTemplate,
  type WorkoutSession,
} from '../../types/gym';
import { getLastExercisePerformance } from '../../utils/calculations';
import { ExerciseThumb } from '../ExerciseDemoModal';

interface TodayPreWorkoutProps {
  selectedDow: DayOfWeek;
  workoutTab: RoutineCategory;
  scheduledRoutine?: RoutineTemplate;
  filteredRoutines: RoutineTemplate[];
  exerciseMap: Map<string, Exercise>;
  sessions: WorkoutSession[];
  unit: 'kg' | 'lb';
  onStartRoutine: (routineId: string) => void;
  onStartFree: () => void;
  onLoadHomePreset: () => void;
  onOpenDemo: (target: { exerciseId: string; exerciseName: string; notes?: string }) => void;
}

export const TodayPreWorkout: React.FC<TodayPreWorkoutProps> = ({
  selectedDow,
  workoutTab,
  scheduledRoutine,
  filteredRoutines,
  exerciseMap,
  sessions,
  unit,
  onStartRoutine,
  onStartFree,
  onLoadHomePreset,
  onOpenDemo,
}) => {
  const [showOtherRoutines, setShowOtherRoutines] = useState(false);

  const otherRoutines = scheduledRoutine
    ? filteredRoutines.filter((rt) => rt.id !== scheduledRoutine.id)
    : filteredRoutines;

  const renderRoutineGrid = (routines: RoutineTemplate[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      {routines.map((rt) => {
        const dotClass = ROUTINE_COLOR_STYLES[rt.color]?.dot ?? 'bg-[var(--accent)]';
        return (
          <button
            type="button"
            key={rt.id}
            onClick={() => onStartRoutine(rt.id)}
            className="group text-left p-3.5 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--active-border)] hover:bg-[var(--surface-2)]/60 transition-colors flex flex-col justify-between gap-2 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                {rt.exercises.length} ejercicios
              </span>
              <Play className="w-3.5 h-3.5 text-[var(--text-dim)] group-hover:text-[var(--accent-text)] transition-colors" />
            </div>
            <div>
              <h5 className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent-text)] transition-colors">
                {rt.name}
              </h5>
              {rt.description && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                  {rt.description}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {scheduledRoutine ? (
        <>
          {/* Tarjeta principal de rutina programada */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                    Programado · {DAY_NAMES_FULL[selectedDow]}
                  </span>
                  <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                    {scheduledRoutine.exercises.length} ejercicios
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-[var(--text)] tracking-tight">
                  {scheduledRoutine.name}
                </h3>
                {scheduledRoutine.description && (
                  <p className="text-sm text-[var(--text-muted)]">{scheduledRoutine.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onStartRoutine(scheduledRoutine.id)}
                className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-sm transition-colors cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Iniciar entreno
              </button>
            </div>

            {/* Vista previa limpia de ejercicios */}
            <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-2">
              {scheduledRoutine.exercises.map((re, idx) => {
                const ex = exerciseMap.get(re.exerciseId);
                const lastPerf = getLastExercisePerformance(re.exerciseId, '', sessions);
                const displayWeight = lastPerf?.sets[0]?.weight ?? re.targetWeight;
                return (
                  <div
                    key={re.id}
                    className="flex items-center justify-between px-3 py-2 rounded-[var(--radius)] bg-[var(--bg)] border border-[var(--border)] text-sm gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ExerciseThumb
                        exerciseId={re.exerciseId}
                        exerciseName={ex?.name ?? 'Ejercicio'}
                        size="sm"
                        onOpen={(id, name) =>
                          onOpenDemo({ exerciseId: id, exerciseName: name, notes: re.notes })
                        }
                      />
                      <span className="text-xs font-semibold text-[var(--text-dim)] w-4 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span className="text-[var(--text)] font-medium truncate">
                        {ex?.name ?? 'Ejercicio'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      {displayWeight !== undefined && displayWeight > 0 && (
                        <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-[var(--active)] text-[var(--accent-text)]">
                          {displayWeight} {unit}
                        </span>
                      )}
                      <span className="text-xs text-[var(--text-muted)]">
                        {re.targetSets} × {re.targetReps}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desplegable discreto para cambiar rutina o iniciar entreno libre */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 px-1">
              {otherRoutines.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowOtherRoutines((v) => !v)}
                  aria-expanded={showOtherRoutines}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  {showOtherRoutines ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  Cambiar rutina ({otherRoutines.length})
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={onStartFree}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Entreno libre
              </button>
            </div>

            {showOtherRoutines && otherRoutines.length > 0 && renderRoutineGrid(otherRoutines)}
          </div>
        </>
      ) : (
        <>
          {/* Día de descanso */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                {DAY_NAMES_FULL[selectedDow]}
              </p>
              <h3 className="text-lg font-bold text-[var(--text)]">Día de descanso</h3>
              <p className="text-sm text-[var(--text-muted)]">
                Sin rutina asignada. Recupera energía o inicia una sesión libre cuando quieras.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartFree}
              className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-[var(--radius)] border border-[var(--active-border)] bg-[var(--active)] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Entreno libre
            </button>
          </div>

          {/* En día de descanso sí mostramos las plantillas listas para elegir */}
          {filteredRoutines.length === 0 && workoutTab === 'home' ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-5 text-center space-y-3">
              <p className="text-xs text-[var(--text-muted)]">
                Aún no has cargado tus rutinas de{' '}
                <strong className="text-[var(--text)]">Casa y Cardio</strong> (Kettlebell 10 kg,
                Bici Zona 2 y Fútbol Sala).
              </p>
              <button
                type="button"
                onClick={onLoadHomePreset}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cargar rutinas de Casa y Cardio
              </button>
            </div>
          ) : filteredRoutines.length > 0 ? (
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] px-1">
                {workoutTab === 'gym' ? 'Plantillas de gimnasio' : 'Plantillas de casa y cardio'}
              </h4>
              {renderRoutineGrid(filteredRoutines)}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};
