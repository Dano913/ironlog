import type {
  BodyMeasurement,
  Exercise,
  GymAppState,
  RoutineColor,
  RoutineTemplate,
  WeeklySchedule,
  WorkoutSession,
} from '../types/gym';
import { addDaysISO, toISODate } from '../utils/calculations';

export const ROUTINE_COLOR_STYLES: Record<
  RoutineColor,
  { badge: string; dot: string; border: string; bgSoft: string; text: string }
> = {
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
    border: 'border-emerald-500/30',
    bgSoft: 'bg-emerald-500/10',
    text: 'text-emerald-400',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
    border: 'border-sky-500/30',
    bgSoft: 'bg-sky-500/10',
    text: 'text-sky-400',
  },
  amber: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
    border: 'border-amber-500/30',
    bgSoft: 'bg-amber-500/10',
    text: 'text-amber-400',
  },
  rose: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
    border: 'border-rose-500/30',
    bgSoft: 'bg-rose-500/10',
    text: 'text-rose-400',
  },
  violet: {
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    dot: 'bg-violet-400',
    border: 'border-violet-500/30',
    bgSoft: 'bg-violet-500/10',
    text: 'text-violet-400',
  },
  orange: {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dot: 'bg-orange-400',
    border: 'border-orange-500/30',
    bgSoft: 'bg-orange-500/10',
    text: 'text-orange-400',
  },
};

export const DEFAULT_EXERCISES: Exercise[] = [
  // Pecho
  { id: 'ex_bench_barbell', name: 'Press Banca con Barra', muscleGroup: 'Pecho', equipment: 'Barra' },
  { id: 'ex_incline_machine', name: 'Press Inclinado en Máquina', muscleGroup: 'Pecho', equipment: 'Máquina' },
  { id: 'ex_incline_db', name: 'Press Inclinado con Mancuernas', muscleGroup: 'Pecho', equipment: 'Mancuernas' },
  { id: 'ex_peck_deck', name: 'Peck Deck (Aperturas en Máquina)', muscleGroup: 'Pecho', equipment: 'Máquina' },
  { id: 'ex_chest_fly_cable', name: 'Cruces en Polea Sentado en Banco', muscleGroup: 'Pecho', equipment: 'Polea' },
  { id: 'ex_dips', name: 'Fondos en Paralelas', muscleGroup: 'Pecho', equipment: 'Peso corporal' },
  { id: 'ex_chest_press_machine', name: 'Press en Multipower (15°)', muscleGroup: 'Pecho', equipment: 'Multipower' },
  // Espalda
  { id: 'ex_pullups', name: 'Dominadas', muscleGroup: 'Espalda', equipment: 'Peso corporal' },
  { id: 'ex_tbar_row', name: 'Remo en T Pecho Apoyado (Agarre Abierto)', muscleGroup: 'Espalda', equipment: 'Máquina' },
  { id: 'ex_lat_pulldown_uni', name: 'Jalón Unilateral en Polea (Neutro)', muscleGroup: 'Espalda', equipment: 'Polea' },
  { id: 'ex_cable_row_uni', name: 'Remo Unilateral Apoyado en Polea', muscleGroup: 'Espalda', equipment: 'Polea' },
  { id: 'ex_pullover_cable', name: 'Pullover Unilateral en Polea', muscleGroup: 'Espalda', equipment: 'Polea' },
  { id: 'ex_lat_pulldown', name: 'Jalón al Pecho', muscleGroup: 'Espalda', equipment: 'Polea' },
  { id: 'ex_barbell_row', name: 'Remo con Barra', muscleGroup: 'Espalda', equipment: 'Barra' },
  { id: 'ex_seated_row', name: 'Remo Gironda en Polea', muscleGroup: 'Espalda', equipment: 'Polea' },
  { id: 'ex_db_row', name: 'Remo con Mancuerna a una Mano', muscleGroup: 'Espalda', equipment: 'Mancuernas' },
  { id: 'ex_deadlift', name: 'Peso Muerto Convencional', muscleGroup: 'Espalda', equipment: 'Barra' },
  // Piernas, Glúteos & Gemelos
  { id: 'ex_hack_squat', name: 'Sentadilla Jaca (Hack Squat)', muscleGroup: 'Piernas', equipment: 'Máquina' },
  { id: 'ex_squat', name: 'Sentadilla Libre con Barra', muscleGroup: 'Piernas', equipment: 'Barra' },
  { id: 'ex_leg_press', name: 'Prensa de Piernas', muscleGroup: 'Piernas', equipment: 'Máquina' },
  { id: 'ex_rdl', name: 'Peso Muerto Rumano (RDL)', muscleGroup: 'Piernas', equipment: 'Barra' },
  { id: 'ex_leg_ext', name: 'Extensión de Cuádriceps (Leg Extension)', muscleGroup: 'Piernas', equipment: 'Máquina' },
  { id: 'ex_leg_curl', name: 'Curl Femoral Sentado (Leg Curl)', muscleGroup: 'Piernas', equipment: 'Máquina' },
  { id: 'ex_hip_abductor', name: 'Abductor de Cadera en Máquina', muscleGroup: 'Glúteos', equipment: 'Máquina' },
  { id: 'ex_hip_adductor', name: 'Aductor de Cadera en Máquina', muscleGroup: 'Piernas', equipment: 'Máquina' },
  { id: 'ex_bulgarian', name: 'Sentadilla Búlgara', muscleGroup: 'Piernas', equipment: 'Mancuernas' },
  { id: 'ex_hip_thrust', name: 'Hip Thrust con Barra', muscleGroup: 'Glúteos', equipment: 'Barra' },
  { id: 'ex_calf_raise', name: 'Elevación de Gemelos', muscleGroup: 'Gemelos', equipment: 'Máquina' },
  // Hombros
  { id: 'ex_ohp', name: 'Press Militar con Barra', muscleGroup: 'Hombros', equipment: 'Barra' },
  { id: 'ex_shoulder_press_machine', name: 'Press Vertical Máquina Convergente (60-75°)', muscleGroup: 'Hombros', equipment: 'Máquina' },
  { id: 'ex_db_shoulder_press', name: 'Press Hombros con Mancuernas', muscleGroup: 'Hombros', equipment: 'Mancuernas' },
  { id: 'ex_lateral_cable', name: 'Elevaciones Laterales en Polea (Muslo)', muscleGroup: 'Hombros', equipment: 'Polea' },
  { id: 'ex_lateral_raise', name: 'Elevaciones Laterales', muscleGroup: 'Hombros', equipment: 'Mancuernas' },
  { id: 'ex_front_raise', name: 'Elevaciones Frontales', muscleGroup: 'Hombros', equipment: 'Mancuernas' },
  { id: 'ex_rear_delt_cable', name: 'Pájaros Unilaterales en Polea', muscleGroup: 'Hombros', equipment: 'Polea' },
  { id: 'ex_rear_delt_prone', name: 'Pájaro Tumbado Prono en Banco (90°)', muscleGroup: 'Hombros', equipment: 'Mancuernas' },
  { id: 'ex_reverse_peck_deck', name: 'Peck Deck Inverso (Deltoides Posterior)', muscleGroup: 'Hombros', equipment: 'Máquina' },
  { id: 'ex_shrugs', name: 'Encogimientos de Trapecio', muscleGroup: 'Hombros', equipment: 'Mancuernas' },
  { id: 'ex_face_pull', name: 'Face Pull en Polea', muscleGroup: 'Hombros', equipment: 'Polea' },
  // Bíceps
  { id: 'ex_bayesian_curl', name: 'Curl Bíceps Bayesian en Polea', muscleGroup: 'Bíceps', equipment: 'Polea' },
  { id: 'ex_barbell_curl', name: 'Curl Bíceps Barra Z', muscleGroup: 'Bíceps', equipment: 'Barra Z' },
  { id: 'ex_hammer_curl', name: 'Curl Martillo', muscleGroup: 'Bíceps', equipment: 'Mancuernas' },
  { id: 'ex_incline_curl', name: 'Curl Inclinado con Mancuernas', muscleGroup: 'Bíceps', equipment: 'Mancuernas' },
  { id: 'ex_preacher_curl', name: 'Curl Predicador / Banco Scott', muscleGroup: 'Bíceps', equipment: 'Máquina' },
  // Tríceps
  { id: 'ex_katana_tricep', name: 'Extensión Tríceps Katana Unilateral', muscleGroup: 'Tríceps', equipment: 'Polea' },
  { id: 'ex_tricep_pushdown', name: 'Extensión Tríceps en Polea con Barra', muscleGroup: 'Tríceps', equipment: 'Polea' },
  { id: 'ex_overhead_tricep', name: 'Extensión Tríceps Sobre Cabeza', muscleGroup: 'Tríceps', equipment: 'Polea' },
  { id: 'ex_skullcrusher', name: 'Press Francés', muscleGroup: 'Tríceps', equipment: 'Barra Z' },
  // Core
  { id: 'ex_cable_crunch', name: 'Crunch Abdominal en Polea', muscleGroup: 'Core', equipment: 'Polea' },
  { id: 'ex_hanging_leg_raise', name: 'Elevación de Piernas Colgado', muscleGroup: 'Core', equipment: 'Peso corporal' },
  { id: 'ex_plank', name: 'Plancha Abdominal (seg)', muscleGroup: 'Core', equipment: 'Peso corporal' },
  // Casa (Kettlebells 10 kg, Movilidad) & Cardio
  { id: 'ex_dead_hang', name: 'Dead Hangs en Barra (seg)', muscleGroup: 'Espalda', equipment: 'Barra dominadas' },
  { id: 'ex_goblet_pry', name: 'Sentadilla Profunda Asistida (Goblet Pry)', muscleGroup: 'Piernas', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_halos', name: 'KB Halos (por lado)', muscleGroup: 'Hombros', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_helicopters', name: 'KB Helicopters / Rotación Torácica', muscleGroup: 'Core', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_bottoms_up', name: 'KB Clean & Press Bottoms-Up (por lado)', muscleGroup: 'Hombros', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_swings', name: 'KB Swings Ligeros a 1 Mano', muscleGroup: 'Full Body', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_tgu', name: 'Turkish Get-Up Técnico (por lado)', muscleGroup: 'Full Body', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_kb_suitcase', name: 'Suitcase Carry (seg/lado)', muscleGroup: 'Core', equipment: 'Kettlebell 10 kg' },
  { id: 'ex_side_plank', name: 'Plancha Lateral (seg/lado)', muscleGroup: 'Core', equipment: 'Peso corporal' },
  { id: 'ex_bike_z2', name: 'Bici Zona 2 Conversacional (min)', muscleGroup: 'Cardio', equipment: 'Bicicleta' },
  { id: 'ex_futsal_match', name: 'Partido Fútbol Sala (min)', muscleGroup: 'Cardio', equipment: 'Pista' },
];

export const DEFAULT_ROUTINES: RoutineTemplate[] = [
  // Plan Maestro Híbrido Definición — Opción A (L·M·X·V, FitGeneration + IRON Masters)
  {
    id: 'rt_hib_pecho',
    name: 'Híbrido · Pecho, Tríceps y Lateral',
    description: 'Lunes 19:00 · ~90 min · 7 ej. / 19 series · Piernas frescas para fútbol sala 22:00',
    color: 'rose',
    exercises: [
      { id: 're_hp1', exerciseId: 'ex_incline_machine', targetSets: 3, targetReps: '6-10', defaultRestSec: 180, notes: 'RIR 1-2 · Foco clavicular real, ROM completo y controlado' },
      { id: 're_hp2', exerciseId: 'ex_chest_press_machine', targetSets: 3, targetReps: '6-10', defaultRestSec: 180, notes: 'RIR 1-2 · Multipower a 15° (compensa arco natural, pecho medio), codos ~80-85°' },
      { id: 're_hp3', exerciseId: 'ex_chest_fly_cable', targetSets: 3, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · Cables alineados en el plano muñeca-codo-hombro' },
      { id: 're_hp4', exerciseId: 'ex_dips', targetSets: 2, targetReps: '8-12', defaultRestSec: 120, notes: 'RIR 1 · En máquina/asistidos, tronco vertical, foco pectoral inferior' },
      { id: 're_hp5', exerciseId: 'ex_lateral_cable', targetSets: 3, targetReps: '10-15', defaultRestSec: 120, notes: 'RIR 0-1 · Altura muslo, hasta 90°, ligera rotación externa' },
      { id: 're_hp6', exerciseId: 'ex_overhead_tricep', targetSets: 3, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · Cuerda bilateral de espaldas (>90-150°), máxima cabeza larga' },
      { id: 're_hp7', exerciseId: 'ex_tricep_pushdown', targetSets: 2, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · Barra, retroversión pélvica, codos adelantados, ROM completo' },
    ],
  },
  {
    id: 'rt_hib_espalda',
    name: 'Híbrido · Espalda, Bíceps y Posterior',
    description: 'Martes 19:00 · ~90 min · 7 ej. / 19 series · Espalda alta, dorsal, pájaro prono 90° y bíceps',
    color: 'sky',
    exercises: [
      { id: 're_he1', exerciseId: 'ex_tbar_row', targetSets: 3, targetReps: '6-10', defaultRestSec: 180, notes: 'RIR 1-2 · Agarre abierto prono, codos fuera, straps' },
      { id: 're_he2', exerciseId: 'ex_lat_pulldown', targetSets: 3, targetReps: '8-12', defaultRestSec: 180, notes: 'RIR 1-2 · Tronco vertical estricto (sin tumbarte atrás), estiramiento completo arriba' },
      { id: 're_he3', exerciseId: 'ex_seated_row', targetSets: 3, targetReps: '8-12', defaultRestSec: 120, notes: 'RIR 1-2 · Agarre estrecho, lordosis, codos atrás con rotación interna sin sacar pecho' },
      { id: 're_he4', exerciseId: 'ex_pullover_cable', targetSets: 2, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 1 · Cuerda bilateral, codos semiflexionados, sin robar con tríceps' },
      { id: 're_he5', exerciseId: 'ex_rear_delt_prone', targetSets: 3, targetReps: '12-15', defaultRestSec: 120, notes: 'RIR 0-1 · Tumbado prono en banco, 90° exactos SIN rotación externa' },
      { id: 're_he6', exerciseId: 'ex_preacher_curl', targetSets: 3, targetReps: '8-12', defaultRestSec: 120, notes: 'RIR 0-1 · Banco Scott 60-70° en polea baja (elimina zona muerta >90°)' },
      { id: 're_he7', exerciseId: 'ex_barbell_curl', targetSets: 2, targetReps: '8-12', defaultRestSec: 120, notes: 'RIR 0-1 · Barra Z, extensión completa abajo (0°-50° clave)' },
    ],
  },
  {
    id: 'rt_hib_pierna_ant',
    name: 'Híbrido · Torso F2, Hombro y Abdomen',
    description: 'Miércoles 19:00 · ~65 min · 7 ej. / 17 series · F2 Pecho/Espalda + piernas frescas para fútbol sala 22:00',
    color: 'emerald',
    exercises: [
      { id: 're_hpa1', exerciseId: 'ex_incline_db', targetSets: 3, targetReps: '8-10', defaultRestSec: 150, notes: 'RIR 1-2 · F2 Pecho (48 h tras lunes) · Giro neutro abajo → prono arriba' },
      { id: 're_hpa2', exerciseId: 'ex_lat_pulldown', targetSets: 3, targetReps: '6-10', defaultRestSec: 150, notes: 'RIR 1-2 · F2 Dorsal (48 h tras martes) · Jalón prono/dominadas, ROM completo' },
      { id: 're_hpa3', exerciseId: 'ex_shoulder_press_machine', targetSets: 2, targetReps: '8-10', defaultRestSec: 120, notes: 'RIR 1-2 · Profundo 0°-90° sin cortar arriba, pies retrasados bajo banco' },
      { id: 're_hpa4', exerciseId: 'ex_lateral_cable', targetSets: 2, targetReps: '12-15', defaultRestSec: 120, notes: 'RIR 0-1 · F2 Hombro lateral (clave estética «V»)' },
      { id: 're_hpa5', exerciseId: 'ex_hammer_curl', targetSets: 2, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · Braquial + braquiorradial, sin balanceo' },
      { id: 're_hpa6', exerciseId: 'ex_tricep_pushdown', targetSets: 2, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · F2 Tríceps (complementa overhead del lunes) · cuerda, extensión completa' },
      { id: 're_hpa7', exerciseId: 'ex_cable_crunch', targetSets: 3, targetReps: '10-15', defaultRestSec: 90, notes: 'RIR 0-1 · Espalda siempre redonda, carga alta que tire hacia arriba' },
    ],
  },
  {
    id: 'rt_hib_pierna_post',
    name: 'Híbrido · Pierna Completa + Abdomen',
    description: 'Viernes 19:00 · ~80 min · 7 ej. / 20 series · Pierna completa + abdomen · 72 h limpias antes del lunes',
    color: 'violet',
    exercises: [
      { id: 're_hpp1', exerciseId: 'ex_hack_squat', targetSets: 3, targetReps: '6-8', defaultRestSec: 180, notes: 'RIR 1-2 · Rango profundo sin butt wink, cero voladizo lumbar' },
      { id: 're_hpp2', exerciseId: 'ex_leg_ext', targetSets: 3, targetReps: '10-12', defaultRestSec: 120, notes: 'RIR 0-1 · Respaldo reclinado atrás (>2× estímulo recto femoral)' },
      { id: 're_hpp3', exerciseId: 'ex_leg_curl', targetSets: 3, targetReps: '8-12', defaultRestSec: 120, notes: 'RIR 0-1 · Preventivo isquios/LCA (tumbado o sentado)' },
      { id: 're_hpp4', exerciseId: 'ex_bulgarian', targetSets: 2, targetReps: '8-10', defaultRestSec: 120, notes: 'RIR 1-2 · Agarre lateral a jaula/Smith, torso vertical, paso largo (glúteo + estabilidad ⚽)' },
      { id: 're_hpp5', exerciseId: 'ex_hip_adductor', targetSets: 3, targetReps: '10-15', defaultRestSec: 90, notes: 'RIR 0-1 · Preventivo pubis/ingles fútbol sala' },
      { id: 're_hpp6', exerciseId: 'ex_calf_raise', targetSets: 3, targetReps: '10-15', defaultRestSec: 90, notes: 'RIR 0-1 · Rodilla extendida + pausa obligatoria 2 s abajo' },
      { id: 're_hpp7', exerciseId: 'ex_hanging_leg_raise', targetSets: 3, targetReps: '10-15', defaultRestSec: 90, notes: 'RIR 0-1 · Crunch invertido colgado >90°, solo enrollamiento (saltar psoas)' },
    ],
  },
  // Plan anterior 4 días (90 min)
  {
    id: 'rt_chest_triceps',
    name: 'Pecho y Tríceps',
    description: 'Lunes · Presses de pecho, aperturas y tríceps completo',
    color: 'emerald',
    exercises: [
      { id: 're_ct1', exerciseId: 'ex_bench_barbell', targetSets: 4, targetReps: '6-8', defaultRestSec: 150 },
      { id: 're_ct2', exerciseId: 'ex_incline_db', targetSets: 4, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_ct3', exerciseId: 'ex_peck_deck', targetSets: 3, targetReps: '10-12', defaultRestSec: 90 },
      { id: 're_ct4', exerciseId: 'ex_skullcrusher', targetSets: 3, targetReps: '8-10', defaultRestSec: 90 },
      { id: 're_ct5', exerciseId: 'ex_tricep_pushdown', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
    ],
  },
  {
    id: 'rt_back_biceps',
    name: 'Espalda y Bíceps',
    description: 'Miércoles · Amplitud, densidad de espalda y bíceps',
    color: 'sky',
    exercises: [
      { id: 're_bb1', exerciseId: 'ex_lat_pulldown', targetSets: 4, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_bb2', exerciseId: 'ex_barbell_row', targetSets: 4, targetReps: '6-8', defaultRestSec: 150 },
      { id: 're_bb3', exerciseId: 'ex_seated_row', targetSets: 3, targetReps: '10-12', defaultRestSec: 90 },
      { id: 're_bb4', exerciseId: 'ex_barbell_curl', targetSets: 3, targetReps: '8-10', defaultRestSec: 90 },
      { id: 're_bb5', exerciseId: 'ex_hammer_curl', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
    ],
  },
  {
    id: 'rt_legs_shoulders',
    name: 'Pierna (Jaca) y Hombro',
    description: 'Jueves · Jaca, aislamiento completo de pierna, trapecio y hombro',
    color: 'amber',
    exercises: [
      { id: 're_ls1', exerciseId: 'ex_hack_squat', targetSets: 4, targetReps: '6-10', defaultRestSec: 150 },
      { id: 're_ls2', exerciseId: 'ex_leg_ext', targetSets: 3, targetReps: '10-12', defaultRestSec: 90 },
      { id: 're_ls3', exerciseId: 'ex_leg_curl', targetSets: 3, targetReps: '10-12', defaultRestSec: 90 },
      { id: 're_ls4', exerciseId: 'ex_hip_abductor', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ls5', exerciseId: 'ex_hip_adductor', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ls6', exerciseId: 'ex_calf_raise', targetSets: 4, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ls7', exerciseId: 'ex_shrugs', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
      { id: 're_ls8', exerciseId: 'ex_lateral_raise', targetSets: 4, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ls9', exerciseId: 'ex_reverse_peck_deck', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
    ],
  },
  {
    id: 'rt_arms_extra',
    name: 'Brazo, Hombro y Core',
    description: 'Viernes · Frecuencia 2 de bíceps/tríceps + deltoides lateral y abdomen',
    color: 'violet',
    exercises: [
      { id: 're_ae1', exerciseId: 'ex_skullcrusher', targetSets: 3, targetReps: '8-10', defaultRestSec: 90 },
      { id: 're_ae2', exerciseId: 'ex_barbell_curl', targetSets: 3, targetReps: '8-10', defaultRestSec: 90 },
      { id: 're_ae3', exerciseId: 'ex_overhead_tricep', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
      { id: 're_ae4', exerciseId: 'ex_hammer_curl', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
      { id: 're_ae5', exerciseId: 'ex_tricep_pushdown', targetSets: 2, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ae6', exerciseId: 'ex_preacher_curl', targetSets: 2, targetReps: '10-12', defaultRestSec: 60 },
      { id: 're_ae7', exerciseId: 'ex_lateral_raise', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_ae8', exerciseId: 'ex_cable_crunch', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
    ],
  },
  // Plantillas extra opcionales
  {
    id: 'rt_push',
    name: 'Empuje (Push)',
    description: 'Pecho, hombro anterior/lateral y tríceps',
    color: 'orange',
    exercises: [
      { id: 're_p1', exerciseId: 'ex_bench_barbell', targetSets: 4, targetReps: '6-8', defaultRestSec: 150 },
      { id: 're_p2', exerciseId: 'ex_incline_db', targetSets: 3, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_p3', exerciseId: 'ex_db_shoulder_press', targetSets: 3, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_p4', exerciseId: 'ex_lateral_raise', targetSets: 4, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_p5', exerciseId: 'ex_tricep_pushdown', targetSets: 3, targetReps: '10-12', defaultRestSec: 75 },
    ],
  },
  {
    id: 'rt_pull',
    name: 'Tirón (Pull)',
    description: 'Espalda, deltoides posterior y bíceps',
    color: 'sky',
    exercises: [
      { id: 're_t1', exerciseId: 'ex_lat_pulldown', targetSets: 4, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_t2', exerciseId: 'ex_barbell_row', targetSets: 4, targetReps: '6-8', defaultRestSec: 150 },
      { id: 're_t3', exerciseId: 'ex_seated_row', targetSets: 3, targetReps: '10-12', defaultRestSec: 90 },
      { id: 're_t4', exerciseId: 'ex_face_pull', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_t5', exerciseId: 'ex_barbell_curl', targetSets: 3, targetReps: '8-10', defaultRestSec: 90 },
    ],
  },
  {
    id: 'rt_fullbody',
    name: 'Full Body',
    description: 'Entrenamiento completo en una sesión',
    color: 'rose',
    exercises: [
      { id: 're_f1', exerciseId: 'ex_hack_squat', targetSets: 3, targetReps: '8-10', defaultRestSec: 150 },
      { id: 're_f2', exerciseId: 'ex_bench_barbell', targetSets: 3, targetReps: '6-8', defaultRestSec: 150 },
      { id: 're_f3', exerciseId: 'ex_barbell_row', targetSets: 3, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_f4', exerciseId: 'ex_rdl', targetSets: 3, targetReps: '8-10', defaultRestSec: 120 },
      { id: 're_f5', exerciseId: 'ex_lateral_raise', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
      { id: 're_f6', exerciseId: 'ex_cable_crunch', targetSets: 3, targetReps: '12-15', defaultRestSec: 60 },
    ],
  },
  // Rutinas de Casa (Kettlebells 10 kg, Movilidad) y Cardio
  {
    id: 'rt_home_kb',
    name: 'KB 10 kg + Movilidad (30 min)',
    description: 'Jueves, Viernes y Domingo mañana · Blindaje articular, core funcional y flujo sin fatiga',
    color: 'sky',
    category: 'home',
    exercises: [
      { id: 're_hkb1', exerciseId: 'ex_dead_hang', targetSets: 2, targetReps: '35-45s', defaultRestSec: 45, notes: 'Descompresión de hombros y columna en barra' },
      { id: 're_hkb2', exerciseId: 'ex_goblet_pry', targetSets: 2, targetReps: '60s', targetWeight: 10, defaultRestSec: 45, notes: 'Abrir caderas y tobillos en el fondo con KB 10 kg' },
      { id: 're_hkb3', exerciseId: 'ex_kb_halos', targetSets: 2, targetReps: '8/lado', targetWeight: 10, defaultRestSec: 45, notes: 'Control escapular lento' },
      { id: 're_hkb4', exerciseId: 'ex_kb_bottoms_up', targetSets: 4, targetReps: '5/lado', targetWeight: 10, defaultRestSec: 60, notes: 'EMOM alterno · Estabilidad de hombro (o 10 swings suaves)' },
      { id: 're_hkb5', exerciseId: 'ex_kb_tgu', targetSets: 3, targetReps: '1/lado', targetWeight: 10, defaultRestSec: 60, notes: 'Técnico y lento (o 30s/lado Suitcase Carry)' },
      { id: 're_hkb6', exerciseId: 'ex_kb_suitcase', targetSets: 2, targetReps: '30s/lado', targetWeight: 10, defaultRestSec: 45, notes: 'Core antirrotación y oblicuos' },
      { id: 're_hkb7', exerciseId: 'ex_side_plank', targetSets: 2, targetReps: '30s/lado', defaultRestSec: 30, notes: 'Cierre + 4 min respiración nasal (~6 resp/min)' },
    ],
  },
  {
    id: 'rt_home_bike',
    name: 'Bici Zona 2 (30 min)',
    description: 'Martes y Sábado mañana · Recuperación activa sin impacto (~210 kcal)',
    color: 'emerald',
    category: 'home',
    exercises: [
      { id: 're_hb1', exerciseId: 'ex_bike_z2', targetSets: 1, targetReps: '30', defaultRestSec: 60, notes: 'Ritmo conversacional (RPE 4/10): puedes hablar frases completas sin jadear' },
    ],
  },
  {
    id: 'rt_home_futsal',
    name: 'Fútbol Sala (22:00)',
    description: 'Lunes y Miércoles noche · Cardio alta intensidad + sprints (~550 kcal)',
    color: 'orange',
    category: 'home',
    exercises: [
      { id: 're_hf1', exerciseId: 'ex_futsal_match', targetSets: 1, targetReps: '60', defaultRestSec: 60, notes: 'Cena adelantada 19:45 + agua/sal en pista + post-partido ligero 23:15' },
    ],
  },
];

export const SCHEDULE_PRESETS: {
  id: string;
  name: string;
  subtitle: string;
  schedule: WeeklySchedule;
}[] = [
  {
    id: 'hybrid_def_4',
    name: 'Plan Híbrido Definición — Opción A (L·M·X·V)',
    subtitle: 'L: Pecho/Tríc/Lat 90min+⚽ · M: Espalda/Bíc/Post 90min · X: Torso F2+Hombro+Abs+⚽ · V: Pierna Completa+Abs (72h antes del lunes)',
    schedule: {
      0: 'rt_hib_pecho',
      1: 'rt_hib_espalda',
      2: 'rt_hib_pierna_ant',
      3: null,
      4: 'rt_hib_pierna_post',
      5: null,
      6: null,
    },
  },
  {
    id: 'custom_4',
    name: 'Mi Plan 4 Días (90 min)',
    subtitle: 'L: Pecho/Tríceps · M: Descanso · X: Espalda/Bíceps · J: Pierna (Jaca) + Hombro · V: Brazo/Hombro/Core',
    schedule: {
      0: 'rt_chest_triceps',
      1: null,
      2: 'rt_back_biceps',
      3: 'rt_legs_shoulders',
      4: 'rt_arms_extra',
      5: null,
      6: null,
    },
  },
  {
    id: 'ppl_5',
    name: 'Push / Pull / Legs',
    subtitle: 'L: Empuje · M: Tirón · X: Pierna · J: Descanso · V: Empuje · S: Tirón',
    schedule: {
      0: 'rt_push',
      1: 'rt_pull',
      2: 'rt_legs_shoulders',
      3: null,
      4: 'rt_push',
      5: 'rt_pull',
      6: null,
    },
  },
  {
    id: 'fullbody_3',
    name: 'Full Body (3 días)',
    subtitle: 'Lunes, Miércoles y Viernes de cuerpo completo',
    schedule: {
      0: 'rt_fullbody',
      1: null,
      2: 'rt_fullbody',
      3: null,
      4: 'rt_fullbody',
      5: null,
      6: null,
    },
  },
];

export const DEFAULT_WEEKLY_SCHEDULE: WeeklySchedule = SCHEDULE_PRESETS[0].schedule;

export const DEFAULT_HOME_SCHEDULE: WeeklySchedule = {
  0: 'rt_home_futsal',
  1: 'rt_home_bike',
  2: 'rt_home_futsal',
  3: 'rt_home_kb',
  4: 'rt_home_kb',
  5: 'rt_home_bike',
  6: 'rt_home_kb',
};

function createDemoSessions(): WorkoutSession[] {
  const today = toISODate();
  const makeSession = (
    daysAgo: number,
    routineId: string,
    routineName: string,
    durationMin: number,
    exercises: { exerciseId: string; restSec: number; sets: [number, number][] }[]
  ): WorkoutSession => {
    const date = addDaysISO(today, -daysAgo);
    const startTs = new Date(date + 'T18:00:00').getTime();
    return {
      id: `demo_s_${daysAgo}_${routineId}`,
      date,
      startedAt: startTs,
      finishedAt: startTs + durationMin * 60 * 1000,
      routineId,
      routineName,
      status: 'completed',
      exercises: exercises.map((ex, i) => ({
        id: `demo_ex_${daysAgo}_${i}`,
        exerciseId: ex.exerciseId,
        restSec: ex.restSec,
        sets: ex.sets.map(([w, r], j) => ({
          id: `demo_set_${daysAgo}_${i}_${j}`,
          weight: w,
          reps: r,
          completed: true,
        })),
      })),
    };
  };

  return [
    makeSession(10, 'rt_chest_triceps', 'Pecho y Tríceps', 82, [
      { exerciseId: 'ex_bench_barbell', restSec: 150, sets: [[75, 8], [75, 8], [75, 7], [70, 8]] },
      { exerciseId: 'ex_incline_db', restSec: 120, sets: [[26, 10], [26, 9], [26, 8]] },
      { exerciseId: 'ex_tricep_pushdown', restSec: 75, sets: [[25, 12], [25, 11], [25, 10]] },
    ]),
    makeSession(8, 'rt_back_biceps', 'Espalda y Bíceps', 84, [
      { exerciseId: 'ex_lat_pulldown', restSec: 120, sets: [[60, 10], [60, 9], [60, 9], [55, 10]] },
      { exerciseId: 'ex_barbell_row', restSec: 150, sets: [[70, 8], [70, 8], [70, 7]] },
      { exerciseId: 'ex_barbell_curl', restSec: 90, sets: [[30, 10], [30, 9], [30, 8]] },
    ]),
    makeSession(3, 'rt_chest_triceps', 'Pecho y Tríceps', 85, [
      { exerciseId: 'ex_bench_barbell', restSec: 150, sets: [[80, 8], [80, 7], [80, 7], [77.5, 8]] },
      { exerciseId: 'ex_incline_db', restSec: 120, sets: [[28, 10], [28, 9], [28, 9]] },
      { exerciseId: 'ex_tricep_pushdown', restSec: 75, sets: [[27.5, 12], [27.5, 11], [27.5, 10]] },
    ]),
  ];
}

function createDemoBodyLogs(): BodyMeasurement[] {
  const today = toISODate();
  return [
    {
      id: 'demo_b1',
      date: addDaysISO(today, -14),
      weightKg: 78.2,
      bodyFatPct: 16.0,
      waistCm: 83.0,
      chestCm: 101.5,
      armCm: 36.5,
      notes: 'En ayunas',
    },
    {
      id: 'demo_b2',
      date: addDaysISO(today, -1),
      weightKg: 77.6,
      bodyFatPct: 15.4,
      waistCm: 82.0,
      chestCm: 102.0,
      armCm: 36.9,
      notes: 'En ayunas',
    },
  ];
}

export function createInitialState(withDemoData = false): GymAppState {
  return {
    version: 2,
    updatedAt: Date.now(),
    exercises: DEFAULT_EXERCISES,
    routines: DEFAULT_ROUTINES,
    weeklySchedule: { ...DEFAULT_WEEKLY_SCHEDULE },
    homeSchedule: { ...DEFAULT_HOME_SCHEDULE },
    sessions: withDemoData ? createDemoSessions() : [],
    bodyLogs: withDemoData ? createDemoBodyLogs() : [],
    settings: {
      weightUnit: 'kg',
      defaultRestSec: 90,
      defaultWorkoutSec: 90 * 60,
      defaultExerciseSec: 15 * 60,
      restSoundEnabled: true,
      weeklyGoalDays: 4,
      showDemoBanner: withDemoData,
      syncKey: '',
      autoCloudSync: false,
    },
  };
}
