import * as THREE from "three";
import type { LabModels } from "./LabModels";
/** Side silhouette follows the supplied reference; every surface has real thickness. */
export function buildFogoinator(m: LabModels) {
  const g = new THREE.Group(),
    M = m.m;
  g.name = "ФОГОИНАТОР-3000 / handless instrument";
  const outline = (inset: number, depth: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    s.moveTo(-1.75 + inset, -0.3 + inset);
    s.lineTo(1.13 - inset, -0.3 + inset);
    s.lineTo(1.75 - inset, 0.3 - inset);
    s.lineTo(-1.04 + inset, 0.3 - inset);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 3,
      steps: 1,
    });
    geo.translate(0, 0, -depth / 2);
    const mesh = new THREE.Mesh(geo, mat);
    g.add(mesh);
    return mesh;
  };
  outline(0, 0.32, M.dark);
  outline(0.045, 0.35, M.shell);
  // Layered side skins and inset fasteners make seams legible without destroying the silhouette.
  for (const side of [-1, 1]) {
    const panel = outline(0.095, 0.018, M.dark);
    panel.position.z = side * 0.186;
    for (let i = 0; i < 7; i++) {
      const slot = m.box(
        g,
        -0.8 + i * 0.12,
        0.18,
        side * 0.205,
        0.052,
        0.07,
        0.016,
        M.rubber,
      );
      slot.rotation.z = -0.3;
    }
    for (const x of [-0.95, -0.35, 1.18])
      for (const y of [-0.21, 0.21]) {
        const screw = m.cyl(g, x, y, side * 0.216, 0.018, 0.012, M.steel);
        screw.rotation.x = Math.PI / 2;
        m.box(g, x, y, side * 0.225, 0.018, 0.003, 0.005, M.dark);
      }
    // Main reactor is a square, broad block integrated through the casing.
    m.box(g, 0.43, 0, side * 0.22, 0.86, 0.86, 0.12, M.dark);
    m.box(g, 0.43, 0, side * 0.292, 0.79, 0.79, 0.025, M.shell);
    const recess = m.cyl(g, 0.43, 0, side * 0.315, 0.342, 0.022, M.rubber);
    recess.rotation.x = Math.PI / 2;
    for (const [radius, material, z] of [
      [0.34, M.steel, 0.326],
      [0.294, M.green, 0.343],
      [0.259, M.dark, 0.339],
    ] as const) {
      const ring = m.part(
        g,
        new THREE.TorusGeometry(
          radius,
          radius === 0.294 ? 0.024 : 0.012,
          12,
          64,
        ),
        material,
        [0.43, 0, side * z],
        [1, 1, 1],
      );
      if (material === M.green) {
        ring.name = "Плазменное кольцо";
        ring.material = M.green.clone();
      }
    }
    const lens = m.cyl(g, 0.43, 0, side * 0.332, 0.248, 0.012, M.glass);
    lens.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const tick = m.box(
        g,
        0.43 + Math.cos(angle) * 0.369,
        Math.sin(angle) * 0.369,
        side * 0.321,
        0.025,
        0.007,
        0.01,
        i % 3 ? M.steel : M.brass,
      );
      tick.rotation.z = angle;
    }
    for (const x of [0.08, 0.78])
      for (const y of [-0.35, 0.35]) {
        const bolt = m.cyl(g, x, y, side * 0.324, 0.025, 0.016, M.steel);
        bolt.rotation.x = Math.PI / 2;
      }
    const label = m.label(
      g,
      "ФОГОИНАТОР-3000",
      -0.69,
      -0.19,
      side * 0.211,
      1.53,
      0.135,
      "#a8b1ac",
    );
    if (side < 0) label.rotation.y = Math.PI;
    m.label(
      g,
      "НИИ / 03   •   PLASMA",
      -0.65,
      0.035,
      side * 0.21,
      0.85,
      0.09,
      "#697f7b",
    ).rotation.y = side < 0 ? Math.PI : 0;
  }
  for (let i = 0; i < 6; i++)
    m.box(g, 0.98 + i * 0.08, 0.11 - i * 0.025, 0, 0.025, 0.14, 0.37, M.steel);
  // Induction rails converge into an actual forward emitter, not the decorative side ring.
  for (const z of [-0.11, 0.11])
    m.tube(
      g,
      new THREE.Vector3(0.88, 0.07, z),
      new THREE.Vector3(1.6, 0.07, z),
      0.025,
      M.brass,
    );
  const nozzle = m.cyl(g, 1.62, 0.055, 0, 0.115, 0.2, M.dark);
  nozzle.rotation.z = Math.PI / 2;
  const rim = m.cyl(g, 1.73, 0.055, 0, 0.08, 0.018, M.green);
  rim.rotation.z = Math.PI / 2;
  rim.name = "Emitter glow";
  rim.material = M.green.clone();
  const muzzle = new THREE.Object3D();
  muzzle.name = "Plasma muzzle";
  muzzle.position.set(1.76, 0.055, 0);
  g.add(muzzle);
  // Recessed cartridge sled and travelling heat shutter are animated without any hands.
  const sled = new THREE.Group();
  sled.name = "Cartridge sled";
  sled.position.set(-0.48, -0.19, 0);
  g.add(sled);
  m.box(sled, 0, 0, 0, 0.72, 0.17, 0.24, M.rubber);
  for (let i = 0; i < 4; i++)
    m.box(sled, -0.24 + i * 0.16, -0.04, 0.127, 0.09, 0.035, 0.01, M.brass);
  const shutter = m.box(g, -0.3, 0.3, 0, 0.8, 0.035, 0.26, M.steel);
  shutter.name = "Heat shutter";
  return g;
}
