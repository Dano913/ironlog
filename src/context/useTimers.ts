import { createContext, useContext } from 'react';
import type {
  ExerciseTimerState,
  LiveExerciseSnapshot,
  LiveWorkoutSnapshot,
  WorkoutTimerState,
} from '../utils/timers';

export interface TimerBridge {
  startForNewSession: (
    sessionId: string,
    workoutTargetSec: number,
    firstExercise: {
      workoutExerciseId: string | null;
      exerciseName: string;
      targetSec: number;
    } | null
  ) => void;
  finishForSession: (sessionId: string, nowMs: number) => {
    finalElapsed?: number;
    exPatch: { id: string; setSec: number; restSec: number; targetSec: number } | null;
  };
  clearForSession: (sessionId: string) => void;
  clearForExercise: (sessionId: string, workoutExerciseId: string) => void;
}

export interface TimerContextValue {
  timerNowMs: number;
  timerBarOpen: boolean;
  setTimerBarOpen: (open: boolean) => void;
  workoutTimer: WorkoutTimerState;
  exerciseTimer: ExerciseTimerState;
  getLiveWorkoutTimer: (sessionId?: string | null) => LiveWorkoutSnapshot;
  getLiveExerciseTimer: (
    sessionId: string,
    workoutExerciseId: string,
    fallbackTargetSec?: number,
    fallbackSetSec?: number,
    fallbackRestSec?: number
  ) => LiveExerciseSnapshot;
  toggleWorkoutTimer: (sessionId?: string | null) => void;
  resetWorkoutTimer: (sessionId?: string | null) => void;
  setWorkoutRemainingSec: (remainingSec: number, sessionId?: string | null) => void;
  adjustWorkoutRemainingSec: (deltaSec: number, sessionId?: string | null) => void;
  startExercisePhase: (
    sessionId: string | null,
    workoutExerciseId: string | null,
    exerciseName: string,
    phase: 'set' | 'rest'
  ) => void;
  switchExercisePhase: () => void;
  toggleExerciseTimerPause: () => void;
  resetExerciseTimer: () => void;
  setExerciseRemainingSec: (
    remainingSec: number,
    sessionId?: string | null,
    workoutExerciseId?: string | null
  ) => void;
  adjustExerciseRemainingSec: (
    deltaSec: number,
    sessionId?: string | null,
    workoutExerciseId?: string | null
  ) => void;
}

export const TimerContext = createContext<TimerContextValue | null>(null);

export function useTimers(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimers must be used within TimerProvider');
  return ctx;
}
