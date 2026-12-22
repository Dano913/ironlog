import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createInitialState,
  DEFAULT_EXERCISES,
  DEFAULT_HOME_SCHEDULE,
  DEFAULT_ROUTINES,
} from '../data/defaults';
import type {
  BodyMeasurement,
  DayOfWeek,
  Exercise,
  GymAppState,
  MuscleGroup,
  RoutineTemplate,
  UserSettings,
  WeeklySchedule,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '../types/gym';
import { getLastExercisePerformance, playTimerBeep, uid } from '../utils/calculations';
import { pullCloudSync, pushCloudSync } from '../utils/sync';
import { SESSION_KEYS, readSessionValue, writeSessionValue } from '../utils/syncCrypto';

const STORAGE_KEY = 'ironlog_gym_tracker_v2';
const SYNC_KEY_SESSION = 'pos_kova_sync_key';
const DEFAULT_WORKOUT_SEC = 90 * 60; // 90 min
const DEFAULT_EXERCISE_SEC = 15 * 60; // 15 min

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

interface GymContextValue {
  state: GymAppState;
  exerciseMap: Map<string, Exercise>;
  routineMap: Map<string, RoutineTemplate>;
  // Cloud Sync
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncMessage: string | null;
  lastSyncedAt: number | null;
  syncCloud: (mode: 'push' | 'pull' | 'auto') => Promise<{ ok: boolean; msg: string }>;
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

const GymContext = createContext<GymContextValue | null>(null);

function normalizeState(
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
    updatedAt: parsed.updatedAt ?? Date.now(),
    exercises,
    routines,
    weeklySchedule: parsed.weeklySchedule ?? base.weeklySchedule,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    bodyLogs: Array.isArray(parsed.bodyLogs) ? parsed.bodyLogs : [],
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
      ...(preserveSyncSettings
        ? {
            syncKey: preserveSyncSettings.syncKey,
            autoCloudSync: preserveSyncSettings.autoCloudSync,
          }
        : {}),
      showDemoBanner: false,
    },
  };
}

function applySessionSecrets(state: GymAppState): GymAppState {
  const sessionKey = readSessionValue(SYNC_KEY_SESSION);
  const legacyKey = state.settings.syncKey?.trim();
  const syncKey = sessionKey || legacyKey || '';
  if (syncKey && !sessionKey) writeSessionValue(SYNC_KEY_SESSION, syncKey);
  return { ...state, settings: { ...state.settings, syncKey } };
}

function loadState(): GymAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return applySessionSecrets(createInitialState(false));
    const parsed = JSON.parse(raw) as Partial<GymAppState>;
    if (!parsed || !Array.isArray(parsed.exercises) || !Array.isArray(parsed.routines)) {
      return applySessionSecrets(createInitialState(false));
    }
    return applySessionSecrets(normalizeState(parsed));
  } catch {
    return applySessionSecrets(createInitialState(false));
  }
}

export const GymProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setStateRaw] = useState<GymAppState>(loadState);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const skipNextAutoPushRef = useRef(true);
  const syncVersionRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const setState = useCallback(
    (updater: GymAppState | ((prev: GymAppState) => GymAppState)) => {
      setStateRaw((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        return { ...next, updatedAt: Date.now() };
      });
    },
    []
  );

  const defaultWorkoutSec = state.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC;
  const defaultExerciseSec = state.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC;

  // Dual Countdown Timers State
  const [timerBarOpen, setTimerBarOpen] = useState(false);
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());

  const [workoutTimer, setWorkoutTimer] = useState<WorkoutTimerState>(() => ({
    sessionId: null,
    running: false,
    targetSec: state.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC,
    accumulatedSec: 0,
    startedAtMs: null,
  }));

  const [exerciseTimer, setExerciseTimer] = useState<ExerciseTimerState>(() => ({
    sessionId: null,
    workoutExerciseId: null,
    exerciseName: 'Ejercicio',
    phase: 'idle',
    running: false,
    targetSec: state.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC,
    setAccumulatedSec: 0,
    restAccumulatedSec: 0,
    lapAccumulatedSec: 0,
    startedAtMs: null,
  }));

  const workoutTimerRef = useRef(workoutTimer);
  useEffect(() => {
    workoutTimerRef.current = workoutTimer;
  }, [workoutTimer]);

  const exerciseTimerRef = useRef(exerciseTimer);
  useEffect(() => {
    exerciseTimerRef.current = exerciseTimer;
  }, [exerciseTimer]);

  // Persist locally (la clave de sync solo vive en la sesión de la pestaña)
  useEffect(() => {
    writeSessionValue(SYNC_KEY_SESSION, state.settings.syncKey?.trim() ?? '');
    try {
      const persisted = {
        ...state,
        settings: { ...state.settings, syncKey: undefined },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // --- Helper: commit timer snapshots into session state ---
  const commitWorkoutToSession = useCallback(
    (sessionId: string | null, elapsedSec: number, targetDurationSec?: number) => {
      if (!sessionId) return;
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                elapsedSec: Math.max(0, Math.floor(elapsedSec)),
                ...(targetDurationSec !== undefined
                  ? { targetDurationSec: Math.max(60, Math.floor(targetDurationSec)) }
                  : {}),
              }
            : s
        ),
      }));
    },
    [setState]
  );

  const commitExerciseToSession = useCallback(
    (
      sessionId: string | null,
      workoutExerciseId: string | null,
      setSec: number,
      restSec: number,
      targetDurationSec?: number
    ) => {
      if (!sessionId || !workoutExerciseId) return;
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                exercises: s.exercises.map((ex) =>
                  ex.id === workoutExerciseId
                    ? {
                        ...ex,
                        setTimeSec: Math.max(0, Math.floor(setSec)),
                        restTimeSec: Math.max(0, Math.floor(restSec)),
                        ...(targetDurationSec !== undefined
                          ? { targetDurationSec: Math.max(30, Math.floor(targetDurationSec)) }
                          : {}),
                      }
                    : ex
                ),
              }
            : s
        ),
      }));
    },
    [setState]
  );

  // Tick every 500ms while either countdown is running & auto-stop + chime at 00:00
  const anyTimerRunning = workoutTimer.running || exerciseTimer.running;
  useEffect(() => {
    if (!anyTimerRunning) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setTimerNowMs(now);

      const wt = workoutTimerRef.current;
      if (wt.running && wt.startedAtMs) {
        const delta = Math.max(0, Math.floor((now - wt.startedAtMs) / 1000));
        if (wt.accumulatedSec + delta >= wt.targetSec) {
          const finalElapsed = wt.targetSec;
          commitWorkoutToSession(wt.sessionId, finalElapsed, wt.targetSec);
          setWorkoutTimer({
            ...wt,
            running: false,
            accumulatedSec: finalElapsed,
            startedAtMs: null,
          });
          if (stateRef.current.settings.restSoundEnabled) playTimerBeep();
        }
      }

      const et = exerciseTimerRef.current;
      if (et.running && et.startedAtMs) {
        const delta = Math.max(0, Math.floor((now - et.startedAtMs) / 1000));
        const spent = et.setAccumulatedSec + et.restAccumulatedSec + delta;
        if (spent >= et.targetSec) {
          const overflow = spent - et.targetSec;
          const clampedDelta = Math.max(0, delta - overflow);
          const nextSet = et.setAccumulatedSec + (et.phase === 'set' ? clampedDelta : 0);
          const nextRest = et.restAccumulatedSec + (et.phase === 'rest' ? clampedDelta : 0);
          commitExerciseToSession(et.sessionId, et.workoutExerciseId, nextSet, nextRest, et.targetSec);
          setExerciseTimer({
            ...et,
            running: false,
            setAccumulatedSec: nextSet,
            restAccumulatedSec: nextRest,
            lapAccumulatedSec: et.lapAccumulatedSec + clampedDelta,
            startedAtMs: null,
          });
          if (stateRef.current.settings.restSoundEnabled) playTimerBeep();
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [anyTimerRunning, commitWorkoutToSession, commitExerciseToSession]);

  const syncCloud = useCallback(
    async (mode: 'push' | 'pull' | 'auto'): Promise<{ ok: boolean; msg: string }> => {
      const current = stateRef.current;
      const key = current.settings.syncKey?.trim() ?? '';
      const token = readSessionValue(SESSION_KEYS.syncToken).trim();
      if (!token) {
        const msg = 'Empareja este dispositivo en Ajustes con un código de un solo uso.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(msg);
        return { ok: false, msg };
      }
      if (key.length < 6) {
        const msg = 'Introduce una clave de sincronización (mín. 6 caracteres).';
        setCloudSyncStatus('error');
        setCloudSyncMessage(msg);
        return { ok: false, msg };
      }

      setCloudSyncStatus('syncing');
      setCloudSyncMessage('Sincronizando...');

      if (mode === 'push') {
        const res = await pushCloudSync(token, key, current, syncVersionRef.current ?? 0);
        if (res.ok) {
          syncVersionRef.current = res.version ?? syncVersionRef.current;
          setCloudSyncStatus('synced');
          setLastSyncedAt(Date.now());
          setCloudSyncMessage('Subido a Personal OS');
          return { ok: true, msg: 'Datos subidos a Personal OS correctamente.' };
        }
        setCloudSyncStatus('error');
        setCloudSyncMessage(res.error ?? 'Error al subir');
        return { ok: false, msg: res.error ?? 'No se pudo subir a Personal OS.' };
      }

      const pulled = await pullCloudSync(token, key);
      if (!pulled.ok) {
        setCloudSyncStatus('error');
        setCloudSyncMessage(pulled.error ?? 'Error de conexión');
        return { ok: false, msg: pulled.error ?? 'Error al conectar con Personal OS.' };
      }

      if (pulled.notFound || !pulled.state) {
        if (mode === 'auto') {
          const pushed = await pushCloudSync(token, key, current, 0);
          if (pushed.ok) {
            syncVersionRef.current = pushed.version ?? null;
            setCloudSyncStatus('synced');
            setLastSyncedAt(Date.now());
            setCloudSyncMessage('Primera copia subida');
            return { ok: true, msg: 'Primera copia subida a Personal OS.' };
          }
          setCloudSyncStatus('error');
          setCloudSyncMessage(pushed.error ?? 'Error al subir');
          return { ok: false, msg: pushed.error ?? 'Error al subir.' };
        }
        setCloudSyncStatus('idle');
        setCloudSyncMessage('No hay datos guardados aún con esta clave');
        return { ok: false, msg: 'No existen datos en Personal OS con esa clave todavía.' };
      }

      const remoteUpdated = pulled.state.updatedAt ?? 0;
      const localUpdated = current.updatedAt ?? 0;

      if (mode === 'pull' || remoteUpdated > localUpdated) {
        skipNextAutoPushRef.current = true;
        syncVersionRef.current = pulled.version ?? null;
        setStateRaw(normalizeState(pulled.state, current.settings));
        setCloudSyncStatus('synced');
        setLastSyncedAt(Date.now());
        setCloudSyncMessage(pulled.legacyPlaintext ? 'Actualizado (se migrará a cifrado al subir)' : 'Actualizado desde Personal OS');
        return {
          ok: true,
          msg: pulled.legacyPlaintext
            ? 'Datos descargados; pulsa Subir para migrarlos a formato cifrado.'
            : 'Datos descargados y sincronizados desde Personal OS.',
        };
      }

      if (mode === 'auto' && localUpdated > remoteUpdated) {
        const pushed = await pushCloudSync(token, key, current, pulled.version ?? 0);
        if (pushed.ok) {
          syncVersionRef.current = pushed.version ?? syncVersionRef.current;
          setCloudSyncStatus('synced');
          setLastSyncedAt(Date.now());
          setCloudSyncMessage('Sincronizado');
          return { ok: true, msg: 'Sincronizado con Personal OS.' };
        }
        setCloudSyncStatus('error');
        setCloudSyncMessage(pushed.error ?? 'Error al subir');
        return { ok: false, msg: pushed.error ?? 'Error al subir.' };
      }

      syncVersionRef.current = pulled.version ?? syncVersionRef.current;
      skipNextAutoPushRef.current = true;
      setCloudSyncStatus('synced');
      setLastSyncedAt(Date.now());
      setCloudSyncMessage('Al día');
      return { ok: true, msg: 'Tus datos ya están al día.' };
    },
    []
  );

  useEffect(() => {
    if (
      stateRef.current.settings.autoCloudSync &&
      (stateRef.current.settings.syncKey?.trim().length ?? 0) >= 6 &&
      readSessionValue(SESSION_KEYS.syncToken).trim()
    ) {
      void syncCloud('auto');
    }
  }, [syncCloud]);

  useEffect(() => {
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }
    if (
      !state.settings.autoCloudSync ||
      (state.settings.syncKey?.trim().length ?? 0) < 6 ||
      !readSessionValue(SESSION_KEYS.syncToken).trim()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncCloud('push');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, syncCloud]);

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const ex of state.exercises) m.set(ex.id, ex);
    return m;
  }, [state.exercises]);

  const routineMap = useMemo(() => {
    const m = new Map<string, RoutineTemplate>();
    for (const r of state.routines) m.set(r.id, r);
    return m;
  }, [state.routines]);

  // --- Live Countdown Readers ---
  const getLiveWorkoutTimer = useCallback(
    (sessionId?: string | null) => {
      const wt = workoutTimer;
      if (sessionId && wt.sessionId !== sessionId) {
        const found = state.sessions.find((s) => s.id === sessionId);
        const targetSec = found?.targetDurationSec ?? defaultWorkoutSec;
        const elapsedSec = found?.elapsedSec ?? 0;
        const remainingSec = Math.max(0, targetSec - elapsedSec);
        return { elapsedSec, targetSec, remainingSec, isDone: remainingSec <= 0 };
      }
      const delta =
        wt.running && wt.startedAtMs
          ? Math.max(0, Math.floor((timerNowMs - wt.startedAtMs) / 1000))
          : 0;
      const elapsedSec = Math.min(wt.targetSec, wt.accumulatedSec + delta);
      const remainingSec = Math.max(0, wt.targetSec - elapsedSec);
      return {
        elapsedSec,
        targetSec: wt.targetSec,
        remainingSec,
        isDone: remainingSec <= 0,
      };
    },
    [workoutTimer, timerNowMs, state.sessions, defaultWorkoutSec]
  );

  const getLiveExerciseTimer = useCallback(
    (
      sessionId: string,
      workoutExerciseId: string,
      fallbackTargetSec?: number,
      fallbackSetSec = 0,
      fallbackRestSec = 0
    ) => {
      const et = exerciseTimer;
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
      const delta =
        et.running && et.startedAtMs
          ? Math.max(0, Math.floor((timerNowMs - et.startedAtMs) / 1000))
          : 0;
      const rawSpent = et.setAccumulatedSec + et.restAccumulatedSec + delta;
      const clampedDelta =
        rawSpent > et.targetSec ? Math.max(0, delta - (rawSpent - et.targetSec)) : delta;
      const setSec = et.setAccumulatedSec + (et.phase === 'set' ? clampedDelta : 0);
      const restSec = et.restAccumulatedSec + (et.phase === 'rest' ? clampedDelta : 0);
      const spentSec = setSec + restSec;
      const remainingSec = Math.max(0, et.targetSec - spentSec);
      const lapSec = et.lapAccumulatedSec + clampedDelta;
      return {
        targetSec: et.targetSec,
        setSec,
        restSec,
        spentSec,
        remainingSec,
        lapSec,
        isDone: remainingSec <= 0,
        isActive: true,
      };
    },
    [exerciseTimer, timerNowMs, defaultExerciseSec]
  );

  // --- Countdown 1 Controls (Full Workout) ---
  const toggleWorkoutTimer = useCallback(
    (targetSessionId?: string | null) => {
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId !== prev.sessionId) {
        if (prev.sessionId) {
          const oldDelta =
            prev.running && prev.startedAtMs
              ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
              : 0;
          commitWorkoutToSession(
            prev.sessionId,
            Math.min(prev.targetSec, prev.accumulatedSec + oldDelta),
            prev.targetSec
          );
        }
        const sess = resolvedId
          ? stateRef.current.sessions.find((s) => s.id === resolvedId)
          : undefined;
        const targetSec =
          sess?.targetDurationSec ?? stateRef.current.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC;
        const elapsed = Math.min(targetSec, sess?.elapsedSec ?? 0);
        const startElapsed = elapsed >= targetSec ? 0 : elapsed;
        setWorkoutTimer({
          sessionId: resolvedId,
          running: true,
          targetSec,
          accumulatedSec: startElapsed,
          startedAtMs: now,
        });
        setTimerBarOpen(true);
        return;
      }

      if (prev.running) {
        const delta = prev.startedAtMs ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000)) : 0;
        const nextAcc = Math.min(prev.targetSec, prev.accumulatedSec + delta);
        commitWorkoutToSession(prev.sessionId, nextAcc, prev.targetSec);
        setWorkoutTimer({
          ...prev,
          running: false,
          accumulatedSec: nextAcc,
          startedAtMs: null,
        });
      } else {
        // If finished at 00:00, restart full target
        const startAcc = prev.accumulatedSec >= prev.targetSec ? 0 : prev.accumulatedSec;
        setWorkoutTimer({
          ...prev,
          running: true,
          accumulatedSec: startAcc,
          startedAtMs: now,
        });
        setTimerBarOpen(true);
      }
    },
    [commitWorkoutToSession]
  );

  const resetWorkoutTimer = useCallback(
    (targetSessionId?: string | null) => {
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;
      const sess = resolvedId
        ? stateRef.current.sessions.find((s) => s.id === resolvedId)
        : undefined;
      const targetSec =
        resolvedId === prev.sessionId
          ? prev.targetSec
          : sess?.targetDurationSec ??
            stateRef.current.settings.defaultWorkoutSec ??
            DEFAULT_WORKOUT_SEC;
      commitWorkoutToSession(resolvedId, 0, targetSec);
      setWorkoutTimer({
        sessionId: resolvedId,
        running: false,
        targetSec,
        accumulatedSec: 0,
        startedAtMs: null,
      });
    },
    [commitWorkoutToSession]
  );

  const setWorkoutRemainingSec = useCallback(
    (desiredRemainingSec: number, targetSessionId?: string | null) => {
      const cleanRem = Math.max(60, Math.round(desiredRemainingSec));
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId === prev.sessionId) {
        const delta =
          prev.running && prev.startedAtMs
            ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
            : 0;
        const currentElapsed = Math.min(prev.targetSec, prev.accumulatedSec + delta);
        const newTarget = currentElapsed + cleanRem;
        commitWorkoutToSession(resolvedId, currentElapsed, newTarget);
        setWorkoutTimer({
          ...prev,
          targetSec: newTarget,
          accumulatedSec: currentElapsed,
          startedAtMs: prev.running ? now : null,
        });
      } else if (resolvedId) {
        const sess = stateRef.current.sessions.find((s) => s.id === resolvedId);
        const currentElapsed = sess?.elapsedSec ?? 0;
        const newTarget = currentElapsed + cleanRem;
        commitWorkoutToSession(resolvedId, currentElapsed, newTarget);
      }
    },
    [commitWorkoutToSession]
  );

  const adjustWorkoutRemainingSec = useCallback(
    (deltaSec: number, targetSessionId?: string | null) => {
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId === prev.sessionId) {
        const liveDelta =
          prev.running && prev.startedAtMs
            ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
            : 0;
        const currentElapsed = Math.min(prev.targetSec, prev.accumulatedSec + liveDelta);
        const currentRem = Math.max(0, prev.targetSec - currentElapsed);
        const nextRem = Math.max(60, currentRem + deltaSec);
        const newTarget = currentElapsed + nextRem;
        commitWorkoutToSession(resolvedId, currentElapsed, newTarget);
        setWorkoutTimer({
          ...prev,
          targetSec: newTarget,
          accumulatedSec: currentElapsed,
          startedAtMs: prev.running ? now : null,
        });
      } else if (resolvedId) {
        const sess = stateRef.current.sessions.find((s) => s.id === resolvedId);
        const currentElapsed = sess?.elapsedSec ?? 0;
        const baseTarget =
          sess?.targetDurationSec ??
          stateRef.current.settings.defaultWorkoutSec ??
          DEFAULT_WORKOUT_SEC;
        const currentRem = Math.max(0, baseTarget - currentElapsed);
        const nextRem = Math.max(60, currentRem + deltaSec);
        commitWorkoutToSession(resolvedId, currentElapsed, currentElapsed + nextRem);
      }
    },
    [commitWorkoutToSession]
  );

  // --- Countdown 2 Controls (Exercise Total = Sets + Rest) ---
  const startExercisePhase = useCallback(
    (
      sessionId: string | null,
      workoutExerciseId: string | null,
      exerciseName: string,
      phase: 'set' | 'rest'
    ) => {
      const now = Date.now();
      const prev = exerciseTimerRef.current;
      const prevDelta =
        prev.running && prev.startedAtMs
          ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
          : 0;
      const prevRawSpent = prev.setAccumulatedSec + prev.restAccumulatedSec + prevDelta;
      const clampedPrevDelta =
        prevRawSpent > prev.targetSec
          ? Math.max(0, prevDelta - (prevRawSpent - prev.targetSec))
          : prevDelta;
      const prevSetTotal = prev.setAccumulatedSec + (prev.phase === 'set' ? clampedPrevDelta : 0);
      const prevRestTotal =
        prev.restAccumulatedSec + (prev.phase === 'rest' ? clampedPrevDelta : 0);

      const sameExercise =
        prev.sessionId === sessionId && prev.workoutExerciseId === workoutExerciseId;

      if (sameExercise) {
        const wasDone = prevSetTotal + prevRestTotal >= prev.targetSec;
        const startSet = wasDone ? 0 : prevSetTotal;
        const startRest = wasDone ? 0 : prevRestTotal;
        commitExerciseToSession(sessionId, workoutExerciseId, startSet, startRest, prev.targetSec);
        setExerciseTimer({
          sessionId,
          workoutExerciseId,
          exerciseName,
          phase,
          running: true,
          targetSec: prev.targetSec,
          setAccumulatedSec: startSet,
          restAccumulatedSec: startRest,
          lapAccumulatedSec:
            !wasDone && prev.phase === phase ? prev.lapAccumulatedSec + clampedPrevDelta : 0,
          startedAtMs: now,
        });
      } else {
        if (prev.sessionId && prev.workoutExerciseId) {
          commitExerciseToSession(
            prev.sessionId,
            prev.workoutExerciseId,
            prevSetTotal,
            prevRestTotal,
            prev.targetSec
          );
        }
        let baseSet = 0;
        let baseRest = 0;
        let baseTarget = stateRef.current.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC;
        if (sessionId && workoutExerciseId) {
          const sess = stateRef.current.sessions.find((s) => s.id === sessionId);
          const foundEx = sess?.exercises.find((e) => e.id === workoutExerciseId);
          baseSet = foundEx?.setTimeSec ?? 0;
          baseRest = foundEx?.restTimeSec ?? 0;
          baseTarget = foundEx?.targetDurationSec ?? baseTarget;
        }
        if (baseSet + baseRest >= baseTarget) {
          baseSet = 0;
          baseRest = 0;
        }
        setExerciseTimer({
          sessionId,
          workoutExerciseId,
          exerciseName,
          phase,
          running: true,
          targetSec: baseTarget,
          setAccumulatedSec: baseSet,
          restAccumulatedSec: baseRest,
          lapAccumulatedSec: 0,
          startedAtMs: now,
        });
      }
      setTimerBarOpen(true);
    },
    [commitExerciseToSession]
  );

  const switchExercisePhase = useCallback(() => {
    const prev = exerciseTimerRef.current;
    const nextPhase: 'set' | 'rest' = prev.phase === 'set' ? 'rest' : 'set';
    startExercisePhase(prev.sessionId, prev.workoutExerciseId, prev.exerciseName, nextPhase);
  }, [startExercisePhase]);

  const toggleExerciseTimerPause = useCallback(() => {
    const now = Date.now();
    const prev = exerciseTimerRef.current;

    if (prev.running) {
      const delta = prev.startedAtMs ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000)) : 0;
      const rawSpent = prev.setAccumulatedSec + prev.restAccumulatedSec + delta;
      const clampedDelta =
        rawSpent > prev.targetSec ? Math.max(0, delta - (rawSpent - prev.targetSec)) : delta;
      const nextSet = prev.setAccumulatedSec + (prev.phase === 'set' ? clampedDelta : 0);
      const nextRest = prev.restAccumulatedSec + (prev.phase === 'rest' ? clampedDelta : 0);
      commitExerciseToSession(
        prev.sessionId,
        prev.workoutExerciseId,
        nextSet,
        nextRest,
        prev.targetSec
      );
      setExerciseTimer({
        ...prev,
        running: false,
        setAccumulatedSec: nextSet,
        restAccumulatedSec: nextRest,
        lapAccumulatedSec: prev.lapAccumulatedSec + clampedDelta,
        startedAtMs: null,
      });
    } else {
      const resumePhase: 'set' | 'rest' = prev.phase === 'idle' ? 'set' : prev.phase;
      const wasDone = prev.setAccumulatedSec + prev.restAccumulatedSec >= prev.targetSec;
      setExerciseTimer({
        ...prev,
        phase: resumePhase,
        running: true,
        setAccumulatedSec: wasDone ? 0 : prev.setAccumulatedSec,
        restAccumulatedSec: wasDone ? 0 : prev.restAccumulatedSec,
        lapAccumulatedSec: wasDone ? 0 : prev.lapAccumulatedSec,
        startedAtMs: now,
      });
      setTimerBarOpen(true);
    }
  }, [commitExerciseToSession]);

  const resetExerciseTimer = useCallback(() => {
    const prev = exerciseTimerRef.current;
    commitExerciseToSession(prev.sessionId, prev.workoutExerciseId, 0, 0, prev.targetSec);
    setExerciseTimer({
      ...prev,
      phase: 'idle',
      running: false,
      setAccumulatedSec: 0,
      restAccumulatedSec: 0,
      lapAccumulatedSec: 0,
      startedAtMs: null,
    });
  }, [commitExerciseToSession]);

  const setExerciseRemainingSec = useCallback(
    (
      desiredRemainingSec: number,
      targetSessionId?: string | null,
      targetWorkoutExerciseId?: string | null
    ) => {
      const cleanRem = Math.max(30, Math.round(desiredRemainingSec));
      const now = Date.now();
      const prev = exerciseTimerRef.current;
      const sId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;
      const weId =
        targetWorkoutExerciseId !== undefined ? targetWorkoutExerciseId : prev.workoutExerciseId;

      if (sId === prev.sessionId && weId === prev.workoutExerciseId) {
        const delta =
          prev.running && prev.startedAtMs
            ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
            : 0;
        const rawSpent = prev.setAccumulatedSec + prev.restAccumulatedSec + delta;
        const clampedDelta =
          rawSpent > prev.targetSec ? Math.max(0, delta - (rawSpent - prev.targetSec)) : delta;
        const nextSet = prev.setAccumulatedSec + (prev.phase === 'set' ? clampedDelta : 0);
        const nextRest = prev.restAccumulatedSec + (prev.phase === 'rest' ? clampedDelta : 0);
        const newTarget = nextSet + nextRest + cleanRem;
        commitExerciseToSession(sId, weId, nextSet, nextRest, newTarget);
        setExerciseTimer({
          ...prev,
          targetSec: newTarget,
          setAccumulatedSec: nextSet,
          restAccumulatedSec: nextRest,
          lapAccumulatedSec: prev.lapAccumulatedSec + clampedDelta,
          startedAtMs: prev.running ? now : null,
        });
      } else if (sId && weId) {
        const sess = stateRef.current.sessions.find((s) => s.id === sId);
        const foundEx = sess?.exercises.find((e) => e.id === weId);
        const setSec = foundEx?.setTimeSec ?? 0;
        const restSec = foundEx?.restTimeSec ?? 0;
        commitExerciseToSession(sId, weId, setSec, restSec, setSec + restSec + cleanRem);
      }
    },
    [commitExerciseToSession]
  );

  const adjustExerciseRemainingSec = useCallback(
    (
      deltaSec: number,
      targetSessionId?: string | null,
      targetWorkoutExerciseId?: string | null
    ) => {
      const now = Date.now();
      const prev = exerciseTimerRef.current;
      const sId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;
      const weId =
        targetWorkoutExerciseId !== undefined ? targetWorkoutExerciseId : prev.workoutExerciseId;

      if (sId === prev.sessionId && weId === prev.workoutExerciseId) {
        const liveDelta =
          prev.running && prev.startedAtMs
            ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
            : 0;
        const rawSpent = prev.setAccumulatedSec + prev.restAccumulatedSec + liveDelta;
        const clampedDelta =
          rawSpent > prev.targetSec ? Math.max(0, liveDelta - (rawSpent - prev.targetSec)) : liveDelta;
        const nextSet = prev.setAccumulatedSec + (prev.phase === 'set' ? clampedDelta : 0);
        const nextRest = prev.restAccumulatedSec + (prev.phase === 'rest' ? clampedDelta : 0);
        const currentRem = Math.max(0, prev.targetSec - (nextSet + nextRest));
        const nextRem = Math.max(30, currentRem + deltaSec);
        const newTarget = nextSet + nextRest + nextRem;
        commitExerciseToSession(sId, weId, nextSet, nextRest, newTarget);
        setExerciseTimer({
          ...prev,
          targetSec: newTarget,
          setAccumulatedSec: nextSet,
          restAccumulatedSec: nextRest,
          lapAccumulatedSec: prev.lapAccumulatedSec + clampedDelta,
          startedAtMs: prev.running ? now : null,
        });
      } else if (sId && weId) {
        const sess = stateRef.current.sessions.find((s) => s.id === sId);
        const foundEx = sess?.exercises.find((e) => e.id === weId);
        const setSec = foundEx?.setTimeSec ?? 0;
        const restSec = foundEx?.restTimeSec ?? 0;
        const baseTarget =
          foundEx?.targetDurationSec ??
          stateRef.current.settings.defaultExerciseSec ??
          DEFAULT_EXERCISE_SEC;
        const currentRem = Math.max(0, baseTarget - (setSec + restSec));
        const nextRem = Math.max(30, currentRem + deltaSec);
        commitExerciseToSession(sId, weId, setSec, restSec, setSec + restSec + nextRem);
      }
    },
    [commitExerciseToSession]
  );

  // --- Exercises & Routines ---
  const addCustomExercise = useCallback(
    (name: string, muscleGroup: MuscleGroup, equipment?: string): Exercise => {
      const ex: Exercise = {
        id: uid('ex'),
        name: name.trim(),
        muscleGroup,
        equipment: equipment?.trim() || undefined,
        custom: true,
      };
      setState((prev) => ({
        ...prev,
        exercises: [...prev.exercises, ex],
      }));
      return ex;
    },
    [setState]
  );

  const deleteCustomExercise = useCallback(
    (exerciseId: string) => {
      setState((prev) => ({
        ...prev,
        exercises: prev.exercises.filter((e) => !(e.id === exerciseId && e.custom)),
      }));
    },
    [setState]
  );

  const saveRoutine = useCallback(
    (routine: RoutineTemplate) => {
      setState((prev) => {
        const exists = prev.routines.some((r) => r.id === routine.id);
        return {
          ...prev,
          routines: exists
            ? prev.routines.map((r) => (r.id === routine.id ? routine : r))
            : [...prev.routines, routine],
        };
      });
    },
    [setState]
  );

  const deleteRoutine = useCallback(
    (routineId: string) => {
      setState((prev) => {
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
      });
    },
    [setState]
  );

  const duplicateRoutine = useCallback(
    (routineId: string) => {
      setState((prev) => {
        const src = prev.routines.find((r) => r.id === routineId);
        if (!src) return prev;
        const copy: RoutineTemplate = {
          ...src,
          id: uid('rt'),
          name: `${src.name} (Copia)`,
          exercises: src.exercises.map((ex) => ({ ...ex, id: uid('re') })),
        };
        return {
          ...prev,
          routines: [...prev.routines, copy],
        };
      });
    },
    [setState]
  );

  const setDaySchedule = useCallback(
    (day: DayOfWeek, routineId: string | null) => {
      setState((prev) => ({
        ...prev,
        weeklySchedule: {
          ...prev.weeklySchedule,
          [day]: routineId,
        },
      }));
    },
    [setState]
  );

  const setHomeDaySchedule = useCallback(
    (day: DayOfWeek, routineId: string | null) => {
      setState((prev) => ({
        ...prev,
        homeSchedule: {
          ...(prev.homeSchedule ?? DEFAULT_HOME_SCHEDULE),
          [day]: routineId,
        },
      }));
    },
    [setState]
  );

  const applySchedulePreset = useCallback(
    (schedule: WeeklySchedule, homeSchedule?: WeeklySchedule) => {
      setState((prev) => {
        const neededRoutineIds = new Set<string>([
          ...Object.values(schedule).filter((id): id is string => Boolean(id)),
          ...(homeSchedule
            ? Object.values(homeSchedule).filter((id): id is string => Boolean(id))
            : []),
        ]);
        const defaultMap = new Map(DEFAULT_ROUTINES.map((r) => [r.id, r]));
        const existingRoutineIds = new Set(prev.routines.map((r) => r.id));
        const updatedExisting = prev.routines.map((r) => {
          if (neededRoutineIds.has(r.id) && (r.id.startsWith('rt_hib_') || r.id.startsWith('rt_home_'))) {
            return defaultMap.get(r.id) ?? r;
          }
          return r;
        });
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
        const updatedExistingEx = prev.exercises.map((e) => {
          if (!e.custom && neededExIds.has(e.id)) {
            return defaultExMap.get(e.id) ?? e;
          }
          return e;
        });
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
      });
    },
    [setState]
  );

  // --- Sessions ---
  const startSessionFromRoutine = useCallback(
    (date: string, routineId: string): WorkoutSession => {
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

      const now = Date.now();
      const session: WorkoutSession = {
        id: sessionId,
        date,
        startedAt: now,
        targetDurationSec: defWorkout,
        elapsedSec: 0,
        routineId: routine?.id,
        routineName: routine?.name ?? 'Entreno Personalizado',
        exercises,
        status: 'in_progress',
      };

      setState((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
      }));

      setWorkoutTimer({
        sessionId,
        running: true,
        targetSec: defWorkout,
        accumulatedSec: 0,
        startedAtMs: now,
      });
      const firstEx = exercises[0];
      setExerciseTimer({
        sessionId,
        workoutExerciseId: firstEx?.id ?? null,
        exerciseName: firstEx
          ? exerciseMap.get(firstEx.exerciseId)?.name ?? 'Ejercicio'
          : 'Sin ejercicio',
        phase: 'idle',
        running: false,
        targetSec: firstEx?.targetDurationSec ?? defExercise,
        setAccumulatedSec: 0,
        restAccumulatedSec: 0,
        lapAccumulatedSec: 0,
        startedAtMs: null,
      });
      setTimerBarOpen(true);

      return session;
    },
    [
      state.routines,
      state.sessions,
      state.settings.defaultRestSec,
      state.settings.defaultWorkoutSec,
      state.settings.defaultExerciseSec,
      setState,
      exerciseMap,
    ]
  );

  const startEmptySession = useCallback(
    (date: string, name = 'Entreno Libre'): WorkoutSession => {
      const now = Date.now();
      const defWorkout = stateRef.current.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC;
      const session: WorkoutSession = {
        id: uid('ws'),
        date,
        startedAt: now,
        targetDurationSec: defWorkout,
        elapsedSec: 0,
        routineName: name,
        exercises: [],
        status: 'in_progress',
      };
      setState((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
      }));
      setWorkoutTimer({
        sessionId: session.id,
        running: true,
        targetSec: defWorkout,
        accumulatedSec: 0,
        startedAtMs: now,
      });
      setTimerBarOpen(true);
      return session;
    },
    [setState]
  );

  const updateSession = useCallback(
    (sessionId: string, updater: (session: WorkoutSession) => WorkoutSession) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === sessionId ? updater(s) : s)),
      }));
    },
    [setState]
  );

  const finishSession = useCallback(
    (sessionId: string) => {
      const now = Date.now();
      const wt = workoutTimerRef.current;
      const et = exerciseTimerRef.current;

      let finalElapsed: number | undefined;
      if (wt.sessionId === sessionId) {
        const delta =
          wt.running && wt.startedAtMs ? Math.max(0, Math.floor((now - wt.startedAtMs) / 1000)) : 0;
        finalElapsed = Math.min(wt.targetSec, wt.accumulatedSec + delta);
        setWorkoutTimer({
          ...wt,
          running: false,
          accumulatedSec: finalElapsed,
          startedAtMs: null,
        });
      }

      let exPatch: { id: string; setSec: number; restSec: number; targetSec: number } | null = null;
      if (et.sessionId === sessionId && et.workoutExerciseId) {
        const delta =
          et.running && et.startedAtMs ? Math.max(0, Math.floor((now - et.startedAtMs) / 1000)) : 0;
        const rawSpent = et.setAccumulatedSec + et.restAccumulatedSec + delta;
        const clamped = rawSpent > et.targetSec ? Math.max(0, delta - (rawSpent - et.targetSec)) : delta;
        const nextSet = et.setAccumulatedSec + (et.phase === 'set' ? clamped : 0);
        const nextRest = et.restAccumulatedSec + (et.phase === 'rest' ? clamped : 0);
        exPatch = {
          id: et.workoutExerciseId,
          setSec: nextSet,
          restSec: nextRest,
          targetSec: et.targetSec,
        };
        setExerciseTimer({
          ...et,
          running: false,
          setAccumulatedSec: nextSet,
          restAccumulatedSec: nextRest,
          lapAccumulatedSec: et.lapAccumulatedSec + clamped,
          startedAtMs: null,
        });
      }

      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const computedElapsed =
            finalElapsed ??
            s.elapsedSec ??
            Math.max(0, Math.floor((now - s.startedAt) / 1000));
          return {
            ...s,
            status: 'completed',
            finishedAt: s.finishedAt ?? now,
            elapsedSec: computedElapsed,
            exercises: exPatch
              ? s.exercises.map((e) =>
                  e.id === exPatch!.id
                    ? {
                        ...e,
                        setTimeSec: exPatch!.setSec,
                        restTimeSec: exPatch!.restSec,
                        targetDurationSec: exPatch!.targetSec,
                      }
                    : e
                )
              : s.exercises,
          };
        }),
      }));
    },
    [setState]
  );

  const reopenSession = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'in_progress' } : s
        ),
      }));
    },
    [setState]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      if (workoutTimerRef.current.sessionId === sessionId) {
        setWorkoutTimer({
          sessionId: null,
          running: false,
          targetSec: stateRef.current.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC,
          accumulatedSec: 0,
          startedAtMs: null,
        });
      }
      if (exerciseTimerRef.current.sessionId === sessionId) {
        setExerciseTimer({
          sessionId: null,
          workoutExerciseId: null,
          exerciseName: 'Ejercicio',
          phase: 'idle',
          running: false,
          targetSec: stateRef.current.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC,
          setAccumulatedSec: 0,
          restAccumulatedSec: 0,
          lapAccumulatedSec: 0,
          startedAtMs: null,
        });
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
      }));
    },
    [setState]
  );

  const addExerciseToSession = useCallback(
    (sessionId: string, exerciseId: string) => {
      setState((prev) => {
        const last = getLastExercisePerformance(exerciseId, sessionId, prev.sessions);
        const firstSet = last?.sets[0];
        const newEx: WorkoutExercise = {
          id: uid('we'),
          exerciseId,
          restSec: prev.settings.defaultRestSec,
          targetDurationSec: prev.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC,
          setTimeSec: 0,
          restTimeSec: 0,
          sets: [
            {
              id: uid('st'),
              weight: firstSet?.weight ?? 0,
              reps: firstSet?.reps ?? 10,
              completed: false,
            },
          ],
        };
        return {
          ...prev,
          sessions: prev.sessions.map((s) =>
            s.id === sessionId ? { ...s, exercises: [...s.exercises, newEx] } : s
          ),
        };
      });
    },
    [setState]
  );

  const removeExerciseFromSession = useCallback(
    (sessionId: string, workoutExerciseId: string) => {
      if (exerciseTimerRef.current.workoutExerciseId === workoutExerciseId) {
        setExerciseTimer({
          sessionId,
          workoutExerciseId: null,
          exerciseName: 'Ejercicio',
          phase: 'idle',
          running: false,
          targetSec: stateRef.current.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC,
          setAccumulatedSec: 0,
          restAccumulatedSec: 0,
          lapAccumulatedSec: 0,
          startedAtMs: null,
        });
      }
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? { ...s, exercises: s.exercises.filter((e) => e.id !== workoutExerciseId) }
            : s
        ),
      }));
    },
    [setState]
  );

  const addSetToExercise = useCallback(
    (sessionId: string, workoutExerciseId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            exercises: s.exercises.map((ex) => {
              if (ex.id !== workoutExerciseId) return ex;
              const lastSet = ex.sets[ex.sets.length - 1];
              const nextSet: WorkoutSet = {
                id: uid('st'),
                weight: lastSet?.weight ?? 0,
                reps: lastSet?.reps ?? 10,
                completed: false,
              };
              return { ...ex, sets: [...ex.sets, nextSet] };
            }),
          };
        }),
      }));
    },
    [setState]
  );

  const updateSet = useCallback(
    (
      sessionId: string,
      workoutExerciseId: string,
      setId: string,
      patch: Partial<WorkoutSet>
    ) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            exercises: s.exercises.map((ex) => {
              if (ex.id !== workoutExerciseId) return ex;
              return {
                ...ex,
                sets: ex.sets.map((st) => (st.id === setId ? { ...st, ...patch } : st)),
              };
            }),
          };
        }),
      }));
    },
    [setState]
  );

  const removeSet = useCallback(
    (sessionId: string, workoutExerciseId: string, setId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            exercises: s.exercises.map((ex) => {
              if (ex.id !== workoutExerciseId) return ex;
              return { ...ex, sets: ex.sets.filter((st) => st.id !== setId) };
            }),
          };
        }),
      }));
    },
    [setState]
  );

  const updateExerciseRest = useCallback(
    (sessionId: string, workoutExerciseId: string, restSec: number) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                exercises: s.exercises.map((ex) =>
                  ex.id === workoutExerciseId ? { ...ex, restSec } : ex
                ),
              }
            : s
        ),
      }));
    },
    [setState]
  );

  const updateExerciseNotes = useCallback(
    (sessionId: string, workoutExerciseId: string, notes: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                exercises: s.exercises.map((ex) =>
                  ex.id === workoutExerciseId ? { ...ex, notes } : ex
                ),
              }
            : s
        ),
      }));
    },
    [setState]
  );

  const saveBodyLog = useCallback(
    (log: Omit<BodyMeasurement, 'id'> & { id?: string }) => {
      setState((prev) => {
        const id = log.id ?? uid('body');
        const entry: BodyMeasurement = { ...log, id };
        const exists = prev.bodyLogs.some((b) => b.id === id);
        const next = exists
          ? prev.bodyLogs.map((b) => (b.id === id ? entry : b))
          : [...prev.bodyLogs, entry];
        next.sort((a, b) => a.date.localeCompare(b.date));
        return { ...prev, bodyLogs: next };
      });
    },
    [setState]
  );

  const deleteBodyLog = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        bodyLogs: prev.bodyLogs.filter((b) => b.id !== id),
      }));
    },
    [setState]
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [setState]
  );

  const exportBackupJSON = useCallback(() => {
    const safe = { ...state, settings: { ...state.settings, syncKey: undefined } };
    return JSON.stringify(safe, null, 2);
  }, [state]);

  const applyImportedState = useCallback(
    (parsed: Partial<GymAppState>) => {
      setState((prev) => normalizeState(parsed, prev.settings));
    },
    [setState]
  );

  const importBackupJSON = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as Partial<GymAppState>;
        if (!parsed || !Array.isArray(parsed.exercises) || !Array.isArray(parsed.routines)) {
          return { ok: false, error: 'El archivo no tiene el formato válido de IronLog.' };
        }
        setState((prev) => normalizeState(parsed, prev.settings));
        return { ok: true };
      } catch {
        return { ok: false, error: 'No se pudo leer el archivo JSON.' };
      }
    },
    [setState]
  );

  const clearDemoHistoryOnly = useCallback(() => {
    setState((prev) => ({
      ...prev,
      sessions: [],
      bodyLogs: [],
      settings: { ...prev.settings, showDemoBanner: false },
    }));
  }, [setState]);

  const resetAllData = useCallback(
    (withDemo: boolean) => {
      setState((prev) => ({
        ...createInitialState(withDemo),
        settings: {
          ...createInitialState(withDemo).settings,
          syncKey: prev.settings.syncKey,
          autoCloudSync: prev.settings.autoCloudSync,
        },
      }));
    },
    [setState]
  );

  const value: GymContextValue = {
    state,
    exerciseMap,
    routineMap,
    cloudSyncStatus,
    cloudSyncMessage,
    lastSyncedAt,
    syncCloud,
    timerNowMs,
    timerBarOpen,
    setTimerBarOpen,
    workoutTimer,
    exerciseTimer,
    getLiveWorkoutTimer,
    getLiveExerciseTimer,
    toggleWorkoutTimer,
    resetWorkoutTimer,
    setWorkoutRemainingSec,
    adjustWorkoutRemainingSec,
    startExercisePhase,
    switchExercisePhase,
    toggleExerciseTimerPause,
    resetExerciseTimer,
    setExerciseRemainingSec,
    adjustExerciseRemainingSec,
    addCustomExercise,
    deleteCustomExercise,
    saveRoutine,
    deleteRoutine,
    duplicateRoutine,
    setDaySchedule,
    setHomeDaySchedule,
    applySchedulePreset,
    startSessionFromRoutine,
    startEmptySession,
    updateSession,
    finishSession,
    reopenSession,
    deleteSession,
    addExerciseToSession,
    removeExerciseFromSession,
    addSetToExercise,
    updateSet,
    removeSet,
    updateExerciseRest,
    updateExerciseNotes,
    saveBodyLog,
    deleteBodyLog,
    updateSettings,
    exportBackupJSON,
    importBackupJSON,
    applyImportedState,
    clearDemoHistoryOnly,
    resetAllData,
  };

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
};

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}
