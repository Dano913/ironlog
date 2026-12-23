import { createContext, useContext } from 'react';
import type {
  BodyMeasurement,
  DayOfWeek,
  Exercise,
  GymAppState,
  MuscleGroup,
  RoutineTemplate,
  UserSettings,
  WeeklySchedule,
  WorkoutSession,
  WorkoutSet,
} from '../types/gym';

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

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface GymContextValue {
  state: GymAppState;
  exerciseMap: Map<string, Exercise>;
  routineMap: Map<string, RoutineTemplate>;
  // Cloud Sync
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncMessage: string | null;
  lastSyncedAt: number | null;
  syncCloud: (mode: 'push' | 'pull' | 'auto') => Promise<{ ok: boolean; msg: string }>;
  disconnectCloudSync: () => void;
  // Dual Countdown Timers (1: Full Workout, 2: Exercise Total = Sets + Rest)
  timerNowMs: number;
  timerBarOpen: boolean;
  setTimerBarOpen: (open: boolean) => void;
  workoutTimer: WorkoutTimerState;
  exerciseTimer: ExerciseTimerState;
  getLiveWorkoutTimer: (sessionId?: string | null) => {
    elapsedSec: number;
    targetSec: number;
    remainingSec: number;
    isDone: boolean;
  };
  getLiveExerciseTimer: (
    sessionId: string,
    workoutExerciseId: string,
    fallbackTargetSec?: number,
    fallbackSetSec?: number,
    fallbackRestSec?: number
  ) => {
    targetSec: number;
    setSec: number;
    restSec: number;
    spentSec: number;
    remainingSec: number;
    lapSec: number;
    isDone: boolean;
    isActive: boolean;
  };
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
  // Exercises
  addCustomExercise: (name: string, muscleGroup: MuscleGroup, equipment?: string) => Exercise;
  deleteCustomExercise: (exerciseId: string) => void;
  // Routines & Schedule
  saveRoutine: (routine: RoutineTemplate) => void;
  deleteRoutine: (routineId: string) => void;
  duplicateRoutine: (routineId: string) => void;
  setDaySchedule: (day: DayOfWeek, routineId: string | null) => void;
  setHomeDaySchedule: (day: DayOfWeek, routineId: string | null) => void;
  applySchedulePreset: (schedule: WeeklySchedule, homeSchedule?: WeeklySchedule) => void;
  // Sessions
  startSessionFromRoutine: (date: string, routineId: string) => WorkoutSession;
  startEmptySession: (date: string, name?: string) => WorkoutSession;
  updateSession: (sessionId: string, updater: (session: WorkoutSession) => WorkoutSession) => void;
  finishSession: (sessionId: string) => void;
  reopenSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  addExerciseToSession: (sessionId: string, exerciseId: string) => void;
  removeExerciseFromSession: (sessionId: string, workoutExerciseId: string) => void;
  addSetToExercise: (sessionId: string, workoutExerciseId: string) => void;
  updateSet: (
    sessionId: string,
    workoutExerciseId: string,
    setId: string,
    patch: Partial<WorkoutSet>
  ) => void;
  removeSet: (sessionId: string, workoutExerciseId: string, setId: string) => void;
  updateExerciseRest: (sessionId: string, workoutExerciseId: string, restSec: number) => void;
  updateExerciseNotes: (sessionId: string, workoutExerciseId: string, notes: string) => void;
  // Body Logs
  saveBodyLog: (log: Omit<BodyMeasurement, 'id'> & { id?: string }) => void;
  deleteBodyLog: (id: string) => void;
  // Settings & Data
  updateSettings: (patch: Partial<UserSettings>) => void;
  exportBackupJSON: () => string;
  importBackupJSON: (raw: string) => { ok: boolean; error?: string };
  applyImportedState: (parsed: Partial<GymAppState>) => void;
  clearDemoHistoryOnly: () => void;
  resetAllData: (withDemo: boolean) => void;
}

export const GymContext = createContext<GymContextValue | null>(null);

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}
