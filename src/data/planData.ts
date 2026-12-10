export interface DayEnergyPlan {
  dayIndex: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  short: string;
  name: string;
  morning: string | null;
  morningKcal: number;
  morningType: 'kb' | 'bike' | 'rest';
  gym: string | null;
  gymKcal: number;
  gymRoutineId: string | null;
  night: string | null;
  nightKcal: number;
  exerciseKcal: number;
  stepsTarget: number;
  stepsKcal: number;
  totalBurn: number;
  foodKcal: number;
  deficitKcal: number;
}

export const WEEKLY_ENERGY_PLAN: DayEnergyPlan[] = [
  {
    dayIndex: 0,
    short: 'L',
    name: 'Lunes',
    morning: null,
    morningKcal: 0,
    morningType: 'rest',
    gym: null,
    gymKcal: 0,
    gymRoutineId: null,
    night: 'Fútbol Sala (22:00)',
    nightKcal: 550,
    exerciseKcal: 550,
    stepsTarget: 1000,
    stepsKcal: 40,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 1,
    short: 'M',
    name: 'Martes',
    morning: 'Bici Zona 2 (30 min)',
    morningKcal: 210,
    morningType: 'bike',
    gym: 'Pecho + Tríceps + Lateral',
    gymKcal: 280,
    gymRoutineId: 'rt_hib_pecho',
    night: null,
    nightKcal: 0,
    exerciseKcal: 490,
    stepsTarget: 2500,
    stepsKcal: 100,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 2,
    short: 'X',
    name: 'Miércoles',
    morning: null,
    morningKcal: 0,
    morningType: 'rest',
    gym: null,
    gymKcal: 0,
    gymRoutineId: null,
    night: 'Fútbol Sala (22:00)',
    nightKcal: 550,
    exerciseKcal: 550,
    stepsTarget: 1000,
    stepsKcal: 40,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 3,
    short: 'J',
    name: 'Jueves',
    morning: 'KB 10 kg + Movilidad (30 min)',
    morningKcal: 160,
    morningType: 'kb',
    gym: 'Espalda + Bíceps + Post. + Abs',
    gymKcal: 300,
    gymRoutineId: 'rt_hib_espalda',
    night: null,
    nightKcal: 0,
    exerciseKcal: 460,
    stepsTarget: 3250,
    stepsKcal: 130,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 4,
    short: 'V',
    name: 'Viernes',
    morning: 'KB 10 kg + Movilidad (30 min)',
    morningKcal: 160,
    morningType: 'kb',
    gym: 'Pierna Ant. + Torso «V»',
    gymKcal: 340,
    gymRoutineId: 'rt_hib_pierna_ant',
    night: null,
    nightKcal: 0,
    exerciseKcal: 500,
    stepsTarget: 2250,
    stepsKcal: 90,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 5,
    short: 'S',
    name: 'Sábado',
    morning: 'Bici Zona 2 (30 min)',
    morningKcal: 210,
    morningType: 'bike',
    gym: 'Pierna Post. + Brazo + Abs',
    gymKcal: 320,
    gymRoutineId: 'rt_hib_pierna_post',
    night: null,
    nightKcal: 0,
    exerciseKcal: 530,
    stepsTarget: 1500,
    stepsKcal: 60,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
  {
    dayIndex: 6,
    short: 'D',
    name: 'Domingo',
    morning: 'KB 10 kg + Movilidad (30 min)',
    morningKcal: 160,
    morningType: 'kb',
    gym: null,
    gymKcal: 0,
    gymRoutineId: null,
    night: null,
    nightKcal: 0,
    exerciseKcal: 160,
    stepsTarget: 10500,
    stepsKcal: 430,
    totalBurn: 2530,
    foodKcal: 2230,
    deficitKcal: -300,
  },
];

export type MuscleFilter = 'all' | 'torso' | 'brazos' | 'pierna' | 'core';
export type MuscleColorKey = 'pecho' | 'espalda' | 'hombro' | 'brazos' | 'pierna' | 'core';

export interface MuscleCell {
  type: 'direct' | 'indirect' | 'extra';
  label: string;
  info: string;
}

export interface MuscleHeatmapRow {
  id: string;
  group: Exclude<MuscleFilter, 'all'>;
  color: MuscleColorKey;
  muscle: string;
  head: string;
  total: string;
  cells: Partial<Record<0 | 1 | 2 | 3 | 4 | 5 | 6, MuscleCell>>;
}

export const MUSCLE_HEATMAP_ROWS: MuscleHeatmapRow[] = [
  // Pecho (M y V)
  {
    id: 'm_pecho_sup',
    group: 'torso',
    color: 'pecho',
    muscle: 'Pectoral',
    head: 'Superior (clavicular)',
    total: '6',
    cells: {
      1: { type: 'direct', label: '3', info: 'Martes 19:00 · Press inclinado Multipower/máquina (3×6-10, RIR 1-2)' },
      4: { type: 'direct', label: '3', info: 'Viernes 19:00 · Press inclinado mancuernas/máquina (3×8-10, RIR 1-2)' },
    },
  },
  {
    id: 'm_pecho_med',
    group: 'torso',
    color: 'pecho',
    muscle: 'Pectoral',
    head: 'Medio / Inferior',
    total: '5',
    cells: {
      1: { type: 'direct', label: '5', info: 'Martes 19:00 · Press plano máquina/manc. (3×6-10) + Cruces sentado (2×10-12)' },
      4: { type: 'indirect', label: 'ind', info: 'Viernes 19:00 · Trabajo indirecto en Press inclinado (3 series)' },
    },
  },
  // Espalda (J y V)
  {
    id: 'm_esp_alta',
    group: 'torso',
    color: 'espalda',
    muscle: 'Espalda',
    head: 'Espalda alta (trap. med/inf, romb.)',
    total: '3',
    cells: {
      3: { type: 'direct', label: '3', info: 'Jueves 19:00 · Remo en T pecho apoyado agarre abierto prono (3×6-10, RIR 1-2)' },
    },
  },
  {
    id: 'm_dorsal',
    group: 'torso',
    color: 'espalda',
    muscle: 'Espalda',
    head: 'Dorsal ancho',
    total: '8',
    cells: {
      3: { type: 'direct', label: '6', info: 'Jueves 19:00 · Jalón unilateral neutro (3×8-12) + Remo unilateral polea (3×8-12)' },
      4: { type: 'direct', label: '2', info: 'Viernes 19:00 · Pullover unilateral en polea (2×10-12, RIR 1)' },
    },
  },
  {
    id: 'm_erectores',
    group: 'torso',
    color: 'espalda',
    muscle: 'Espalda',
    head: 'Erectores (lumbar)',
    total: '2',
    cells: {
      5: { type: 'direct', label: '2', info: 'Sábado · Peso muerto rumano (2×6-8, RIR 1-2)' },
    },
  },
  // Hombro
  {
    id: 'm_delt_ant',
    group: 'torso',
    color: 'hombro',
    muscle: 'Hombro',
    head: 'Deltoides anterior',
    total: '2',
    cells: {
      1: { type: 'indirect', label: 'ind', info: 'Martes 19:00 · Indirecto en Press inclinado y Press plano (6 series)' },
      4: { type: 'indirect', label: 'ind', info: 'Viernes 19:00 · Indirecto en Press inclinado (3 series)' },
      5: { type: 'direct', label: '2', info: 'Sábado · Press vertical máquina convergente 60-75° (2×8-10, RIR 1-2)' },
    },
  },
  {
    id: 'm_delt_lat',
    group: 'torso',
    color: 'hombro',
    muscle: 'Hombro',
    head: 'Deltoides lateral (medio)',
    total: '5',
    cells: {
      1: { type: 'direct', label: '3', info: 'Martes 19:00 · Elevaciones laterales polea altura muslo (3×10-15, RIR 0-1)' },
      4: { type: 'direct', label: '2', info: 'Viernes 19:00 · Elevaciones laterales máquina/polea (2×12-15, RIR 0-1)' },
    },
  },
  {
    id: 'm_delt_post',
    group: 'torso',
    color: 'hombro',
    muscle: 'Hombro',
    head: 'Deltoides posterior',
    total: '2',
    cells: {
      3: { type: 'direct', label: '2', info: 'Jueves 19:00 · Pájaros unilaterales en polea fija escápula (2×12-15, RIR 0-1)' },
    },
  },
  // Brazos
  {
    id: 'm_bic_larga',
    group: 'brazos',
    color: 'brazos',
    muscle: 'Bíceps',
    head: 'Cabeza larga (estiramiento)',
    total: '2',
    cells: {
      3: { type: 'direct', label: '2', info: 'Jueves 19:00 · Curl Bayesian en polea hombro extendido (2×8-12, RIR 0-1)' },
    },
  },
  {
    id: 'm_bic_corta',
    group: 'brazos',
    color: 'brazos',
    muscle: 'Bíceps',
    head: 'Cabeza corta + Braquial',
    total: '2',
    cells: {
      3: { type: 'direct', label: '2', info: 'Jueves 19:00 · Curl Scott en máquina o polea unilateral (2×8-12, RIR 0-1)' },
    },
  },
  {
    id: 'm_braquial',
    group: 'brazos',
    color: 'brazos',
    muscle: 'Bíceps',
    head: 'Braquial + Braquiorradial',
    total: '2',
    cells: {
      3: { type: 'indirect', label: 'ind', info: 'Jueves 19:00 · Trabajo indirecto en tracciones de espalda' },
      5: { type: 'direct', label: '2', info: 'Sábado · Curl martillo en superserie (2×10-12, RIR 0-1)' },
    },
  },
  {
    id: 'm_tric_larga',
    group: 'brazos',
    color: 'brazos',
    muscle: 'Tríceps',
    head: 'Cabeza larga (overhead)',
    total: '3',
    cells: {
      1: { type: 'direct', label: '3', info: 'Martes 19:00 · Extensión tríceps katana unilateral polea baja (3×10-12, RIR 0-1)' },
    },
  },
  {
    id: 'm_tric_lat',
    group: 'brazos',
    color: 'brazos',
    muscle: 'Tríceps',
    head: 'Cabezas lateral y medial',
    total: '2',
    cells: {
      1: { type: 'indirect', label: 'ind', info: 'Martes 19:00 · Indirecto en presses de pecho' },
      4: { type: 'indirect', label: 'ind', info: 'Viernes 19:00 · Indirecto en Press inclinado' },
      5: { type: 'direct', label: '2', info: 'Sábado · Extensión tríceps polea con barra (2×10-12, RIR 0-1)' },
    },
  },
  // Pierna (V Anterior, S Posterior, L/X Fútbol Sala)
  {
    id: 'm_cuad_vastos',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Cuádriceps',
    head: 'Vastos (lat., med., int.)',
    total: '6',
    cells: {
      0: { type: 'extra', label: '⚽', info: 'Lunes 22:00 · Fútbol Sala (sprints, aceleraciones y frenadas)' },
      2: { type: 'extra', label: '⚽', info: 'Miércoles 22:00 · Fútbol Sala (sprints y cambios de dirección)' },
      4: { type: 'direct', label: '6', info: 'Viernes 19:00 · Hack/Prensa (3×6-8) + Extensión cuádriceps (3×10-12)' },
    },
  },
  {
    id: 'm_cuad_recto',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Cuádriceps',
    head: 'Recto femoral (biarticular)',
    total: '3',
    cells: {
      4: { type: 'direct', label: '3', info: 'Viernes 19:00 · Extensión de cuádriceps respaldo reclinado atrás (3×10-12, RIR 0-1)' },
    },
  },
  {
    id: 'm_isq_rodilla',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Isquios',
    head: 'Flexión rodilla (cab. corta/semi)',
    total: '3',
    cells: {
      0: { type: 'extra', label: '⚽', info: 'Lunes 22:00 · Fútbol Sala (frenadas excéntricas)' },
      2: { type: 'extra', label: '⚽', info: 'Miércoles 22:00 · Fútbol Sala (frenadas excéntricas)' },
      5: { type: 'direct', label: '3', info: 'Sábado · Curl femoral sentado (3×8-12, RIR 0-1 · preventivo isquios/LCA)' },
    },
  },
  {
    id: 'm_isq_cadera',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Isquios',
    head: 'Extensión cadera (cab. larga)',
    total: '2',
    cells: {
      5: { type: 'direct', label: '2', info: 'Sábado · Peso muerto rumano (2×6-8, RIR 1-2)' },
    },
  },
  {
    id: 'm_gluteo',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Glúteo / Cadera',
    head: 'Glúteo mayor',
    total: '2',
    cells: {
      4: { type: 'indirect', label: 'ind', info: 'Viernes 19:00 · Indirecto en Hack/Prensa profunda (3 series)' },
      5: { type: 'direct', label: '2', info: 'Sábado · Peso muerto rumano o Hip Thrust (2×6-8, RIR 1-2)' },
    },
  },
  {
    id: 'm_aductor',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Glúteo / Cadera',
    head: 'Aductores',
    total: '3',
    cells: {
      0: { type: 'extra', label: '⚽', info: 'Lunes 22:00 · Fútbol Sala (cambios de dirección y golpeo)' },
      2: { type: 'extra', label: '⚽', info: 'Miércoles 22:00 · Fútbol Sala (cambios de dirección y golpeo)' },
      5: { type: 'direct', label: '3', info: 'Sábado · Aductor en máquina (3×10-15, RIR 0-1 · preventivo pubis/ingles)' },
    },
  },
  {
    id: 'm_gemelo',
    group: 'pierna',
    color: 'pierna',
    muscle: 'Gemelo',
    head: 'Gastrocnemio (+ sóleo)',
    total: '3',
    cells: {
      0: { type: 'extra', label: '⚽', info: 'Lunes 22:00 · Fútbol Sala (impacto y reactividad de tobillo)' },
      2: { type: 'extra', label: '⚽', info: 'Miércoles 22:00 · Fútbol Sala (impacto y reactividad de tobillo)' },
      4: { type: 'direct', label: '3', info: 'Viernes 19:00 · Gemelo de pie/prensa con pausa 1-2 s abajo (3×10-15, RIR 0-1)' },
    },
  },
  // Core (J y S gym, J/V/D casa)
  {
    id: 'm_abs_recto',
    group: 'core',
    color: 'core',
    muscle: 'Core / Abdomen',
    head: 'Recto abdominal (carga)',
    total: '6',
    cells: {
      3: { type: 'direct', label: '3', info: 'Jueves 19:00 · Crunch en polea (3×10-15, RIR 0-1)' },
      5: { type: 'direct', label: '3', info: 'Sábado · Elevaciones de piernas colgado o rueda abdominal (3×10-15, RIR 0-1)' },
    },
  },
  {
    id: 'm_abs_func',
    group: 'core',
    color: 'core',
    muscle: 'Core / Abdomen',
    head: 'Oblicuos / Transverso (funcional)',
    total: '3 🏠',
    cells: {
      3: { type: 'extra', label: '🏠', info: 'Jueves AM (casa) · Suitcase Carries, Turkish Get-Up técnico y plancha lateral' },
      4: { type: 'extra', label: '🏠', info: 'Viernes AM (casa) · Suitcase Carries, Turkish Get-Up técnico y plancha lateral' },
      6: { type: 'extra', label: '🏠', info: 'Domingo AM (casa) · Suitcase Carries, Turkish Get-Up técnico y plancha lateral' },
    },
  },
];

export type MealCategory = 'desayuno' | 'almuerzo' | 'comida' | 'merienda' | 'cena';

export interface MealRecipe {
  id: string;
  cat: MealCategory;
  title: string;
  time: string;
  items: string[];
}

export const MEAL_RECIPES: MealRecipe[] = [
  {
    id: 'rc_des_1',
    cat: 'desayuno',
    title: 'Tu plato fijo de mañana',
    time: '5 min',
    items: [
      '2 huevos L a la plancha/fritos con 1 cdta. AOVE (5 g)',
      '150 g queso cottage + 150 g tomate con sal y orégano',
      'Café con 220 ml de leche entera',
      'Opcional: 50 g aguacate (⅓ pieza) — ese día usa AOVE en spray',
    ],
  },
  {
    id: 'rc_alm_1',
    cat: 'almuerzo',
    title: 'Mini bocadillo salado',
    time: '2 min',
    items: [
      '40 g pan de masa madre o integral',
      'Tomate natural rallado + orégano',
      '50 g jamón serrano magro o pechuga de pavo',
    ],
  },
  {
    id: 'rc_alm_2',
    cat: 'almuerzo',
    title: 'Fruta + Yogur proteico',
    time: '1 min',
    items: [
      '1 pieza grande de fruta (manzana, pera, plátano o naranja)',
      '1 yogur proteico natural o queso fresco',
      'Café permitido solo hasta las 12:30 (para proteger el sueño)',
    ],
  },
  {
    id: 'rc_com_1',
    cat: 'comida',
    title: 'Pescado con arroz y verduras',
    time: '15 min',
    items: [
      '200-220 g merluza, bacalao o dorada (o 160 g salmón sin aceite extra)',
      '75-80 g arroz en crudo',
      'Verdura libre salteada (pimiento, calabacín, brócoli)',
    ],
  },
  {
    id: 'rc_com_2',
    cat: 'comida',
    title: 'Legumbres con proteína magra',
    time: '15 min',
    items: [
      '80-90 g lentejas/garbanzos en seco (o 350 g cocidos escurridos)',
      '100-120 g pechuga de pollo/pavo o lomo magro',
      'Verduras de guiso + pimentón (sin chorizo ni tocino)',
    ],
  },
  {
    id: 'rc_com_3',
    cat: 'comida',
    title: 'Ternera estilo fajita con arroz o cuscús',
    time: '12 min',
    items: [
      '180-200 g tiras de ternera magra + especias fajita',
      'Pimiento rojo/verde y cebolla salteados',
      '75-80 g arroz o cuscús en crudo',
    ],
  },
  {
    id: 'rc_com_4',
    cat: 'comida',
    title: 'Ternera guisada tradicional con patatas',
    time: 'Olla',
    items: [
      '200 g morcillo o aguja magra + 300-320 g patata',
      'Zanahoria, cebolla, ajo, laurel y vino blanco',
      '1 cdta. AOVE para sellar la carne',
    ],
  },
  {
    id: 'rc_com_5',
    cat: 'comida',
    title: 'Pollo al curry cremoso con basmati',
    time: '15 min',
    items: [
      '200 g pollo en dados + cebolla + tomate triturado + curry',
      '3-4 cdas. leche evaporada o yogur natural (en vez de nata)',
      '80 g arroz basmati en crudo',
    ],
  },
  {
    id: 'rc_com_6',
    cat: 'comida',
    title: 'Arroz meloso de sepia / calamar',
    time: '20 min',
    items: [
      '220-250 g sepia o calamar troceado (alta proteína, casi 0 grasa)',
      '85 g arroz + sofrito de cebolla, pimiento y tomate + caldo',
    ],
  },
  {
    id: 'rc_com_7',
    cat: 'comida',
    title: 'Garbanzos con bacalao y espinacas',
    time: '12 min',
    items: [
      '300-350 g garbanzos cocidos escurridos',
      '150-180 g bacalao desmigado + espinacas frescas + ajo + pimentón',
    ],
  },
  {
    id: 'rc_mer_1',
    cat: 'merienda',
    title: 'Tostada crujiente + plátano (Pre-entreno)',
    time: '3 min',
    items: [
      '50 g pan tostado + tomate rallado + 60 g pavo o jamón magro',
      '1 plátano maduro + pizca de sal (digestión rápida para las 19:00)',
    ],
  },
  {
    id: 'rc_mer_2',
    cat: 'merienda',
    title: 'Tortita casera de plátano y avena con cacao',
    time: '6 min',
    items: [
      '½ plátano + 1 huevo + 100 ml claras + 25 g avena + canela',
      'Sartén 1,5 min/lado hasta dorar',
      'Crema: 2 cdas. yogur griego ligero + 1 cdta. cacao puro',
    ],
  },
  {
    id: 'rc_mer_3',
    cat: 'merienda',
    title: 'Wrap dorado de pollo y salsa de yogur',
    time: '7 min',
    items: [
      '1 tortilla pequeña (35 g) + 100 g pollo especiado + pimiento asado',
      '25 g mozzarella light fundida al tostar en sartén',
      'Salsa: 2 cdas. yogur natural + limón + ajo en polvo',
    ],
  },
  {
    id: 'rc_cen_1',
    cat: 'cena',
    title: 'Pasta con carne picada magra',
    time: '15 min',
    items: [
      '180-200 g carne picada magra (<5-7 % grasa, ternera o pollo)',
      '75-80 g pasta en crudo + tomate natural triturado + orégano',
    ],
  },
  {
    id: 'rc_cen_2',
    cat: 'cena',
    title: 'Ternera o pollo con patatas al horno/airfryer',
    time: '18 min',
    items: [
      '180-200 g pechuga/contramuslo sin piel o filete ternera magra',
      '300-320 g patata gajo especiada al horno/airfryer (no frita)',
      'Ensalada o pimientos asados',
    ],
  },
  {
    id: 'rc_cen_3',
    cat: 'cena',
    title: 'Post-partido Fútbol Sala (23:15 L y X)',
    time: '2 min',
    items: [
      'Adelanta la cena principal a las 19:45 (baja en grasa y fibra)',
      'Al acabar el partido (23:15): batido whey/caseína o yogur proteico + 1 plátano',
      'Ducha caliente para bajar pulsaciones y dormir rápido',
    ],
  },
];
