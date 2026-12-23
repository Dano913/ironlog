/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '../types/gym';
import {
  addDaysISO,
  calcExercisePRs,
  calcSessionCompletedSets,
  calcSessionVolume,
  calcSetVolume,
  detectSetPR,
  estimate1RM,
  formatDuration,
  getDayOfWeekMon0,
  getLastExercisePerformance,
  getWeekDates,
  parseISODate,
  toISODate,
} from './calculations.ts';

function set(weight: number, reps: number, completed = true, isWarmup = false): WorkoutSet {
  return { id: 's', weight, reps, completed, isWarmup };
}

function ex(exerciseId: string, sets: WorkoutSet[]): WorkoutExercise {
  return { id: 'e', exerciseId, restSec: 90, sets };
}

function session(
  id: string,
  date: string,
  startedAt: number,
  status: WorkoutSession['status'],
  exercises: WorkoutExercise[]
): WorkoutSession {
  return { id, date, startedAt, routineName: 'Test', status, exercises };
}

test('estimate1RM aplica Epley y devuelve 0 para entradas no válidas', () => {
  assert.equal(estimate1RM(0, 5), 0);
  assert.equal(estimate1RM(100, 0), 0);
  assert.equal(estimate1RM(-50, 5), 0);
  assert.equal(estimate1RM(100, -5), 0);
  // 1 rep = el propio peso
  assert.equal(estimate1RM(80, 1), 80);
  // Epley: weight * (1 + reps/30)
  assert.equal(estimate1RM(100, 5), 116.7);
  assert.equal(estimate1RM(80, 8), 101.3);
  assert.equal(estimate1RM(85, 8), 107.7);
});

test('calcSetVolume ignora warmups, sets incompletos y pesos/reps negativos', () => {
  assert.equal(calcSetVolume(set(80, 8)), 640);
  assert.equal(calcSetVolume(set(80, 8, true, true)), 0); // warmup
  assert.equal(calcSetVolume(set(80, 8, false)), 0); // incompleto
  assert.equal(calcSetVolume(set(-80, 8)), 0); // peso negativo
  assert.equal(calcSetVolume(set(80, -8)), 0); // reps negativas
  assert.equal(calcSetVolume(set(0, 8)), 0); // peso nulo
});

test('calcSessionVolume suma solo series de trabajo completadas', () => {
  const s = session('s1', '2026-01-05', 1, 'completed', [
    ex('ex1', [set(100, 5), set(60, 10, true, true), set(120, 5, false)]),
    ex('ex2', [set(50, 8), set(0, 10)]),
  ]);
  // ex1: 100*5 = 500; ex2: 50*8 = 400 (+ 0*10 = 0)
  assert.equal(calcSessionVolume(s), 900);
});

test('calcSessionCompletedSets cuenta solo series completadas no warmup', () => {
  const s = session('s1', '2026-01-05', 1, 'completed', [
    ex('ex1', [set(100, 5), set(60, 10, true, true), set(120, 5, false)]),
    ex('ex2', [set(50, 8), set(0, 10)]),
  ]);
  assert.equal(calcSessionCompletedSets(s), 3);
});

test('calcExercisePRs devuelve ceros y sin historial para sesiones vacías', () => {
  const prs = calcExercisePRs('ex1', []);
  assert.equal(prs.bestWeight, 0);
  assert.equal(prs.best1RM, 0);
  assert.equal(prs.bestSetVolume, 0);
  assert.equal(prs.bestWeightDate, undefined);
  assert.equal(prs.totalSessions, 0);
  assert.deepEqual(prs.history, []);
});

test('calcExercisePRs calcula mejores marcas e historial por sesión', () => {
  const A = session('A', '2026-01-05', 1, 'completed', [
    ex('ex1', [set(80, 8), set(60, 5, true, true), set(90, 5, false)]),
  ]);
  const B = session('B', '2026-01-12', 2, 'completed', [ex('ex1', [set(85, 8)])]);
  const C = session('C', '2026-01-13', 3, 'in_progress', [ex('ex1', [set(100, 1)])]);

  const prs = calcExercisePRs('ex1', [A, B, C]);

  assert.equal(prs.bestWeight, 85);
  assert.equal(prs.bestWeightDate, '2026-01-12');
  assert.equal(prs.best1RM, 107.7);
  assert.equal(prs.best1RMDate, '2026-01-12');
  assert.equal(prs.bestSetVolume, 680);
  assert.equal(prs.bestSetLabel, '85 × 8');
  assert.equal(prs.bestSetDate, '2026-01-12');
  assert.equal(prs.totalSessions, 2);
  assert.deepEqual(prs.history, [
    {
      date: '2026-01-05',
      sessionId: 'A',
      maxWeight: 80,
      best1RM: 101.3,
      volume: 640,
      totalReps: 8,
      bestSetLabel: '80 × 8',
    },
    {
      date: '2026-01-12',
      sessionId: 'B',
      maxWeight: 85,
      best1RM: 107.7,
      volume: 680,
      totalReps: 8,
      bestSetLabel: '85 × 8',
    },
  ]);
});

test('calcExercisePRs ignora series con reps <= 0', () => {
  const A = session('A', '2026-01-05', 1, 'completed', [ex('ex1', [set(100, 0)])]);
  const prs = calcExercisePRs('ex1', [A]);
  assert.equal(prs.totalSessions, 0);
  assert.equal(prs.bestWeight, 0);
});

test('detectSetPR no marca PR en el primer set registrado de la historia', () => {
  const current = session('cur', '2026-01-12', 2, 'completed', [ex('ex1', [set(80, 8)])]);
  const flags = detectSetPR('ex1', set(80, 8), 'cur', [current]);
  assert.deepEqual(flags, { isWeightPR: false, is1RMPR: false, isAnyPR: false });
});

test('detectSetPR marca PR de peso y 1RM al superar registros previos', () => {
  const prior = session('p', '2026-01-05', 1, 'completed', [ex('ex1', [set(80, 8)])]);
  const current = session('cur', '2026-01-12', 2, 'completed', [ex('ex1', [set(85, 8)])]);
  const flags = detectSetPR('ex1', set(85, 8), 'cur', [prior, current]);
  assert.equal(flags.isWeightPR, true);
  assert.equal(flags.is1RMPR, true);
  assert.equal(flags.isAnyPR, true);
});

test('detectSetPR no marca PR en empate ni en derrota', () => {
  const prior = session('p', '2026-01-05', 1, 'completed', [ex('ex1', [set(80, 8)])]);
  const current = session('cur', '2026-01-12', 2, 'completed', [ex('ex1', [set(75, 8)])]);

  // Empate: mismo peso y mismas reps
  assert.deepEqual(
    detectSetPR('ex1', set(80, 8), 'cur', [prior, current]),
    { isWeightPR: false, is1RMPR: false, isAnyPR: false }
  );
  // Derrota: menor peso
  assert.deepEqual(
    detectSetPR('ex1', set(75, 8), 'cur', [prior, current]),
    { isWeightPR: false, is1RMPR: false, isAnyPR: false }
  );
});

test('detectSetPR ignora la sesión actual al calcular el récord previo', () => {
  const prior = session('p', '2026-01-05', 1, 'completed', [ex('ex1', [set(80, 8)])]);
  const current = session('cur', '2026-01-12', 2, 'completed', [
    ex('ex1', [set(120, 3), set(85, 8)]),
  ]);
  // 120 kg en la misma sesión no debe contar como "previo"
  const flags = detectSetPR('ex1', set(85, 8), 'cur', [prior, current]);
  assert.equal(flags.isWeightPR, true);
  assert.equal(flags.isAnyPR, true);
});

test('detectSetPR devuelve falso para sets no válidos', () => {
  const prior = session('p', '2026-01-05', 1, 'completed', [ex('ex1', [set(80, 8)])]);
  assert.deepEqual(
    detectSetPR('ex1', set(100, 5, false), 'cur', [prior]),
    { isWeightPR: false, is1RMPR: false, isAnyPR: false }
  );
  assert.deepEqual(
    detectSetPR('ex1', set(100, 5, true, true), 'cur', [prior]),
    { isWeightPR: false, is1RMPR: false, isAnyPR: false }
  );
});

test('getLastExercisePerformance devuelve la sesión previa más reciente', () => {
  const A = session('A', '2026-01-05', 1, 'completed', [
    ex('ex1', [set(80, 8), set(60, 5, true, true)]),
  ]);
  const B = session('B', '2026-01-12', 2, 'completed', [ex('ex1', [set(90, 5)])]);
  const cur = session('cur', '2026-01-13', 3, 'completed', [ex('ex1', [set(100, 2)])]);

  const perf = getLastExercisePerformance('ex1', 'cur', [A, B, cur]);
  assert.equal(perf?.date, '2026-01-12');
  // Los warmups quedan excluidos de las series devueltas
  assert.deepEqual(perf?.sets.map((s) => s.weight), [90]);
});

test('getLastExercisePerformance devuelve null sin registros previos', () => {
  const cur = session('cur', '2026-01-13', 3, 'completed', [ex('ex1', [set(100, 2)])]);
  assert.equal(getLastExercisePerformance('ex1', 'cur', [cur]), null);
});

test('toISODate y parseISODate formatean en hora local', () => {
  assert.equal(toISODate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(toISODate(new Date(2026, 11, 31)), '2026-12-31');

  const parsed = parseISODate('2026-01-05');
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 0);
  assert.equal(parsed.getDate(), 5);
});

test('addDaysISO suma y resta días cruzando meses y años bisiestos', () => {
  assert.equal(addDaysISO('2026-01-05', 0), '2026-01-05');
  assert.equal(addDaysISO('2026-01-05', 3), '2026-01-08');
  assert.equal(addDaysISO('2026-01-05', -1), '2026-01-04');
  assert.equal(addDaysISO('2026-01-31', 1), '2026-02-01');
  assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysISO('2024-02-28', 1), '2024-02-29'); // año bisiesto
});

test('getDayOfWeekMon0 usa semana con Lunes = 0', () => {
  assert.equal(getDayOfWeekMon0('2026-01-05'), 0); // Lunes
  assert.equal(getDayOfWeekMon0('2026-01-06'), 1); // Martes
  assert.equal(getDayOfWeekMon0('2026-01-11'), 6); // Domingo
});

test('getWeekDates devuelve la semana completa de Lunes a Domingo', () => {
  assert.deepEqual(getWeekDates('2026-01-07'), [
    '2026-01-05',
    '2026-01-06',
    '2026-01-07',
    '2026-01-08',
    '2026-01-09',
    '2026-01-10',
    '2026-01-11',
  ]);
  // Domingo y Lunes anclan a la misma semana
  assert.deepEqual(getWeekDates('2026-01-11'), getWeekDates('2026-01-05'));
  // Cruce de año: el jueves 2026-01-01 cae en la semana del lunes 2025-12-29
  assert.equal(getWeekDates('2026-01-01')[0], '2025-12-29');
  assert.equal(getWeekDates('2026-01-01')[6], '2026-01-04');
});

test('formatDuration formatea segundos en mm:ss o h mm', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(59), '00:59');
  assert.equal(formatDuration(60), '01:00');
  assert.equal(formatDuration(3599), '59:59');
  assert.equal(formatDuration(3600), '1h 00m');
  assert.equal(formatDuration(3661), '1h 01m');
  assert.equal(formatDuration(7545), '2h 05m');
  assert.equal(formatDuration(-5), '00:00');
});
