import * as THREE from "three";
import type { LabModels } from "./LabModels";
import type { CollisionWorld } from "../collision";
import { hasLab, type LabSave } from "./LabState";
export const DRAIN_POINTS = [-22, -20, -18].map(
  (x) => new THREE.Vector3(x, 1.1, -86.9),
);
export const CAGE_STRIKE_POINT = new THREE.Vector3(-18, 1, -124.1);
export function drainSatisfied(s: LabSave, index: number) {
  return index === 1 ? !hasLab(s, "drain-1") : hasLab(s, "drain-" + index);
}
/** Stateful, physically authored quest equipment. Uses the legacy save flags verbatim. */
export class LabApparatus {
  readonly root = new THREE.Group();
  readonly cage = new THREE.Group();
  readonly wheels: THREE.Group[] = [];
  readonly lights: THREE.Mesh[] = [];
  readonly drains: THREE.Mesh[] = [];
  readonly clamps: THREE.Group[] = [];
  readonly gate = new THREE.Group();
  readonly courierDoor: THREE.Mesh;
  private courierCollider;
  private gateImpact = 0;
  private time = 0;
  constructor(
    readonly m: LabModels,
    readonly world: CollisionWorld,
    readonly s: LabSave,
    scene: THREE.Scene,
  ) {
    const M = m.m,
      g = this.root;
    scene.add(g);
    g.name = "Readable A/C mechanisms and concealed service bay";
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    for (let j = 0; j < 3; j++) {
      const x = DRAIN_POINTS[j].x;
      m.box(g, x, 0.58, -87.12, 0.8, 1.16, 0.5, M.dark);
      m.box(g, x, 1.13, -87.12, 1.02, 0.85, 0.2, M.white);
      const w = new THREE.Group();
      w.position.set(x, 1.1, -86.9);
      g.add(w);
      this.wheels.push(w);
      m.part(
        w,
        new THREE.TorusGeometry(0.23, 0.035, 10, 32),
        M.brass,
        [0, 0, 0],
        [1, 1, 1],
      );
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        m.tube(
          w,
          v(0, 0, 0),
          v(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0),
          0.018,
          M.steel,
        );
      }
      const hub = m.cyl(w, 0, 0, 0, 0.058, 0.1, M.dark);
      hub.rotation.x = Math.PI / 2;
      const pointer = m.box(w, 0, 0.19, 0.037, 0.035, 0.09, 0.025, M.white);
      pointer.name = "Valve position pointer";
      this.lights.push(
        m.orb(g, x + 0.36, 1.37, -86.96, 0.045, 0.045, 0.035, M.red),
      );
      m.label(
        g,
        ["I • СЛИВ / ОТКРЫТЬ", "II • ОБХОД / ЗАКРЫТЬ", "III • СЛИВ / ОТКРЫТЬ"][
          j
        ],
        x,
        1.86,
        -86.94,
        1.8,
        0.34,
        "#dfbc73",
      );
      m.label(g, "E — ПОВОРОТ", x, 0.65, -86.85, 0.68, 0.18);
      m.tube(g, v(x, 0.35, -87.1), v(x, 0.35, -88.4), 0.09, M.steel);
      m.cyl(g, x, 0.03, -88.4, 0.4, 0.04, M.dark);
      for (let k = 0; k < 6; k++)
        m.box(g, x - 0.28 + k * 0.11, 0.06, -88.4, 0.025, 0.012, 0.52, M.steel);
      // Transparent sight tubes show an actual falling coolant level after the manifold is correct.
      m.cyl(g, x + 0.68, 0.86, -87.1, 0.085, 1.45, M.glass);
      const fluid = m.cyl(g, x + 0.68, 0.86, -87.1, 0.06, 1.36, M.cyan.clone());
      this.drains.push(fluid);
      for (const y of [0.18, 1.55])
        m.cyl(g, x + 0.68, y, -87.1, 0.095, 0.06, M.steel);
      world.addBox(
        x,
        0.58,
        -87.15,
        0.85,
        1.16,
        0.25,
        "Дренажный пульт " + (j + 1),
      );
    }
    m.label(
      g,
      "КРИОКОНТУР A\nСЛИВЫ I + III — ОТКРЫТЬ / ОБХОД II — ЗАКРЫТЬ",
      -20,
      2.6,
      -87.2,
      5.8,
      0.65,
      "#b7e1df",
    );
    // Rear and side cage structure stays after the front protection has broken open.
    this.cage.position.set(-18, 0, -125);
    g.add(this.cage);
    for (const x of [-0.79, 0.79])
      for (const z of [-0.79, 0.79])
        m.box(this.cage, x, 1.06, z, 0.09, 2.12, 0.09, M.steel);
    for (const y of [0.15, 2.1])
      m.box(this.cage, 0, y, 0, 1.75, 0.1, 1.75, M.dark);
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1])
        m.cyl(
          this.cage,
          side * 0.78,
          1.1,
          -0.65 + i * 0.26,
          0.025,
          1.9,
          M.steel,
        );
    for (let i = 0; i < 6; i++)
      m.cyl(this.cage, -0.65 + i * 0.26, 1.1, -0.78, 0.025, 1.9, M.steel);
    this.gate.position.set(-0.8, 0, 0.83);
    this.cage.add(this.gate);
    for (const x of [0.4, 1.2]) {
      m.box(this.gate, x, 1.1, 0, 0.77, 1.85, 0.065, M.shell);
      m.box(this.gate, x, 1.1, 0.039, 0.69, 1.65, 0.017, M.dark);
      for (let j = 0; j < 5; j++) {
        const slash = m.box(
          this.gate,
          x - 0.2 + j * 0.1,
          0.56 + j * 0.19,
          0.056,
          0.23,
          0.035,
          0.015,
          M.amber,
        );
        slash.rotation.z = 0.65;
      }
    }
    m.label(
      this.gate,
      "СЪЁМНАЯ ЗАЩИТА\nМОНТИРОВКА • ЛКМ",
      0.8,
      1.55,
      0.065,
      1.3,
      0.4,
      "#edc675",
    );
    for (let i = 0; i < 4; i++) {
      const clamp = new THREE.Group();
      clamp.position.set(i % 2 ? 1.43 : 0.17, i < 2 ? 0.55 : 1.8, 0.1);
      this.gate.add(clamp);
      this.clamps.push(clamp);
      m.box(clamp, 0, 0, 0, 0.29, 0.12, 0.09, M.brass);
      for (const x of [-0.09, 0.09]) {
        const b = m.cyl(clamp, x, 0, 0.06, 0.025, 0.018, M.steel);
        b.rotation.x = Math.PI / 2;
      }
      const crack = m.box(clamp, 0, 0, 0.058, 0.014, 0.11, 0.012, M.rubber);
      crack.rotation.z = 0.4;
    }
    world.addBox(-18, 1, -125, 1.6, 2, 1.6, "Клетка ядра C");
    m.label(
      g,
      "C / ЗАЩИТА ЯДРА\n4 АВАРИЙНЫЕ СКОБЫ • СБИТЬ ИНСТРУМЕНТОМ",
      -18,
      2.65,
      -124.2,
      3.8,
      0.65,
      "#d9b473",
    );
    // Opaque service alcove: the Courier is physically inside from scene construction.
    const wall = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => {
      m.box(g, x, y, z, w, h, d, M.wall);
      world.addBox(x, y, z, w, h, d, "Закрытый служебный отсек");
    };
    wall(13.2, 2, -190.5, 0.24, 4, 7);
    wall(16.1, 2, -194, 6, 4, 0.24);
    wall(16.1, 2, -188, 6, 4, 0.24);
    wall(16.1, 4, -190.5, 6, 0.22, 7);
    wall(19.1, 2, -193, 0.24, 4, 2);
    wall(19.1, 2, -188.5, 0.24, 4, 1);
    wall(19.1, 3.55, -190.5, 0.24, 0.9, 3);
    this.courierDoor = m.box(g, 19.1, 1.55, -190.5, 0.2, 3.1, 3, M.shell);
    this.courierCollider = world.addBox(
      19.1,
      1.55,
      -190.5,
      0.22,
      3.1,
      3,
      "Дверь служебного отсека",
    );
    const sign = m.label(
      g,
      "СЛУЖЕБНЫЙ ОТСЕК\nАВТОМАТИЧЕСКИЙ ЗАТВОР",
      19.24,
      3.5,
      -190.5,
      2.4,
      0.45,
    );
    sign.rotation.y = Math.PI / 2;
    this.update(0);
  }
  strike() {
    this.gateImpact = 1;
  }
  update(dt: number) {
    this.time += dt;
    this.gateImpact = Math.max(0, this.gateImpact - dt * 3);
    const s = this.s,
      M = this.m.m;
    this.wheels.forEach((w, i) => {
      const open = hasLab(s, "drain-" + i);
      w.rotation.z = THREE.MathUtils.damp(
        w.rotation.z,
        open ? Math.PI * 0.75 : 0,
        6,
        dt || 1,
      );
      this.lights[i].material = drainSatisfied(s, i) ? M.green : M.red;
      const fluid = this.drains[i],
        t = THREE.MathUtils.damp(
          fluid.scale.y,
          hasLab(s, "a-ready") ? 0.06 : 1.36,
          1,
          dt || 1,
        );
      fluid.scale.y = t;
      fluid.position.y = 0.18 + t / 2;
    });
    const ready = hasLab(s, "c-ready");
    this.gate.rotation.y = THREE.MathUtils.damp(
      this.gate.rotation.y,
      ready ? -Math.PI * 0.64 : 0,
      3,
      dt || 1,
    );
    this.gate.rotation.z = Math.sin(this.time * 65) * this.gateImpact * 0.025;
    this.clamps.forEach((c, i) => {
      const broken = s.cageHits > i;
      const target = broken ? 1 : 0;
      c.userData.fall = THREE.MathUtils.damp(
        c.userData.fall ?? target,
        target,
        7,
        dt || 1,
      );
      const t = c.userData.fall;
      c.position.y = (i < 2 ? 0.55 : 1.8) * (1 - t) + 0.2 * t;
      c.rotation.z = t * (i % 2 ? 1 : -1) * 1.8;
      c.position.z = 0.1 + t * 0.2;
    });
    this.world.colliders.find((c) => c.name === "Клетка ядра C")!.enabled =
      !ready;
    const allowed =
      s.installed.length === 3 && s.nav && s.coolant === 2 && s.hatch;
    this.courierDoor.position.y = THREE.MathUtils.damp(
      this.courierDoor.position.y,
      allowed ? 4.9 : 1.55,
      3,
      dt || 1,
    );
    this.courierCollider.enabled = this.courierDoor.position.y < 4.3;
  }
}
