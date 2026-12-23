import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bike,
  CheckCircle2,
  Dumbbell,
  Flame,
  Footprints,
  Home,
  Info,
  Sparkles,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { DEFAULT_HOME_SCHEDULE, SCHEDULE_PRESETS } from '../data/defaults';
import {
  MUSCLE_HEATMAP_ROWS,
  WEEKLY_ENERGY_PLAN,
  type MuscleFilter,
} from '../data/planData';

type PlanSubTab = 'energy' | 'muscles';

const DAY_HEADERS: {
  idx: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  short: string;
  sub: string;
  full: string;
}[] = [
  { idx: 0, short: 'L', sub: 'Pecho', full: 'Lunes' },
  { idx: 1, short: 'M', sub: 'Espalda', full: 'Martes' },
  { idx: 2, short: 'X', sub: 'Torso', full: 'Miércoles' },
  { idx: 3, short: 'J', sub: 'KB', full: 'Jueves' },
  { idx: 4, short: 'V', sub: 'Pierna', full: 'Viernes' },
  { idx: 5, short: 'S', sub: 'Bici', full: 'Sábado' },
  { idx: 6, short: 'D', sub: 'KB', full: 'Domingo' },
];

const DEFAULT_CELL_HINT =
  'Toca cualquier celda o un día (L–D) para ver ejercicio, series, repeticiones y RIR.';

interface PlanViewProps {
  controlledSubTab?: PlanSubTab;
}

export const PlanView: React.FC<PlanViewProps> = ({ controlledSubTab }) => {
  const { state, applySchedulePreset } = useGym();
  const [internalSubTab, setInternalSubTab] = useState<PlanSubTab>('energy');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = setInternalSubTab;

  // Estado del mapa muscular
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilter>('all');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [cellDetail, setCellDetail] = useState<string>(DEFAULT_CELL_HINT);
  const [presetToast, setPresetToast] = useState(false);

  const hybridPreset = useMemo(
    () => SCHEDULE_PRESETS.find((p) => p.id === 'hybrid_def_4') ?? SCHEDULE_PRESETS[0],
    []
  );

  const isHybridActive = useMemo(() => {
    const s = state.weeklySchedule;
    const h = state.homeSchedule;
    const gymOk =
      s[0] === 'rt_hib_pecho' &&
      s[1] === 'rt_hib_espalda' &&
      s[2] === 'rt_hib_pierna_ant' &&
      s[4] === 'rt_hib_pierna_post';
    const homeOk =
      Boolean(h) &&
      h?.[0] === 'rt_home_futsal' &&
      h?.[1] === 'rt_home_bike' &&
      h?.[3] === 'rt_home_kb' &&
      h?.[6] === 'rt_home_kb';
    return gymOk && homeOk;
  }, [state.weeklySchedule, state.homeSchedule]);

  const handleActivateHybrid = () => {
    applySchedulePreset(hybridPreset.schedule, DEFAULT_HOME_SCHEDULE);
    setPresetToast(true);
    window.setTimeout(() => setPresetToast(false), 3000);
  };

  const filteredMuscles = useMemo(
    () =>
      MUSCLE_HEATMAP_ROWS.filter((r) => muscleFilter === 'all' || r.group === muscleFilter),
    [muscleFilter]
  );

  return (
    <div className="space-y-4 pb-28 md:pb-12">
      {/* Sub-tabs solo si se monta fuera de PlanHubView */}
      {!controlledSubTab && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setSubTab('energy')}
            className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              subTab === 'energy'
                ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)] border-transparent'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Energía</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('muscles')}
            className={`flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-sm)] text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              subTab === 'muscles'
                ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)] border-transparent'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>Músculos</span>
          </button>
        </div>
      )}

      {/* ================= SUB-TAB 1: ENERGÍA ================= */}
      {subTab === 'energy' && (
        <div className="space-y-4">
          {/* Cabecera discreta del plan (1-2 líneas) */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[var(--text)]">
                  Plan Híbrido · Definición
                </h2>
                <span className="text-xs text-[var(--text-dim)] tabular-nums">
                  76 → 70–71 kg (-300 g/sem)
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Déficit medio <strong className="text-[var(--text)]">-299 kcal/día</strong> · Gym
                L·M·X·V · Fútbol Sala L·X 22:00
              </p>
            </div>

            {isHybridActive ? (
              <span className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] text-xs font-semibold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Plan activo
              </span>
            ) : (
              <button
                type="button"
                onClick={handleActivateHybrid}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Activar Plan Híbrido
              </button>
            )}
          </div>

          {presetToast && (
            <div className="rounded-[var(--radius)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] px-4 py-2.5 text-xs font-medium">
              Plan Híbrido aplicado en Horario y Rutinas sin modificar tu historial.
            </div>
          )}

          {/* Tira de 4 KPIs sobrios */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--text-dim)]">Base fija</div>
              <div className="text-lg font-bold text-[var(--text)] tabular-nums mt-0.5">
                1.940 kcal
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">1.720 basal + 220 oficina</div>
            </div>
            <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--text-dim)]">Gasto medio</div>
              <div className="text-lg font-bold text-[var(--text)] tabular-nums mt-0.5">
                2.529 kcal
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">Equilibrado con pasos</div>
            </div>
            <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--text-dim)]">Ingesta objetivo</div>
              <div className="text-lg font-bold text-[var(--text)] tabular-nums mt-0.5">
                2.230 kcal
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">~165 g proteína / día</div>
            </div>
            <div className="rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--border)] p-3.5">
              <div className="text-[11px] font-medium text-[var(--text-dim)]">Déficit medio</div>
              <div className="text-lg font-bold text-[var(--accent-text)] tabular-nums mt-0.5">
                -299 kcal
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">-2.090 kcal/sem</div>
            </div>
          </div>

          {/* Reparto semanal: vista adaptada a móvil + tabla limpia en escritorio */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-1.5">
              <h3 className="text-sm font-semibold text-[var(--text)]">
                Reparto semanal de actividad y pasos
              </h3>
              <span className="text-[11px] text-[var(--text-dim)]">
                Pasos totales del día incluidos
              </span>
            </div>

            {/* Móvil: filas limpias sin scroll horizontal */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {WEEKLY_ENERGY_PLAN.map((d) => (
                <div key={d.dayIndex} className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-xs font-bold text-[var(--text)]">
                        {d.short}
                      </span>
                      <span className="text-sm font-semibold text-[var(--text)]">{d.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Footprints className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                        {d.stepsTarget.toLocaleString('es-ES')}
                      </span>
                      <span className="font-bold text-[var(--accent-text)]">
                        {d.deficitKcal} kcal
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pl-8">
                    {d.morning && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-muted)]">
                        {d.morningType === 'bike' ? (
                          <Bike className="w-3 h-3 shrink-0" />
                        ) : (
                          <Home className="w-3 h-3 shrink-0" />
                        )}
                        {d.morning}
                      </span>
                    )}
                    {d.gym && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-[11px] font-semibold text-[var(--accent-text)]">
                        <Dumbbell className="w-3 h-3 shrink-0" />
                        {d.gym}
                      </span>
                    )}
                    {d.night && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[11px] font-medium text-[var(--text)]">
                        <Flame className="w-3 h-3 shrink-0 text-[var(--accent-text)]" />
                        {d.night}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Escritorio: tabla editorial limpia */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--text-dim)]">
                    <th className="py-2.5 px-4 font-semibold">Día</th>
                    <th className="py-2.5 px-3 font-semibold">Mañana (30 min)</th>
                    <th className="py-2.5 px-3 font-semibold">Gimnasio (19:00)</th>
                    <th className="py-2.5 px-3 font-semibold">Noche (22:00)</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Ejercicio</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Pasos</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Déficit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {WEEKLY_ENERGY_PLAN.map((d) => (
                    <tr
                      key={d.dayIndex}
                      className="hover:bg-[var(--surface-2)]/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[var(--text)] whitespace-nowrap">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-xs font-bold mr-2">
                          {d.short}
                        </span>
                        {d.name}
                      </td>
                      <td className="py-2.5 px-3">
                        {d.morning ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)]">
                            {d.morningType === 'bike' ? (
                              <Bike className="w-3 h-3 shrink-0" />
                            ) : (
                              <Home className="w-3 h-3 shrink-0" />
                            )}
                            {d.morning}
                          </span>
                        ) : (
                          <span className="text-[var(--text-dim)] text-xs">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {d.gym ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-xs font-semibold text-[var(--accent-text)]">
                            <Dumbbell className="w-3 h-3 shrink-0" />
                            {d.gym}
                          </span>
                        ) : (
                          <span className="text-[var(--text-dim)] text-xs">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {d.night ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-xs font-medium text-[var(--text)]">
                            <Flame className="w-3 h-3 shrink-0 text-[var(--accent-text)]" />
                            {d.night}
                          </span>
                        ) : (
                          <span className="text-[var(--text-dim)] text-xs">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[var(--text)] tabular-nums">
                        {d.exerciseKcal} kcal
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Footprints className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                          {d.stepsTarget.toLocaleString('es-ES')}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-[var(--accent-text)] tabular-nums">
                        {d.deficitKcal} kcal
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Protocolos de mañana sobrios */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <Home className="w-4 h-4 text-[var(--accent-text)]" />
                  Kettlebell 10 kg + Movilidad
                </span>
                <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                  J·V·D · 30 min · ~160 kcal
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--text-muted)] list-disc pl-4">
                <li>
                  <strong className="text-[var(--text)]">Movilidad (8 min):</strong> 2×35 s Dead
                  Hangs en barra · 2×1 min Goblet Squat pry (10 kg) · 2×8/lado Halos y Helicopters.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Bloque técnico (18 min):</strong> EMOM 12
                  min alternando 4–5/lado Clean &amp; Press Bottoms-Up (o 10 swings) con 2 Turkish
                  Get-Ups técnicos (o 30 s Suitcase Carry) + 6 min estiramiento y plancha lateral.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Cierre (4 min):</strong> respiración nasal
                  lenta (~6 resp/min).
                </li>
              </ul>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <Bike className="w-4 h-4 text-[var(--accent-text)]" />
                  Bici Zona 2
                </span>
                <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                  M·S · 30 min · ~210 kcal
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--text-muted)] list-disc pl-4">
                <li>
                  <strong className="text-[var(--text)]">Intensidad real:</strong> ritmo
                  conversacional (RPE 4/10, frases completas sin jadear).
                </li>
                <li>
                  <strong className="text-[var(--text)]">Objetivo:</strong> limpiar fatiga de
                  piernas tras el fútbol sala sin impacto de carrera y cuadrar el gasto diario.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Domingo:</strong> además de los 30 min de
                  KB/movilidad, paseo de ~50–60 min para alcanzar ~10.500 pasos totales.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: MAPA MUSCULAR ================= */}
      {subTab === 'muscles' && (
        <div className="space-y-4">
          {/* Filtros + leyenda monocroma rubí + detalle interactivo */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'Todos'],
                    ['torso', 'Torso'],
                    ['brazos', 'Brazos'],
                    ['pierna', 'Pierna'],
                    ['core', 'Core'],
                  ] as [MuscleFilter, string][]
                ).map(([key, label]) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setMuscleFilter(key)}
                    className={`px-3 h-8 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                      muscleFilter === key
                        ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                        : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[var(--accent)]" />
                  Directo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[var(--active)] border border-dashed border-[var(--active-border)]" />
                  Indirecto
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[var(--surface-2)] border border-[var(--border-strong)]" />
                  Soporte
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)] text-xs">
              <div className="flex items-center gap-2 text-[var(--text-muted)]">
                <Info className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <span>{cellDetail}</span>
              </div>
              {selectedDay !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDay(null);
                    setCellDetail(DEFAULT_CELL_HINT);
                  }}
                  className="px-2.5 h-7 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text)] font-medium cursor-pointer"
                >
                  Quitar filtro día
                </button>
              )}
            </div>
          </div>

          {/* Tabla Heatmap con columna de músculo fija en móvil */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs text-[var(--text-dim)]">
                  <th className="py-2.5 px-3.5 min-w-[165px] sm:min-w-[200px] uppercase tracking-wider font-semibold sticky left-0 z-10 bg-[var(--surface)]">
                    Músculo · Cabeza
                  </th>
                  {DAY_HEADERS.map((d) => (
                    <th
                      key={d.idx}
                      onClick={() => {
                        const next = selectedDay === d.idx ? null : d.idx;
                        setSelectedDay(next);
                        setCellDetail(
                          next !== null
                            ? `Filtrando ${d.full} — toca cualquier celda activa para ver el ejercicio exacto.`
                            : DEFAULT_CELL_HINT
                        );
                      }}
                      className={`py-2 px-1.5 text-center cursor-pointer transition-colors ${
                        selectedDay === d.idx
                          ? 'bg-[var(--active)] text-[var(--accent-text)]'
                          : 'hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
                      }`}
                    >
                      <div className="font-bold text-xs sm:text-sm text-[var(--text)]">
                        {d.short}
                      </div>
                      <div className="text-[10px] font-normal text-[var(--text-dim)]">{d.sub}</div>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-right uppercase tracking-wider font-semibold">
                    Ser.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-sm">
                {filteredMuscles.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface-2)]/35 transition-colors">
                    <td className="py-2.5 px-3.5 sticky left-0 z-10 bg-[var(--surface)]">
                      <div className="font-semibold text-[var(--text)] text-xs sm:text-sm leading-tight">
                        {row.muscle}
                      </div>
                      <div className="text-[11px] text-[var(--text-dim)] leading-tight mt-0.5">
                        {row.head}
                      </div>
                    </td>
                    {([0, 1, 2, 3, 4, 5, 6] as const).map((dayIdx) => {
                      const cell = row.cells[dayIdx];
                      const dimmed = selectedDay !== null && selectedDay !== dayIdx;
                      return (
                        <td
                          key={dayIdx}
                          className={`py-2 px-1 text-center transition-opacity ${
                            dimmed ? 'opacity-25' : ''
                          }`}
                        >
                          {!cell ? (
                            <span className="text-[var(--border-strong)] text-xs">·</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCellDetail(cell.info)}
                              className={`w-9 h-8 rounded-[var(--radius-sm)] text-xs font-bold tabular-nums inline-flex items-center justify-center transition-colors cursor-pointer ${
                                cell.type === 'direct'
                                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
                                  : cell.type === 'indirect'
                                  ? 'bg-[var(--active)] text-[var(--accent-text)] border border-dashed border-[var(--active-border)]'
                                  : 'bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)]'
                              }`}
                            >
                              {cell.label}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold text-xs text-[var(--text)] tabular-nums whitespace-nowrap">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
