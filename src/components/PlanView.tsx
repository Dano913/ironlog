import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bike,
  CheckCircle2,
  Dumbbell,
  Flame,
  Footprints,
  Info,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useGym } from '../context/useGym';
import { DEFAULT_HOME_SCHEDULE, SCHEDULE_PRESETS } from '../data/defaults';
import {
  MEAL_RECIPES,
  MUSCLE_HEATMAP_ROWS,
  WEEKLY_ENERGY_PLAN,
  type MealCategory,
  type MuscleColorKey,
  type MuscleFilter,
} from '../data/planData';

type PlanSubTab = 'energy' | 'muscles' | 'nutrition';

const MUSCLE_PALETTE: Record<
  MuscleColorKey,
  { solid: string; soft: string; dot: string; badge: string }
> = {
  pecho: {
    solid: 'bg-rose-500 text-white shadow-sm shadow-rose-500/20',
    soft: 'bg-rose-500/15 text-rose-300 border border-dashed border-rose-500/40',
    dot: 'bg-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  espalda: {
    solid: 'bg-sky-500 text-zinc-950 shadow-sm shadow-sky-500/20',
    soft: 'bg-sky-500/15 text-sky-300 border border-dashed border-sky-500/40',
    dot: 'bg-sky-400',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  hombro: {
    solid: 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20',
    soft: 'bg-amber-500/15 text-amber-300 border border-dashed border-amber-500/40',
    dot: 'bg-amber-400',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  brazos: {
    solid: 'bg-violet-500 text-white shadow-sm shadow-violet-500/20',
    soft: 'bg-violet-500/15 text-violet-300 border border-dashed border-violet-500/40',
    dot: 'bg-violet-400',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  pierna: {
    solid: 'bg-[var(--accent)] text-[var(--on-accent)]',
    soft: 'bg-[var(--active)] text-[var(--accent-text)] border border-dashed border-[var(--active-border)]',
    dot: 'bg-[var(--accent)]',
    badge: 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]',
  },
  core: {
    solid: 'bg-cyan-500 text-zinc-950 shadow-sm shadow-cyan-500/20',
    soft: 'bg-cyan-500/15 text-cyan-300 border border-dashed border-cyan-500/40',
    dot: 'bg-cyan-400',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
};

const MEAL_STYLES: Record<
  MealCategory,
  { badge: string; border: string; tag: string; label: string }
> = {
  desayuno: {
    badge: 'bg-amber-500 text-zinc-950',
    border: 'border-amber-500/30',
    tag: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
    label: '1. Desayuno',
  },
  almuerzo: {
    badge: 'bg-sky-500 text-zinc-950',
    border: 'border-sky-500/30',
    tag: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
    label: '2. Almuerzo',
  },
  comida: {
    badge: 'bg-[var(--accent)] text-[var(--on-accent)]',
    border: 'border-[var(--active-border)]',
    tag: 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]',
    label: '3. Comida',
  },
  merienda: {
    badge: 'bg-violet-500 text-white',
    border: 'border-violet-500/30',
    tag: 'bg-violet-500/15 text-violet-300 border border-violet-500/30',
    label: '4. Merienda / Pre',
  },
  cena: {
    badge: 'bg-rose-500 text-white',
    border: 'border-rose-500/30',
    tag: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
    label: '5. Cena / Post',
  },
};

const DAY_HEADERS: { idx: 0 | 1 | 2 | 3 | 4 | 5 | 6; short: string; sub: string; full: string }[] = [
  { idx: 0, short: 'L', sub: 'Pecho+⚽', full: 'Lunes' },
  { idx: 1, short: 'M', sub: 'Espalda', full: 'Martes' },
  { idx: 2, short: 'X', sub: 'Torso+⚽', full: 'Miércoles' },
  { idx: 3, short: 'J', sub: '🏠 KB', full: 'Jueves' },
  { idx: 4, short: 'V', sub: 'Pierna', full: 'Viernes' },
  { idx: 5, short: 'S', sub: '🚴 Bici', full: 'Sábado' },
  { idx: 6, short: 'D', sub: '🏠 KB', full: 'Domingo' },
];

interface PlanViewProps {
  controlledSubTab?: PlanSubTab;
}

export const PlanView: React.FC<PlanViewProps> = ({ controlledSubTab }) => {
  const { state, applySchedulePreset } = useGym();
  const [internalSubTab, setInternalSubTab] = useState<PlanSubTab>('energy');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = setInternalSubTab;

  // Muscle map state
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilter>('all');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [cellDetail, setCellDetail] = useState<string>(
    'Pulsa cualquier celda de color o un día (L–D) para ver ejercicio, series, reps y RIR.'
  );

  // Nutrition state
  const [withAvocado, setWithAvocado] = useState(false);
  const [futsalMode, setFutsalMode] = useState(false);
  const [recipeCat, setRecipeCat] = useState<'all' | MealCategory>('all');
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

  const mealsData = useMemo(
    () => [
      {
        cat: 'desayuno' as MealCategory,
        time: '08:30–09:00',
        kcal: withAvocado ? 595 : 515,
        p: withAvocado ? 40 : 39,
        g: withAvocado ? 37 : 30,
        c: withAvocado ? 23 : 22,
      },
      {
        cat: 'almuerzo' as MealCategory,
        time: '11:30–12:00',
        kcal: withAvocado ? 120 : 200,
        p: withAvocado ? 10 : 14,
        g: withAvocado ? 1 : 4,
        c: withAvocado ? 18 : 26,
      },
      {
        cat: 'comida' as MealCategory,
        time: '14:00–14:30',
        kcal: 630,
        p: 48,
        g: 10,
        c: 86,
      },
      {
        cat: 'merienda' as MealCategory,
        time: futsalMode ? '16:45 (suave)' : '17:30 (pre-gym)',
        kcal: 265,
        p: 16,
        g: 4,
        c: 42,
      },
      {
        cat: 'cena' as MealCategory,
        time: futsalMode ? '19:45 + 23:15 ⚽' : '20:30 (post-gym)',
        kcal: 620,
        p: 48,
        g: 10,
        c: 84,
      },
    ],
    [withAvocado, futsalMode]
  );

  const macroTotals = useMemo(
    () =>
      mealsData.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.kcal,
          p: acc.p + m.p,
          g: acc.g + m.g,
          c: acc.c + m.c,
        }),
        { kcal: 0, p: 0, g: 0, c: 0 }
      ),
    [mealsData]
  );

  const filteredRecipes = useMemo(
    () => MEAL_RECIPES.filter((r) => recipeCat === 'all' || r.cat === recipeCat),
    [recipeCat]
  );

  return (
    <div className="space-y-5 pb-24 md:pb-10">
      {/* Top Banner */}
      <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
            <Flame className="w-3.5 h-3.5" />
            Plan Maestro Híbrido · Definición (-300 g/sem)
          </div>
          <h2 className="text-xl font-extrabold text-white mt-1">
            76 kg → ~70–71 kg (11–13 % graso)
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Déficit medio <strong className="text-zinc-200">-299 kcal/día</strong> ·{' '}
            <strong className="text-zinc-200">2.230 kcal</strong> comida fija · Gym{' '}
            <strong className="text-zinc-200">L·M·X·V</strong> · Fútbol Sala{' '}
            <strong className="text-zinc-200">L·X 22:00</strong>
          </p>
        </div>

        <button
          onClick={handleActivateHybrid}
          className={`shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            isHybridActive
              ? 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]'
              : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
          }`}
        >
          {isHybridActive ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              Plan Híbrido activo (Gym + Casa)
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Activar Plan Híbrido (Gym + Casa)
            </>
          )}
        </button>
      </div>

      {presetToast && (
        <div className="bg-[var(--active)] border border-[var(--active-border)] text-[var(--accent-text)] rounded-xl px-4 py-2.5 text-xs font-semibold">
          ¡Listo! Se han actualizado tus 4 rutinas de Gimnasio (L·M·X·V · FitGeneration + IRON Masters) y tus 3 rutinas de Casa y Cardio en «Hoy» y «Semana» sin borrar tu historial.
        </div>
      )}

      {/* Sub-tabs (solo si no está controlado por PlanHubView) */}
      {!controlledSubTab && (
        <div className="grid grid-cols-3 gap-2 bg-zinc-900/90 border border-zinc-800 p-1.5 rounded-2xl">
        <button
          onClick={() => setSubTab('energy')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            subTab === 'energy'
              ? 'bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Semana y Gasto</span>
        </button>
        <button
          onClick={() => setSubTab('muscles')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            subTab === 'muscles'
              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Mapa Muscular</span>
        </button>
        <button
          onClick={() => setSubTab('nutrition')}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            subTab === 'nutrition'
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          <Utensils className="w-4 h-4" />
          <span>Alimentación</span>
        </button>
      </div>
      )}

      {/* ================= SUB-TAB 1: SEMANA & GASTO ================= */}
      {subTab === 'energy' && (
        <div className="space-y-4">
          {/* KPI strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5">
              <div className="text-xs text-zinc-400">Base fija (BMR + oficina)</div>
              <div className="text-lg font-extrabold text-white mt-0.5">1.940 kcal</div>
              <div className="text-xs text-zinc-500">1.720 basal + 220 despierto</div>
            </div>
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5">
              <div className="text-xs text-zinc-400">Gasto medio semanal</div>
              <div className="text-lg font-extrabold text-[var(--accent-text)] mt-0.5">2.529 kcal</div>
              <div className="text-xs text-zinc-500">Equilibrado andando menos J·S·D</div>
            </div>
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5">
              <div className="text-xs text-zinc-400">Comida fija (7 días)</div>
              <div className="text-lg font-extrabold text-amber-400 mt-0.5">2.230 kcal</div>
              <div className="text-xs text-zinc-500">5 comidas reales · ~165 g prot</div>
            </div>
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5">
              <div className="text-xs text-zinc-400">Déficit medio exacto</div>
              <div className="text-lg font-extrabold text-rose-400 mt-0.5">-299 kcal</div>
              <div className="text-xs text-zinc-500">-2.090 kcal/sem · ~-300 g/sem</div>
            </div>
          </div>

          {/* 7-day breakdown table */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Reparto semanal de tipos de ejercicio y pasos
              </h3>
              <span className="text-xs text-zinc-400">
                Los pasos incluyen tu movimiento normal del día (casa, escaleras, jardín)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                    <th className="py-3 px-4">Día</th>
                    <th className="py-3 px-3">Mañana (30 min)</th>
                    <th className="py-3 px-3">Gimnasio (19:00)</th>
                    <th className="py-3 px-3">Noche (22:00)</th>
                    <th className="py-3 px-3 text-right">Ejercicio</th>
                    <th className="py-3 px-3 text-right">Pasos día</th>
                    <th className="py-3 px-4 text-right">Déficit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {WEEKLY_ENERGY_PLAN.map((d) => (
                    <tr key={d.dayIndex} className="hover:bg-zinc-800/40 transition">
                      <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-zinc-800 text-xs mr-2">
                          {d.short}
                        </span>
                        {d.name}
                      </td>
                      <td className="py-3 px-3">
                        {d.morning ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              d.morningType === 'bike'
                                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            }`}
                          >
                            {d.morningType === 'bike' ? '🚴' : '🏠'} {d.morning}
                          </span>
                        ) : (
                          <span className="text-zinc-600 text-xs">Libre</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {d.gym ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--active)] text-[var(--accent-text)] border border-[var(--active-border)]">
                            🏋️ {d.gym}
                          </span>
                        ) : (
                          <span className="text-zinc-600 text-xs">Libre</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {d.night ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            ⚽ {d.night}
                          </span>
                        ) : (
                          <span className="text-zinc-600 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-zinc-200 tabular-nums">
                        {d.exerciseKcal} kcal
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            d.stepsTarget >= 8000 ? 'text-amber-300' : 'text-zinc-300'
                          }`}
                        >
                          <Footprints className="w-3.5 h-3.5 opacity-70" />
                          {d.stepsTarget.toLocaleString('es-ES')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[var(--accent-text)] tabular-nums">
                        {d.deficitKcal} kcal
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Morning protocol cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-900/90 border border-cyan-500/30 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  🏠 Kettlebell 10 kg + Movilidad (J · V · D)
                </span>
                <span className="text-xs text-zinc-400">30 min · ~160 kcal</span>
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300 list-disc pl-4">
                <li>
                  <strong className="text-white">Movilidad (8 min):</strong> 2×35 s Dead Hangs en barra · 2×1 min Goblet Squat pry (10 kg) · 2×8/lado Halos y Helicopters.
                </li>
                <li>
                  <strong className="text-white">Bloque técnico sin fatiga (18 min):</strong> EMOM 12 min alternando 4–5/lado Clean &amp; Press Bottoms-Up (o 10 swings ligeros) con 2 Turkish Get-Ups técnicos (o 30 s Suitcase Carry) + 6 min Pump Stretches y plancha lateral.
                </li>
                <li>
                  <strong className="text-white">Cierre (4 min):</strong> respiración nasal lenta (~6 resp/min).
                </li>
              </ul>
            </div>

            <div className="bg-zinc-900/90 border border-sky-500/30 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  <Bike className="w-3.5 h-3.5" />
                  Bici Zona 2 (Martes y Sábado)
                </span>
                <span className="text-xs text-zinc-400">30 min · ~210 kcal</span>
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300 list-disc pl-4">
                <li>
                  <strong className="text-white">Intensidad real:</strong> ritmo conversacional (RPE 4/10, puedes hablar frases completas sin jadear).
                </li>
                <li>
                  <strong className="text-white">Objetivo:</strong> limpiar fatiga de piernas tras el fútbol sala sin añadir impacto de carrera, mejorar base mitocondrial y cuadrar el gasto diario.
                </li>
                <li>
                  <strong className="text-white">Domingo:</strong> además de los 30 min de KB/movilidad, paseo de ~50–60 min para alcanzar los ~10.500 pasos totales.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: MAPA MUSCULAR ================= */}
      {subTab === 'muscles' && (
        <div className="space-y-4">
          {/* Filters & legend */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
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
                    key={key}
                    onClick={() => setMuscleFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      muscleFilter === key
                        ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-medium">
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.pecho.badge}`}>Pecho</span>
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.espalda.badge}`}>Espalda</span>
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.hombro.badge}`}>Hombro</span>
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.brazos.badge}`}>Brazos</span>
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.pierna.badge}`}>Pierna</span>
                <span className={`px-2 py-0.5 rounded-md border ${MUSCLE_PALETTE.core.badge}`}>Core</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <Info className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{cellDetail}</span>
              </div>
              {selectedDay !== null && (
                <button
                  onClick={() => {
                    setSelectedDay(null);
                    setCellDetail(
                      'Pulsa cualquier celda de color o un día (L–D) para ver ejercicio, series, reps y RIR.'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                >
                  Quitar filtro día
                </button>
              )}
            </div>
          </div>

          {/* Heatmap Table */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-xs text-zinc-400">
                  <th className="py-3 px-4 min-w-[200px] uppercase tracking-wider">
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
                            ? `Filtrando ${d.full} — pulsa cualquier celda activa para ver el ejercicio exacto.`
                            : 'Pulsa cualquier celda de color o un día (L–D) para ver ejercicio, series, reps y RIR.'
                        );
                      }}
                      className={`py-2.5 px-1.5 text-center cursor-pointer transition ${
                        selectedDay === d.idx
                          ? 'bg-zinc-800 text-white'
                          : 'hover:bg-zinc-800/50 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-extrabold text-sm text-white">{d.short}</div>
                      <div className="text-[11px] font-normal text-zinc-400">{d.sub}</div>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right uppercase tracking-wider">Ser.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-sm">
                {filteredMuscles.map((row) => {
                  const pal = MUSCLE_PALETTE[row.color];
                  return (
                    <tr key={row.id} className="hover:bg-zinc-800/35 transition">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${pal.dot}`} />
                          <div>
                            <div className="font-bold text-white text-xs sm:text-sm leading-tight">
                              {row.muscle}
                            </div>
                            <div className="text-xs text-zinc-400 leading-tight mt-0.5">
                              {row.head}
                            </div>
                          </div>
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
                              <span className="text-zinc-700 text-xs">·</span>
                            ) : (
                              <button
                                onClick={() => setCellDetail(cell.info)}
                                className={`w-9 h-8 rounded-lg text-xs font-extrabold inline-flex items-center justify-center transition hover:scale-105 cursor-pointer ${
                                  cell.type === 'direct'
                                    ? pal.solid
                                    : cell.type === 'indirect'
                                    ? pal.soft
                                    : 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                                }`}
                              >
                                {cell.label}
                              </button>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-right font-bold text-xs text-zinc-200 whitespace-nowrap">
                        {row.total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: ALIMENTACIÓN ================= */}
      {subTab === 'nutrition' && (
        <div className="space-y-4">
          {/* Toggles + Totals */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">
                  1. Tabla de Macros y Horario (5 Comidas)
                </h3>
                <p className="text-xs text-zinc-400">
                  Separada del recetario · Pulsa una comida para filtrar sus recetas abajo
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setWithAvocado((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    withAvocado
                      ? 'bg-[var(--active)] text-[var(--accent-text)] border-[var(--active-border)]'
                      : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                  }`}
                >
                  🥑 Aguacate desayuno: {withAvocado ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => setFutsalMode((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    futsalMode
                      ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
                      : 'bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                  }`}
                >
                  ⚽ Modo Fútbol Sala (L/X): {futsalMode ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Totals cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl p-3 bg-zinc-950/70 border border-zinc-800">
                <div className="text-xs text-zinc-400">Calorías día</div>
                <div className="text-lg font-extrabold text-white mt-0.5">
                  {macroTotals.kcal.toLocaleString('es-ES')} kcal
                </div>
              </div>
              <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/25">
                <div className="text-xs text-rose-300 font-semibold">Proteína</div>
                <div className="text-lg font-extrabold text-rose-400 mt-0.5">{macroTotals.p} g</div>
              </div>
              <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/25">
                <div className="text-xs text-amber-300 font-semibold">Grasas</div>
                <div className="text-lg font-extrabold text-amber-400 mt-0.5">{macroTotals.g} g</div>
              </div>
              <div className="rounded-xl p-3 bg-sky-500/10 border border-sky-500/25">
                <div className="text-xs text-sky-300 font-semibold">Carbohidratos</div>
                <div className="text-lg font-extrabold text-sky-400 mt-0.5">{macroTotals.c} g</div>
              </div>
            </div>

            {/* Macros table */}
            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase tracking-wider text-zinc-400">
                    <th className="py-2.5 px-3">Comida</th>
                    <th className="py-2.5 px-3">Hora</th>
                    <th className="py-2.5 px-3 text-right">Kcal</th>
                    <th className="py-2.5 px-3 text-right text-rose-400">Prot</th>
                    <th className="py-2.5 px-3 text-right text-amber-400">Grasas</th>
                    <th className="py-2.5 px-3 text-right text-sky-400">Carbos</th>
                    <th className="py-2.5 px-3 w-36">Reparto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {mealsData.map((m) => {
                    const st = MEAL_STYLES[m.cat];
                    const totalG = m.p + m.g + m.c;
                    const pPct = Math.round((m.p / totalG) * 100);
                    const gPct = Math.round((m.g / totalG) * 100);
                    const cPct = Math.max(0, 100 - pPct - gPct);
                    return (
                      <tr
                        key={m.cat}
                        onClick={() => setRecipeCat((prev) => (prev === m.cat ? 'all' : m.cat))}
                        className="hover:bg-zinc-800/50 cursor-pointer transition"
                      >
                        <td className="py-2.5 px-3">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${st.badge}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-zinc-300 whitespace-nowrap">{m.time}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-white tabular-nums">{m.kcal}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-rose-400 tabular-nums">{m.p} g</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-amber-400 tabular-nums">{m.g} g</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-sky-400 tabular-nums">{m.c} g</td>
                        <td className="py-2.5 px-3">
                          <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-zinc-800">
                            <div style={{ width: `${pPct}%` }} className="bg-rose-500" />
                            <div style={{ width: `${gPct}%` }} className="bg-amber-500" />
                            <div style={{ width: `${cPct}%` }} className="bg-sky-500" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 2: RECIPES */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  2. Recetario Real (Pesado en crudo)
                </h3>
                <p className="text-xs text-zinc-400">
                  Usa 1 cdta. de AOVE (5 g) por plato + verdura libre
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setRecipeCat('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    recipeCat === 'all'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  Todas
                </button>
                {(Object.keys(MEAL_STYLES) as MealCategory[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setRecipeCat(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      MEAL_STYLES[cat].tag
                    } ${recipeCat === cat ? 'ring-2 ring-white/70' : 'opacity-80 hover:opacity-100'}`}
                  >
                    {MEAL_STYLES[cat].label.replace(/^\d\.\s*/, '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredRecipes.map((r) => {
                const st = MEAL_STYLES[r.cat];
                return (
                  <div
                    key={r.id}
                    className={`rounded-xl p-4 bg-zinc-950/70 border ${st.border} space-y-2`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${st.tag}`}>
                        {st.label}
                      </span>
                      <span className="text-xs text-zinc-500">⏱ {r.time}</span>
                    </div>
                    <h4 className="font-bold text-sm text-white">{r.title}</h4>
                    <ul className="space-y-1 text-xs text-zinc-300 list-disc pl-4">
                      {r.items.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            {/* Extras & tracking strip */}
            <div className="rounded-xl p-3.5 bg-zinc-950/80 border border-zinc-800 text-xs text-zinc-300 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <strong className="text-amber-300 block mb-0.5">🍫 Extras sin pasarte</strong>
                Días sin aguacate: 15 g chocolate negro 85 % o 15 g frutos secos (-20 g arroz/pasta).
              </div>
              <div>
                <strong className="text-sky-300 block mb-0.5">🐟 Micros y suplementos</strong>
                Pescado azul 2×/sem · 2,5-3 L agua · Creatina 5 g/día · Cafeína tope 12:30.
              </div>
              <div>
                <strong className="text-[var(--accent-text)] block mb-0.5">⚖️ Pesaje y control</strong>
                Recién levantado en ayunas (3-4 días/sem) · Media cada 14 días (-0,6 kg).
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
