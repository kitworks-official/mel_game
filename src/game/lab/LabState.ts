import type { QuestEntry, QuestGoal } from "../forest/ForestQuestLog";
export const LAB_MISSIONS = [
  "Мёртвый вестибюль",
  "Шлюзы",
  "Что-то шуршит",
  "Витрина с прототипом",
  "Зарядная станция",
  "Инсектарий",
  "Три ядра питания",
  "Страж ангара",
  "Предстартовая проверка",
  "Попутчик",
  "Запуск",
  "Огонь по фогам",
] as const;
export type SpiderKind = "sample" | "jumper" | "guardian";
export interface SpiderSave {
  id: string;
  kind: SpiderKind;
  hp: number;
  x: number;
  y: number;
  z: number;
  mode: string;
  time: number;
  origin: [number, number];
  aim: [number, number];
  phase2: boolean;
  group: string;
}
export type FlightStage =
  | "ground"
  | "boarding"
  | "ascent"
  | "departure"
  | "eyes"
  | "turret"
  | "damage"
  | "crash"
  | "epilogue";
export interface LabSave {
  version: 1;
  flags: string[];
  collected: string[];
  notes: number[];
  cores: string[];
  installed: string[];
  valves: number[];
  airlocks: number;
  cartridges: number[];
  current: number;
  tool: "crowbar" | "saw" | "plasma";
  heat: number;
  lock: number;
  charge: number;
  station: number;
  stationSlot: number;
  webs: string[];
  enemies: SpiderSave[];
  coolant: number;
  carrying: number;
  nav: boolean;
  hatch: boolean;
  cageHits: number;
  courierPosition: [number, number, number];
  courierExitIndex: number;
  courierPathIndex: number;
  courierWalk: number;
  courierAboard: boolean;
  voice: string | null;
  voiceTime: number;
  said: string[];
  warmup: number;
  wave: number;
  waveCheckpoint: number;
  waveEnergy: number[];
  stage: FlightStage;
  stageTime: number;
  flightWave: number;
  flightTime: number;
  hull: number;
  turretHeat: number;
  turretLock: number;
  flightHP: number[];
  flightTimers: number[];
  tracked: string | null;
  arrival: number;
  quiet: "unseen" | "active" | "failed" | "done";
  fuel: number;
  completed: boolean;
}
export function freshLab(): LabSave {
  return {
    version: 1,
    flags: [],
    collected: [],
    notes: [],
    cores: [],
    installed: [],
    valves: [0, 0, 0],
    airlocks: 0,
    cartridges: [],
    current: 0,
    tool: "crowbar",
    heat: 0,
    lock: 0,
    charge: 0,
    station: 0,
    stationSlot: -1,
    webs: [],
    enemies: [],
    coolant: 0,
    carrying: -1,
    nav: false,
    hatch: false,
    cageHits: 0,
    courierPosition: [16, 0, -190.5],
    courierExitIndex: 0,
    courierPathIndex: 0,
    courierWalk: 0,
    courierAboard: false,
    voice: null,
    voiceTime: 0,
    said: [],
    warmup: 0,
    wave: 0,
    waveCheckpoint: 0,
    waveEnergy: [],
    stage: "ground",
    stageTime: 0,
    flightWave: 0,
    flightTime: 0,
    hull: 100,
    turretHeat: 0,
    turretLock: 0,
    flightHP: [],
    flightTimers: [],
    tracked: "lab-1",
    arrival: 0,
    quiet: "unseen",
    fuel: 100,
    completed: false,
  };
}
const stages: FlightStage[] = [
  "ground",
  "boarding",
  "ascent",
  "departure",
  "eyes",
  "turret",
  "damage",
  "crash",
  "epilogue",
];
export function restoreLab(v: unknown): LabSave {
  const s = freshLab();
  if (!v || typeof v !== "object" || (v as LabSave).version !== 1) return s;
  const p = v as LabSave;
  for (const key of [
    "flags",
    "collected",
    "cores",
    "installed",
    "webs",
    "said",
  ] as const)
    if (Array.isArray(p[key]))
      s[key] = [...new Set(p[key].filter((x) => typeof x === "string"))];
  for (const k of [
    "arrival",
    "station",
    "coolant",
    "cageHits",
    "courierWalk",
    "voiceTime",
    "warmup",
    "wave",
    "waveCheckpoint",
    "stageTime",
    "flightWave",
    "flightTime",
    "hull",
    "turretHeat",
    "turretLock",
    "heat",
    "lock",
    "fuel",
  ] as const)
    if (Number.isFinite(p[k])) s[k] = Math.max(0, Math.min(10000, p[k]));
  for (const k of ["nav", "hatch", "courierAboard", "completed"] as const)
    if (typeof p[k] === "boolean") s[k] = p[k];
  if (stages.includes(p.stage)) s.stage = p.stage;
  if (["crowbar", "saw", "plasma"].includes(p.tool)) s.tool = p.tool;
  if (["unseen", "active", "failed", "done"].includes(p.quiet))
    s.quiet = p.quiet;
  for (const k of [
    "cartridges",
    "waveEnergy",
    "flightHP",
    "flightTimers",
    "valves",
    "notes",
  ] as const)
    if (Array.isArray(p[k]))
      s[k] = p[k]
        .filter(Number.isFinite)
        .slice(
          0,
          k === "cartridges" || k === "waveEnergy"
            ? 24
            : k === "notes"
              ? 5
              : k === "valves"
                ? 3
                : 4,
        )
        .map((n) =>
          Math.max(
            0,
            Math.min(k === "cartridges" || k === "waveEnergy" ? 40 : 10000, n),
          ),
        );
  s.notes = [
    ...new Set(s.notes.filter((n) => Number.isInteger(n) && n >= 0 && n < 5)),
  ];
  s.valves = Array.from({ length: 3 }, (_, i) =>
    Math.min(3, Math.floor(s.valves[i] ?? 0)),
  );
  s.airlocks = Math.min(3, s.valves.filter((n) => n === 3).length);
  s.current = Math.max(
    0,
    Math.min(s.cartridges.length - 1, Math.floor(p.current) || 0),
  );
  s.stationSlot =
    Number.isInteger(p.stationSlot) &&
    p.stationSlot >= 0 &&
    p.stationSlot < s.cartridges.length
      ? p.stationSlot
      : -1;
  s.cores = s.cores.filter((x) => ["A", "B", "C"].includes(x));
  s.installed = s.installed.filter((x) => s.cores.includes(x));
  s.wave = Math.min(3, Math.floor(s.wave));
  s.flightWave = Math.min(2, Math.floor(s.flightWave));
  s.courierExitIndex = Math.min(
    5,
    Math.max(0, Math.floor(p.courierExitIndex) || 0),
  );
  s.courierPathIndex = Math.min(
    5,
    Math.max(0, Math.floor(p.courierPathIndex) || 0),
  );
  if (
    Array.isArray(p.courierPosition) &&
    p.courierPosition.length === 3 &&
    p.courierPosition.every(Number.isFinite)
  )
    s.courierPosition = [...p.courierPosition];
  s.carrying = p.carrying === 0 || p.carrying === 1 ? p.carrying : -1;
  s.charge = 0;
  s.hull = Math.min(100, s.hull);
  s.coolant = Math.min(2, s.coolant);
  s.courierWalk = Math.min(1, s.courierWalk);
  s.arrival = Math.min(6, s.arrival);
  if (typeof p.tracked === "string" || p.tracked === null)
    s.tracked = p.tracked;
  if (["meet", "depart", "eyes"].includes(p.voice ?? "")) s.voice = p.voice;
  if (Array.isArray(p.enemies)) {
    const ids = new Set<string>();
    s.enemies = p.enemies
      .filter(
        (e) =>
          e &&
          typeof e.id === "string" &&
          !ids.has(e.id) &&
          !!ids.add(e.id) &&
          ["sample", "jumper", "guardian"].includes(e.kind) &&
          [e.x, e.y, e.z, e.hp, e.time].every(Number.isFinite) &&
          Math.abs(e.x) < 34 &&
          e.z > -200 &&
          e.z < 10,
      )
      .map((e) => ({
        ...e,
        hp: Math.max(
          0,
          Math.min(
            e.kind === "guardian" ? 400 : e.kind === "jumper" ? 60 : 20,
            e.hp,
          ),
        ),
        origin: Array.isArray(e.origin) ? e.origin : [e.x, e.z],
        aim: Array.isArray(e.aim) ? e.aim : [e.x, e.z],
      }));
  }
  return s;
}
export const hasLab = (s: LabSave, id: string) => s.flags.includes(id);
export function labFlag(s: LabSave, id: string) {
  if (hasLab(s, id)) return false;
  s.flags.push(id);
  return true;
}
export function labTake(s: LabSave, id: string) {
  if (s.collected.includes(id)) return false;
  s.collected.push(id);
  return true;
}
export const LOCK_ORDERS = [
  [1, 0, 2],
  [2, 1, 0],
  [0, 2, 1],
];
export function turnValve(s: LabSave, lock: number, valve: number) {
  if (lock !== s.airlocks || lock > 2) return false;
  if (LOCK_ORDERS[lock][s.valves[lock]] !== valve) {
    s.valves[lock] = 0;
    return false;
  }
  s.valves[lock]++;
  if (s.valves[lock] === 3) s.airlocks++;
  return true;
}
export function labDone(s: LabSave) {
  const h = (id: string) => hasLab(s, id);
  return [
    h("pass") && s.notes.length > 0,
    s.airlocks === 3,
    h("first-clear"),
    h("plasma") && h("target-auto") && h("target-charge"),
    h("charged"),
    h("insect-clear"),
    s.cores.length === 3,
    h("guardian-dead"),
    s.installed.length === 3 && s.nav && s.coolant === 2 && s.hatch,
    s.courierAboard,
    s.stage !== "ground" && s.stage !== "boarding",
    s.completed,
  ];
}
export function readyShip(s: LabSave) {
  return s.installed.length === 3 && s.nav && s.coolant === 2 && s.hatch;
}
const goal = (x: number, z: number, name: string): QuestGoal => ({
  x,
  z,
  name,
});
export function labQuests(s: LabSave): QuestEntry[] {
  const d = labDone(s),
    h = (id: string) => hasLab(s, id),
    objects = [
      "Осмотрите пост охраны, найдите пропуск и прочитайте первую записку. В комплексе только аварийное питание.",
      `Пройдите три шлюза (${s.airlocks}/3). На щитах — порядок сброса, промывки и подачи давления. Ошибка сбрасывает текущий цикл.`,
      "Шорох идёт из вентиляции лаборатории. Отбейте первую группу: [3] монтировка, [9] бензопила. Не подпускайте стаю со спины.",
      !h("plasma")
        ? "Откройте защитную витрину в лаборатории прототипов. Внутри Фогоинатор-3000 и три картриджа."
        : "Испытайте ЛКМ на круглой мишени и удержание ПКМ → отпускание на силовой мишени. [0] — плазма, [R] — сменить картридж.",
      !h("station-power")
        ? "Восстановите питание зарядной станции. Здесь можно пополнять пустые картриджи. Инсектарий доступен независимо."
        : `Установите пустой картридж, защитите станцию 20 секунд. Зарядка ${Math.floor(s.station)}/20 с. Если картриджи полны, разрядите один на учебной нагрузке у станции.`,
      "Исследуйте инсектарий: заряженная плазма сжигает паутину. При нехватке энергии вернитесь на станцию по служебному коридору.",
      `Найдите ядра в лабораториях A, B и C (${s.cores.length}/3), порядок свободный. A — три латунных вентиля: I и III открыть, II закрыть (E); B — обойти поле вдоль внешней стены и выключить дальний рубильник (E); C — съёмная защита с четырьмя скобами. Войдите в лабораторию, чтобы получить точную инструкцию.`,
      "Три ядра открыли путь к Стражу. Следите за предупреждениями; после прыжка открывается брюхо. На арене есть два картриджа.",
      `Подготовьте транспорт: ядра ${s.installed.length}/3, навигация ${s.nav ? "✓" : "—"}, охлаждение ${s.coolant}/2, люк ${s.hatch ? "✓" : "—"}. Слева на борту установите ядра (E). Возьмите голубой навигационный блок со стола слева и вставьте в разъём. Белые баллоны с голубой полосой перенесите по одному из задней зоны к штуцеру He справа (E). Люк: код из записок или пила [9].`,
      "За грузом кто-то есть. Дождитесь выхода Курьера, поговорите с ним и проводите к трапу.",
      `Запустите прогрев у трапа. Защищайте транспорт вместе с Друном: ${Math.floor(s.warmup)}/90 с, волна ${s.wave}/3. Гибель возвращает к началу текущей волны.`,
      s.completed
        ? "Мурино осталось позади. Ч, Друн и Курьер очнулись в Селе Молочном."
        : `Займите бортовое орудие. ЛКМ — огонь, цельтесь мышью. Волна ${s.flightWave + 1}/3; прочность ${s.hull}/100. Перегрев: 3 с огня / 1,5 с охлаждения.`,
    ];
  const goals: (QuestGoal | null)[] = [
    null,
    goal(0, -16, "Дезинфекционные шлюзы"),
    goal(0, -46, "Исследовательская лаборатория"),
    goal(19, -49, "Витрина прототипа"),
    goal(-14, -66, "Зарядная станция"),
    goal(14, -64, "Инсектарий"),
    null,
    goal(0, -148, "Страж ангара"),
    goal(0, -177, "Экспериментальный транспорт"),
    goal(9, -176, "Курьер"),
    goal(0, -169, "Пульт запуска"),
    goal(0, -177, "Бортовое орудие"),
  ];
  return [
    ...LAB_MISSIONS.map((title, i) => ({
      id: `lab-${i + 1}`,
      title,
      objective: d[i] ? "Завершено" : objects[i],
      done: d[i],
      steps: [{ title: objects[i], done: d[i] }],
      goal:
        d[i] || (i > 0 && !d[i === 5 ? 3 : i === 6 ? 5 : i - 1])
          ? null
          : goals[i],
    })),
    ...[
      [
        "notes",
        "Записки учёных",
        `Найти пять записок (${s.notes.length}/5). Награда: код люка и картридж.`,
        s.notes.length === 5,
      ],
      [
        "quiet",
        "Тихий виварий",
        s.quiet === "failed"
          ? "Провалено: в виварии использовано шумное оружие."
          : "Пройти зал клеток без выстрелов и бензопилы. Награда: два картриджа.",
        s.quiet === "done",
      ],
      [
        "mushroom",
        "Вентиляционный гриб",
        "Проползти по технической вентиляции к скрытому отсеку. Награда: Вселенусная Шляпность.",
        h("vent-secret"),
      ],
      [
        "food",
        "Дорога сквозь паутину",
        "Сжечь секретную паутину заряженным выстрелом и забрать консервы.",
        h("web-secret"),
      ],
    ].map(([id, title, objective, done]) => ({
      id: `lab-${id}`,
      title: String(title),
      objective: String(objective),
      done: !!done,
      steps: [{ title: String(objective), done: !!done }],
      goal: null,
    })),
  ];
}
export function advanceLabTracking(s: LabSave) {
  const qs = labQuests(s);
  if (s.tracked && qs.find((q) => q.id === s.tracked)?.done)
    s.tracked = qs.find((q) => !q.done)?.id ?? null;
}
