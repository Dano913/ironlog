import React, { useMemo, useState } from 'react';
import {
  Edit2,
  Plus,
  Ruler,
  Scale,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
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
import type { BodyMeasurement, BodyMetricKey } from '../types/gym';
import { formatDateEs, formatNumber, formatShortDate, toISODate } from '../utils/calculations';

interface MetricMeta {
  key: BodyMetricKey;
  label: string;
  unit: string;
}

const METRICS: MetricMeta[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg' },
  { key: 'bodyFatPct', label: '% Grasa', unit: '%' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'chestCm', label: 'Pecho', unit: 'cm' },
  { key: 'armCm', label: 'Brazo', unit: 'cm' },
  { key: 'thighCm', label: 'Muslo', unit: 'cm' },
  { key: 'shoulderCm', label: 'Hombros', unit: 'cm' },
  { key: 'hipCm', label: 'Cadera', unit: 'cm' },
];

export const BodyView: React.FC = () => {
  const { state, saveBodyLog, deleteBodyLog, loadDemoData, clearDemoData } = useGym();
  const { theme } = useTheme();
  const [selectedMetric, setSelectedMetric] = useState<BodyMetricKey>('weightKg');
  const [modalOpen, setModalOpen] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(toISODate());
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [armCm, setArmCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [shoulderCm, setShoulderCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [notes, setNotes] = useState('');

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

  const sortedAsc = useMemo(
    () => [...state.bodyLogs].sort((a, b) => a.date.localeCompare(b.date)),
    [state.bodyLogs]
  );

  const sortedDesc = useMemo(() => [...sortedAsc].reverse(), [sortedAsc]);

  const activeMeta = METRICS.find((m) => m.key === selectedMetric) ?? METRICS[0];

  const getMetricStats = (key: BodyMetricKey) => {
    const valid = sortedAsc.filter((b) => typeof b[key] === 'number' && !Number.isNaN(b[key]));
    if (valid.length === 0) return null;
    const latest = valid[valid.length - 1];
    const first = valid[0];
    const latestVal = latest[key] as number;
    const deltaTotal =
      valid.length >= 2 ? Math.round((latestVal - (first[key] as number)) * 10) / 10 : null;
    return { latestVal, latestDate: latest.date, deltaTotal };
  };

  const chartData = useMemo(() => {
    return sortedAsc
      .filter((b) => typeof b[selectedMetric] === 'number')
      .map((b) => ({
        date: b.date,
        label: formatShortDate(b.date),
        value: b[selectedMetric] as number,
      }));
  }, [sortedAsc, selectedMetric]);

  const openNewModal = () => {
    const latest = sortedDesc[0];
    setEditingId(undefined);
    setDate(toISODate());
    setWeightKg(latest?.weightKg ? String(latest.weightKg) : '');
    setBodyFatPct(latest?.bodyFatPct ? String(latest.bodyFatPct) : '');
    setWaistCm(latest?.waistCm ? String(latest.waistCm) : '');
    setChestCm(latest?.chestCm ? String(latest.chestCm) : '');
    setArmCm(latest?.armCm ? String(latest.armCm) : '');
    setThighCm(latest?.thighCm ? String(latest.thighCm) : '');
    setShoulderCm(latest?.shoulderCm ? String(latest.shoulderCm) : '');
    setHipCm(latest?.hipCm ? String(latest.hipCm) : '');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (entry: BodyMeasurement) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setWeightKg(entry.weightKg !== undefined ? String(entry.weightKg) : '');
    setBodyFatPct(entry.bodyFatPct !== undefined ? String(entry.bodyFatPct) : '');
    setWaistCm(entry.waistCm !== undefined ? String(entry.waistCm) : '');
    setChestCm(entry.chestCm !== undefined ? String(entry.chestCm) : '');
    setArmCm(entry.armCm !== undefined ? String(entry.armCm) : '');
    setThighCm(entry.thighCm !== undefined ? String(entry.thighCm) : '');
    setShoulderCm(entry.shoulderCm !== undefined ? String(entry.shoulderCm) : '');
    setHipCm(entry.hipCm !== undefined ? String(entry.hipCm) : '');
    setNotes(entry.notes ?? '');
    setModalOpen(true);
  };

  const parseOpt = (v: string): number | undefined => {
    const trimmed = v.trim().replace(',', '.');
    if (!trimmed) return undefined;
    const n = parseFloat(trimmed);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<BodyMeasurement, 'id'> & { id?: string } = {
      id: editingId,
      date,
      weightKg: parseOpt(weightKg),
      bodyFatPct: parseOpt(bodyFatPct),
      waistCm: parseOpt(waistCm),
      chestCm: parseOpt(chestCm),
      armCm: parseOpt(armCm),
      thighCm: parseOpt(thighCm),
      shoulderCm: parseOpt(shoulderCm),
      hipCm: parseOpt(hipCm),
      notes: notes.trim() || undefined,
    };

    const hasAnyValue =
      payload.weightKg !== undefined ||
      payload.bodyFatPct !== undefined ||
      payload.waistCm !== undefined ||
      payload.chestCm !== undefined ||
      payload.armCm !== undefined ||
      payload.thighCm !== undefined ||
      payload.shoulderCm !== undefined ||
      payload.hipCm !== undefined;

    if (!hasAnyValue) return;
    saveBodyLog(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4 pb-28 md:pb-12">
      {/* Banner datos de prueba si están activos */}
      {hasDemoData && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--active-border)] bg-[var(--active)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-text)]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Datos de prueba activos</span>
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

      {/* Cabecera */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[var(--text)] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            Datos corporales
          </h2>
          <p className="text-xs text-[var(--text-dim)] mt-0.5">
            Peso, % grasa y perímetros · toca una métrica para ver su gráfica
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-[var(--radius)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo registro
        </button>
      </div>

      {/* Tarjetas resumen seleccionables */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {METRICS.slice(0, 6).map((m) => {
          const stats = getMetricStats(m.key);
          const isSelected = selectedMetric === m.key;
          return (
            <button
              type="button"
              key={m.key}
              onClick={() => setSelectedMetric(m.key)}
              className={`text-left rounded-[var(--radius-lg)] border p-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--active)]/50 border-[var(--active-border)]'
                  : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-dim)]">{m.label}</span>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
              </div>
              <p className="text-xl font-bold text-[var(--text)] tabular-nums mt-1.5">
                {stats ? (
                  <>
                    {formatNumber(stats.latestVal)}{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">{m.unit}</span>
                  </>
                ) : (
                  <span className="text-[var(--text-dim)]">—</span>
                )}
              </p>
              <div className="mt-1 text-[11px] tabular-nums">
                {stats && stats.deltaTotal !== null ? (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent-text)]">
                    {stats.deltaTotal > 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : stats.deltaTotal < 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : null}
                    {stats.deltaTotal > 0 ? `+${stats.deltaTotal}` : stats.deltaTotal} {m.unit}
                  </span>
                ) : (
                  <span className="text-[var(--text-dim)]">Sin historial</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Gráfica de evolución */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h3 className="text-sm sm:text-base font-semibold text-[var(--text)] flex items-center gap-2">
            <Ruler className="w-4 h-4 text-[var(--accent-text)]" />
            Evolución: {activeMeta.label} ({activeMeta.unit})
          </h3>
          <div className="flex gap-1 overflow-x-auto pb-0.5">
            {METRICS.map((m) => (
              <button
                type="button"
                key={m.key}
                onClick={() => setSelectedMetric(m.key)}
                className={`px-2.5 h-7 rounded-[var(--radius-sm)] text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                  selectedMetric === m.key
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-xs text-[var(--text-dim)]">
              No hay registros de <strong className="text-[var(--text)]">{activeMeta.label}</strong>{' '}
              todavía.
            </p>
            {sortedDesc.length === 0 && (
              <button
                type="button"
                onClick={loadDemoData}
                className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-[var(--radius-sm)] border border-[var(--active-border)] bg-[var(--active)] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cargar datos de prueba
              </button>
            )}
          </div>
        ) : (
          <div className="h-56 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="bodyMetricGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.accent} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={chartColors.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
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
                    `${formatNumber(Number(value))} ${activeMeta.unit}`,
                    activeMeta.label,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={chartColors.accent}
                  strokeWidth={2.25}
                  fill="url(#bodyMetricGrad)"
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
        )}
      </div>

      {/* Historial de mediciones (filas limpias en móvil + tabla en escritorio) */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
            Historial de mediciones
          </h3>
          <span className="text-xs text-[var(--text-dim)] tabular-nums">
            {sortedDesc.length} registros
          </span>
        </div>

        {sortedDesc.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-dim)]">
            Añade tu primer registro corporal para comenzar el seguimiento.
          </div>
        ) : (
          <>
            {/* Móvil: filas compactas sin scroll horizontal */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {sortedDesc.map((entry) => (
                <div key={entry.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)] capitalize">
                        {formatDateEs(entry.date, {
                          day: '2-digit',
                          month: 'short',
                          year: '2-digit',
                        })}
                      </p>
                      {entry.notes && (
                        <p className="text-xs text-[var(--text-dim)]">{entry.notes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer"
                        aria-label="Editar medición"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBodyLog(entry.id)}
                        className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer"
                        aria-label="Eliminar medición"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
                    {entry.weightKg !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--active)] text-[var(--accent-text)] font-semibold">
                        {entry.weightKg} kg
                      </span>
                    )}
                    {entry.bodyFatPct !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
                        Grasa {entry.bodyFatPct}%
                      </span>
                    )}
                    {entry.waistCm !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
                        Cintura {entry.waistCm} cm
                      </span>
                    )}
                    {entry.chestCm !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
                        Pecho {entry.chestCm} cm
                      </span>
                    )}
                    {entry.armCm !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
                        Brazo {entry.armCm} cm
                      </span>
                    )}
                    {entry.thighCm !== undefined && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
                        Muslo {entry.thighCm} cm
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Escritorio: tabla limpia */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--text-dim)] bg-[var(--bg)]/50">
                    <th className="py-2.5 px-4 font-semibold">Fecha</th>
                    <th className="py-2.5 px-3 font-semibold">Peso</th>
                    <th className="py-2.5 px-3 font-semibold">% Grasa</th>
                    <th className="py-2.5 px-3 font-semibold">Cintura</th>
                    <th className="py-2.5 px-3 font-semibold">Pecho</th>
                    <th className="py-2.5 px-3 font-semibold">Brazo</th>
                    <th className="py-2.5 px-3 font-semibold">Muslo</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-sm">
                  {sortedDesc.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-[var(--surface-2)]/35 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-[var(--text)] capitalize">
                          {formatDateEs(entry.date, {
                            day: '2-digit',
                            month: 'short',
                            year: '2-digit',
                          })}
                        </p>
                        {entry.notes && (
                          <p className="text-[11px] text-[var(--text-dim)] truncate max-w-[160px]">
                            {entry.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums font-semibold text-[var(--accent-text)]">
                        {entry.weightKg !== undefined ? `${entry.weightKg} kg` : '—'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {entry.bodyFatPct !== undefined ? `${entry.bodyFatPct}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {entry.waistCm !== undefined ? `${entry.waistCm} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {entry.chestCm !== undefined ? `${entry.chestCm} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {entry.armCm !== undefined ? `${entry.armCm} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {entry.thighCm !== undefined ? `${entry.thighCm} cm` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                            title="Editar"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBodyLog(entry.id)}
                            className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Añadir / Editar medición corporal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-[var(--surface)] border border-[var(--border-strong)] rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)] w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[var(--accent-text)]" />
                <h3 className="font-semibold text-base text-[var(--text)]">
                  {editingId ? 'Editar registro corporal' : 'Registrar datos corporales'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Peso (kg)', value: weightKg, set: setWeightKg, placeholder: '75.5' },
                  {
                    label: '% Grasa',
                    value: bodyFatPct,
                    set: setBodyFatPct,
                    placeholder: '15.0',
                  },
                  {
                    label: 'Cintura (cm)',
                    value: waistCm,
                    set: setWaistCm,
                    placeholder: '81.5',
                  },
                  { label: 'Pecho (cm)', value: chestCm, set: setChestCm, placeholder: '102' },
                  { label: 'Brazo (cm)', value: armCm, set: setArmCm, placeholder: '37' },
                  { label: 'Muslo (cm)', value: thighCm, set: setThighCm, placeholder: '58' },
                  {
                    label: 'Hombros (cm)',
                    value: shoulderCm,
                    set: setShoulderCm,
                    placeholder: '118',
                  },
                  { label: 'Cadera (cm)', value: hipCm, set: setHipCm, placeholder: '96' },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      inputMode="decimal"
                      value={field.value}
                      onChange={(e) => field.set(e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] tabular-nums focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Notas (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. En ayunas tras despertar"
                  className="w-full h-10 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--text-dim)] focus:outline-none"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--border)] flex justify-end gap-2 bg-[var(--bg)]/60">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 h-9 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs transition-colors cursor-pointer"
              >
                Guardar medición
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
