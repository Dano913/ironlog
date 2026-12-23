import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Footprints,
  Home,
  Info,
  LayoutGrid,
  List,
  Sparkles,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { DEFAULT_HOME_SCHEDULE, SCHEDULE_PRESETS } from '../data/defaults';
import {
  MUSCLE_HEATMAP_ROWS,
  WEEKLY_ENERGY_PLAN,
  type DayEnergyPlan,
  type MuscleFilter,
} from '../data/planData';

type PlanSubTab = 'energy' | 'muscles';
type MuscleLayoutMode = 'matrix' | 'by_day';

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
  'Toca cualquier celda o músculo para ver ejercicio, series, repeticiones y RIR.';

function formatCompactSteps(steps: number): string {
  if (steps >= 1000) {
    const k = steps / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
  }
  return String(steps);
}

function getShortGymLabel(gym: string | null): string | null {
  if (!gym) return null;
  if (gym.startsWith('Pecho')) return 'Pecho';
  if (gym.startsWith('Espalda')) return 'Espalda';
  if (gym.startsWith('Torso')) return 'Torso';
  if (gym.startsWith('Pierna')) return 'Pierna';
  return gym.split('+')[0].trim();
}

function getShortMorningLabel(d: DayEnergyPlan): string | null {
  if (!d.morning) return null;
  return d.morningType === 'bike' ? 'Bici' : 'KB';
}

interface PlanViewProps {
  controlledSubTab?: PlanSubTab;
}

export const PlanView: React.FC<PlanViewProps> = ({ controlledSubTab }) => {
  const { state, applySchedulePreset } = useGym();
  const [internalSubTab, setInternalSubTab] = useState<PlanSubTab>('energy');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = setInternalSubTab;

  // Estado Energía
  const [expandedEnergyDay, setExpandedEnergyDay] = useState<number | null>(null);
  const [protocolsOpen, setProtocolsOpen] = useState(false);

  // Estado Mapa Muscular
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilter>('all');
  const [muscleLayout, setMuscleLayout] = useState<MuscleLayoutMode>('matrix');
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
        <div className="space-y-3.5">
          {/* Cabecera compacta + 4 KPIs en una sola superficie */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-[var(--text)]">
                    Plan Híbrido · Definición
                  </h2>
                  <span className="text-xs text-[var(--text-dim)] tabular-nums">
                    76 → 70–71 kg
                  </span>
                </div>
              </div>

              {isHybridActive ? (
                <span className="inline-flex items-center gap-1 px-2.5 h-7 rounded-[var(--radius-sm)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] text-[11px] font-semibold shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  Activo
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleActivateHybrid}
                  className="inline-flex items-center justify-center gap-1.5 px-3 h-8 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Activar
                </button>
              )}
            </div>

            {/* 4 KPIs compactos en una tira */}
            <div className="grid grid-cols-4 border-t border-[var(--border)] divide-x divide-[var(--border)] bg-[var(--bg)]/40 text-center">
              <div className="py-2.5 px-1.5">
                <div className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Base
                </div>
                <div className="text-xs sm:text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">
                  1.940
                </div>
              </div>
              <div className="py-2.5 px-1.5">
                <div className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Gasto
                </div>
                <div className="text-xs sm:text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">
                  2.529
                </div>
              </div>
              <div className="py-2.5 px-1.5">
                <div className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Comida
                </div>
                <div className="text-xs sm:text-sm font-bold text-[var(--text)] tabular-nums mt-0.5">
                  2.230
                </div>
              </div>
              <div className="py-2.5 px-1.5">
                <div className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                  Déficit
                </div>
                <div className="text-xs sm:text-sm font-bold text-[var(--accent-text)] tabular-nums mt-0.5">
                  -299
                </div>
              </div>
            </div>
          </div>

          {presetToast && (
            <div className="rounded-[var(--radius)] bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] px-4 py-2.5 text-xs font-medium">
              Plan Híbrido aplicado en Horario y Rutinas sin modificar tu historial.
            </div>
          )}

          {/* Semana completa de un vistazo (0 scroll horizontal en móvil y escritorio) */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-3.5 sm:px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-semibold text-[var(--text)]">
                Semana de un vistazo (L–D)
              </h3>
              <span className="text-[11px] text-[var(--text-dim)]">
                Toca un día para ver detalle
              </span>
            </div>

            {/* Móvil: matriz compacta de 7 filas — toda la semana visible sin scroll horizontal */}
            <div className="md:hidden">
              <div className="grid grid-cols-[28px_1fr_44px_48px] gap-2 px-3 py-1.5 border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                <span>Día</span>
                <span>Actividad</span>
                <span className="text-right">Pasos</span>
                <span className="text-right">Déf.</span>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {WEEKLY_ENERGY_PLAN.map((d) => {
                  const isExpanded = expandedEnergyDay === d.dayIndex;
                  const shortMorning = getShortMorningLabel(d);
                  const shortGym = getShortGymLabel(d.gym);

                  return (
                    <div key={d.dayIndex}>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedEnergyDay((prev) => (prev === d.dayIndex ? null : d.dayIndex))
                        }
                        aria-expanded={isExpanded}
                        className={`w-full grid grid-cols-[28px_1fr_44px_48px] gap-2 items-center px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isExpanded ? 'bg-[var(--surface-2)]/70' : 'hover:bg-[var(--surface-2)]/30'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-xs font-bold text-[var(--text)]">
                          {d.short}
                        </span>

                        <div className="flex items-center gap-1 min-w-0 flex-wrap">
                          {shortMorning && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[10px] font-medium text-[var(--text-muted)]">
                              {d.morningType === 'bike' ? (
                                <Bike className="w-2.5 h-2.5 shrink-0" />
                              ) : (
                                <Home className="w-2.5 h-2.5 shrink-0" />
                              )}
                              {shortMorning}
                            </span>
                          )}
                          {shortGym && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--active)] border border-[var(--active-border)] text-[10px] font-semibold text-[var(--accent-text)]">
                              <Dumbbell className="w-2.5 h-2.5 shrink-0" />
                              {shortGym}
                            </span>
                          )}
                          {d.night && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[10px] font-medium text-[var(--text)]">
                              <Flame className="w-2.5 h-2.5 shrink-0 text-[var(--accent-text)]" />
                              Fútbol
                            </span>
                          )}
                        </div>

                        <span className="text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatCompactSteps(d.stepsTarget)}
                        </span>

                        <span className="text-right text-xs font-bold text-[var(--accent-text)] tabular-nums">
                          {d.deficitKcal}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1.5 bg-[var(--bg)]/60 border-t border-[var(--border)] space-y-1.5 text-xs">
                          <div className="font-semibold text-[var(--text)]">{d.name}</div>
                          <div className="space-y-1 text-[var(--text-muted)]">
                            {d.morning && (
                              <div>
                                <span className="text-[var(--text-dim)]">Mañana:</span> {d.morning}{' '}
                                ({d.morningKcal} kcal)
                              </div>
                            )}
                            {d.gym && (
                              <div>
                                <span className="text-[var(--text-dim)]">Gym 19:00:</span> {d.gym} (
                                {d.gymKcal} kcal)
                              </div>
                            )}
                            {d.night && (
                              <div>
                                <span className="text-[var(--text-dim)]">Noche:</span> {d.night} (
                                {d.nightKcal} kcal)
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-4 pt-1 text-[11px] tabular-nums text-[var(--text-dim)]">
                            <span>Ejercicio: {d.exerciseKcal} kcal</span>
                            <span>Pasos: {d.stepsTarget.toLocaleString('es-ES')}</span>
                            <span>Gasto: {d.totalBurn} kcal</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Escritorio: tabla editorial completa de 7 días */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--text-dim)]">
                    <th className="py-2.5 px-4 font-semibold">Día</th>
                    <th className="py-2.5 px-3 font-semibold">Mañana</th>
                    <th className="py-2.5 px-3 font-semibold">Gimnasio</th>
                    <th className="py-2.5 px-3 font-semibold">Noche</th>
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

          {/* Protocolos de mañana plegables para no recargar la vista */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setProtocolsOpen((v) => !v)}
              aria-expanded={protocolsOpen}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-2)]/40 transition-colors cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-semibold text-[var(--text)]">
                Protocolos de mañana (KB 10 kg · Bici Zona 2)
              </span>
              {protocolsOpen ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-dim)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-dim)]" />
              )}
            </button>

            {protocolsOpen && (
              <div className="p-4 pt-3 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                      <Home className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      Kettlebell 10 kg + Movilidad
                    </span>
                    <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                      J·V·D · 30 min · ~160 kcal
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-muted)] list-disc pl-4">
                    <li>
                      <strong className="text-[var(--text)]">Movilidad (8 min):</strong> 2×35 s Dead
                      Hangs · 2×1 min Goblet Squat pry (10 kg) · 2×8/lado Halos y Helicopters.
                    </li>
                    <li>
                      <strong className="text-[var(--text)]">Técnico (18 min):</strong> EMOM 12 min
                      Clean &amp; Press Bottoms-Up / swings con Turkish Get-Ups + 6 min plancha y
                      estiramientos.
                    </li>
                    <li>
                      <strong className="text-[var(--text)]">Cierre (4 min):</strong> respiración
                      nasal lenta (~6 resp/min).
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                      <Bike className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      Bici Zona 2
                    </span>
                    <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                      M·S · 30 min · ~210 kcal
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-muted)] list-disc pl-4">
                    <li>
                      <strong className="text-[var(--text)]">Intensidad:</strong> ritmo
                      conversacional (RPE 4/10, frases completas sin jadear).
                    </li>
                    <li>
                      <strong className="text-[var(--text)]">Objetivo:</strong> limpiar fatiga de
                      piernas tras el fútbol sala sin impacto de carrera.
                    </li>
                    <li>
                      <strong className="text-[var(--text)]">Domingo:</strong> añadir paseo de
                      ~50–60 min para alcanzar los ~10.500 pasos totales.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: MAPA MUSCULAR ================= */}
      {subTab === 'muscles' && (
        <div className="space-y-3.5">
          {/* Filtros + selector de vista (Matriz L-D | Por día vertical) + detalle */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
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
                    className={`px-2.5 h-7 rounded-[var(--radius-sm)] text-xs font-semibold border transition-colors cursor-pointer ${
                      muscleFilter === key
                        ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                        : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Switcher Matriz L-D vs Vertical Por día */}
              <div className="inline-flex items-center p-0.5 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setMuscleLayout('matrix')}
                  className={`inline-flex items-center gap-1 px-2 h-7 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                    muscleLayout === 'matrix'
                      ? 'bg-[var(--active)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => setMuscleLayout('by_day')}
                  className={`inline-flex items-center gap-1 px-2 h-7 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer ${
                    muscleLayout === 'by_day'
                      ? 'bg-[var(--active)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <List className="w-3 h-3" />
                  Por día
                </button>
              </div>
            </div>

            {/* Leyenda + detalle interactivo */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border)] text-xs">
              <div className="flex items-start gap-2 text-[var(--text-muted)] flex-1 min-w-[200px]">
                <Info className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
                <span className="leading-snug">{cellDetail}</span>
              </div>

              <div className="flex items-center gap-2.5 text-[10px] text-[var(--text-dim)] shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" />
                  Directo
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--active)] border border-dashed border-[var(--active-border)]" />
                  Ind.
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--surface-2)] border border-[var(--border-strong)]" />
                  Soporte
                </span>
                {selectedDay !== null && muscleLayout === 'matrix' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDay(null);
                      setCellDetail(DEFAULT_CELL_HINT);
                    }}
                    className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] font-medium cursor-pointer"
                  >
                    Todos
                  </button>
                )}
              </div>
            </div>
          </div>

          {muscleLayout === 'matrix' ? (
            /* Matriz semanal 100% ajustada al ancho (0 scroll horizontal incluso en 360px) */
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              {/* Cabecera L–D */}
              <div className="grid grid-cols-[minmax(92px,1fr)_repeat(7,26px)_26px] sm:grid-cols-[minmax(180px,1fr)_repeat(7,44px)_44px] gap-1 sm:gap-1.5 items-center px-2.5 sm:px-4 py-2 border-b border-[var(--border)] bg-[var(--bg)]/50">
                <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                  Músculo
                </span>
                {DAY_HEADERS.map((d) => (
                  <button
                    type="button"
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
                    className={`py-1 rounded-[var(--radius-sm)] text-center transition-colors cursor-pointer ${
                      selectedDay === d.idx
                        ? 'bg-[var(--active)] text-[var(--accent-text)]'
                        : 'hover:bg-[var(--surface-2)] text-[var(--text)]'
                    }`}
                  >
                    <div className="text-[11px] sm:text-xs font-bold leading-none">{d.short}</div>
                    <div className="hidden sm:block text-[10px] font-normal text-[var(--text-dim)] mt-0.5">
                      {d.sub}
                    </div>
                  </button>
                ))}
                <span className="text-right text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-dim)]">
                  Ser
                </span>
              </div>

              {/* Filas de músculos */}
              <div className="divide-y divide-[var(--border)]">
                {filteredMuscles.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-[minmax(92px,1fr)_repeat(7,26px)_26px] sm:grid-cols-[minmax(180px,1fr)_repeat(7,44px)_44px] gap-1 sm:gap-1.5 items-center px-2.5 sm:px-4 py-2 hover:bg-[var(--surface-2)]/35 transition-colors"
                  >
                    <div className="min-w-0 pr-1">
                      <div className="font-semibold text-[var(--text)] text-[11px] sm:text-sm leading-tight truncate">
                        {row.muscle}
                      </div>
                      <div className="text-[10px] sm:text-xs text-[var(--text-dim)] leading-tight truncate">
                        {row.head}
                      </div>
                    </div>

                    {([0, 1, 2, 3, 4, 5, 6] as const).map((dayIdx) => {
                      const cell = row.cells[dayIdx];
                      const dimmed = selectedDay !== null && selectedDay !== dayIdx;
                      return (
                        <div
                          key={dayIdx}
                          className={`flex items-center justify-center transition-opacity ${
                            dimmed ? 'opacity-20' : ''
                          }`}
                        >
                          {!cell ? (
                            <span className="text-[var(--border-strong)] text-[10px]">·</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCellDetail(cell.info)}
                              title={cell.info}
                              className={`w-6 h-6 sm:w-9 sm:h-7 rounded-[6px] text-[10px] sm:text-xs font-bold tabular-nums inline-flex items-center justify-center transition-colors cursor-pointer ${
                                cell.type === 'direct'
                                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
                                  : cell.type === 'indirect'
                                  ? 'bg-[var(--active)] text-[var(--accent-text)] border border-dashed border-[var(--active-border)]'
                                  : 'bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)]'
                              }`}
                            >
                              {cell.label === 'ind' ? (
                                <>
                                  <span className="sm:hidden">i</span>
                                  <span className="hidden sm:inline">ind</span>
                                </>
                              ) : (
                                cell.label
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <div className="text-right font-semibold text-[11px] sm:text-xs text-[var(--text)] tabular-nums">
                      {row.total}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Vista vertical por día (L–D): ideal para leer en móvil sin apretar columnas */
            <div className="space-y-2.5">
              {DAY_HEADERS.map((d) => {
                const dayMuscles = filteredMuscles
                  .map((row) => {
                    const cell = row.cells[d.idx];
                    return cell ? { row, cell } : null;
                  })
                  .filter((item): item is NonNullable<typeof item> => item !== null);

                return (
                  <div
                    key={d.idx}
                    className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-xs font-bold text-[var(--text)]">
                          {d.short}
                        </span>
                        <span className="text-sm font-semibold text-[var(--text)]">{d.full}</span>
                        <span className="text-xs text-[var(--text-dim)]">· {d.sub}</span>
                      </div>
                      <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                        {dayMuscles.length} zonas
                      </span>
                    </div>

                    {dayMuscles.length === 0 ? (
                      <p className="text-xs text-[var(--text-dim)] pl-8">
                        Sin estímulo en el filtro seleccionado.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 pl-8">
                        {dayMuscles.map(({ row, cell }) => (
                          <button
                            type="button"
                            key={`${d.idx}-${row.id}`}
                            onClick={() => setCellDetail(cell.info)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] text-xs transition-colors cursor-pointer ${
                              cell.type === 'direct'
                                ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold'
                                : cell.type === 'indirect'
                                ? 'bg-[var(--active)] text-[var(--accent-text)] border border-dashed border-[var(--active-border)] font-medium'
                                : 'bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)] font-medium'
                            }`}
                          >
                            <span>
                              {row.muscle}
                              <span className="opacity-75"> · {row.head.split('(')[0].trim()}</span>
                            </span>
                            <span className="tabular-nums opacity-90">{cell.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
