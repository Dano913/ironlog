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
  const { state, exerciseMap } = useGym();
  const unit = state.settings.weightUnit;
  const todayISO = toISODate();

  const completedSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.status === 'completed')
        .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt),
    [state.sessions]
  );

  // Exercises that have at least 1 completed working set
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

  const activeExId =
    loggedExercises.some((e) => e.id === selectedExId)
      ? selectedExId
      : loggedExercises[0]?.id ?? '';

  const prSummary = useMemo(
    () => (activeExId ? calcExercisePRs(activeExId, state.sessions) : null),
    [activeExId, state.sessions]
  );

  // Last 7 days KPI
  const last7Stats = useMemo(() => {
    const cutoff = addDaysISO(todayISO, -6);
    const recent = completedSessions.filter((s) => s.date >= cutoff);
    const volume = recent.reduce((acc, s) => acc + calcSessionVolume(s), 0);
    const sets = recent.reduce((acc, s) => acc + calcSessionCompletedSets(s), 0);
    return { sessions: recent.length, volume: Math.round(volume), sets };
  }, [completedSessions, todayISO]);

  // Weekly volume for last 6 weeks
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

  // Muscle group distribution (last 30 days)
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
      ? `1RM Estimado (${unit})`
      : metric === 'maxWeight'
      ? `Peso Máximo (${unit})`
      : `Volumen Sesión (${unit})`;

  return (
    <div className="space-y-6 pb-24 md:pb-10">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Entrenos totales</span>
            <Dumbbell className="w-4 h-4 text-[var(--accent-text)]" />
          </div>
          <p className="text-2xl font-bold text-white tabular-nums mt-2">
            {completedSessions.length}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">{last7Stats.sessions} en los últimos 7 días</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Volumen (7 días)</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-2">
            {formatNumber(last7Stats.volume)}{' '}
            <span className="text-sm font-normal text-zinc-400">{unit}</span>
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">{last7Stats.sets} series efectivas</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Ejercicios medidos</span>
            <Activity className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white tabular-nums mt-2">
            {loggedExercises.length}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">Con historial de cargas</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs font-medium">
            <span>Mejor 1RM activo</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-amber-400 tabular-nums mt-2">
            {prSummary && prSummary.best1RM > 0 ? `${prSummary.best1RM} ${unit}` : '—'}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
            {activeExId ? exerciseMap.get(activeExId)?.name : 'Sin datos aún'}
          </p>
        </div>
      </div>

      {/* Exercise Progression & PR Section */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
              Progresión por Ejercicio y PRs
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Evolución de fuerza (1RM fórmula Epley), peso máximo y volumen
            </p>
          </div>

          {loggedExercises.length > 0 && (
            <select
              value={activeExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-sm font-medium text-white focus:outline-none focus:border-[var(--accent)]"
            >
              {loggedExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.count})
                </option>
              ))}
            </select>
          )}
        </div>

        {!prSummary || exerciseChartData.length === 0 ? (
          <div className="py-12 text-center text-zinc-500 text-sm">
            Completa al menos un entrenamiento para visualizar tu progresión de cargas y récords.
          </div>
        ) : (
          <>
            {/* PR Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-zinc-950/70 border border-amber-500/25 p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">PR 1RM Estimado</p>
                  <p className="text-base font-bold text-white tabular-nums">
                    {prSummary.best1RM} {unit}
                  </p>
                  {prSummary.best1RMDate && (
                    <p className="text-[10px] text-zinc-500">
                      {formatShortDate(prSummary.best1RMDate)}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-zinc-950/70 border border-[var(--active-border)] p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--active)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">PR Peso Máximo</p>
                  <p className="text-base font-bold text-white tabular-nums">
                    {prSummary.bestWeight} {unit}
                  </p>
                  {prSummary.bestWeightDate && (
                    <p className="text-[10px] text-zinc-500">
                      {formatShortDate(prSummary.bestWeightDate)}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-zinc-950/70 border border-sky-500/25 p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Mejor Serie (Vol.)</p>
                  <p className="text-base font-bold text-white tabular-nums">
                    {prSummary.bestSetLabel ?? '—'} {unit}
                  </p>
                  {prSummary.bestSetDate && (
                    <p className="text-[10px] text-zinc-500">
                      {formatShortDate(prSummary.bestSetDate)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Metric selector pills */}
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['best1RM', '1RM Estimado'],
                  ['maxWeight', 'Peso Máximo'],
                  ['volume', 'Volumen'],
                ] as [ChartMetric, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setMetric(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    metric === key
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Chart */}
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={exerciseChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="strengthGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e11d48" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#71717a"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#71717a"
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
                    stroke="#e11d48"
                    strokeWidth={2.5}
                    fill="url(#strengthGrad)"
                    dot={{ r: 4, fill: '#e11d48', strokeWidth: 2, stroke: '#09090b' }}
                    activeDot={{ r: 6, fill: '#fb7185' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>

      {/* Weekly Volume & Muscle Group Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Volume Bar Chart */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              Volumen Semanal ({unit})
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">Últimas 6 semanas de entrenamiento</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#71717a"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: 'var(--text)',
                  }}
                  formatter={(value) => [`${formatNumber(Number(value))} ${unit}`, 'Volumen']}
                />
                <Bar dataKey="volume" fill="#e11d48" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Muscle Group Breakdown */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Series por Grupo Muscular</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Últimos 30 días (series efectivas)</p>
          </div>

          {muscleDistribution.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-sm">
              Sin series completadas en los últimos 30 días.
            </div>
          ) : (
            <div className="space-y-3">
              {muscleDistribution.slice(0, 7).map((item) => (
                <div key={item.muscle} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-200">{item.muscle}</span>
                    <span className="text-zinc-400 tabular-nums">
                      {item.sets} series ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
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

      {/* Workout History */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Historial de Entrenamientos</h3>
          <span className="text-xs text-zinc-500">{completedSessions.length} sesiones</span>
        </div>

        {completedSessions.length === 0 ? (
          <p className="text-sm text-zinc-500 py-6 text-center">
            Aún no has completado entrenamientos.
          </p>
        ) : (
          <div className="space-y-2.5">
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
                <div
                  key={session.id}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedSessionId(isOpen ? null : session.id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-900/60 transition text-left"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">
                        {session.routineName}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-zinc-400 mt-0.5 flex-wrap">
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
                      <div className="text-right">
                        <p className="text-xs font-bold text-[var(--accent-text)] tabular-nums">
                          {formatNumber(vol)} {unit}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">{setsCount} series</p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-zinc-800/70 space-y-3">
                      {session.exercises.map((ex) => {
                        const info = exerciseMap.get(ex.exerciseId);
                        const workingSets = ex.sets.filter((st) => st.completed && !st.isWarmup);
                        if (workingSets.length === 0) return null;
                        const best1rm = Math.max(
                          ...workingSets.map((s) => estimate1RM(s.weight, s.reps))
                        );
                        const exTotalSec = (ex.setTimeSec ?? 0) + (ex.restTimeSec ?? 0);
                        return (
                          <div key={ex.id} className="text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-semibold text-zinc-200">
                                {info?.name ?? 'Ejercicio'}
                              </span>
                              <div className="flex items-center gap-2 text-zinc-500 tabular-nums">
                                {exTotalSec > 0 && (
                                  <span className="text-sky-400">
                                    ⏱ {formatDuration(exTotalSec)} (S:{' '}
                                    {formatDuration(ex.setTimeSec ?? 0)} / D:{' '}
                                    {formatDuration(ex.restTimeSec ?? 0)})
                                  </span>
                                )}
                                <span>
                                  1RM est. {best1rm} {unit}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {workingSets.map((st, idx) => (
                                <span
                                  key={st.id}
                                  className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 tabular-nums"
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
                          onClick={() => onOpenDay(session.date)}
                          className="text-xs font-semibold text-[var(--accent-text)] hover:text-[var(--accent-text)] transition"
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
        )}
      </div>
    </div>
  );
};
