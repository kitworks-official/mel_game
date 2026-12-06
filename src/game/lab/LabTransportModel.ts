import * as THREE from "three";
import type { LabModels } from "./LabModels";
/** Open, walkable pressure cabin. A chine hull and swept nacelles replace the former rectangular shed. */
export function buildTransport(m: LabModels) {
  const g = new THREE.Group(),
    M = m.m;
  g.name = "ПЕРЕХОДНИК-03 / experimental seasonal shuttle";
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const patch = (points: number[][], mat: THREE.Material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points.flat(), 3),
    );
    geo.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
    );
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.material = mat;
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const plate = M.white.clone();
  plate.side = THREE.DoubleSide;
  const armor = M.shell.clone();
  armor.side = THREE.DoubleSide;
  const glass = M.glass.clone();
  glass.opacity = 0.28;
  glass.roughness = 0.08;
  m.box(g, 0, 0.13, 0, 4.95, 0.24, 7.9, M.dark);
  // Longitudinal side plating follows a continuous cross-section, with real window apertures.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z0 = -3.9 + i * 1.56 + 0.015,
        z1 = z0 + 1.53;
      patch(
        [
          [side * 2.44, 0.28, z0],
          [side * 2.72, 0.65, z0],
          [side * 2.72, 0.65, z1],
          [side * 2.44, 0.28, z1],
        ],
        armor,
      );
      patch(
        [
          [side * 2.72, 0.65, z0],
          [side * 2.48, 1.62, z0],
          [side * 2.48, 1.62, z1],
          [side * 2.72, 0.65, z1],
        ],
        plate,
      );
      patch(
        [
          [side * 2.48, 2.53, z0],
          [side * 2.15, 3.33, z0],
          [side * 2.15, 3.33, z1],
          [side * 2.48, 2.53, z1],
        ],
        plate,
      );
      m.box(g, side * 2.47, 2.06, (z0 + z1) / 2, 0.065, 0.88, 1.41, glass);
      for (const y of [1.61, 2.53])
        m.tube(
          g,
          V(side * 2.48, y, z0),
          V(side * 2.48, y, z1),
          0.045,
          M.rubber,
        );
      m.tube(
        g,
        V(side * 2.48, 1.6, z0),
        V(side * 2.48, 2.55, z0),
        0.055,
        M.steel,
      );
      for (const z of [z0 + 0.14, z1 - 0.14])
        m.orb(g, side * 2.64, 0.83, z, 0.025, 0.025, 0.025, M.brass);
      // Exterior maintenance inset with cooling louvers.
      if (i === 2 || i === 4) {
        m.box(g, side * 2.67, 1.04, (z0 + z1) / 2, 0.055, 0.39, 1.05, M.dark);
        for (let j = 0; j < 7; j++) {
          const fin = m.box(
            g,
            side * 2.71,
            1.04,
            z0 + 0.32 + j * 0.13,
            0.06,
            0.28,
            0.035,
            M.steel,
          );
          fin.rotation.z = side * 0.3;
        }
      }
    }
    // Swept cylindrical turbine housings on mechanical pylons, each with a dark intake and nested nozzle.
    m.tube(
      g,
      V(side * 2.45, 0.75, -1.8),
      V(side * 3.05, 0.95, -1.15),
      0.14,
      M.steel,
    );
    m.tube(
      g,
      V(side * 2.45, 0.75, 2.1),
      V(side * 3.05, 0.95, 1.65),
      0.14,
      M.steel,
    );
    const profile = [
      new THREE.Vector2(0.33, -2),
      new THREE.Vector2(0.52, -1.8),
      new THREE.Vector2(0.63, -1.3),
      new THREE.Vector2(0.61, 0.6),
      new THREE.Vector2(0.48, 1.45),
      new THREE.Vector2(0.42, 1.7),
    ];
    const nacelle = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 32),
      M.shell,
    );
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 3.02, 1.01, 0.35);
    g.add(nacelle);
    for (const z of [-1.65, 2.08]) {
      const ring = m.part(
        g,
        new THREE.TorusGeometry(0.44, 0.065, 10, 40),
        M.steel,
        [side * 3.02, 1.01, z],
        [1, 1, 1],
      );
      const interior = m.cyl(g, side * 3.02, 1.01, z, 0.37, 0.12, M.rubber);
      interior.rotation.x = Math.PI / 2;
      if (z > 0) {
        const flame = m.part(
          g,
          new THREE.TorusGeometry(0.29, 0.065, 10, 40),
          M.cyan.clone(),
          [side * 3.02, 1.01, z + 0.08],
          [1, 1, 1],
        );
        flame.name = "Двигатель";
      } else
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          const blade = m.box(
            g,
            side * 3.02 + Math.cos(a) * 0.2,
            1.01 + Math.sin(a) * 0.2,
            z - 0.07,
            0.3,
            0.065,
            0.055,
            M.steel,
          );
          blade.rotation.z = a + 0.5;
        }
      void ring;
    }
    for (let i = 0; i < 7; i++) {
      const band = m.part(
        g,
        new THREE.TorusGeometry(0.62 - i * 0.012, 0.025, 6, 32),
        M.steel,
        [side * 3.02, 1.01, -0.8 + i * 0.33],
        [1, 1, 1],
      );
      void band;
    }
    // Shock-absorbing landing assemblies with pads at floor height.
    for (const z of [-2.7, 2.5]) {
      m.tube(
        g,
        V(side * 2.05, 0.65, z),
        V(side * 2.35, 0.17, z + 0.15),
        0.075,
        M.steel,
      );
      m.tube(
        g,
        V(side * 2.12, 0.6, z),
        V(side * 2.24, 0.35, z + 0.08),
        0.11,
        M.dark,
      );
      m.box(g, side * 2.35, 0.055, z + 0.15, 0.75, 0.11, 0.9, M.rubber);
    }
    m.tube(
      g,
      V(side * 1.9, 2.9, 1.3),
      V(side * 2.2, 3.65, 2.4),
      0.045,
      M.steel,
    );
    m.orb(
      g,
      side * 2.2,
      3.65,
      2.4,
      0.065,
      0.065,
      0.065,
      side < 0 ? M.red : M.cyan,
    );
    const id = m.label(
      g,
      "НИИ • ПЕРЕХОДНИК / 03",
      side * 2.69,
      1.16,
      -1.8,
      1.4,
      0.22,
    );
    id.rotation.y = (side * Math.PI) / 2;
  }
  m.box(g, 0, 3.35, 0, 4.3, 0.13, 7.9, M.white);
  // Faceted bow and sloped observation windshield; front visibility remains unobstructed at eye height.
  patch(
    [
      [-2.45, 0.28, -3.95],
      [2.45, 0.28, -3.95],
      [1.8, 0.7, -4.85],
      [-1.8, 0.7, -4.85],
    ],
    armor,
  );
  patch(
    [
      [-1.8, 0.7, -4.85],
      [1.8, 0.7, -4.85],
      [2.42, 1.5, -3.88],
      [-2.42, 1.5, -3.88],
    ],
    plate,
  );
  patch(
    [
      [-2.42, 1.5, -3.88],
      [2.42, 1.5, -3.88],
      [1.98, 2.86, -3.65],
      [-1.98, 2.86, -3.65],
    ],
    glass,
  );
  for (const side of [-1, 1])
    m.tube(
      g,
      V(side * 2.42, 1.5, -3.88),
      V(side * 1.98, 2.86, -3.65),
      0.065,
      M.steel,
    );
  m.tube(g, V(0, 1.5, -3.88), V(0, 2.86, -3.65), 0.045, M.dark);
  patch(
    [
      [-1.98, 2.86, -3.65],
      [1.98, 2.86, -3.65],
      [2.15, 3.33, -3.9],
      [-2.15, 3.33, -3.9],
    ],
    plate,
  );
  // Rear pressure bulkhead deliberately leaves a 2.1 m entrance for the existing animated hatch.
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    const profile = [
      [1.1, 0.25],
      [2.43, 0.25],
      [2.7, 0.65],
      [2.46, 1.62],
      [2.46, 2.53],
      [2.13, 3.3],
      [1.1, 2.95],
    ];
    profile.forEach(([x, y], i) =>
      i ? shape.lineTo(side * x, y) : shape.moveTo(side * x, y),
    );
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelSize: 0.035,
      bevelThickness: 0.025,
      bevelSegments: 2,
    });
    const rear = new THREE.Mesh(geo, M.shell);
    rear.position.z = 3.87;
    g.add(rear);
    m.tube(
      g,
      V(side * 2.4, 0.3, 4.02),
      V(side * 2.4, 2.5, 4.02),
      0.035,
      M.steel,
    );
    for (let i = 0; i < 5; i++)
      m.box(g, side * 1.75, 0.9 + i * 0.13, 4.03, 0.8, 0.035, 0.025, M.steel);
    m.tube(g, V(side * 1.08, 0.25, 4), V(side * 1.08, 2.95, 4), 0.055, M.steel);
  }
  m.box(g, 0, 3.08, 3.93, 2.2, 0.46, 0.15, M.white);
  m.box(g, 0, 0.13, 4.65, 2.1, 0.2, 1.5, M.steel);
  for (let i = 0; i < 6; i++)
    m.box(g, 0, 0.237, 4.05 + i * 0.23, 1.95, 0.012, 0.04, M.rubber);
  m.label(g, "ПЕРЕХОДНИК-03", 0, 3.08, 4.025, 2, 0.27);
  // Upholstered seats, restraints, rails and under-seat stowage; keep the central boarding route empty.
  for (const [x, z] of [
    [-1.4, 1.5],
    [1.4, 1.5],
    [0, -1.1],
  ]) {
    m.cyl(g, x, 0.43, z, 0.14, 0.5, M.steel);
    m.box(g, x, 0.67, z, 0.78, 0.16, 0.8, M.rubber);
    const back = m.box(g, x, 1.15, z + 0.36, 0.78, 0.94, 0.16, M.rubber);
    back.rotation.x = -0.08;
    m.box(g, x, 1.64, z + 0.32, 0.48, 0.23, 0.19, M.dark);
    for (const side of [-1, 1]) {
      m.box(g, x + side * 0.43, 0.96, z, 0.07, 0.08, 0.6, M.dark);
      m.tube(
        g,
        V(x + side * 0.2, 1.53, z + 0.25),
        V(x + side * 0.1, 0.78, z - 0.1),
        0.025,
        M.brass,
      );
    }
  }
  for (const side of [-1, 1]) {
    for (let z = -2; z < 3; z += 1.5) {
      m.box(g, side * 2.34, 1.05, z, 0.12, 0.54, 1.12, M.dark);
      m.box(g, side * 2.25, 1.05, z, 0.07, 0.04, 0.34, M.steel);
    }
    m.tube(
      g,
      V(side * 2.15, 2.88, -2.8),
      V(side * 2.15, 2.88, 3),
      0.035,
      M.brass,
    );
    m.box(g, side * 1.85, 3.24, 0, 0.07, 0.025, 6.5, M.cyan);
  }
  const console = m.box(g, 0, 1.16, -2.95, 3.5, 0.3, 0.82, M.dark);
  console.rotation.x = 0.12;
  for (let i = 0; i < 3; i++) {
    const panel = m.label(
      g,
      [
        "КОНТУРЫ / 03\nПИТАНИЕ",
        "НАВИГАЦИЯ\nСЕЗОН / —",
        "КОРПУС / 100\nHe / НОРМА",
      ][i],
      -1.08 + i * 1.08,
      1.42,
      -3.04,
      0.92,
      0.44,
      "#78ccbb",
    );
    panel.rotation.x = -0.35;
    for (let j = 0; j < 4; j++)
      m.cyl(
        g,
        -1.4 + i * 1.08 + j * 0.18,
        1.34,
        -2.62,
        0.025,
        0.018,
        j === 3 ? M.amber : M.steel,
      );
  }
  m.box(g, 1.75, 0.55, -2.2, 0.55, 0.56, 0.6, M.white);
  m.label(g, "АПТЕЧКА", 1.75, 0.58, -1.89, 0.46, 0.18);
  // Functional turret envelope stays below the existing roof-optic camera at y=4.15.
  m.cyl(g, 0, 3.57, -1.5, 0.44, 0.3, M.dark);
  m.orb(g, 0, 3.78, -1.6, 0.45, 0.23, 0.55, M.shell);
  for (const x of [-0.2, 0.2]) {
    const barrel = m.cyl(g, x, 3.78, -2.6, 0.075, 1.45, M.steel);
    barrel.rotation.x = Math.PI / 2;
    m.part(
      g,
      new THREE.TorusGeometry(0.067, 0.012, 6, 20),
      M.green,
      [x, 3.78, -3.34],
      [1, 1, 1],
    );
  }
  m.cyl(g, 0.75, 3.58, 0.6, 0.2, 0.38, M.dark);
  m.orb(g, 0.75, 3.82, 0.6, 0.35, 0.12, 0.35, M.white);
  return g;
}
