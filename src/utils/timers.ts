export const DEFAULT_WORKOUT_SEC = 90 * 60; // 90 min
export const DEFAULT_EXERCISE_SEC = 15 * 60; // 15 min

export interface WorkoutTimerState {
  sessionId: string | null;
  running: boolean;
  targetSec: number;
  accumulatedSec: number;
  startedAtMs: number | null;
}

export type ExerciseTimerPhase = 'idle' | 'set' | 'rest';

export interface ExerciseTimerState {
  sessionId: string | null;
  workoutExerciseId: string | null;
  exerciseName: string;
  phase: ExerciseTimerPhase;
  running: boolean;
  targetSec: number;
  setAccumulatedSec: number;
  restAccumulatedSec: number;
  lapAccumulatedSec: number;
  startedAtMs: number | null;
}

export interface LiveWorkoutSnapshot {
  elapsedSec: number;
  targetSec: number;
  remainingSec: number;
  isDone: boolean;
}

export interface LiveExerciseSnapshot {
  targetSec: number;
  setSec: number;
  restSec: number;
  spentSec: number;
  remainingSec: number;
  lapSec: number;
  isDone: boolean;
  isActive: boolean;
}

export function createIdleWorkoutTimer(
  targetSec: number = DEFAULT_WORKOUT_SEC,
  sessionId: string | null = null
): WorkoutTimerState {
  return {
    sessionId,
    running: false,
    targetSec,
    accumulatedSec: 0,
    startedAtMs: null,
  };
}

export function createIdleExerciseTimer(
  targetSec: number = DEFAULT_EXERCISE_SEC,
  sessionId: string | null = null,
  workoutExerciseId: string | null = null,
  exerciseName = 'Ejercicio'
): ExerciseTimerState {
  return {
    sessionId,
    workoutExerciseId,
    exerciseName,
    phase: 'idle',
    running: false,
    targetSec,
    setAccumulatedSec: 0,
    restAccumulatedSec: 0,
    lapAccumulatedSec: 0,
    startedAtMs: null,
  };
}

export function computeWorkoutElapsed(
  wt: WorkoutTimerState,
  nowMs: number
): { delta: number; elapsed: number; remaining: number; isDone: boolean } {
  const delta =
    wt.running && wt.startedAtMs ? Math.max(0, Math.floor((nowMs - wt.startedAtMs) / 1000)) : 0;
  const elapsed = Math.min(wt.targetSec, wt.accumulatedSec + delta);
  const remaining = Math.max(0, wt.targetSec - elapsed);
  return { delta, elapsed, remaining, isDone: remaining <= 0 };
}

export function computeLiveWorkoutTimer(
  wt: WorkoutTimerState,
  nowMs: number,
  requestedSessionId: string | null | undefined,
  fallbackSession: { targetDurationSec?: number; elapsedSec?: number } | undefined,
  defaultWorkoutSec: number = DEFAULT_WORKOUT_SEC
): LiveWorkoutSnapshot {
  if (requestedSessionId && wt.sessionId !== requestedSessionId) {
    const targetSec = fallbackSession?.targetDurationSec ?? defaultWorkoutSec;
    const elapsedSec = fallbackSession?.elapsedSec ?? 0;
    const remainingSec = Math.max(0, targetSec - elapsedSec);
    return { elapsedSec, targetSec, remainingSec, isDone: remainingSec <= 0 };
  }
  const { elapsed, remaining, isDone } = computeWorkoutElapsed(wt, nowMs);
  return {
    elapsedSec: elapsed,
    targetSec: wt.targetSec,
    remainingSec: remaining,
    isDone,
  };
}

export function computeClampedExerciseDelta(
  et: ExerciseTimerState,
  nowMs: number
): {
  delta: number;
  clampedDelta: number;
  nextSet: number;
  nextRest: number;
  nextLap: number;
  spent: number;
  remaining: number;
  isDone: boolean;
} {
  const delta =
    et.running && et.startedAtMs ? Math.max(0, Math.floor((nowMs - et.startedAtMs) / 1000)) : 0;
  const rawSpent = et.setAccumulatedSec + et.restAccumulatedSec + delta;
  const clampedDelta =
    rawSpent > et.targetSec ? Math.max(0, delta - (rawSpent - et.targetSec)) : delta;
  const nextSet = et.setAccumulatedSec + (et.phase === 'set' ? clampedDelta : 0);
  const nextRest = et.restAccumulatedSec + (et.phase === 'rest' ? clampedDelta : 0);
  const spent = nextSet + nextRest;
  const remaining = Math.max(0, et.targetSec - spent);
  return {
    delta,
    clampedDelta,
    nextSet,
    nextRest,
    nextLap: et.lapAccumulatedSec + clampedDelta,
    spent,
    remaining,
    isDone: remaining <= 0,
  };
}

export function computeLiveExerciseTimer(
  et: ExerciseTimerState,
  nowMs: number,
  sessionId: string,
  workoutExerciseId: string,
  fallbackTargetSec?: number,
  fallbackSetSec = 0,
  fallbackRestSec = 0,
  defaultExerciseSec: number = DEFAULT_EXERCISE_SEC
): LiveExerciseSnapshot {
  const isActive = et.sessionId === sessionId && et.workoutExerciseId === workoutExerciseId;
  if (!isActive) {
    const targetSec = fallbackTargetSec ?? defaultExerciseSec;
    const spentSec = fallbackSetSec + fallbackRestSec;
    const remainingSec = Math.max(0, targetSec - spentSec);
    return {
      targetSec,
      setSec: fallbackSetSec,
      restSec: fallbackRestSec,
      spentSec,
      remainingSec,
      lapSec: 0,
      isDone: remainingSec <= 0,
      isActive: false,
    };
  }
  const { nextSet, nextRest, spent, remaining, nextLap, isDone } = computeClampedExerciseDelta(
    et,
    nowMs
  );
  return {
    targetSec: et.targetSec,
    setSec: nextSet,
    restSec: nextRest,
    spentSec: spent,
    remainingSec: remaining,
    lapSec: nextLap,
    isDone,
    isActive: true,
  };
}

export function computeAdjustedTarget(
  currentSpentSec: number,
  currentTargetSec: number,
  deltaSec: number,
  minRemainingSec: number
): number {
  const currentRem = Math.max(0, currentTargetSec - currentSpentSec);
  const nextRem = Math.max(minRemainingSec, currentRem + deltaSec);
  return currentSpentSec + nextRem;
}
