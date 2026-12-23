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
  loadDemoData: () => void;
  clearDemoData: () => void;
  clearDemoHistoryOnly: () => void;
  resetAllData: (withDemo: boolean) => void;
}

export const GymContext = createContext<GymContextValue | null>(null);

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}
