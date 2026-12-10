import type { DayOfWeek, WorkoutSession, WorkoutSet } from '../types/gym';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Epley formula for estimated 1RM */
export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function calcSetVolume(set: WorkoutSet): number {
  if (!set.completed || set.isWarmup) return 0;
  return Math.max(0, set.weight) * Math.max(0, set.reps);
}

export function calcSessionVolume(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((s, set) => s + calcSetVolume(set), 0),
    0
  );
}

export function calcSessionCompletedSets(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed && !s.isWarmup).length,
    0
  );
}

export interface ExerciseHistoryPoint {
  date: string;
  sessionId: string;
  maxWeight: number;
  best1RM: number;
  volume: number;
  totalReps: number;
  bestSetLabel: string;
}

export interface ExercisePRSummary {
  bestWeight: number;
  bestWeightDate?: string;
  best1RM: number;
  best1RMDate?: string;
  bestSetVolume: number;
  bestSetLabel?: string;
  bestSetDate?: string;
  totalSessions: number;
  history: ExerciseHistoryPoint[];
}

export function calcExercisePRs(
  exerciseId: string,
  sessions: WorkoutSession[]
): ExercisePRSummary {
  const completedSessions = sessions
    .filter((s) => s.status === 'completed')
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);

  let bestWeight = 0;
  let bestWeightDate: string | undefined;
  let best1RM = 0;
  let best1RMDate: string | undefined;
  let bestSetVolume = 0;
  let bestSetLabel: string | undefined;
  let bestSetDate: string | undefined;

  const history: ExerciseHistoryPoint[] = [];

  for (const session of completedSessions) {
    const exEntries = session.exercises.filter((e) => e.exerciseId === exerciseId);
    if (exEntries.length === 0) continue;

    let sessionMaxW = 0;
    let sessionBest1RM = 0;
    let sessionVol = 0;
    let sessionReps = 0;
    let sessionBestSetVol = 0;
    let sessionBestSetLbl = '';

    for (const entry of exEntries) {
      for (const set of entry.sets) {
        if (!set.completed || set.isWarmup || set.reps <= 0) continue;
        const e1rm = estimate1RM(set.weight, set.reps);
        const setVol = set.weight * set.reps;

        sessionVol += setVol;
        sessionReps += set.reps;

        if (set.weight > sessionMaxW) sessionMaxW = set.weight;
        if (e1rm > sessionBest1RM) sessionBest1RM = e1rm;
        if (setVol >= sessionBestSetVol) {
          sessionBestSetVol = setVol;
          sessionBestSetLbl = `${set.weight} × ${set.reps}`;
        }

        if (set.weight > bestWeight) {
          bestWeight = set.weight;
          bestWeightDate = session.date;
        }
        if (e1rm > best1RM) {
          best1RM = e1rm;
          best1RMDate = session.date;
        }
        if (setVol > bestSetVolume) {
          bestSetVolume = setVol;
          bestSetLabel = `${set.weight} × ${set.reps}`;
          bestSetDate = session.date;
        }
      }
    }

    if (sessionReps > 0) {
      history.push({
        date: session.date,
        sessionId: session.id,
        maxWeight: sessionMaxW,
        best1RM: sessionBest1RM,
        volume: Math.round(sessionVol),
        totalReps: sessionReps,
        bestSetLabel: sessionBestSetLbl,
      });
    }
  }

  return {
    bestWeight,
    bestWeightDate,
    best1RM,
    best1RMDate,
    bestSetVolume,
    bestSetLabel,
    bestSetDate,
    totalSessions: history.length,
    history,
  };
}

export interface SetPRFlags {
  isWeightPR: boolean;
  is1RMPR: boolean;
  isAnyPR: boolean;
}

/**
 * Checks whether a given completed working set beats all previous records for this exercise
 * (only marks PR if there is at least 1 prior completed record so first-ever sets don't spam PR,
 * OR if it's strictly greater than prior best when prior best > 0).
 */
export function detectSetPR(
  exerciseId: string,
  set: WorkoutSet,
  currentSessionId: string,
  allSessions: WorkoutSession[]
): SetPRFlags {
  if (!set.completed || set.isWarmup || set.weight <= 0 || set.reps <= 0) {
    return { isWeightPR: false, is1RMPR: false, isAnyPR: false };
  }

  let prevBestWeight = 0;
  let prevBest1RM = 0;

  for (const s of allSessions) {
    if (s.id === currentSessionId || s.status !== 'completed') continue;
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const st of ex.sets) {
        if (!st.completed || st.isWarmup || st.reps <= 0) continue;
        if (st.weight > prevBestWeight) prevBestWeight = st.weight;
        const e1rm = estimate1RM(st.weight, st.reps);
        if (e1rm > prevBest1RM) prevBest1RM = e1rm;
      }
    }
  }

  if (prevBestWeight === 0 && prevBest1RM === 0) {
    return { isWeightPR: false, is1RMPR: false, isAnyPR: false };
  }

  const current1RM = estimate1RM(set.weight, set.reps);
  const isWeightPR = set.weight > prevBestWeight;
  const is1RMPR = current1RM > prevBest1RM;

  return {
    isWeightPR,
    is1RMPR,
    isAnyPR: isWeightPR || is1RMPR,
  };
}

export function getLastExercisePerformance(
  exerciseId: string,
  currentSessionId: string,
  allSessions: WorkoutSession[]
): { date: string; sets: WorkoutSet[] } | null {
  const previous = allSessions
    .filter((s) => s.id !== currentSessionId && s.status === 'completed')
    .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt);

  for (const s of previous) {
    const found = s.exercises.find(
      (e) => e.exerciseId === exerciseId && e.sets.some((st) => st.completed && !st.isWarmup)
    );
    if (found) {
      return {
        date: s.date,
        sets: found.sets.filter((st) => st.completed && !st.isWarmup),
      };
    }
  }
  return null;
}

// Date Helpers (local timezone safe)
export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return toISODate(dt);
}

/** 0 = Lunes ... 6 = Domingo */
export function getDayOfWeekMon0(iso: string): DayOfWeek {
  const jsDay = parseISODate(iso).getDay(); // 0=Sun..6=Sat
  return ((jsDay + 6) % 7) as DayOfWeek;
}

/** Returns the 7 ISO dates (Mon..Sun) for the week containing `anchorISO` */
export function getWeekDates(anchorISO: string): string[] {
  const dow = getDayOfWeekMon0(anchorISO);
  const monday = addDaysISO(anchorISO, -dow);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(monday, i));
}

export function formatDateEs(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  const dt = parseISODate(iso);
  return dt.toLocaleDateString(
    'es-ES',
    opts ?? { weekday: 'short', day: 'numeric', month: 'short' }
  );
}

export function formatShortDate(iso: string): string {
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(n);
}

export function playTimerBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.24);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}
