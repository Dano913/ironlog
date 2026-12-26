import { createInitialState } from '../data/defaults.ts';
import type { GymAppState, UserSettings } from '../types/gym';

/**
 * Normaliza y migra un estado parcial (localStorage, import de backup o pull de
 * Personal OS) al esquema actual. Preserva las rutinas/ejercicios personalizados
 * del usuario, el plan semanal y el plan de casa (`homeSchedule`).
 */
export function normalizeState(
  parsed: Partial<GymAppState>,
  preserveSyncSettings?: UserSettings
): GymAppState {
  const base = createInitialState(false);
  // Merge routines: keep updated defaults (so definitive plan applies), preserve custom user routines.
  const defaultIds = new Set(base.routines.map((r) => r.id));
  const parsedRoutines = Array.isArray(parsed.routines) ? parsed.routines : null;
  const customRoutines = parsedRoutines ? parsedRoutines.filter((r) => !defaultIds.has(r.id)) : [];
  const routines = parsedRoutines ? [...base.routines, ...customRoutines] : base.routines;

  // Merge exercises: keep defaults + any custom exercises.
  const defaultExIds = new Set(base.exercises.map((e) => e.id));
  const parsedExercises = Array.isArray(parsed.exercises) ? parsed.exercises : null;
  const customExercises = parsedExercises ? parsedExercises.filter((e) => !defaultExIds.has(e.id)) : [];
  const exercises = parsedExercises ? [...base.exercises, ...customExercises] : base.exercises;

  return {
    version: parsed.version ?? 2,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    exercises,
    routines,
    weeklySchedule: parsed.weeklySchedule ?? base.weeklySchedule,
    homeSchedule: parsed.homeSchedule ?? base.homeSchedule,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    bodyLogs: Array.isArray(parsed.bodyLogs) ? parsed.bodyLogs : [],
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
      ...(preserveSyncSettings
        ? { autoCloudSync: preserveSyncSettings.autoCloudSync }
        : {}),
      // syncKey nunca se importa desde datos parseados: solo sesión actual (o vacío).
      syncKey: preserveSyncSettings ? preserveSyncSettings.syncKey : '',
      showDemoBanner: false,
    },
  };
}
