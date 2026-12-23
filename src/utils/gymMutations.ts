import {
  DEFAULT_EXERCISES,
  DEFAULT_HOME_SCHEDULE,
  DEFAULT_ROUTINES,
} from '../data/defaults.ts';
import type {
  BodyMeasurement,
  DayOfWeek,
  GymAppState,
  RoutineTemplate,
  WeeklySchedule,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '../types/gym';
import { getLastExercisePerformance, uid } from './calculations.ts';
import { DEFAULT_EXERCISE_SEC, DEFAULT_WORKOUT_SEC } from './timers.ts';

export function deleteRoutineFromState(prev: GymAppState, routineId: string): GymAppState {
  const nextSchedule: WeeklySchedule = { ...prev.weeklySchedule };
  const nextHome: WeeklySchedule = { ...(prev.homeSchedule ?? DEFAULT_HOME_SCHEDULE) };
  (Object.keys(nextSchedule) as unknown as DayOfWeek[]).forEach((day) => {
    if (nextSchedule[day] === routineId) nextSchedule[day] = null;
    if (nextHome[day] === routineId) nextHome[day] = null;
  });
  return {
    ...prev,
    routines: prev.routines.filter((r) => r.id !== routineId),
    weeklySchedule: nextSchedule,
    homeSchedule: nextHome,
  };
}

export function duplicateRoutineInState(prev: GymAppState, routineId: string): GymAppState {
  const src = prev.routines.find((r) => r.id === routineId);
  if (!src) return prev;
  const copy: RoutineTemplate = {
    ...src,
    id: uid('rt'),
    name: `${src.name} (Copia)`,
    exercises: src.exercises.map((ex) => ({ ...ex, id: uid('re') })),
  };
  return { ...prev, routines: [...prev.routines, copy] };
}

export function applySchedulePresetToState(
  prev: GymAppState,
  schedule: WeeklySchedule,
  homeSchedule?: WeeklySchedule
): GymAppState {
  const neededRoutineIds = new Set<string>([
    ...Object.values(schedule).filter((id): id is string => Boolean(id)),
    ...(homeSchedule
      ? Object.values(homeSchedule).filter((id): id is string => Boolean(id))
      : []),
  ]);
  const defaultMap = new Map(DEFAULT_ROUTINES.map((r) => [r.id, r]));
  const existingRoutineIds = new Set(prev.routines.map((r) => r.id));
  const updatedExisting = prev.routines.map((r) =>
    neededRoutineIds.has(r.id) && (r.id.startsWith('rt_hib_') || r.id.startsWith('rt_home_'))
      ? defaultMap.get(r.id) ?? r
      : r
  );
  const routinesToAdd = DEFAULT_ROUTINES.filter(
    (r) => neededRoutineIds.has(r.id) && !existingRoutineIds.has(r.id)
  );
  const nextRoutines = routinesToAdd.length
    ? [...routinesToAdd, ...updatedExisting]
    : updatedExisting;

  const neededExIds = new Set<string>();
  DEFAULT_ROUTINES.filter((r) => neededRoutineIds.has(r.id)).forEach((r) =>
    r.exercises.forEach((ex) => neededExIds.add(ex.exerciseId))
  );
  const defaultExMap = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));
  const existingExIds = new Set(prev.exercises.map((e) => e.id));
  const updatedExistingEx = prev.exercises.map((e) =>
    !e.custom && neededExIds.has(e.id) ? defaultExMap.get(e.id) ?? e : e
  );
  const exercisesToAdd = DEFAULT_EXERCISES.filter(
    (e) => neededExIds.has(e.id) && !existingExIds.has(e.id)
  );
  const nextExercises = exercisesToAdd.length
    ? [...updatedExistingEx, ...exercisesToAdd]
    : updatedExistingEx;

  return {
    ...prev,
    exercises: nextExercises,
    routines: nextRoutines,
    weeklySchedule: { ...schedule },
    homeSchedule: homeSchedule ? { ...homeSchedule } : prev.homeSchedule,
  };
}

export function buildSessionFromRoutine(
  state: GymAppState,
  date: string,
  routineId: string,
  nowMs: number = Date.now()
): { session: WorkoutSession; defWorkout: number; defExercise: number } {
  const routine = state.routines.find((r) => r.id === routineId);
  const sessionId = uid('ws');
  const isHomeRoutine = routine?.category === 'home';
  const defWorkout = isHomeRoutine
    ? routine?.id === 'rt_home_futsal'
      ? 60 * 60
      : 30 * 60
    : state.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC;
  const defExercise = isHomeRoutine
    ? 5 * 60
    : state.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC;

  const exercises: WorkoutExercise[] = (routine?.exercises ?? []).map((re) => {
    const last = getLastExercisePerformance(re.exerciseId, sessionId, state.sessions);
    const sets: WorkoutSet[] = Array.from({ length: Math.max(1, re.targetSets) }, (_, idx) => {
      const prevSet = last?.sets[idx] ?? last?.sets[last.sets.length - 1];
      return {
        id: uid('st'),
        weight: prevSet?.weight ?? re.targetWeight ?? 0,
        reps: prevSet?.reps ?? (parseInt(re.targetReps, 10) || 10),
        completed: false,
      };
    });
    return {
      id: uid('we'),
      exerciseId: re.exerciseId,
      restSec: re.defaultRestSec || state.settings.defaultRestSec,
      notes: re.notes,
      targetDurationSec: re.targetDurationSec ?? defExercise,
      setTimeSec: 0,
      restTimeSec: 0,
      sets,
    };
  });

  const session: WorkoutSession = {
    id: sessionId,
    date,
    startedAt: nowMs,
    targetDurationSec: defWorkout,
    elapsedSec: 0,
    routineId: routine?.id,
    routineName: routine?.name ?? 'Entreno Personalizado',
    exercises,
    status: 'in_progress',
  };

  return { session, defWorkout, defExercise };
}

export function mapSessionExercise(
  sessions: WorkoutSession[],
  sessionId: string,
  workoutExerciseId: string,
  updater: (ex: WorkoutExercise) => WorkoutExercise
): WorkoutSession[] {
  return sessions.map((s) =>
    s.id === sessionId
      ? {
          ...s,
          exercises: s.exercises.map((ex) => (ex.id === workoutExerciseId ? updater(ex) : ex)),
        }
      : s
  );
}

export function upsertBodyLog(
  bodyLogs: BodyMeasurement[],
  log: Omit<BodyMeasurement, 'id'> & { id?: string }
): BodyMeasurement[] {
  const id = log.id ?? uid('body');
  const entry: BodyMeasurement = { ...log, id };
  const exists = bodyLogs.some((b) => b.id === id);
  const next = exists ? bodyLogs.map((b) => (b.id === id ? entry : b)) : [...bodyLogs, entry];
  next.sort((a, b) => a.date.localeCompare(b.date));
  return next;
}
