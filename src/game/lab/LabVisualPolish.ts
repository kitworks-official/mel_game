import * as THREE from "three";
import type { LabModels } from "./LabModels";
import { LAB_ROOMS } from "./LabLayout";
/** Architectural fittings and authored room focal points, kept off every existing navigation corridor. */
export function polishLabRooms(scene: THREE.Scene, m: LabModels) {
  const root = new THREE.Group(),
    M = m.m;
  root.name = "Architectural detailing / batched per complex";
  scene.add(root);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const room of LAB_ROOMS) {
    if (["spine", "vent", "arena", "hangar"].includes(room.id)) continue;
    const height = room.id === "locks" ? 3.8 : 4.1;
    // Paired diffuse inspection luminaires, with housings and suspension brackets.
    for (const side of [-1, 1]) {
      const x = room.x + room.w / 2 + side * Math.min(room.w * 0.26, 4.5),
        z = room.z + room.d / 2;
      m.box(
        root,
        x,
        height - 0.14,
        z,
        0.38,
        0.16,
        Math.min(4, room.d * 0.3),
        M.dark,
      );
      m.box(
        root,
        x,
        height - 0.235,
        z,
        0.22,
        0.025,
        Math.min(3.8, room.d * 0.28),
        room.id === "c" ? M.amber : M.cyan,
      );
      for (const dz of [-1, 1])
        m.tube(
          root,
          V(x, height - 0.1, z + dz),
          V(x, height + 0.15, z + dz),
          0.025,
          M.steel,
        );
    }
    // Wall-mounted service panels with inset ports; no false floor-level interactables.
    const x = room.x + 0.13,
      z = room.z + room.d * 0.42;
    m.box(root, x, 2.7, z, 0.05, 1.05, 1.45, M.dark);
    for (let i = 0; i < 5; i++)
      m.box(root, x + 0.04, 2.38 + i * 0.15, z, 0.035, 0.045, 1.16, M.steel);
    for (const zz of [room.z + 1, room.z + room.d - 1])
      m.tube(root, V(x, 1.1, zz), V(x, 3.8, zz), 0.07, M.steel);
  }
  // Decontamination nozzles and pressure gauges belong to each individual airlock.
  for (const z of [-17, -25, -33])
    for (const side of [-1, 1]) {
      m.box(root, side * 3.8, 2.7, z, 0.18, 0.65, 1.8, M.white);
      for (let j = 0; j < 5; j++) {
        const nozzle = m.cyl(
          root,
          side * 3.64,
          2.7,
          z - 0.65 + j * 0.32,
          0.045,
          0.1,
          M.brass,
        );
        nozzle.rotation.z = Math.PI / 2;
      }
      const gauge = new THREE.Group();
      gauge.position.set(side * 3.55, 1.9, z);
      gauge.rotation.y = (side * Math.PI) / 2;
      root.add(gauge);
      const face = m.cyl(gauge, 0, 0, 0, 0.15, 0.055, M.white);
      face.rotation.x = Math.PI / 2;
      m.part(
        gauge,
        new THREE.TorusGeometry(0.15, 0.017, 8, 24),
        M.steel,
        [0, 0, 0.03],
        [1, 1, 1],
      );
      const needle = m.box(gauge, 0.018, 0.04, 0.04, 0.012, 0.1, 0.01, M.dark);
      needle.rotation.z = -0.5;
    }
  // Biological incubation clusters grow from racks and conduits, not arbitrary floor clutter.
  for (const [x, z] of [
    [28.8, -66],
    [28.8, -76],
    [28.8, -86],
  ]) {
    m.box(root, x, 0.4, z, 0.9, 0.15, 2.2, M.dark);
    for (let i = 0; i < 3; i++) {
      const y = 0.75 + i * 0.75,
        scale = 0.27 + i * 0.025;
      m.orb(
        root,
        x,
        y,
        z + Math.sin(i * 4) * 0.45,
        0.3,
        scale + 0.18,
        0.3,
        M.membrane,
      );
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2;
        m.tube(
          root,
          V(x + Math.cos(a) * 0.3, y - 0.24, z + Math.sin(a) * 0.27),
          V(x + Math.cos(a) * 0.26, y + 0.24, z + Math.sin(a) * 0.22),
          0.015,
          M.abdomen,
        );
      }
    }
  }
  // A: insulation bands and warning labels on existing cryogenic tank positions.
  for (const x of [-28, -9])
    for (const z of [-91, -97]) {
      m.label(
        root,
        "КРИОКОНТУР\n−196 °C",
        x,
        2.25,
        z + 0.64,
        0.7,
        0.28,
        "#9bcfda",
      );
    }
  // B: copper field coils at the existing installation, C: observation camera and steriliser.
  for (let i = 0; i < 5; i++) {
    const coil = m.part(
      root,
      new THREE.TorusGeometry(1.42, 0.035, 8, 48),
      M.brass,
      [13, 1.85, -107 + i * 0.1],
      [1, 1, 1],
    );
    coil.rotation.y = Math.PI / 2;
  }
  m.box(root, -29.5, 3.15, -126, 0.35, 0.28, 0.65, M.dark);
  const lens = m.cyl(root, -29.5, 3.15, -125.62, 0.085, 0.14, M.glass);
  lens.rotation.x = Math.PI / 2;
  m.label(
    root,
    "КАРАНТИН / СМЕННЫЙ ЭКРАН\nПОВРЕЖДЁННЫЕ СКОБЫ НЕ ЗАТЯГИВАТЬ",
    -23,
    2.9,
    -129.84,
    3.8,
    0.55,
    "#d3b17b",
  );
  // Hangar fixed floodlight frames stand above the service lanes, away from the launch aperture.
  for (const side of [-1, 1])
    for (const z of [-169, -190]) {
      m.box(root, side * 20.2, 5.7, z, 0.5, 0.7, 1.5, M.dark);
      m.box(root, side * 19.9, 5.6, z, 0.09, 0.44, 1.2, M.white);
      for (let j = 0; j < 3; j++)
        m.box(
          root,
          side * 19.84,
          5.6,
          z - 0.4 + j * 0.4,
          0.025,
          0.29,
          0.26,
          M.cyan,
        );
    }
  m.batch(root);
  return root;
}

/** Low-resolution radiance cube for metal/glass reflections: industrial ceiling strips,
 * cool walls and a dark floor. Three generates the filtered PMREM once, not per frame. */
export function labReflectionEnvironment() {
  const faces = Array.from({ length: 6 }, (_, side) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, side === 3 ? "#172225" : "#7e949c");
    gradient.addColorStop(0.4, "#35474c");
    gradient.addColorStop(1, "#111b20");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    if (side !== 3) {
      ctx.fillStyle = "#cadcd8";
      ctx.fillRect(12, side === 2 ? 24 : 12, 104, 5);
      ctx.fillStyle = "#6b9698";
      ctx.fillRect(15, side === 2 ? 96 : 30, 98, 3);
    }
    return c;
  });
  // WebGL cube uploads accept canvas sources; the Three declaration narrows this to HTMLImageElement.
  const env = new THREE.CubeTexture(faces as unknown as HTMLImageElement[]);
  env.colorSpace = THREE.SRGBColorSpace;
  env.needsUpdate = true;
  return env;
}
