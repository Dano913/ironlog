/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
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
} from './timers.ts';

test('createIdleWorkoutTimer y createIdleExerciseTimer inicializan valores seguros', () => {
  const wt = createIdleWorkoutTimer();
  assert.equal(wt.running, false);
  assert.equal(wt.targetSec, DEFAULT_WORKOUT_SEC);
  assert.equal(wt.accumulatedSec, 0);
  assert.equal(wt.sessionId, null);

  const et = createIdleExerciseTimer();
  assert.equal(et.running, false);
  assert.equal(et.phase, 'idle');
  assert.equal(et.targetSec, DEFAULT_EXERCISE_SEC);
  assert.equal(et.setAccumulatedSec, 0);
  assert.equal(et.restAccumulatedSec, 0);
});

test('computeWorkoutElapsed acumula tiempo en marcha y acota al llegar a 00:00', () => {
  const start = 1_000_000;
  const wt = {
    sessionId: 'ws_1',
    running: true,
    targetSec: 120,
    accumulatedSec: 30,
    startedAtMs: start,
  };

  const mid = computeWorkoutElapsed(wt, start + 45_500);
  assert.equal(mid.delta, 45);
  assert.equal(mid.elapsed, 75);
  assert.equal(mid.remaining, 45);
  assert.equal(mid.isDone, false);

  const over = computeWorkoutElapsed(wt, start + 300_000);
  assert.equal(over.elapsed, 120);
  assert.equal(over.remaining, 0);
  assert.equal(over.isDone, true);
});

test('computeLiveWorkoutTimer usa fallback para sesiones inactivas', () => {
  const wt = createIdleWorkoutTimer(3600, 'ws_active');
  const snap = computeLiveWorkoutTimer(
    wt,
    Date.now(),
    'ws_other',
    { targetDurationSec: 1800, elapsedSec: 600 },
    DEFAULT_WORKOUT_SEC
  );
  assert.deepEqual(snap, {
    elapsedSec: 600,
    targetSec: 1800,
    remainingSec: 1200,
    isDone: false,
  });
});

test('computeClampedExerciseDelta imputa a fase set/rest y recorta desbordamiento', () => {
  const start = 2_000_000;
  const etSet = {
    ...createIdleExerciseTimer(100, 'ws_1', 'we_1', 'Press Banca'),
    phase: 'set' as const,
    running: true,
    setAccumulatedSec: 40,
    restAccumulatedSec: 30,
    lapAccumulatedSec: 10,
    startedAtMs: start,
  };

  const mid = computeClampedExerciseDelta(etSet, start + 20_000);
  assert.equal(mid.clampedDelta, 20);
  assert.equal(mid.nextSet, 60);
  assert.equal(mid.nextRest, 30);
  assert.equal(mid.nextLap, 30);
  assert.equal(mid.remaining, 10);
  assert.equal(mid.isDone, false);

  const overflow = computeClampedExerciseDelta(etSet, start + 60_000);
  assert.equal(overflow.clampedDelta, 30);
  assert.equal(overflow.nextSet, 70);
  assert.equal(overflow.nextRest, 30);
  assert.equal(overflow.spent, 100);
  assert.equal(overflow.remaining, 0);
  assert.equal(overflow.isDone, true);

  const etRest = { ...etSet, phase: 'rest' as const };
  const restSnap = computeClampedExerciseDelta(etRest, start + 15_000);
  assert.equal(restSnap.nextSet, 40);
  assert.equal(restSnap.nextRest, 45);
});

test('computeLiveExerciseTimer distingue ejercicio activo e inactivo', () => {
  const start = 3_000_000;
  const et = {
    ...createIdleExerciseTimer(300, 'ws_1', 'we_1', 'Sentadilla'),
    phase: 'rest' as const,
    running: true,
    setAccumulatedSec: 60,
    restAccumulatedSec: 20,
    startedAtMs: start,
  };

  const active = computeLiveExerciseTimer(et, start + 10_000, 'ws_1', 'we_1');
  assert.equal(active.isActive, true);
  assert.equal(active.setSec, 60);
  assert.equal(active.restSec, 30);
  assert.equal(active.remainingSec, 210);

  const inactive = computeLiveExerciseTimer(et, start + 10_000, 'ws_1', 'we_2', 600, 120, 80);
  assert.equal(inactive.isActive, false);
  assert.equal(inactive.targetSec, 600);
  assert.equal(inactive.spentSec, 200);
  assert.equal(inactive.remainingSec, 400);
  assert.equal(inactive.lapSec, 0);
});

test('computeAdjustedTarget respeta el mínimo restante al restar tiempo', () => {
  assert.equal(computeAdjustedTarget(300, 600, 120, 60), 720);
  assert.equal(computeAdjustedTarget(300, 600, -500, 60), 360);
  assert.equal(computeAdjustedTarget(100, 150, -90, 30), 130);
});
