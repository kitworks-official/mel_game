import * as THREE from "three";
import { CollisionWorld, type Collider } from "../collision";
import { LabModels } from "./LabModels";
export const LAB_ROOMS = [
  {
    id: "lobby",
    name: "ВЕСТИБЮЛЬ / ПОСТ ОХРАНЫ",
    x: -10,
    z: -12,
    w: 20,
    d: 20,
  },
  { id: "locks", name: "ДЕЗИНФЕКЦИЯ / 01–03", x: -4, z: -38, w: 8, d: 26 },
  { id: "first", name: "ПЕРВИЧНЫЕ ИССЛЕДОВАНИЯ", x: -10, z: -58, w: 20, d: 20 },
  {
    id: "prototype",
    name: "ПРОТОТИП / ФОГОИНАТОР-3000",
    x: 10,
    z: -58,
    w: 20,
    d: 16,
  },
  { id: "spine", name: "СЛУЖЕБНЫЙ КОРИДОР", x: -5, z: -138, w: 10, d: 80 },
  {
    id: "station",
    name: "ЗАРЯДНАЯ / ЭНЕРГООБЕСПЕЧЕНИЕ",
    x: -28,
    z: -76,
    w: 23,
    d: 18,
  },
  { id: "insect", name: "ИНСЕКТАРИЙ / ВИВАРИЙ", x: 5, z: -90, w: 25, d: 32 },
  {
    id: "a",
    name: "ЛАБОРАТОРИЯ A / КРИОГЕНИКА",
    x: -30,
    z: -102,
    w: 25,
    d: 22,
  },
  { id: "b", name: "ЛАБОРАТОРИЯ B / РЕЗОНАНС", x: 5, z: -112, w: 25, d: 18 },
  { id: "c", name: "ЛАБОРАТОРИЯ C / КАРАНТИН", x: -30, z: -130, w: 25, d: 24 },
  { id: "vent", name: "ТЕХНИЧЕСКАЯ ВЕНТИЛЯЦИЯ", x: -34, z: -130, w: 4, d: 32 },
  { id: "arena", name: "КОНТРОЛЬ АНГАРА", x: -18, z: -160, w: 36, d: 22 },
  {
    id: "hangar",
    name: "АНГАР / МЕЖСЕЗОННЫЙ ТРАНСПОРТ",
    x: -23,
    z: -198,
    w: 46,
    d: 38,
  },
];
export const PORTALS = [
  { x: 0, z: -12, r: 2.4 },
  { x: 0, z: -38, r: 2.4 },
  { x: 0, z: -58, r: 3 },
  { x: 10, z: -49, r: 2.5 },
  { x: -5, z: -66, r: 2.5 },
  { x: 5, z: -64, r: 2.5 },
  { x: 5, z: -86, r: 2 },
  { x: -5, z: -90, r: 2.5 },
  { x: 5, z: -103, r: 2.5 },
  { x: -5, z: -118, r: 2.5 },
  { x: -30, z: -100, r: 1.2 },
  { x: -30, z: -118, r: 1.2 },
  { x: 0, z: -138, r: 3.5 },
  { x: 0, z: -160, r: 4 },
];
export const VENTS: Record<string, [number, number]> = {
  first: [-7, -54],
  station: [-25, -73],
  insect: [26, -61],
  insect2: [26, -86],
  a: [-26, -98],
  b: [26, -108],
  c: [-26, -126],
  arenaL: [-15, -155],
  arenaR: [15, -155],
  hangarL: [-19, -187],
  hangarR: [19, -187],
};
export const labRoomHeight = (id: string) =>
  id === "hangar" ? 9 : id === "arena" ? 6 : id === "vent" ? 1.05 : 4.4;
export interface LabWallUnit {
  x: number;
  z: number;
  axis: "x" | "z";
  bottom: number;
  top: number;
  room: string;
}
/** One owner per floor cell, one partition per shared edge. A low duct must never
 * determine the height of the adjoining laboratory wall. Portals retain lintels. */
export function labWallUnits(): LabWallUnit[] {
  const at = (x: number, z: number) =>
    LAB_ROOMS.find(
      (r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d,
    );
  const result: LabWallUnit[] = [];
  for (const r of LAB_ROOMS)
    for (let x = r.x; x < r.x + r.w; x++)
      for (let z = r.z; z < r.z + r.d; z++) {
        if (at(x + 0.5, z + 0.5) !== r) continue;
        for (const [dx, dz] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const n = at(x + 0.5 + dx, z + 0.5 + dz);
          if (n === r || (n && LAB_ROOMS.indexOf(n) < LAB_ROOMS.indexOf(r)))
            continue;
          const px = x + 0.5 + dx * 0.5,
            pz = z + 0.5 + dz * 0.5;
          const portal =
            n && PORTALS.find((p) => Math.hypot(p.x - px, p.z - pz) < p.r);
          const bottom = portal ? (portal.x === -30 ? 1.05 : 3.2) : 0;
          const top = Math.max(
            labRoomHeight(r.id),
            n ? labRoomHeight(n.id) : 0,
          );
          if (top > bottom)
            result.push({
              x: px,
              z: pz,
              axis: dx ? "z" : "x",
              bottom,
              top,
              room: r.id,
            });
        }
      }
  return result;
}
export interface LabDoor {
  mesh: THREE.Group;
  collider: Collider;
  x: number;
  z: number;
  openness: number;
  width: number;
  axis: "x" | "z";
  key: string;
}
export interface LabWeb {
  mesh: THREE.Group;
  collider: Collider;
  id: string;
  point: THREE.Vector3;
  burn: number;
}
export function createLabLayout(
  scene: THREE.Scene,
  world: CollisionWorld,
  m: LabModels,
) {
  const M = m.m,
    staticRoot = new THREE.Group();
  scene.add(staticRoot);
  const groups = new Map<string, THREE.Group>();
  for (const r of LAB_ROOMS) {
    const g = new THREE.Group();
    g.name = r.name;
    groups.set(r.id, g);
    staticRoot.add(g);
  }
  const wallUnits = labWallUnits();
  const box = (
    g: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    solid = false,
  ) => {
    const mesh = m.box(g, x, y, z, w, h, d, material);
    if (solid) world.addBox(x, y, z, w, h, d, "Научный комплекс / " + g.name);
    return mesh;
  };
  for (const r of LAB_ROOMS) {
    const g = groups.get(r.id)!,
      height = labRoomHeight(r.id);
    box(
      g,
      r.x + r.w / 2,
      -0.12,
      r.z + r.d / 2,
      r.w,
      0.24,
      r.d,
      r.id === "vent" ? M.steel : M.floor,
    );
    if (r.id === "hangar") {
      // Real launch opening; the transport never travels through a solid roof.
      for (const side of [-1, 1])
        box(g, side * 14, 9.1, -179, 18, 0.2, 38, M.dark, true);
      box(g, 0, 9.1, -194, 10, 0.2, 8, M.dark, true);
      box(g, 0, 9.1, -164, 10, 0.2, 8, M.dark, true);
      for (let y = 11; y < 56; y += 5) {
        for (const side of [-1, 1]) {
          box(g, side * 5.35, y, -179, 0.35, 0.35, 22, M.steel);
          box(g, 0, y, -179 + side * 11, 10.8, 0.35, 0.35, M.steel);
        }
        m.label(g, "ШАХТА / " + Math.round(y), 0, y, -189.8, 4, 0.6);
      }
    } else
      box(
        g,
        r.x + r.w / 2,
        height + 0.1,
        r.z + r.d / 2,
        r.w,
        0.2,
        r.d,
        M.dark,
        true,
      );
    // Merge only units with identical vertical extents: solid walls and doorway
    // lintels cannot accidentally erase one another or leave ceiling-height holes.
    const lines = new Map<string, LabWallUnit[]>();
    for (const unit of wallUnits.filter((u) => u.room === r.id)) {
      const key = [
        unit.axis,
        unit.axis === "z" ? unit.x : unit.z,
        unit.bottom,
        unit.top,
      ].join(":");
      const list = lines.get(key) ?? [];
      list.push(unit);
      lines.set(key, list);
    }
    for (const units of lines.values()) {
      units.sort((a, b) => (units[0].axis === "x" ? a.x - b.x : a.z - b.z));
      let i = 0;
      while (i < units.length) {
        const first = units[i];
        let j = i + 1;
        while (
          j < units.length &&
          Math.hypot(units[j].x - units[j - 1].x, units[j].z - units[j - 1].z) <
            1.01
        )
          j++;
        const len = j - i,
          cx = (first.x + units[j - 1].x) / 2,
          cz = (first.z + units[j - 1].z) / 2;
        box(
          g,
          cx,
          (first.top + first.bottom) / 2,
          cz,
          first.axis === "x" ? len : 0.24,
          first.top - first.bottom,
          first.axis === "z" ? len : 0.24,
          M.wall,
          true,
        );
        box(
          g,
          cx,
          first.bottom === 0 ? 0.25 : first.bottom + 0.08,
          cz,
          first.axis === "x" ? len + 0.01 : 0.29,
          0.22,
          first.axis === "z" ? len + 0.01 : 0.29,
          M.dark,
        );
        box(
          g,
          cx,
          Math.max(2.5, first.bottom + 0.3),
          cz,
          first.axis === "x" ? len + 0.01 : 0.28,
          0.12,
          first.axis === "z" ? len + 0.01 : 0.28,
          r.id === "a" ? M.cyan : r.id === "c" ? M.amber : M.plastic,
        );
        i = j;
      }
    }
    if (r.id !== "vent") {
      m.label(
        g,
        r.name,
        r.x + r.w / 2,
        3.1,
        r.z + 0.16,
        Math.min(5, r.w - 1),
        0.65,
      );
      for (let z = r.z + 3; z < r.z + r.d; z += 6) {
        for (const side of [-1, 1]) {
          const x = r.x + r.w / 2 + side * (r.w / 2 - 0.45);
          box(g, x, height - 0.5, z, 0.2, 0.12, 3, M.steel);
          box(
            g,
            x,
            height - 0.58,
            z,
            0.12,
            0.025,
            2.7,
            r.id === "lobby" || r.id === "locks" ? M.red : M.cyan,
          );
          m.cyl(g, x, height - 0.2, z, 0.08, 3, M.steel).rotation.x =
            Math.PI / 2;
        }
      }
    }
  }
  for (const p of PORTALS) {
    if (p.x === -30) continue;
    const g = staticRoot;
    const vertical = Math.abs(p.x) === 5 || p.x === 10,
      w = p.r * 2;
    for (const side of [-1, 1])
      box(
        g,
        p.x + (vertical ? 0 : (side * w) / 2),
        1.6,
        p.z + (vertical ? (side * w) / 2 : 0),
        vertical ? 0.35 : 0.22,
        3.2,
        vertical ? 0.22 : 0.35,
        M.steel,
      );
    box(
      g,
      p.x,
      3.25,
      p.z,
      vertical ? 0.35 : w,
      0.28,
      vertical ? w : 0.35,
      M.steel,
    );
  }
  // Scientifically placed furniture, varied by room function, with matching collisions.
  const table = (id: string, x: number, z: number, type: string) => {
    m.table(groups.get(id)!, x, z, type);
    world.addBox(x, 0.54, z, 2.8, 1.08, 1.25, "Лабораторный стол");
  };
  table("lobby", -6, -6, "terminal");
  m.cabinet(groups.get("lobby")!, -8, -10);
  world.addBox(-8, 1.1, -10, 1.5, 2.2, 0.65, "Шкаф охраны");
  m.label(
    groups.get("lobby")!,
    "ПОСТ ОХРАНЫ\nПРОПУСКА / ЖУРНАЛ",
    -6,
    2.5,
    -10.8,
    4,
    0.8,
  );
  table("first", -6, -43, "scope");
  table("first", 6, -54, "centrifuge");
  table("prototype", 19, -54, "terminal");
  table("prototype", 26, -46, "scope");
  for (const [id, x, z] of [
    ["a", -25, -84],
    ["a", -12, -98],
    ["b", 24, -98],
    ["b", 23, -108],
    ["c", -25, -110],
    ["c", -12, -126],
  ] as [string, number, number][])
    table(
      id,
      x,
      z,
      id === "a" ? "centrifuge" : id === "b" ? "terminal" : "scope",
    );
  for (const [id, x, z] of [
    ["a", -26, -94],
    ["c", -25, -123],
    ["insect", 24, -68],
    ["insect", 24, -77],
    ["insect", 10, -76],
    ["insect", 10, -85],
  ] as [string, number, number][]) {
    m.chamber(groups.get(id)!, x, z, id === "insect");
    world.addBox(x, 1.3, z, 2, 2.6, 2, "Исследовательская камера");
  }
  for (const r of LAB_ROOMS.filter((r) =>
    ["first", "a", "b", "c", "station"].includes(r.id),
  )) {
    for (let i = 0; i < 2; i++) {
      const x = r.x + 2 + i * 2;
      m.cabinet(groups.get(r.id)!, x, r.z + 1);
      world.addBox(x, 1.1, r.z + 1, 1.5, 2.2, 0.65, "Научный шкаф");
    }
  }
  for (const [id, [x, z]] of Object.entries(VENTS)) {
    const room = LAB_ROOMS.find(
      (r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d,
    )!;
    const ceiling = labRoomHeight(room.id);
    const vent = m.vent(staticRoot, x, z, ceiling);
    vent.name = "Потолочный воздуховод / " + id;
    world.addBox(x, 2.6, z, 1.6, 0.9, 0.65, "Вентиляционный канал " + id);
    world.addBox(
      x,
      (3.05 + ceiling) / 2,
      z,
      0.9,
      ceiling - 3.05,
      0.58,
      "Стояк вентиляции " + id,
    );
  }
  // Pipe manifolds and electrical equipment: no random blocking clutter.
  for (const [id, x, z] of [
    ["station", -26, -62],
    ["a", -27, -88],
    ["b", 27, -103],
    ["c", -28, -116],
  ] as [string, number, number][]) {
    const g = groups.get(id)!;
    box(g, x, 1.3, z, 1.1, 2.6, 0.6, M.steel, true);
    m.label(g, "ВЫСОКОЕ НАПРЯЖЕНИЕ", x, 1.6, z + 0.31, 1, 0.3, "#d6bd62");
    for (let i = 0; i < 3; i++) {
      m.tube(
        g,
        new THREE.Vector3(x - 0.3 + i * 0.3, 2.6, z),
        new THREE.Vector3(x - 0.3 + i * 0.3, 3.7, z),
        0.045,
        M.rubber,
      );
      m.orb(g, x - 0.3 + i * 0.3, 2.1, z + 0.33, 0.035, 0.035, 0.025, M.amber);
    }
  }
  // Fixed crate shelter for Courier: present before mission 10, grounded pallets.
  for (let i = 0; i < 3; i++) {
    const x = 12 + i * 2.2;
    box(staticRoot, x, 0.12, -188, 2, 0.24, 2, M.dark, true);
    for (let h = 0; h < 2; h++) {
      box(staticRoot, x, 0.75 + h * 1.1, -188, 1.8, 1.05, 1.8, M.plastic, true);
      for (const dx of [-0.7, 0.7])
        box(
          staticRoot,
          x + dx,
          0.75 + h * 1.1,
          -187.08,
          0.06,
          1.05,
          0.025,
          M.brass,
        );
    }
  }
  for (const side of [-1, 1])
    for (let z = -194; z < -162; z += 8) {
      box(staticRoot, side * 21.8, 4.5, z, 0.5, 9, 0.7, M.steel, true);
      box(staticRoot, side * 21.8, 1, z + 0.38, 0.55, 2, 0.025, M.amber);
    }
  const doors: LabDoor[] = [];
  function door(
    key: string,
    x: number,
    z: number,
    width: number,
    axis: "x" | "z" = "x",
  ) {
    const mesh = new THREE.Group();
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    m.box(
      mesh,
      0,
      1.6,
      0,
      axis === "x" ? width : 0.2,
      3.2,
      axis === "z" ? width : 0.2,
      M.steel,
    );
    m.label(
      mesh,
      key,
      0,
      2,
      0.115,
      axis === "x" ? Math.min(width - 1, 3) : 0.18,
      0.4,
    );
    const collider = world.addBox(
      x,
      1.6,
      z,
      axis === "x" ? width : 0.2,
      3.2,
      axis === "z" ? width : 0.2,
      key,
    );
    const d = { mesh, collider, x, z, width, axis, key, openness: 0 };
    doors.push(d);
    return d;
  }
  door("ПРОПУСК", 0, -12, 4.8);
  for (let i = 0; i < 3; i++) door("ШЛЮЗ " + (i + 1), 0, -20 - i * 8, 8);
  door("ОБУЧЕНИЕ", 0, -58, 6);
  door("ТРИ ЯДРА", 0, -138, 7);
  door("СТРАЖ", 0, -160, 8);
  const webs: LabWeb[] = [];
  function web(id: string, x: number, z: number, width: number) {
    const mesh = new THREE.Group();
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const mat = new THREE.LineBasicMaterial({
      color: 0xb0c1b0,
      transparent: true,
      opacity: 0.65,
    });
    const points: THREE.Vector3[] = [];
    const cy = 1.7;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      points.push(
        new THREE.Vector3(0, cy, 0),
        new THREE.Vector3(
          (Math.cos(a) * width) / 2,
          cy + Math.sin(a) * 1.65,
          0,
        ),
      );
    }
    for (let r = 1; r <= 8; r++)
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12,
          b = ((i + 1) * Math.PI) / 12;
        points.push(
          new THREE.Vector3(
            (((Math.cos(a) * width) / 2) * r) / 8,
            cy + (Math.sin(a) * 1.65 * r) / 8,
            0.02,
          ),
          new THREE.Vector3(
            (((Math.cos(b) * width) / 2) * r) / 8,
            cy + (Math.sin(b) * 1.65 * r) / 8,
            0.02,
          ),
        );
      }
    mesh.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(points),
        mat,
      ),
    );
    const collider = world.addBox(x, 1.7, z, width, 3.4, 0.14, "Паутина " + id);
    webs.push({
      mesh,
      collider,
      id,
      point: new THREE.Vector3(x, 1.7, z),
      burn: 0,
    });
  }
  // Insectarium subdivided into different halls, only doorway webs block, not the service return route.
  for (const z of [-70, -81]) {
    for (const side of [-1, 1])
      box(staticRoot, 17.5 + side * 9, 2.2, z, 7, 4.4, 0.2, M.wall, true);
    box(staticRoot, 17.5, 3.9, z, 11, 0.9, 0.2, M.steel, true);
  }
  web("insect-1", 17.5, -70, 11);
  web("insect-2", 17.5, -81, 11);
  web("secret", -18, -121, 4);
  for (const side of [-1, 1])
    box(staticRoot, -18 + side * 3, 2.2, -121, 2, 4.4, 0.2, M.wall, true);
  // This quarantine screen is a real ceiling-supported partition, not two
  // unfinished three-metre wall stubs floating below the laboratory ceiling.
  box(staticRoot, -18, 3.9, -121, 4, 1, 0.2, M.wall, true);
  for (const x of [-22, -20, -16, -14])
    box(staticRoot, x, 2.2, -121, 0.09, 4.4, 0.25, M.steel);
  box(staticRoot, -18, 3.4, -121, 4, 0.09, 0.27, M.steel);
  // Biological traces and suspended cocoons are visibly attached by threads.
  for (const [x, z, s] of [
    [27, -65, 0.5],
    [8, -73, 0.7],
    [27, -83, 0.9],
    [-28, -120, 0.6],
  ]) {
    m.orb(staticRoot, x, 2.6, z, s, 1, s, M.bio);
    m.tube(
      staticRoot,
      new THREE.Vector3(x, 3.5, z),
      new THREE.Vector3(x, 4.4, z),
      0.025,
      M.white,
    );
  }
  m.batch(staticRoot);
  return { doors, webs, staticRoot, rooms: LAB_ROOMS };
}
