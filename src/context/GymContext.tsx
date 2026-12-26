import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_HOME_SCHEDULE,
  createDemoBodyLogs,
  createDemoSessions,
  createInitialState,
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
import { getLastExercisePerformance, uid } from '../utils/calculations';
import {
  applySchedulePresetToState,
  buildSessionFromRoutine,
  deleteRoutineFromState,
  duplicateRoutineInState,
  mapSessionExercise,
  upsertBodyLog,
} from '../utils/gymMutations';
import { normalizeState } from '../utils/state';
import { isSyncOnlySettingsPatch } from '../utils/sync';
import {
  SESSION_KEYS,
  assertSupportedSchemaVersion,
  readSessionValue,
  readSyncSecret,
  writeSessionValue,
  writeSyncSecret,
} from '../utils/syncCrypto';
import { DEFAULT_EXERCISE_SEC, DEFAULT_WORKOUT_SEC } from '../utils/timers';
import { TimerProvider } from './TimerContext';
import { LEGACY_SYNC_KEY_SESSION, useCloudSync } from './useCloudSync';
import { GymContext, type GymContextValue } from './useGym';
import type { TimerBridge } from './useTimers';

const STORAGE_KEY = 'ironlog_gym_tracker_v2';

function applySessionSecrets(state: GymAppState): GymAppState {
  const sessionKey =
    readSyncSecret(SESSION_KEYS.syncPassphrase) || readSessionValue(LEGACY_SYNC_KEY_SESSION);
  const legacyKey = state.settings.syncKey?.trim();
  const syncKey = sessionKey || legacyKey || '';
  if (syncKey) {
    writeSyncSecret(SESSION_KEYS.syncPassphrase, syncKey);
    writeSessionValue(LEGACY_SYNC_KEY_SESSION, '');
  }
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
  const stateRef = useRef(state);
  const timerBridgeRef = useRef<TimerBridge | null>(null);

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

  // Persist locally (la clave de sync nunca se guarda en el JSON principal)
  useEffect(() => {
    writeSyncSecret(SESSION_KEYS.syncPassphrase, state.settings.syncKey?.trim() ?? '');
    try {
      const persisted = { ...state, settings: { ...state.settings, syncKey: undefined } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const { cloudSyncStatus, cloudSyncMessage, lastSyncedAt, syncCloud, disconnectCloudSync } =
    useCloudSync({ state, stateRef, setStateRaw });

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
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => ({
          ...ex,
          setTimeSec: Math.max(0, Math.floor(setSec)),
          restTimeSec: Math.max(0, Math.floor(restSec)),
          ...(targetDurationSec !== undefined
            ? { targetDurationSec: Math.max(30, Math.floor(targetDurationSec)) }
            : {}),
        })),
      }));
    },
    [setState]
  );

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

  const addCustomExercise = useCallback(
    (name: string, muscleGroup: MuscleGroup, equipment?: string): Exercise => {
      const ex: Exercise = {
        id: uid('ex'),
        name: name.trim(),
        muscleGroup,
        equipment: equipment?.trim() || undefined,
        custom: true,
      };
      setState((prev) => ({ ...prev, exercises: [...prev.exercises, ex] }));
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
      setState((prev) => ({
        ...prev,
        routines: prev.routines.some((r) => r.id === routine.id)
          ? prev.routines.map((r) => (r.id === routine.id ? routine : r))
          : [...prev.routines, routine],
      }));
    },
    [setState]
  );

  const deleteRoutine = useCallback(
    (routineId: string) => setState((prev) => deleteRoutineFromState(prev, routineId)),
    [setState]
  );

  const duplicateRoutine = useCallback(
    (routineId: string) => setState((prev) => duplicateRoutineInState(prev, routineId)),
    [setState]
  );

  const setDaySchedule = useCallback(
    (day: DayOfWeek, routineId: string | null) =>
      setState((prev) => ({ ...prev, weeklySchedule: { ...prev.weeklySchedule, [day]: routineId } })),
    [setState]
  );

  const setHomeDaySchedule = useCallback(
    (day: DayOfWeek, routineId: string | null) =>
      setState((prev) => ({
        ...prev,
        homeSchedule: { ...(prev.homeSchedule ?? DEFAULT_HOME_SCHEDULE), [day]: routineId },
      })),
    [setState]
  );

  const applySchedulePreset = useCallback(
    (schedule: WeeklySchedule, homeSchedule?: WeeklySchedule) =>
      setState((prev) => applySchedulePresetToState(prev, schedule, homeSchedule)),
    [setState]
  );

  const startSessionFromRoutine = useCallback(
    (date: string, routineId: string): WorkoutSession => {
      const { session, defWorkout, defExercise } = buildSessionFromRoutine(
        stateRef.current,
        date,
        routineId
      );
      setState((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
      const firstEx = session.exercises[0];
      timerBridgeRef.current?.startForNewSession(session.id, defWorkout, {
        workoutExerciseId: firstEx?.id ?? null,
        exerciseName: firstEx
          ? exerciseMap.get(firstEx.exerciseId)?.name ?? 'Ejercicio'
          : 'Sin ejercicio',
        targetSec: firstEx?.targetDurationSec ?? defExercise,
      });
      return session;
    },
    [setState, exerciseMap]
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
      setState((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
      timerBridgeRef.current?.startForNewSession(session.id, defWorkout, null);
      return session;
    },
    [setState]
  );

  const updateSession = useCallback(
    (sessionId: string, updater: (session: WorkoutSession) => WorkoutSession) =>
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === sessionId ? updater(s) : s)),
      })),
    [setState]
  );

  const finishSession = useCallback(
    (sessionId: string) => {
      const now = Date.now();
      const { finalElapsed, exPatch } = timerBridgeRef.current?.finishForSession(
        sessionId,
        now
      ) ?? { finalElapsed: undefined, exPatch: null };

      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            status: 'completed',
            finishedAt: s.finishedAt ?? now,
            elapsedSec:
              finalElapsed ??
              s.elapsedSec ??
              Math.max(0, Math.floor((now - s.startedAt) / 1000)),
            exercises: exPatch
              ? s.exercises.map((e) =>
                  e.id === exPatch.id
                    ? {
                        ...e,
                        setTimeSec: exPatch.setSec,
                        restTimeSec: exPatch.restSec,
                        targetDurationSec: exPatch.targetSec,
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
    (sessionId: string) =>
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, status: 'in_progress' } : s
        ),
      })),
    [setState]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      timerBridgeRef.current?.clearForSession(sessionId);
      setState((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== sessionId) }));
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
      timerBridgeRef.current?.clearForExercise(sessionId, workoutExerciseId);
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
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => {
          const lastSet = ex.sets[ex.sets.length - 1];
          const nextSet: WorkoutSet = {
            id: uid('st'),
            weight: lastSet?.weight ?? 0,
            reps: lastSet?.reps ?? 10,
            completed: false,
          };
          return { ...ex, sets: [...ex.sets, nextSet] };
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
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => ({
          ...ex,
          sets: ex.sets.map((st) => (st.id === setId ? { ...st, ...patch } : st)),
        })),
      }));
    },
    [setState]
  );

  const removeSet = useCallback(
    (sessionId: string, workoutExerciseId: string, setId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => ({
          ...ex,
          sets: ex.sets.filter((st) => st.id !== setId),
        })),
      }));
    },
    [setState]
  );

  const updateExerciseRest = useCallback(
    (sessionId: string, workoutExerciseId: string, restSec: number) =>
      setState((prev) => ({
        ...prev,
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => ({
          ...ex,
          restSec,
        })),
      })),
    [setState]
  );

  const updateExerciseNotes = useCallback(
    (sessionId: string, workoutExerciseId: string, notes: string) =>
      setState((prev) => ({
        ...prev,
        sessions: mapSessionExercise(prev.sessions, sessionId, workoutExerciseId, (ex) => ({
          ...ex,
          notes,
        })),
      })),
    [setState]
  );

  const saveBodyLog = useCallback(
    (log: Omit<BodyMeasurement, 'id'> & { id?: string }) =>
      setState((prev) => ({ ...prev, bodyLogs: upsertBodyLog(prev.bodyLogs, log) })),
    [setState]
  );

  const deleteBodyLog = useCallback(
    (id: string) =>
      setState((prev) => ({ ...prev, bodyLogs: prev.bodyLogs.filter((b) => b.id !== id) })),
    [setState]
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      if (isSyncOnlySettingsPatch(patch)) {
        setStateRaw((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
        return;
      }
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    },
    [setState]
  );

  const exportBackupJSON = useCallback(() => {
    const safe = { ...state, settings: { ...state.settings, syncKey: undefined } };
    return JSON.stringify(safe, null, 2);
  }, [state]);

  const applyImportedState = useCallback(
    (parsed: Partial<GymAppState>) => setState((prev) => normalizeState(parsed, prev.settings)),
    [setState]
  );

  const importBackupJSON = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as Partial<GymAppState>;
        assertSupportedSchemaVersion(parsed);
        if (!parsed || !Array.isArray(parsed.exercises) || !Array.isArray(parsed.routines)) {
          return { ok: false, error: 'El archivo no tiene el formato válido de IronLog.' };
        }
        setState((prev) => normalizeState(parsed, prev.settings));
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.message.includes('esquema')
              ? err.message
              : 'No se pudo leer el archivo JSON.',
        };
      }
    },
    [setState]
  );

  const loadDemoData = useCallback(() => {
    setState((prev) => {
      const existingSessionIds = new Set(prev.sessions.map((s) => s.id));
      const existingBodyIds = new Set(prev.bodyLogs.map((b) => b.id));
      const demoSessions = createDemoSessions().filter((s) => !existingSessionIds.has(s.id));
      const demoBody = createDemoBodyLogs().filter((b) => !existingBodyIds.has(b.id));
      return {
        ...prev,
        sessions: [...prev.sessions, ...demoSessions],
        bodyLogs: [...prev.bodyLogs, ...demoBody],
        settings: { ...prev.settings, showDemoBanner: true },
      };
    });
  }, [setState]);

  const clearDemoData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => !s.id.startsWith('demo_')),
      bodyLogs: prev.bodyLogs.filter((b) => !b.id.startsWith('demo_')),
      settings: { ...prev.settings, showDemoBanner: false },
    }));
  }, [setState]);

  const clearDemoHistoryOnly = useCallback(
    () =>
      setState((prev) => ({
        ...prev,
        sessions: [],
        bodyLogs: [],
        settings: { ...prev.settings, showDemoBanner: false },
      })),
    [setState]
  );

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
    disconnectCloudSync,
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
    loadDemoData,
    clearDemoData,
    clearDemoHistoryOnly,
    resetAllData,
  };

  return (
    <GymContext.Provider value={value}>
      <TimerProvider
        state={state}
        stateRef={stateRef}
        bridgeRef={timerBridgeRef}
        commitWorkoutToSession={commitWorkoutToSession}
        commitExerciseToSession={commitExerciseToSession}
      >
        {children}
      </TimerProvider>
    </GymContext.Provider>
  );
};
