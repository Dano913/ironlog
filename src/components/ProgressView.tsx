import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Flame,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGym } from '../context/useGym';
import { useTheme } from '../context/useTheme';
import {
  addDaysISO,
  calcExercisePRs,
  calcSessionCompletedSets,
  calcSessionVolume,
  estimate1RM,
  formatDateEs,
  formatDuration,
  formatNumber,
  formatShortDate,
  getWeekDates,
  toISODate,
} from '../utils/calculations';

interface ProgressViewProps {
  onOpenDay: (iso: string) => void;
}

type ChartMetric = 'best1RM' | 'maxWeight' | 'volume';

export const ProgressView: React.FC<ProgressViewProps> = ({ onOpenDay }) => {
  const { state, exerciseMap, loadDemoData, clearDemoData } = useGym();
  const { theme } = useTheme();
  const unit = state.settings.weightUnit;
  const todayISO = toISODate();

  const chartColors = useMemo(
    () =>
      theme === 'light'
        ? {
            accent: '#be123c',
            accentSoft: '#e11d48',
            grid: '#d8cfc0',
            axis: '#78716c',
            dotStroke: '#faf7f2',
            cursor: 'rgba(28, 25, 23, 0.05)',
          }
        : {
            accent: '#e11d48',
            accentSoft: '#fb7185',
            grid: '#262626',
            axis: '#78716c',
            dotStroke: '#121212',
            cursor: 'rgba(255, 255, 255, 0.04)',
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

  // Ejercicios con al menos 1 serie efectiva completada
  const loggedExercises = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of completedSessions) {
      for (const ex of s.exercises) {
        const hasValid = ex.sets.some((st) => st.completed && !st.isWarmup && st.reps > 0);
        if (hasValid) {
          counts.set(ex.exerciseId, (counts.get(ex.exerciseId) ?? 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        count,
        name: exerciseMap.get(id)?.name ?? 'Ejercicio',
        muscleGroup: exerciseMap.get(id)?.muscleGroup ?? 'General',
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [completedSessions, exerciseMap]);

  const [selectedExId, setSelectedExId] = useState<string>(() => loggedExercises[0]?.id ?? '');
  const [metric, setMetric] = useState<ChartMetric>('best1RM');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const activeExId = loggedExercises.some((e) => e.id === selectedExId)
    ? selectedExId
    : (loggedExercises[0]?.id ?? '');

  const prSummary = useMemo(
    () => (activeExId ? calcExercisePRs(activeExId, state.sessions) : null),
    [activeExId, state.sessions]
  );

  const last7Stats = useMemo(() => {
    const cutoff = addDaysISO(todayISO, -6);
    const recent = completedSessions.filter((s) => s.date >= cutoff);
    const volume = recent.reduce((acc, s) => acc + calcSessionVolume(s), 0);
    const sets = recent.reduce((acc, s) => acc + calcSessionCompletedSets(s), 0);
    return { sessions: recent.length, volume: Math.round(volume), sets };
  }, [completedSessions, todayISO]);

  const last30Sets = useMemo(() => {
    const cutoff = addDaysISO(todayISO, -29);
    return completedSessions
      .filter((s) => s.date >= cutoff)
      .reduce((acc, s) => acc + calcSessionCompletedSets(s), 0);
  }, [completedSessions, todayISO]);

  const weeklyChartData = useMemo(() => {
    const weeks: { label: string; volume: number; sessions: number; sets: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const anchor = addDaysISO(todayISO, -w * 7);
      const dates = new Set(getWeekDates(anchor));
      const mondayISO = getWeekDates(anchor)[0];
      const matches = completedSessions.filter((s) => dates.has(s.date));
      weeks.push({
        label: w === 0 ? 'Esta sem.' : formatShortDate(mondayISO),
        volume: Math.round(matches.reduce((acc, s) => acc + calcSessionVolume(s), 0)),
        sessions: matches.length,
        sets: matches.reduce((acc, s) => acc + calcSessionCompletedSets(s), 0),
      });
    }
    return weeks;
  }, [completedSessions, todayISO]);

  const muscleDistribution = useMemo(() => {
    const cutoff = addDaysISO(todayISO, -29);
    const counts = new Map<string, number>();
    let total = 0;
    for (const s of completedSessions) {
      if (s.date < cutoff) continue;
      for (const ex of s.exercises) {
        const mg = exerciseMap.get(ex.exerciseId)?.muscleGroup ?? 'Otro';
        const validSets = ex.sets.filter((st) => st.completed && !st.isWarmup).length;
        if (validSets > 0) {
          counts.set(mg, (counts.get(mg) ?? 0) + validSets);
          total += validSets;
        }
      }
    }
    return Array.from(counts.entries())
      .map(([muscle, sets]) => ({
        muscle,
        sets,
        pct: total > 0 ? Math.round((sets / total) * 100) : 0,
      }))
      .sort((a, b) => b.sets - a.sets);
  }, [completedSessions, exerciseMap, todayISO]);

  const exerciseChartData = useMemo(() => {
    if (!prSummary) return [];
    return prSummary.history.map((pt) => ({
      ...pt,
      label: formatShortDate(pt.date),
    }));
  }, [prSummary]);

  const metricLabel =
    metric === 'best1RM'
      ? `1RM estimado (${unit})`
      : metric === 'maxWeight'
      ? `Peso máximo (${unit})`
      : `Volumen sesión (${unit})`;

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

      {/* KPIs globales (4 tarjetas planas) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center justify-between text-[var(--text-dim)] text-xs font-medium">
            <span>Entrenos</span>
            <Dumbbell className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-1.5">
            {completedSessions.length}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            {last7Stats.sessions} en los últimos 7 días
          </p>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center justify-between text-[var(--text-dim)] text-xs font-medium">
            <span>Volumen (7d)</span>
            <Flame className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1.5">
            {formatNumber(last7Stats.volume)}{' '}
            <span className="text-xs font-normal text-[var(--text-muted)]">{unit}</span>
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            {last7Stats.sets} series efectivas
          </p>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center justify-between text-[var(--text-dim)] text-xs font-medium">
            <span>Series (30d)</span>
            <BarChart3 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-1.5">
            {last30Sets}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Efectivas completadas</p>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center justify-between text-[var(--text-dim)] text-xs font-medium">
            <span>Ejercicios</span>
            <Activity className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text)] tabular-nums mt-1.5">
            {loggedExercises.length}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Con historial de cargas</p>
        </div>
      </div>

      {/* Estado vacío con botón de 1 toque para cargar 4 semanas de ejemplo */}
      {completedSessions.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center space-y-3">
          <TrendingUp className="w-7 h-7 text-[var(--accent-text)] mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Aún no hay entrenamientos finalizados
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Completa una sesión en <strong>Hoy</strong> o carga 4 semanas de entrenamientos de
              prueba para ver cómo funcionan todas las gráficas y récords.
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
          {/* Progresión por Ejercicio y PRs */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
                  Progresión por ejercicio y PRs
                </h3>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">
                  Evolución de 1RM estimado (Epley), peso máximo y volumen
                </p>
              </div>

              {loggedExercises.length > 0 && (
                <select
                  value={activeExId}
                  onChange={(e) => setSelectedExId(e.target.value)}
                  aria-label="Seleccionar ejercicio"
                  className="h-9 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-xs sm:text-sm font-medium text-[var(--text)] focus:outline-none cursor-pointer"
                >
                  {loggedExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.count})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {prSummary && exerciseChartData.length > 0 && (
              <>
                {/* 3 tarjetas PR compactas */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-[var(--radius)] bg-[var(--bg)] border border-[var(--border)] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
                      <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--warning)' }} />
                      <span className="truncate">PR 1RM est.</span>
                    </div>
                    <p className="text-sm sm:text-base font-bold text-[var(--text)] tabular-nums mt-1">
                      {prSummary.best1RM} {unit}
                    </p>
                    {prSummary.best1RMDate && (
                      <p className="text-[10px] text-[var(--text-dim)]">
                        {formatShortDate(prSummary.best1RMDate)}
                      </p>
                    )}
                  </div>

                  <div className="rounded-[var(--radius)] bg-[var(--bg)] border border-[var(--border)] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
                      <Award className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      <span className="truncate">Peso máx.</span>
                    </div>
                    <p className="text-sm sm:text-base font-bold text-[var(--text)] tabular-nums mt-1">
                      {prSummary.bestWeight} {unit}
                    </p>
                    {prSummary.bestWeightDate && (
                      <p className="text-[10px] text-[var(--text-dim)]">
                        {formatShortDate(prSummary.bestWeightDate)}
                      </p>
                    )}
                  </div>

                  <div className="rounded-[var(--radius)] bg-[var(--bg)] border border-[var(--border)] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
                      <Flame className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span className="truncate">Mejor serie</span>
                    </div>
                    <p className="text-sm sm:text-base font-bold text-[var(--text)] tabular-nums mt-1 truncate">
                      {prSummary.bestSetLabel ?? '—'}
                    </p>
                    {prSummary.bestSetDate && (
                      <p className="text-[10px] text-[var(--text-dim)]">
                        {formatShortDate(prSummary.bestSetDate)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Selector de métrica */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      ['best1RM', '1RM estimado'],
                      ['maxWeight', 'Peso máximo'],
                      ['volume', 'Volumen'],
                    ] as [ChartMetric, string][]
                  ).map(([key, label]) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setMetric(key)}
                      className={`px-3 h-8 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                        metric === key
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Gráfica de evolución */}
                <div className="h-56 sm:h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={exerciseChartData}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="strengthGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={chartColors.accent} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={chartColors.accent} stopOpacity={0} />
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
                        formatter={(value) => [`${formatNumber(Number(value))} ${unit}`, metricLabel]}
                      />
                      <Area
                        type="monotone"
                        dataKey={metric}
                        stroke={chartColors.accent}
                        strokeWidth={2.25}
                        fill="url(#strengthGrad)"
                        dot={{
                          r: 4,
                          fill: chartColors.accent,
                          strokeWidth: 2,
                          stroke: chartColors.dotStroke,
                        }}
                        activeDot={{ r: 5.5, fill: chartColors.accentSoft }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>

          {/* Volumen semanal (6 semanas) + Series por grupo muscular (30 días) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-[var(--text)] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--accent-text)]" />
                  Volumen semanal ({unit})
                </h3>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">Últimas 6 semanas</p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={weeklyChartData}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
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
                    />
                    <Tooltip
                      cursor={{ fill: chartColors.cursor }}
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: 'var(--text)',
                      }}
                      formatter={(value) => [`${formatNumber(Number(value))} ${unit}`, 'Volumen']}
                    />
                    <Bar
                      dataKey="volume"
                      fill={chartColors.accent}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={38}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
                  Series por grupo muscular
                </h3>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">
                  Últimos 30 días (series efectivas)
                </p>
              </div>

              {muscleDistribution.length === 0 ? (
                <div className="py-10 text-center text-[var(--text-dim)] text-xs">
                  Sin series completadas en los últimos 30 días.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {muscleDistribution.slice(0, 7).map((item) => (
                    <div key={item.muscle} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text)]">{item.muscle}</span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {item.sets} series ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Historial de Entrenamientos */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
                Historial de entrenamientos
              </h3>
              <span className="text-xs text-[var(--text-dim)] tabular-nums">
                {completedSessions.length} sesiones
              </span>
            </div>

            <div className="divide-y divide-[var(--border)]">
              {completedSessions.map((session) => {
                const isOpen = expandedSessionId === session.id;
                const vol = Math.round(calcSessionVolume(session));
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
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="text-xs font-bold text-[var(--accent-text)]">
                            {formatNumber(vol)} {unit}
                          </p>
                          <p className="text-[11px] text-[var(--text-dim)]">{setsCount} series</p>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-[var(--text-dim)]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[var(--text-dim)]" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-2.5 border-t border-[var(--border)] bg-[var(--bg)]/50 space-y-3">
                        {session.exercises.map((ex) => {
                          const info = exerciseMap.get(ex.exerciseId);
                          const workingSets = ex.sets.filter((st) => st.completed && !st.isWarmup);
                          if (workingSets.length === 0) return null;
                          const best1rm = Math.max(
                            ...workingSets.map((s) => estimate1RM(s.weight, s.reps))
                          );
                          const exTotalSec = (ex.setTimeSec ?? 0) + (ex.restTimeSec ?? 0);
                          return (
                            <div key={ex.id} className="text-xs space-y-1.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-semibold text-[var(--text)]">
                                  {info?.name ?? 'Ejercicio'}
                                </span>
                                <div className="flex items-center gap-2 text-[var(--text-dim)] tabular-nums">
                                  {exTotalSec > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {formatDuration(exTotalSec)} (S:{' '}
                                      {formatDuration(ex.setTimeSec ?? 0)} / D:{' '}
                                      {formatDuration(ex.restTimeSec ?? 0)})
                                    </span>
                                  )}
                                  <span>
                                    1RM {best1rm} {unit}
                                  </span>
                                </div>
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
        </>
      )}
    </div>
  );
};
