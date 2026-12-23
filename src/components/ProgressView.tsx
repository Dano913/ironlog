import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Minus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGym } from '../context/useGym';
import { useTheme } from '../context/useTheme';
import {
  calcSessionCompletedSets,
  estimate1RM,
  formatDateEs,
  formatDuration,
  formatNumber,
  toISODate,
} from '../utils/calculations';
import {
  buildExerciseProgressRows,
  buildWeeklyConsistency,
  buildWeeklyMuscleBalance,
  groupSessionsByWeek,
} from '../utils/progressMetrics';

interface ProgressViewProps {
  onOpenDay: (iso: string) => void;
}

type ChartMetric = 'best1RM' | 'maxWeight';

const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export const ProgressView: React.FC<ProgressViewProps> = ({ onOpenDay }) => {
  const { state, exerciseMap, routineMap, loadDemoData, clearDemoData } = useGym();
  const { theme } = useTheme();
  const unit = state.settings.weightUnit;
  const todayISO = toISODate();

  const [expandedExId, setExpandedExId] = useState<string | null>(null);
  const [exChartMetric, setExChartMetric] = useState<ChartMetric>('best1RM');
  const [showAllExercises, setShowAllExercises] = useState(false);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const chartColors = useMemo(
    () =>
      theme === 'light'
        ? {
            accent: '#be123c',
            accentSoft: '#e11d48',
            grid: '#d8cfc0',
            axis: '#78716c',
            dotStroke: '#faf7f2',
          }
        : {
            accent: '#e11d48',
            accentSoft: '#fb7185',
            grid: '#262626',
            axis: '#78716c',
            dotStroke: '#121212',
          },
    [theme]
  );

  const hasDemoData = useMemo(
    () =>
      state.sessions.some((s) => s.id.startsWith('demo_')) ||
      state.bodyLogs.some((b) => b.id.startsWith('demo_')),
    [state.sessions, state.bodyLogs]
  );

  const completedSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.status === 'completed')
        .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt),
    [state.sessions]
  );

  const consistency = useMemo(
    () =>
      buildWeeklyConsistency(
        completedSessions,
        routineMap,
        todayISO,
        state.settings.weeklyGoalDays,
        6
      ),
    [completedSessions, routineMap, todayISO, state.settings.weeklyGoalDays]
  );

  const exerciseRows = useMemo(
    () => buildExerciseProgressRows(completedSessions, exerciseMap),
    [completedSessions, exerciseMap]
  );

  const muscleBalance = useMemo(
    () =>
      buildWeeklyMuscleBalance(
        completedSessions,
        state.weeklySchedule,
        routineMap,
        exerciseMap,
        todayISO
      ),
    [completedSessions, state.weeklySchedule, routineMap, exerciseMap, todayISO]
  );

  const weeklyHistory = useMemo(
    () => groupSessionsByWeek(completedSessions, todayISO),
    [completedSessions, todayISO]
  );

  const visibleExercises = showAllExercises ? exerciseRows : exerciseRows.slice(0, 8);

  return (
    <div className="space-y-4 pb-28 md:pb-12">
      {/* Banner discreto si hay datos de prueba cargados */}
      {hasDemoData && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--active-border)] bg-[var(--active)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-text)]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Datos de prueba activos (4 semanas de ejemplo)</span>
          </div>
          <button
            type="button"
            onClick={clearDemoData}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--danger-border)] text-xs font-semibold text-[var(--text)] hover:text-[var(--danger)] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Limpiar prueba
          </button>
        </div>
      )}

      {/* Estado vacío con botón de 1 toque */}
      {completedSessions.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center space-y-3">
          <TrendingUp className="w-7 h-7 text-[var(--accent-text)] mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Aún no hay entrenamientos finalizados
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Completa una sesión en <strong>Hoy</strong> o carga 4 semanas de entrenamientos de
              prueba para ver tu constancia, progresión de marcas y balance semanal.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDemoData}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Cargar 4 semanas de prueba
          </button>
        </div>
      ) : (
        <>
          {/* 1. CONSTANCIA Y ADHERENCIA REAL (Últimas 6 semanas L–D) */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Constancia (últimas 6 semanas)
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs tabular-nums">
                <span className="text-[var(--text-muted)]">
                  Racha:{' '}
                  <strong className="text-[var(--text)]">{consistency.currentWeekStreak} sem</strong>
                </span>
                <span className="text-[var(--text-muted)]">
                  Objetivo:{' '}
                  <strong className="text-[var(--accent-text)]">
                    {consistency.weeksMetCount}/6
                  </strong>
                </span>
              </div>
            </div>

            {/* Cabecera L–D */}
            <div className="grid grid-cols-[minmax(68px,1fr)_repeat(7,28px)_42px] sm:grid-cols-[minmax(110px,1fr)_repeat(7,1fr)_56px] gap-1 sm:gap-1.5 items-center px-3 sm:px-4 py-1.5 border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
              <span>Semana</span>
              {DAY_LETTERS.map((d) => (
                <span key={d} className="text-center">
                  {d}
                </span>
              ))}
              <span className="text-right">Obj.</span>
            </div>

            <div className="divide-y divide-[var(--border)]">
              {consistency.rows.map((week) => (
                <div
                  key={week.mondayISO}
                  className="grid grid-cols-[minmax(68px,1fr)_repeat(7,28px)_42px] sm:grid-cols-[minmax(110px,1fr)_repeat(7,1fr)_56px] gap-1 sm:gap-1.5 items-center px-3 sm:px-4 py-2"
                >
                  <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)] truncate">
                    {week.label}
                  </span>

                  {week.days.map((day) => {
                    const active = day.hasGym || day.hasHome;
                    return (
                      <div key={day.iso} className="flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => onOpenDay(day.iso)}
                          title={`${formatDateEs(day.iso)}${
                            day.hasGym && day.hasHome
                              ? ' · Gym + Casa'
                              : day.hasGym
                              ? ' · Gimnasio'
                              : day.hasHome
                              ? ' · Casa y Cardio'
                              : ''
                          }`}
                          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                            day.hasGym
                              ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
                              : day.hasHome
                              ? 'bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)]'
                              : day.isFuture
                              ? 'bg-transparent border border-dashed border-[var(--border)]'
                              : 'bg-[var(--surface-2)] hover:bg-[var(--surface-3)]'
                          }`}
                        >
                          {day.hasGym && day.hasHome ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--on-accent)]" />
                          ) : active ? (
                            <Check className="w-3 h-3 stroke-[2.75]" />
                          ) : null}
                        </button>
                      </div>
                    );
                  })}

                  <span
                    className={`text-right text-[11px] sm:text-xs font-semibold tabular-nums ${
                      week.goalMet ? 'text-[var(--accent-text)]' : 'text-[var(--text-dim)]'
                    }`}
                  >
                    {week.activeDaysCount}/{state.settings.weeklyGoalDays}
                  </span>
                </div>
              ))}
            </div>

            {/* Leyenda mínima */}
            <div className="px-3.5 sm:px-4 py-2 border-t border-[var(--border)] bg-[var(--bg)]/40 flex items-center justify-between gap-2 text-[10px] text-[var(--text-dim)]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" />
                  Gimnasio
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--active)] border border-[var(--active-border)]" />
                  Casa / Cardio
                </span>
              </div>
              <span className="tabular-nums">{consistency.totalActiveDays} días activos</span>
            </div>
          </div>

          {/* 2. TABLA DIRECTA DE PROGRESIÓN Y MARCAS (sin desplegables; gráfica al tocar) */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Progresión por ejercicio
                </h3>
              </div>
              <span className="text-[11px] text-[var(--text-dim)]">
                Toca uno para ver su gráfica
              </span>
            </div>

            {/* Cabecera de columnas */}
            <div className="grid grid-cols-[1fr_76px_64px_62px] sm:grid-cols-[1fr_110px_86px_96px] gap-2 px-3.5 sm:px-4 py-1.5 border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
              <span>Ejercicio</span>
              <span className="text-right">Última</span>
              <span className="text-right">PR 1RM</span>
              <span className="text-right">Tend.</span>
            </div>

            <div className="divide-y divide-[var(--border)]">
              {visibleExercises.map((row) => {
                const isOpen = expandedExId === row.exerciseId;
                const hasDelta = row.deltaWeightKg !== null;
                const isUp =
                  (row.deltaWeightKg !== null && row.deltaWeightKg > 0) ||
                  (row.deltaWeightKg === 0 && row.deltaReps !== null && row.deltaReps > 0);
                const isDown =
                  (row.deltaWeightKg !== null && row.deltaWeightKg < 0) ||
                  (row.deltaWeightKg === 0 && row.deltaReps !== null && row.deltaReps < 0);

                const trendLabel = !hasDelta
                  ? 'Nuevo'
                  : row.deltaWeightKg !== 0
                  ? `${row.deltaWeightKg! > 0 ? '+' : ''}${row.deltaWeightKg} ${unit}`
                  : row.deltaReps !== 0
                  ? `${row.deltaReps! > 0 ? '+' : ''}${row.deltaReps} rep`
                  : 'Igual';

                return (
                  <div key={row.exerciseId}>
                    <button
                      type="button"
                      onClick={() => setExpandedExId(isOpen ? null : row.exerciseId)}
                      aria-expanded={isOpen}
                      className={`w-full grid grid-cols-[1fr_76px_64px_62px] sm:grid-cols-[1fr_110px_86px_96px] gap-2 items-center px-3.5 sm:px-4 py-2.5 text-left transition-colors cursor-pointer ${
                        isOpen ? 'bg-[var(--surface-2)]/60' : 'hover:bg-[var(--surface-2)]/35'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text)] truncate">
                            {row.name}
                          </span>
                          {row.isAtPR && (
                            <Trophy
                              className="w-3 h-3 shrink-0"
                              style={{ color: 'var(--warning)' }}
                            />
                          )}
                        </div>
                        <span className="text-[10px] sm:text-[11px] text-[var(--text-dim)]">
                          {row.muscleGroup} · {row.sessionsCount} ses.
                        </span>
                      </div>

                      <span className="text-right text-xs font-medium text-[var(--text)] tabular-nums">
                        {row.latestWeight}×{row.latestReps}
                      </span>

                      <span className="text-right text-xs font-bold text-[var(--text)] tabular-nums">
                        {row.best1RM} {unit}
                      </span>

                      <span
                        className={`inline-flex items-center justify-end gap-0.5 text-[11px] font-semibold tabular-nums ${
                          isUp
                            ? 'text-[var(--accent-text)]'
                            : isDown
                            ? 'text-[var(--text-muted)]'
                            : 'text-[var(--text-dim)]'
                        }`}
                      >
                        {isUp ? (
                          <TrendingUp className="w-3 h-3 shrink-0" />
                        ) : isDown ? (
                          <TrendingDown className="w-3 h-3 shrink-0" />
                        ) : hasDelta ? (
                          <Minus className="w-3 h-3 shrink-0" />
                        ) : null}
                        <span>{trendLabel}</span>
                      </span>
                    </button>

                    {/* Gráfica desplegable solo al tocar este ejercicio */}
                    {isOpen && (
                      <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-[var(--border)] bg-[var(--bg)]/50 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] tabular-nums">
                            <span>
                              Peso máx:{' '}
                              <strong className="text-[var(--text)]">
                                {row.bestWeight} {unit}
                              </strong>
                            </span>
                            {row.bestSetLabel && (
                              <span>
                                Mejor serie:{' '}
                                <strong className="text-[var(--text)]">{row.bestSetLabel}</strong>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {(
                              [
                                ['best1RM', '1RM est.'],
                                ['maxWeight', 'Peso máx.'],
                              ] as [ChartMetric, string][]
                            ).map(([key, label]) => (
                              <button
                                type="button"
                                key={key}
                                onClick={() => setExChartMetric(key)}
                                className={`px-2.5 h-7 rounded-[var(--radius-sm)] text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  exChartMetric === key
                                    ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                                    : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {row.history.length < 2 ? (
                          <p className="text-xs text-[var(--text-dim)] py-3 text-center">
                            Necesitas al menos 2 sesiones con este ejercicio para dibujar tendencia.
                          </p>
                        ) : (
                          <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={row.history}
                                margin={{ top: 8, right: 10, left: -16, bottom: 0 }}
                              >
                                <defs>
                                  <linearGradient id="exProgGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop
                                      offset="5%"
                                      stopColor={chartColors.accent}
                                      stopOpacity={0.28}
                                    />
                                    <stop
                                      offset="95%"
                                      stopColor={chartColors.accent}
                                      stopOpacity={0}
                                    />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  stroke={chartColors.grid}
                                  vertical={false}
                                />
                                <XAxis
                                  dataKey="label"
                                  stroke={chartColors.axis}
                                  fontSize={11}
                                  tickLine={false}
                                  axisLine={false}
                                />
                                <YAxis
                                  stroke={chartColors.axis}
                                  fontSize={11}
                                  tickLine={false}
                                  axisLine={false}
                                  domain={['auto', 'auto']}
                                />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: 'var(--surface)',
                                    border: '1px solid var(--border-strong)',
                                    borderRadius: '10px',
                                    fontSize: '12px',
                                    color: 'var(--text)',
                                  }}
                                  formatter={(value) => [
                                    `${formatNumber(Number(value))} ${unit}`,
                                    exChartMetric === 'best1RM' ? '1RM est.' : 'Peso máx.',
                                  ]}
                                />
                                <Area
                                  type="monotone"
                                  dataKey={exChartMetric}
                                  stroke={chartColors.accent}
                                  strokeWidth={2.25}
                                  fill="url(#exProgGrad)"
                                  dot={{
                                    r: 3.5,
                                    fill: chartColors.accent,
                                    strokeWidth: 2,
                                    stroke: chartColors.dotStroke,
                                  }}
                                  activeDot={{ r: 5, fill: chartColors.accentSoft }}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {exerciseRows.length > 8 && (
              <div className="px-4 py-2.5 border-t border-[var(--border)] bg-[var(--bg)]/40 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllExercises((v) => !v)}
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  {showAllExercises
                    ? 'Ver menos'
                    : `Ver todos los ejercicios (${exerciseRows.length})`}
                </button>
              </div>
            )}
          </div>

          {/* 3. BALANCE SEMANAL DE SERIES POR MÚSCULO (Real esta semana vs Plan) */}
          {muscleBalance.length > 0 && (
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Balance semanal por músculo
                  </h3>
                  <p className="text-[11px] text-[var(--text-dim)]">
                    Series efectivas esta semana frente a tu horario programado
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {muscleBalance.map((item) => {
                  const met = item.targetSets > 0 && item.actualSets >= item.targetSets;
                  return (
                    <div key={item.muscleGroup} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text)]">{item.muscleGroup}</span>
                        <span
                          className={`tabular-nums font-semibold ${
                            met ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {item.actualSets}
                          {item.targetSets > 0 ? ` / ${item.targetSets}` : ''} ser.
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. HISTORIAL LIMPIO AGRUPADO POR SEMANAS */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-sm font-semibold text-[var(--text)]">Diario por semanas</h3>
              <span className="text-xs text-[var(--text-dim)] tabular-nums">
                {completedSessions.length} sesiones
              </span>
            </div>

            {weeklyHistory.map((group) => (
              <div
                key={group.mondayISO}
                className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
              >
                <div className="px-4 py-2 border-b border-[var(--border)] bg-[var(--bg)]/50 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text)]">{group.label}</span>
                  <span className="text-[var(--text-dim)] tabular-nums">
                    {group.sessions.length} ses. · {group.totalSets} ser.
                    {group.totalDurationSec > 0
                      ? ` · ${formatDuration(group.totalDurationSec)}`
                      : ''}
                  </span>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {group.sessions.map((session) => {
                    const isOpen = expandedSessionId === session.id;
                    const setsCount = calcSessionCompletedSets(session);
                    const durationSec =
                      typeof session.elapsedSec === 'number' && session.elapsedSec > 0
                        ? session.elapsedSec
                        : session.finishedAt
                        ? Math.max(0, Math.floor((session.finishedAt - session.startedAt) / 1000))
                        : 0;

                    return (
                      <div key={session.id}>
                        <button
                          type="button"
                          onClick={() => setExpandedSessionId(isOpen ? null : session.id)}
                          aria-expanded={isOpen}
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-2)]/40 transition-colors text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[var(--text)] truncate">
                              {session.routineName}
                            </p>
                            <div className="flex items-center gap-2.5 text-xs text-[var(--text-dim)] mt-0.5 flex-wrap">
                              <span className="capitalize">{formatDateEs(session.date)}</span>
                              {durationSec > 0 && (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="w-3 h-3" />
                                  {formatDuration(durationSec)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                              {setsCount} series
                            </span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-[var(--text-dim)]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[var(--text-dim)]" />
                            )}
                          </div>
                        </button>

                        {isOpen && (
                          <div className="px-4 pb-3.5 pt-2.5 border-t border-[var(--border)] bg-[var(--bg)]/50 space-y-2.5">
                            {session.exercises.map((ex) => {
                              const info = exerciseMap.get(ex.exerciseId);
                              const workingSets = ex.sets.filter(
                                (st) => st.completed && !st.isWarmup
                              );
                              if (workingSets.length === 0) return null;
                              const best1rm = Math.max(
                                ...workingSets.map((s) => estimate1RM(s.weight, s.reps))
                              );
                              return (
                                <div key={ex.id} className="text-xs space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-[var(--text)]">
                                      {info?.name ?? 'Ejercicio'}
                                    </span>
                                    <span className="text-[var(--text-dim)] tabular-nums">
                                      1RM {best1rm} {unit}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {workingSets.map((st, idx) => (
                                      <span
                                        key={st.id}
                                        className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] tabular-nums"
                                      >
                                        #{idx + 1}: {st.weight}
                                        {unit} × {st.reps}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => onOpenDay(session.date)}
                                className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                              >
                                Abrir en vista diaria →
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
