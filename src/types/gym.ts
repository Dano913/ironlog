export type MuscleGroup =
  | 'Pecho'
  | 'Espalda'
  | 'Piernas'
  | 'Hombros'
  | 'Bíceps'
  | 'Tríceps'
  | 'Glúteos'
  | 'Gemelos'
  | 'Core'
  | 'Cardio'
  | 'Full Body';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Pecho',
  'Espalda',
  'Piernas',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Glúteos',
  'Gemelos',
  'Core',
  'Cardio',
  'Full Body',
];

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: string;
  custom?: boolean;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string; // e.g. "8-10" or "5"
  targetWeight?: number; // peso objetivo / inicial en kg o lb
  targetDurationSec?: number; // duración temporizador ejercicio en seg
  defaultRestSec: number;
  notes?: string;
}

export type RoutineColor =
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'orange';

export type RoutineCategory = 'gym' | 'home';

export interface RoutineTemplate {
  id: string;
  name: string;
  description?: string;
  color: RoutineColor;
  category?: RoutineCategory;
  exercises: RoutineExercise[];
}

/** 0 = Lunes, 1 = Martes, ..., 6 = Domingo */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DAY_NAMES_SHORT: Record<DayOfWeek, string> = {
  0: 'Lun',
  1: 'Mar',
  2: 'Mié',
  3: 'Jue',
  4: 'Vie',
  5: 'Sáb',
  6: 'Dom',
};

export const DAY_NAMES_FULL: Record<DayOfWeek, string> = {
  0: 'Lunes',
  1: 'Martes',
  2: 'Miércoles',
  3: 'Jueves',
  4: 'Viernes',
  5: 'Sábado',
  6: 'Domingo',
};

export type WeeklySchedule = Record<DayOfWeek, string | null>;

export interface WorkoutSet {
  id: string;
  weight: number;
  reps: number;
  rpe?: number;
  completed: boolean;
  isWarmup?: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  restSec: number;
  notes?: string;
  /** Target countdown duration for this entire exercise (sets + rest) in seconds */
  targetDurationSec?: number;
  /** Accumulated seconds spent actively performing sets */
  setTimeSec?: number;
  /** Accumulated seconds spent resting on this exercise */
  restTimeSec?: number;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  startedAt: number;
  finishedAt?: number;
  /** Target countdown duration for the whole workout in seconds (default 90 min) */
  targetDurationSec?: number;
  /** Total tracked workout duration in seconds */
  elapsedSec?: number;
  routineId?: string;
  routineName: string;
  notes?: string;
  exercises: WorkoutExercise[];
  status: 'in_progress' | 'completed';
}

export interface BodyMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg?: number;
  bodyFatPct?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  shoulderCm?: number;
  hipCm?: number;
  notes?: string;
}

export type BodyMetricKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'waistCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'shoulderCm'
  | 'hipCm';

export interface UserSettings {
  weightUnit: 'kg' | 'lb';
  defaultRestSec: number;
  /** Default full workout countdown in seconds (default 5400 = 90 min) */
  defaultWorkoutSec?: number;
  /** Default per-exercise countdown in seconds (default 900 = 15 min) */
  defaultExerciseSec?: number;
  restSoundEnabled: boolean;
  weeklyGoalDays: number;
  showDemoBanner: boolean;
  syncKey?: string;
  autoCloudSync?: boolean;
}

export interface GymAppState {
  version: number;
  updatedAt?: number;
  exercises: Exercise[];
  routines: RoutineTemplate[];
  weeklySchedule: WeeklySchedule;
  homeSchedule?: WeeklySchedule;
  sessions: WorkoutSession[];
  bodyLogs: BodyMeasurement[];
  settings: UserSettings;
}

export type ActiveTab = 'today' | 'plan' | 'progress' | 'settings';
export type PlanHubTab = 'schedule' | 'energy' | 'muscles' | 'nutrition';
export type ProgressHubTab = 'training' | 'body';
