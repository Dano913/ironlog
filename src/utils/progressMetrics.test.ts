import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_EXERCISES, DEFAULT_ROUTINES, DEFAULT_WEEKLY_SCHEDULE } from '../data/defaults.ts';
import type { WorkoutSession } from '../types/gym.ts';
import {
  buildExerciseProgressRows,
  buildWeeklyConsistency,
  buildWeeklyMuscleBalance,
  groupSessionsByWeek,
} from './progressMetrics.ts';

const exerciseMap = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));
const routineMap = new Map(DEFAULT_ROUTINES.map((r) => [r.id, r]));

const sampleSessions: WorkoutSession[] = [
  {
    id: 's1',
    date: '2026-12-07',
    startedAt: 1,
    finishedAt: 3600001,
    elapsedSec: 3600,
    routineId: 'rt_hib_pecho',
    routineName: 'Pecho',
    status: 'completed',
    exercises: [
      {
        id: 'e1',
        exerciseId: 'ex_incline_machine',
        restSec: 120,
        sets: [
          { id: 'st1', weight: 75, reps: 8, completed: true },
          { id: 'st2', weight: 75, reps: 8, completed: true },
        ],
      },
    ],
  },
  {
    id: 's2',
    date: '2026-12-21',
    startedAt: 2,
    finishedAt: 3600002,
    elapsedSec: 4200,
    routineId: 'rt_hib_pecho',
    routineName: 'Pecho',
    status: 'completed',
    exercises: [
      {
        id: 'e2',
        exerciseId: 'ex_incline_machine',
        restSec: 120,
        sets: [
          { id: 'st3', weight: 80, reps: 8, completed: true },
          { id: 'st4', weight: 80, reps: 8, completed: true },
          { id: 'st5', weight: 80, reps: 7, completed: true },
        ],
      },
    ],
  },
];

test('buildWeeklyConsistency cuenta semanas y días activos correctamente', () => {
  const res = buildWeeklyConsistency(sampleSessions, routineMap, '2026-12-23', 1, 4);
  assert.equal(res.rows.length, 4);
  assert.equal(res.rows[0].activeDaysCount, 1);
  assert.equal(res.rows[0].goalMet, true);
  assert.equal(res.totalActiveDays, 2);
});

test('buildExerciseProgressRows calcula última marca, PR y delta de peso', () => {
  const rows = buildExerciseProgressRows(sampleSessions, exerciseMap);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].latestWeight, 80);
  assert.equal(rows[0].deltaWeightKg, 5);
  assert.equal(rows[0].isAtPR, true);
});

test('buildWeeklyMuscleBalance compara series reales de esta semana contra objetivo del horario', () => {
  const rows = buildWeeklyMuscleBalance(
    sampleSessions,
    DEFAULT_WEEKLY_SCHEDULE,
    routineMap,
    exerciseMap,
    '2026-12-23'
  );
  const chest = rows.find((r) => r.muscleGroup === 'Pecho');
  assert.ok(chest);
  assert.equal(chest.actualSets, 3);
  assert.ok(chest.targetSets > 0);
});

test('groupSessionsByWeek agrupa sesiones con etiquetas legibles', () => {
  const groups = groupSessionsByWeek(sampleSessions, '2026-12-23');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, 'Esta semana');
  assert.equal(groups[0].totalSets, 3);
});
