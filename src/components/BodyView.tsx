import React, { useMemo, useState } from 'react';
import {
  Edit2,
  Plus,
  Ruler,
  Scale,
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
import type { BodyMeasurement, BodyMetricKey } from '../types/gym';
import { formatDateEs, formatNumber, formatShortDate, toISODate } from '../utils/calculations';

interface MetricMeta {
  key: BodyMetricKey;
  label: string;
  unit: string;
  color: string;
}

const METRICS: MetricMeta[] = [
  { key: 'weightKg', label: 'Peso Corporal', unit: 'kg', color: '#e11d48' },
  { key: 'bodyFatPct', label: '% Grasa', unit: '%', color: '#fbbf24' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm', color: '#38bdf8' },
  { key: 'chestCm', label: 'Pecho', unit: 'cm', color: '#a78bfa' },
  { key: 'armCm', label: 'Brazo', unit: 'cm', color: '#fb7185' },
  { key: 'thighCm', label: 'Muslo', unit: 'cm', color: '#fb923c' },
  { key: 'shoulderCm', label: 'Hombros', unit: 'cm', color: '#2dd4bf' },
  { key: 'hipCm', label: 'Cadera', unit: 'cm', color: '#818cf8' },
];

export const BodyView: React.FC = () => {
  const { state, saveBodyLog, deleteBodyLog } = useGym();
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
    const prev = valid.length >= 2 ? valid[valid.length - 2] : null;
    const first = valid[0];
    const latestVal = latest[key] as number;
    const deltaPrev = prev ? Math.round((latestVal - (prev[key] as number)) * 10) / 10 : null;
    const deltaTotal =
      valid.length >= 2 ? Math.round((latestVal - (first[key] as number)) * 10) / 10 : null;
    return { latestVal, latestDate: latest.date, deltaPrev, deltaTotal };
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
    <div className="space-y-6 pb-24 md:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-[var(--accent-text)]" />
            Datos Corporales y Medidas
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Registra tu peso, % de grasa y perímetros corporales para ver tu recomposición
          </p>
        </div>
        <button
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-sm transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nuevo registro
        </button>
      </div>

      {/* Snapshot Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {METRICS.slice(0, 6).map((m) => {
          const stats = getMetricStats(m.key);
          const isSelected = selectedMetric === m.key;
          return (
            <button
              key={m.key}
              onClick={() => setSelectedMetric(m.key)}
              className={`text-left rounded-2xl border p-4 transition ${
                isSelected
                  ? 'bg-zinc-900 border-[var(--active-border)]'
                  : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{m.label}</span>
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
              </div>
              <p className="text-2xl font-bold text-white tabular-nums mt-2">
                {stats ? (
                  <>
                    {formatNumber(stats.latestVal)}{' '}
                    <span className="text-xs font-normal text-zinc-400">{m.unit}</span>
                  </>
                ) : (
                  <span className="text-zinc-600">—</span>
                )}
              </p>
              <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                {stats && stats.deltaTotal !== null ? (
                  <span
                    className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                      stats.deltaTotal === 0
                        ? 'text-zinc-400'
                        : stats.deltaTotal > 0
                        ? 'text-[var(--accent-text)]'
                        : 'text-sky-400'
                    }`}
                  >
                    {stats.deltaTotal > 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : stats.deltaTotal < 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : null}
                    {stats.deltaTotal > 0 ? `+${stats.deltaTotal}` : stats.deltaTotal} {m.unit}{' '}
                    <span className="text-zinc-500 font-normal">total</span>
                  </span>
                ) : (
                  <span className="text-zinc-500">Sin historial</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Trend Chart */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[var(--accent-text)]" />
              Evolución: {activeMeta.label} ({activeMeta.unit})
            </h3>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {METRICS.map((m) => (
              <button
                key={m.key}
                onClick={() => setSelectedMetric(m.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  selectedMetric === m.key
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="py-12 text-center text-zinc-500 text-sm">
            No hay registros de <strong className="text-zinc-300">{activeMeta.label}</strong> aún.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="bodyMetricGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeMeta.color} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={activeMeta.color} stopOpacity={0} />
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
                  formatter={(value) => [
                    `${formatNumber(Number(value))} ${activeMeta.unit}`,
                    activeMeta.label,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={activeMeta.color}
                  strokeWidth={2.5}
                  fill="url(#bodyMetricGrad)"
                  dot={{ r: 4, fill: activeMeta.color, strokeWidth: 2, stroke: '#09090b' }}
                  activeDot={{ r: 6, fill: activeMeta.color }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* History Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Historial de Mediciones</h3>
          <span className="text-xs text-zinc-500">{sortedDesc.length} registros</span>
        </div>

        {sortedDesc.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            Añade tu primer registro corporal para comenzar el seguimiento.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-wider text-zinc-500 bg-zinc-950/40">
                  <th className="py-3 px-4 font-semibold">Fecha</th>
                  <th className="py-3 px-3 font-semibold">Peso</th>
                  <th className="py-3 px-3 font-semibold">% Grasa</th>
                  <th className="py-3 px-3 font-semibold">Cintura</th>
                  <th className="py-3 px-3 font-semibold">Pecho</th>
                  <th className="py-3 px-3 font-semibold">Brazo</th>
                  <th className="py-3 px-3 font-semibold">Muslo</th>
                  <th className="py-3 px-4 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {sortedDesc.map((entry) => (
                  <tr key={entry.id} className="hover:bg-zinc-800/30 transition">
                    <td className="py-3 px-4">
                      <p className="font-medium text-zinc-100 capitalize">
                        {formatDateEs(entry.date, { day: '2-digit', month: 'short', year: '2-digit' })}
                      </p>
                      {entry.notes && (
                        <p className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                          {entry.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-semibold text-[var(--accent-text)]">
                      {entry.weightKg !== undefined ? `${entry.weightKg} kg` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-300">
                      {entry.bodyFatPct !== undefined ? `${entry.bodyFatPct}%` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-300">
                      {entry.waistCm !== undefined ? `${entry.waistCm} cm` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-300">
                      {entry.chestCm !== undefined ? `${entry.chestCm} cm` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-300">
                      {entry.armCm !== undefined ? `${entry.armCm} cm` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-300">
                      {entry.thighCm !== undefined ? `${entry.thighCm} cm` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(entry)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteBodyLog(entry.id)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/15 transition"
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
        )}
      </div>

      {/* Add/Edit Body Measurement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-zinc-900 border border-zinc-800 rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-[var(--accent-text)]" />
                <h3 className="font-bold text-base text-white">
                  {editingId ? 'Editar registro corporal' : 'Registrar datos corporales'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Fecha</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    max="300"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="Ej. 77.5"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">% Grasa corporal</label>
                  <input
                    type="number"
                    step="0.1"
                    min="3"
                    max="60"
                    value={bodyFatPct}
                    onChange={(e) => setBodyFatPct(e.target.value)}
                    placeholder="Ej. 15.2"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                  Perímetros corporales (cm · opcional)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    ['Cintura', waistCm, setWaistCm, '81.5'],
                    ['Pecho', chestCm, setChestCm, '102.0'],
                    ['Brazo', armCm, setArmCm, '37.0'],
                    ['Muslo', thighCm, setThighCm, '58.0'],
                    ['Hombros', shoulderCm, setShoulderCm, '119.5'],
                    ['Cadera', hipCm, setHipCm, '96.0'],
                  ].map(([lbl, val, setter, ph]) => (
                    <div key={lbl as string}>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        {lbl as string}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={val as string}
                        onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                        placeholder={ph as string}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-sm text-white tabular-nums focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Notas (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. En ayunas al despertar"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-zinc-800 flex justify-end gap-2 bg-zinc-950/60">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-sm text-zinc-400 hover:text-white transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-bold text-sm transition cursor-pointer"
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
