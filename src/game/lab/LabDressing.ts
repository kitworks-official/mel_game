import * as THREE from "three";
import { LabModels } from "./LabModels";
import { CollisionWorld } from "../collision";
/** Authored equipment assemblies, all installed at construction; no quest-controlled clutter. */
export function dressLab(
  scene: THREE.Scene,
  m: LabModels,
  world: CollisionWorld,
) {
  const M = m.m,
    g = new THREE.Group();
  g.name = "Installed scientific equipment / static instancing";
  scene.add(g);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = M.steel,
    solid = false,
  ) => {
    const b = m.box(g, x, y, z, w, h, d, mat);
    if (solid) world.addBox(x, y, z, w, h, d, "Оборудование комплекса");
    return b;
  };
  const table = (x: number, z: number, type: string) => {
    m.table(g, x, z, type);
    world.addBox(x, 0.54, z, 2.8, 1.08, 1.25, "Исследовательский стол");
  };
  const chair = (x: number, z: number, angle = 0) => {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = angle;
    g.add(c);
    m.cyl(c, 0, 0.3, 0, 0.045, 0.6);
    m.box(c, 0, 0.58, 0, 0.45, 0.08, 0.45, M.rubber);
    m.box(c, 0, 0.86, 0.22, 0.45, 0.5, 0.07, M.plastic);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      m.tube(
        c,
        v(0, 0.12, 0),
        v(Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3),
        0.025,
      );
      m.orb(
        c,
        Math.cos(a) * 0.3,
        0.04,
        Math.sin(a) * 0.3,
        0.05,
        0.04,
        0.05,
        M.dark,
      );
    }
  };
  const tank = (x: number, z: number, color: THREE.Material) => {
    m.cyl(g, x, 1.1, z, 0.6, 2, M.steel);
    m.orb(g, x, 2.1, z, 0.6, 0.25, 0.6, M.steel);
    m.cyl(g, x, 1.1, z, 0.61, 0.24, color);
    m.cyl(g, x, 2.4, z, 0.08, 0.4, M.brass);
    for (const side of [-1, 1])
      box(x + side * 0.4, 0.2, z, 0.08, 0.4, 0.6, M.dark);
    world.addBox(x, 1.3, z, 1.2, 2.6, 1.2, "Криогенный бак");
    m.tube(g, v(x, 2.6, z), v(x, 3.5, z), 0.09);
    m.tube(g, v(x, 3.5, z), v(x + 2, 3.5, z), 0.09);
  };
  // Security booth and visitor waiting area leave the central exit corridor unobstructed.
  box(-6, 1, -8.8, 6, 0.12, 1.4, M.white, true);
  for (const x of [-8, -4]) {
    box(x, 0.5, -8.8, 0.12, 1, 1.2);
    box(x, 1.85, -9.4, 0.07, 1.6, 0.07);
  }
  box(-6, 2.3, -9.4, 5.8, 1.2, 0.025, M.glass);
  for (const x of [-7.4, -5.8, -4.2]) {
    box(x, 1.45, -9, 0.95, 0.6, 0.18, M.dark);
    m.label(g, "03 / ОХРАНА\nНЕТ СИГНАЛА", x, 1.45, -8.9, 0.83, 0.45);
  }
  for (const x of [5, 6.2, 7.4]) {
    chair(x, -8, Math.PI);
    box(x, 0.85, -8.5, 0.04, 1.4, 0.04, M.steel);
  }
  m.label(
    g,
    "КОМПЛЕКС ЭКСПЕРИМЕНТАЛЬНЫХ СИСТЕМ\nПОСЕТИТЕЛЯМ ДАЛЕЕ ВХОД ВОСПРЕЩЁН",
    6,
    2.7,
    -11.84,
    5,
    0.85,
    "#d2ab68",
  );
  m.label(g, "ЭВАКУАЦИЯ / ЛИФТ НЕ ОТВЕЧАЕТ", 0, 3.25, 7.8, 5, 0.5);
  // Overhead cable trays with visible sagging cable segments, not floor obstructions.
  for (let z = -130; z < -39; z += 5) {
    box(3.5, 3.65, z, 0.5, 0.1, 4.8, M.steel);
    for (const x of [3.35, 3.5, 3.65])
      m.tube(g, v(x, 3.77, z - 2.4), v(x, 3.77, z + 2.4), 0.025, M.rubber);
    for (const dz of [-1.5, 1.5])
      box(3.5, 3.95, z + dz, 0.025, 0.6, 0.65, M.steel);
  }
  for (let z = -35; z < -12; z += 4) {
    for (const side of [-1, 1]) {
      m.tube(
        g,
        v(side * 3.7, 0.6, z - 1.8),
        v(side * 3.7, 0.6, z + 1.8),
        0.09,
        M.steel,
      );
      m.cyl(g, side * 3.7, 0.6, z, 0.13, 0.1, M.brass).rotation.x = Math.PI / 2;
    }
    box(0, 0.008, z, 7.5, 0.012, 0.18, M.rubber);
  }
  // First laboratory: two research islands, specimen rack, rolling stools, sample trays.
  for (const [x, z, type] of [
    [-6, -50, "terminal"],
    [6, -43, "scope"],
    [6, -48, "centrifuge"],
  ] as [number, number, string][])
    table(x, z, type);
  for (const [x, z] of [
    [-6, -51.2],
    [6, -44.3],
    [6, -49.3],
  ])
    chair(x, z);
  // Cryogenics: blue piping, pressure vessels, refrigeration reservoirs.
  for (const [x, z] of [
    [-27, -100],
    [-24, -100],
    [-10, -83],
  ])
    tank(x, z, M.cyan);
  for (const x of [-25, -22, -19]) {
    m.tube(g, v(x, 3.25, -101), v(x, 3.25, -88), 0.07, M.steel);
    for (const z of [-99, -95, -91])
      m.cyl(g, x, 3.25, z, 0.1, 0.08, M.brass).rotation.x = Math.PI / 2;
  }
  table(-11, -84, "terminal");
  m.label(
    g,
    "A / КРИОГЕНИКА\nТЕМПЕРАТУРА −72 °C",
    -18,
    2.8,
    -101.8,
    6,
    0.8,
    "#85d0e0",
  );
  box(-18, 0.02, -97, 3, 0.025, 3, M.rubber);
  // Resonance lab: concentric coils surrounding an insulated bed, diagnostic consoles.
  const coil = new THREE.Group();
  coil.position.set(13, 0, -107);
  g.add(coil);
  m.box(coil, 0, 0.35, 0, 4, 0.7, 4, M.dark);
  for (let i = 0; i < 4; i++) {
    const ring = m.part(
      coil,
      m.ring,
      M.brass,
      [0, 1.8, 0],
      [1 + i * 0.27, 1 + i * 0.27, 1 + i * 0.27],
    );
    ring.rotation.x = i % 2 ? Math.PI / 2 : 0;
    ring.rotation.y = i % 2 ? 0 : Math.PI / 2;
  }
  m.orb(coil, 0, 1.8, 0, 0.45, 0.45, 0.45, M.cyan);
  world.addBox(13, 1.8, -107, 4, 3.6, 4, "Резонансная установка");
  for (let i = 0; i < 3; i++) m.cyl(g, 8 + i * 0.6, 1, -96, 0.16, 2, M.brass);
  table(13, -97, "terminal");
  chair(13, -98.4);
  m.label(
    g,
    "B / РЕЗОНАНС\nПОЛЕ ПИТАЕТСЯ АВТОНОМНО",
    18,
    2.8,
    -111.8,
    6,
    0.8,
    "#af9cdc",
  );
  // Quarantine: medical berth, shielded observation glass, restraint mechanisms.
  for (const x of [-26, -11]) {
    box(x, 0.6, -117, 1.6, 0.18, 3, M.white, true);
    for (const side of [-1, 1])
      box(x + side * 0.7, 0.3, -117, 0.06, 0.6, 2.5, M.steel);
    box(x, 0.76, -118, 0.9, 0.16, 0.6, M.rubber);
    for (let i = 0; i < 3; i++)
      box(x, 0.73, -117.5 + i * 0.7, 1.65, 0.04, 0.1, M.dark);
  }
  m.label(
    g,
    "C / КАРАНТИН\nНЕ СНИМАТЬ МЕХАНИЧЕСКИЕ СКОБЫ",
    -18,
    2.8,
    -129.8,
    7,
    0.8,
    "#d5b973",
  );
  // Charging station service bay: capacitor banks, oscilloscope and distribution bus.
  for (const z of [-62, -65, -68]) {
    tank(-24, z, M.amber);
  }
  table(-19, -72, "terminal");
  chair(-19, -70.6, Math.PI);
  for (let i = 0; i < 4; i++) {
    box(-8, 1.3, -60.5 - i * 2.5, 1.2, 2.6, 1.2, M.dark, true);
    for (let j = 0; j < 5; j++)
      box(-7.38, 0.4 + j * 0.4, -60.5 - i * 2.5, 0.025, 0.08, 0.8, M.amber);
  }
  m.label(
    g,
    "ЗАРЯДНАЯ СТАНЦИЯ / ЗАМКНУТЫЙ ЦИКЛ\nНЕ ТРЕБУЕТ РАСХОДНЫХ МАТЕРИАЛОВ",
    -16,
    3.1,
    -75.8,
    7,
    0.8,
  );
  // Insectarium includes collection tables and wall-grown silk patches, not identical tube rooms.
  table(27, -74, "scope");
  for (const z of [-62, -72, -85]) {
    for (let j = 0; j < 4; j++) {
      const x = 29.6;
      const patch = m.orb(
        g,
        x,
        0.25 + j * 0.4,
        z + j * 0.2,
        0.025,
        0.18,
        0.35,
        M.bio,
      );
      patch.rotation.x = j * 0.3;
    }
  }
  // Biological wall stains are flattened geometry against specific surfaces, never blocking the floor.
  for (const [x, z] of [
    [-9.85, -51],
    [-29.85, -122],
    [29.85, -87],
  ])
    for (let i = 0; i < 7; i++)
      m.orb(
        g,
        x,
        0.3 + i * 0.3,
        z + Math.sin(i * 2) * 0.4,
        0.025,
        0.26,
        0.45,
        M.bio,
      );
  // Hangar landing pad is a non-directional safety marking, not a path or permanent arrows.
  const mark = new THREE.MeshStandardMaterial({
    color: 0xb5a566,
    roughness: 0.88,
  });
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const segment = box(
      Math.cos(a) * 7,
      0.012,
      -179 + Math.sin(a) * 7,
      0.65,
      0.015,
      0.14,
      i % 3 ? mark : M.dark,
    );
    segment.rotation.y = -a - Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    const x = side * 13;
    for (const z of [-171, -178]) {
      box(x, 0.2, z, 5, 0.4, 2, M.dark, true);
      box(x, 1, z, 4.5, 1.2, 1.7, M.plastic, true);
      for (let j = 0; j < 4; j++) {
        box(x - 1.8 + j * 1.2, 1.7, z, 1, 0.15, 1.8, M.steel);
      }
    } // maintenance arm and gantry away from central route
    box(side * 8, 3.9, -182, 0.3, 7.8, 0.4, M.steel, true);
    box(side * 6, 7.5, -182, 4, 0.25, 0.4, M.steel);
    m.tube(g, v(side * 8, 7.3, -182), v(side * 5, 4, -182), 0.035, M.rubber);
    for (let i = 0; i < 8; i++) {
      box(side * 8, 0.5 + i * 0.8, -181.7, 0.6, 0.05, 0.1, M.brass);
    }
    table(side * 15, -194, "terminal");
  }
  // Equipment overhead: gantry spine, hoist and service hoses.
  box(0, 8.2, -194, 40, 0.45, 0.7, M.steel);
  box(0, 7.9, -194, 1.4, 0.5, 1.1, M.dark);
  m.tube(g, v(0, 7.7, -194), v(0, 5.8, -194), 0.04, M.rubber);
  m.part(g, m.ring, M.brass, [0, 5.55, -194], [0.22, 0.22, 0.22]);
  m.label(
    g,
    "ЭКСПЕРИМЕНТАЛЬНЫЙ ТРАНСПОРТ\nМЕЖСЕЗОННЫЕ ИСПЫТАНИЯ / ДОПУСК НЕ ВЫДАН",
    0,
    5,
    -197.8,
    14,
    1.6,
    "#b7bda4",
  );
  m.batch(g);
  return g;
}
