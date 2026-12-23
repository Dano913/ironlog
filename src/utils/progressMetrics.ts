import type {
  DayOfWeek,
  Exercise,
  RoutineTemplate,
  WeeklySchedule,
  WorkoutSession,
} from '../types/gym';
import {
  addDaysISO,
  calcExercisePRs,
  calcSessionCompletedSets,
  estimate1RM,
  formatShortDate,
  getWeekDates,
} from './calculations.ts';

export interface WeekConsistencyDay {
  iso: string;
  hasGym: boolean;
  hasHome: boolean;
  isFuture: boolean;
}

export interface WeekConsistencyRow {
  mondayISO: string;
  label: string;
  days: WeekConsistencyDay[];
  activeDaysCount: number;
  goalMet: boolean;
}

export interface ExerciseProgressRow {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  sessionsCount: number;
  latestDate: string;
  latestWeight: number;
  latestReps: number;
  latest1RM: number;
  best1RM: number;
  bestWeight: number;
  bestSetLabel: string | null;
  deltaWeightKg: number | null;
  deltaReps: number | null;
  delta1RM: number | null;
  isAtPR: boolean;
  history: { date: string; label: string; best1RM: number; maxWeight: number; volume: number }[];
}

export interface MuscleWeeklyBalanceRow {
  muscleGroup: string;
  actualSets: number;
  targetSets: number;
  pct: number;
}

/**
 * Construye la matriz de constancia de las últimas `numWeeks` semanas (L..D).
 */
export function buildWeeklyConsistency(
  completedSessions: WorkoutSession[],
  routineMap: Map<string, RoutineTemplate>,
  todayISO: string,
  weeklyGoalDays: number,
  numWeeks = 6
): {
  rows: WeekConsistencyRow[];
  weeksMetCount: number;
  totalActiveDays: number;
  currentWeekStreak: number;
} {
  const gymDates = new Set<string>();
  const homeDates = new Set<string>();

  for (const s of completedSessions) {
    const rt = s.routineId ? routineMap.get(s.routineId) : undefined;
    if (rt?.category === 'home') {
      homeDates.add(s.date);
    } else {
      gymDates.add(s.date);
    }
  }

  const rows: WeekConsistencyRow[] = [];
  let weeksMetCount = 0;
  let totalActiveDays = 0;

  for (let w = 0; w < numWeeks; w++) {
    const anchor = addDaysISO(todayISO, -w * 7);
    const dates = getWeekDates(anchor);
    const mondayISO = dates[0];
    const days: WeekConsistencyDay[] = dates.map((iso) => ({
      iso,
      hasGym: gymDates.has(iso),
      hasHome: homeDates.has(iso),
      isFuture: iso > todayISO,
    }));
    const activeDaysCount = days.filter((d) => d.hasGym || d.hasHome).length;
    const goalMet = activeDaysCount >= Math.max(1, weeklyGoalDays);
    if (goalMet) weeksMetCount++;
    totalActiveDays += activeDaysCount;

    rows.push({
      mondayISO,
      label: w === 0 ? 'Esta sem.' : w === 1 ? 'Pasada' : formatShortDate(mondayISO),
      days,
      activeDaysCount,
      goalMet,
    });
  }

  // Racha de semanas consecutivas con al menos 1 entreno (empezando por esta o la pasada si esta aún no termina)
  let currentWeekStreak = 0;
  const startIdx = rows[0]?.activeDaysCount > 0 ? 0 : 1;
  for (let i = startIdx; i < rows.length; i++) {
    if (rows[i].activeDaysCount > 0) {
      currentWeekStreak++;
    } else {
      break;
    }
  }

  return { rows, weeksMetCount, totalActiveDays, currentWeekStreak };
}

/**
 * Resume la progresión real de todos los ejercicios registrados sin necesidad de desplegables.
 */
export function buildExerciseProgressRows(
  completedSessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>
): ExerciseProgressRow[] {
  const exerciseIds = new Set<string>();
  for (const s of completedSessions) {
    for (const ex of s.exercises) {
      if (ex.sets.some((st) => st.completed && !st.isWarmup && st.reps > 0)) {
        exerciseIds.add(ex.exerciseId);
      }
    }
  }

  const rows: ExerciseProgressRow[] = [];

  for (const exId of exerciseIds) {
    const summary = calcExercisePRs(exId, completedSessions);
    if (summary.history.length === 0) continue;

    // Extraer el mejor set de cada sesión (orden ascendente por fecha)
    const sessionsWithEx = completedSessions
      .filter((s) =>
        s.exercises.some(
          (e) =>
            e.exerciseId === exId && e.sets.some((st) => st.completed && !st.isWarmup && st.reps > 0)
        )
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);

    if (sessionsWithEx.length === 0) continue;

    const getTopSet = (session: WorkoutSession) => {
      let best = { weight: 0, reps: 0, e1rm: 0 };
      for (const ex of session.exercises) {
        if (ex.exerciseId !== exId) continue;
        for (const st of ex.sets) {
          if (!st.completed || st.isWarmup || st.reps <= 0) continue;
          const e1rm = estimate1RM(st.weight, st.reps);
          if (e1rm > best.e1rm || (e1rm === best.e1rm && st.weight > best.weight)) {
            best = { weight: st.weight, reps: st.reps, e1rm };
          }
        }
      }
      return best;
    };

    const latestSession = sessionsWithEx[sessionsWithEx.length - 1];
    const latestTop = getTopSet(latestSession);
    const baselineSession =
      sessionsWithEx.length >= 2 ? sessionsWithEx[0] : null;
    const baselineTop = baselineSession ? getTopSet(baselineSession) : null;

    const deltaWeightKg = baselineTop
      ? Math.round((latestTop.weight - baselineTop.weight) * 10) / 10
      : null;
    const deltaReps = baselineTop ? latestTop.reps - baselineTop.reps : null;
    const delta1RM = baselineTop
      ? Math.round((latestTop.e1rm - baselineTop.e1rm) * 10) / 10
      : null;

    const exInfo = exerciseMap.get(exId);

    rows.push({
      exerciseId: exId,
      name: exInfo?.name ?? 'Ejercicio',
      muscleGroup: exInfo?.muscleGroup ?? 'General',
      sessionsCount: sessionsWithEx.length,
      latestDate: latestSession.date,
      latestWeight: latestTop.weight,
      latestReps: latestTop.reps,
      latest1RM: latestTop.e1rm,
      best1RM: summary.best1RM,
      bestWeight: summary.bestWeight,
      bestSetLabel: summary.bestSetLabel ?? null,
      deltaWeightKg,
      deltaReps,
      delta1RM,
      isAtPR: latestTop.e1rm > 0 && latestTop.e1rm >= summary.best1RM && sessionsWithEx.length >= 2,
      history: summary.history.map((pt) => ({
        ...pt,
        label: formatShortDate(pt.date),
      })),
    });
  }

  return rows.sort(
    (a, b) =>
      b.sessionsCount - a.sessionsCount ||
      b.latestDate.localeCompare(a.latestDate) ||
      a.name.localeCompare(b.name)
  );
}

/**
 * Compara las series efectivas realizadas esta semana por grupo muscular
 * frente al objetivo semanal de tu horario de gimnasio.
 */
export function buildWeeklyMuscleBalance(
  completedSessions: WorkoutSession[],
  weeklySchedule: WeeklySchedule,
  routineMap: Map<string, RoutineTemplate>,
  exerciseMap: Map<string, Exercise>,
  todayISO: string
): MuscleWeeklyBalanceRow[] {
  const targetByMuscle = new Map<string, number>();
  for (const dow of [0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]) {
    const rtId = weeklySchedule[dow];
    if (!rtId) continue;
    const rt = routineMap.get(rtId);
    if (!rt) continue;
    for (const re of rt.exercises) {
      const mg = exerciseMap.get(re.exerciseId)?.muscleGroup;
      if (!mg || mg === 'Cardio') continue;
      targetByMuscle.set(mg, (targetByMuscle.get(mg) ?? 0) + re.targetSets);
    }
  }

  const weekDates = new Set(getWeekDates(todayISO));
  const actualByMuscle = new Map<string, number>();
  for (const s of completedSessions) {
    if (!weekDates.has(s.date)) continue;
    for (const ex of s.exercises) {
      const mg = exerciseMap.get(ex.exerciseId)?.muscleGroup;
      if (!mg || mg === 'Cardio') continue;
      const validSets = ex.sets.filter((st) => st.completed && !st.isWarmup).length;
      if (validSets > 0) {
        actualByMuscle.set(mg, (actualByMuscle.get(mg) ?? 0) + validSets);
      }
    }
  }

  const allMuscles = new Set([...targetByMuscle.keys(), ...actualByMuscle.keys()]);
  return Array.from(allMuscles)
    .map((muscleGroup) => {
      const actualSets = actualByMuscle.get(muscleGroup) ?? 0;
      const targetSets = targetByMuscle.get(muscleGroup) ?? 0;
      const pct =
        targetSets > 0
          ? Math.min(100, Math.round((actualSets / targetSets) * 100))
          : actualSets > 0
          ? 100
          : 0;
      return { muscleGroup, actualSets, targetSets, pct };
    })
    .sort((a, b) => b.targetSets - a.targetSets || b.actualSets - a.actualSets);
}

export interface WeeklyHistoryGroup {
  mondayISO: string;
  label: string;
  sessions: WorkoutSession[];
  totalSets: number;
  totalDurationSec: number;
}

/**
 * Agrupa el historial de sesiones completadas por semana (Lunes–Domingo).
 */
export function groupSessionsByWeek(
  completedSessions: WorkoutSession[],
  todayISO: string
): WeeklyHistoryGroup[] {
  const thisMonday = getWeekDates(todayISO)[0];
  const lastMonday = getWeekDates(addDaysISO(todayISO, -7))[0];

  const map = new Map<string, WorkoutSession[]>();
  for (const s of completedSessions) {
    const monday = getWeekDates(s.date)[0];
    const list = map.get(monday) ?? [];
    list.push(s);
    map.set(monday, list);
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([mondayISO, sessions]) => {
      const totalSets = sessions.reduce((acc, s) => acc + calcSessionCompletedSets(s), 0);
      const totalDurationSec = sessions.reduce((acc, s) => {
        const dur =
          typeof s.elapsedSec === 'number' && s.elapsedSec > 0
            ? s.elapsedSec
            : s.finishedAt
            ? Math.max(0, Math.floor((s.finishedAt - s.startedAt) / 1000))
            : 0;
        return acc + dur;
      }, 0);

      const label =
        mondayISO === thisMonday
          ? 'Esta semana'
          : mondayISO === lastMonday
          ? 'Semana pasada'
          : `Semana del ${formatShortDate(mondayISO)}`;

      return { mondayISO, label, sessions, totalSets, totalDurationSec };
    });
}
