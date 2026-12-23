import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { GymAppState } from '../types/gym';
import { playTimerBeep } from '../utils/calculations';
import {
  DEFAULT_EXERCISE_SEC,
  DEFAULT_WORKOUT_SEC,
  computeAdjustedTarget,
  computeClampedExerciseDelta,
  computeLiveExerciseTimer,
  computeLiveWorkoutTimer,
  computeWorkoutElapsed,
  createIdleExerciseTimer,
  createIdleWorkoutTimer,
  type ExerciseTimerState,
  type WorkoutTimerState,
} from '../utils/timers';
import { TimerContext, type TimerBridge, type TimerContextValue } from './useTimers';

interface TimerProviderProps {
  children: React.ReactNode;
  state: GymAppState;
  stateRef: React.RefObject<GymAppState>;
  bridgeRef: React.MutableRefObject<TimerBridge | null>;
  commitWorkoutToSession: (
    sessionId: string | null,
    elapsedSec: number,
    targetDurationSec?: number
  ) => void;
  commitExerciseToSession: (
    sessionId: string | null,
    workoutExerciseId: string | null,
    setSec: number,
    restSec: number,
    targetDurationSec?: number
  ) => void;
}

export const TimerProvider: React.FC<TimerProviderProps> = ({
  children,
  state,
  stateRef,
  bridgeRef,
  commitWorkoutToSession,
  commitExerciseToSession,
}) => {
  const defaultWorkoutSec = state.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC;
  const defaultExerciseSec = state.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC;

  const [timerBarOpen, setTimerBarOpen] = useState(false);
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());

  const [workoutTimer, setWorkoutTimer] = useState<WorkoutTimerState>(() =>
    createIdleWorkoutTimer(state.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC)
  );
  const [exerciseTimer, setExerciseTimer] = useState<ExerciseTimerState>(() =>
    createIdleExerciseTimer(state.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC)
  );

  const workoutTimerRef = useRef(workoutTimer);
  const exerciseTimerRef = useRef(exerciseTimer);
  useEffect(() => {
    workoutTimerRef.current = workoutTimer;
  }, [workoutTimer]);
  useEffect(() => {
    exerciseTimerRef.current = exerciseTimer;
  }, [exerciseTimer]);

  // Expose imperative session lifecycle hooks back to GymProvider
  useEffect(() => {
    bridgeRef.current = {
      startForNewSession: (sessionId, workoutTargetSec, firstExercise) => {
        const now = Date.now();
        setWorkoutTimer({
          sessionId,
          running: true,
          targetSec: workoutTargetSec,
          accumulatedSec: 0,
          startedAtMs: now,
        });
        if (firstExercise) {
          setExerciseTimer(
            createIdleExerciseTimer(
              firstExercise.targetSec,
              sessionId,
              firstExercise.workoutExerciseId,
              firstExercise.exerciseName
            )
          );
        }
        setTimerBarOpen(true);
      },
      finishForSession: (sessionId, nowMs) => {
        const wt = workoutTimerRef.current;
        const et = exerciseTimerRef.current;
        let finalElapsed: number | undefined;
        if (wt.sessionId === sessionId) {
          const { elapsed } = computeWorkoutElapsed(wt, nowMs);
          finalElapsed = elapsed;
          setWorkoutTimer({
            ...wt,
            running: false,
            accumulatedSec: elapsed,
            startedAtMs: null,
          });
        }
        let exPatch: { id: string; setSec: number; restSec: number; targetSec: number } | null =
          null;
        if (et.sessionId === sessionId && et.workoutExerciseId) {
          const { nextSet, nextRest, nextLap } = computeClampedExerciseDelta(et, nowMs);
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
            lapAccumulatedSec: nextLap,
            startedAtMs: null,
          });
        }
        return { finalElapsed, exPatch };
      },
      clearForSession: (sessionId) => {
        if (workoutTimerRef.current.sessionId === sessionId) {
          setWorkoutTimer(
            createIdleWorkoutTimer(
              stateRef.current.settings.defaultWorkoutSec ?? DEFAULT_WORKOUT_SEC
            )
          );
        }
        if (exerciseTimerRef.current.sessionId === sessionId) {
          setExerciseTimer(
            createIdleExerciseTimer(
              stateRef.current.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC
            )
          );
        }
      },
      clearForExercise: (sessionId, workoutExerciseId) => {
        if (exerciseTimerRef.current.workoutExerciseId === workoutExerciseId) {
          setExerciseTimer(
            createIdleExerciseTimer(
              stateRef.current.settings.defaultExerciseSec ?? DEFAULT_EXERCISE_SEC,
              sessionId,
              null,
              'Ejercicio'
            )
          );
        }
      },
    };
    return () => {
      bridgeRef.current = null;
    };
  }, [bridgeRef, stateRef]);

  // Tick every 500ms while either countdown is running & auto-stop + chime at 00:00
  const anyTimerRunning = workoutTimer.running || exerciseTimer.running;
  useEffect(() => {
    if (!anyTimerRunning) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setTimerNowMs(now);

      const wt = workoutTimerRef.current;
      if (wt.running && wt.startedAtMs) {
        const { isDone } = computeWorkoutElapsed(wt, now);
        if (isDone) {
          commitWorkoutToSession(wt.sessionId, wt.targetSec, wt.targetSec);
          setWorkoutTimer({
            ...wt,
            running: false,
            accumulatedSec: wt.targetSec,
            startedAtMs: null,
          });
          if (stateRef.current.settings.restSoundEnabled) playTimerBeep();
        }
      }

      const et = exerciseTimerRef.current;
      if (et.running && et.startedAtMs) {
        const { isDone, nextSet, nextRest, nextLap } = computeClampedExerciseDelta(et, now);
        if (isDone) {
          commitExerciseToSession(et.sessionId, et.workoutExerciseId, nextSet, nextRest, et.targetSec);
          setExerciseTimer({
            ...et,
            running: false,
            setAccumulatedSec: nextSet,
            restAccumulatedSec: nextRest,
            lapAccumulatedSec: nextLap,
            startedAtMs: null,
          });
          if (stateRef.current.settings.restSoundEnabled) playTimerBeep();
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [anyTimerRunning, commitWorkoutToSession, commitExerciseToSession, stateRef]);

  const getLiveWorkoutTimer = useCallback(
    (sessionId?: string | null) => {
      const found = sessionId ? state.sessions.find((s) => s.id === sessionId) : undefined;
      return computeLiveWorkoutTimer(workoutTimer, timerNowMs, sessionId, found, defaultWorkoutSec);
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
    ) =>
      computeLiveExerciseTimer(
        exerciseTimer,
        timerNowMs,
        sessionId,
        workoutExerciseId,
        fallbackTargetSec,
        fallbackSetSec,
        fallbackRestSec,
        defaultExerciseSec
      ),
    [exerciseTimer, timerNowMs, defaultExerciseSec]
  );

  const toggleWorkoutTimer = useCallback(
    (targetSessionId?: string | null) => {
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId !== prev.sessionId) {
        if (prev.sessionId) {
          const { elapsed } = computeWorkoutElapsed(prev, now);
          commitWorkoutToSession(prev.sessionId, elapsed, prev.targetSec);
        }
        const sess = resolvedId
          ? stateRef.current.sessions.find((s) => s.id === resolvedId)
          : undefined;
        const targetSec =
          sess?.targetDurationSec ??
          stateRef.current.settings.defaultWorkoutSec ??
          DEFAULT_WORKOUT_SEC;
        const elapsed = Math.min(targetSec, sess?.elapsedSec ?? 0);
        setWorkoutTimer({
          sessionId: resolvedId,
          running: true,
          targetSec,
          accumulatedSec: elapsed >= targetSec ? 0 : elapsed,
          startedAtMs: now,
        });
        setTimerBarOpen(true);
        return;
      }

      if (prev.running) {
        const { elapsed } = computeWorkoutElapsed(prev, now);
        commitWorkoutToSession(prev.sessionId, elapsed, prev.targetSec);
        setWorkoutTimer({
          ...prev,
          running: false,
          accumulatedSec: elapsed,
          startedAtMs: null,
        });
      } else {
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
    [commitWorkoutToSession, stateRef]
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
      setWorkoutTimer(createIdleWorkoutTimer(targetSec, resolvedId));
    },
    [commitWorkoutToSession, stateRef]
  );

  const setWorkoutRemainingSec = useCallback(
    (desiredRemainingSec: number, targetSessionId?: string | null) => {
      const cleanRem = Math.max(60, Math.round(desiredRemainingSec));
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId === prev.sessionId) {
        const { elapsed } = computeWorkoutElapsed(prev, now);
        const newTarget = elapsed + cleanRem;
        commitWorkoutToSession(resolvedId, elapsed, newTarget);
        setWorkoutTimer({
          ...prev,
          targetSec: newTarget,
          accumulatedSec: elapsed,
          startedAtMs: prev.running ? now : null,
        });
      } else if (resolvedId) {
        const sess = stateRef.current.sessions.find((s) => s.id === resolvedId);
        const currentElapsed = sess?.elapsedSec ?? 0;
        commitWorkoutToSession(resolvedId, currentElapsed, currentElapsed + cleanRem);
      }
    },
    [commitWorkoutToSession, stateRef]
  );

  const adjustWorkoutRemainingSec = useCallback(
    (deltaSec: number, targetSessionId?: string | null) => {
      const now = Date.now();
      const prev = workoutTimerRef.current;
      const resolvedId = targetSessionId !== undefined ? targetSessionId : prev.sessionId;

      if (resolvedId === prev.sessionId) {
        const { elapsed } = computeWorkoutElapsed(prev, now);
        const newTarget = computeAdjustedTarget(elapsed, prev.targetSec, deltaSec, 60);
        commitWorkoutToSession(resolvedId, elapsed, newTarget);
        setWorkoutTimer({
          ...prev,
          targetSec: newTarget,
          accumulatedSec: elapsed,
          startedAtMs: prev.running ? now : null,
        });
      } else if (resolvedId) {
        const sess = stateRef.current.sessions.find((s) => s.id === resolvedId);
        const currentElapsed = sess?.elapsedSec ?? 0;
        const baseTarget =
          sess?.targetDurationSec ??
          stateRef.current.settings.defaultWorkoutSec ??
          DEFAULT_WORKOUT_SEC;
        const newTarget = computeAdjustedTarget(currentElapsed, baseTarget, deltaSec, 60);
        commitWorkoutToSession(resolvedId, currentElapsed, newTarget);
      }
    },
    [commitWorkoutToSession, stateRef]
  );

  const startExercisePhase = useCallback(
    (
      sessionId: string | null,
      workoutExerciseId: string | null,
      exerciseName: string,
      phase: 'set' | 'rest'
    ) => {
      const now = Date.now();
      const prev = exerciseTimerRef.current;
      const { clampedDelta, nextSet, nextRest } = computeClampedExerciseDelta(prev, now);
      const sameExercise =
        prev.sessionId === sessionId && prev.workoutExerciseId === workoutExerciseId;

      if (sameExercise) {
        const wasDone = nextSet + nextRest >= prev.targetSec;
        const startSet = wasDone ? 0 : nextSet;
        const startRest = wasDone ? 0 : nextRest;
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
            !wasDone && prev.phase === phase ? prev.lapAccumulatedSec + clampedDelta : 0,
          startedAtMs: now,
        });
      } else {
        if (prev.sessionId && prev.workoutExerciseId) {
          commitExerciseToSession(
            prev.sessionId,
            prev.workoutExerciseId,
            nextSet,
            nextRest,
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
    [commitExerciseToSession, stateRef]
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
      const { nextSet, nextRest, nextLap } = computeClampedExerciseDelta(prev, now);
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
        lapAccumulatedSec: nextLap,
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
        const { nextSet, nextRest, nextLap } = computeClampedExerciseDelta(prev, now);
        const newTarget = nextSet + nextRest + cleanRem;
        commitExerciseToSession(sId, weId, nextSet, nextRest, newTarget);
        setExerciseTimer({
          ...prev,
          targetSec: newTarget,
          setAccumulatedSec: nextSet,
          restAccumulatedSec: nextRest,
          lapAccumulatedSec: nextLap,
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
    [commitExerciseToSession, stateRef]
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
        const { nextSet, nextRest, nextLap, spent } = computeClampedExerciseDelta(prev, now);
        const newTarget = computeAdjustedTarget(spent, prev.targetSec, deltaSec, 30);
        commitExerciseToSession(sId, weId, nextSet, nextRest, newTarget);
        setExerciseTimer({
          ...prev,
          targetSec: newTarget,
          setAccumulatedSec: nextSet,
          restAccumulatedSec: nextRest,
          lapAccumulatedSec: nextLap,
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
        const newTarget = computeAdjustedTarget(setSec + restSec, baseTarget, deltaSec, 30);
        commitExerciseToSession(sId, weId, setSec, restSec, newTarget);
      }
    },
    [commitExerciseToSession, stateRef]
  );

  const value: TimerContextValue = {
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
  };

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
};
