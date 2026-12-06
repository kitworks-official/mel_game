import * as THREE from "three";
import type { LabModels } from "./LabModels";
import type { SpiderKind, SpiderSave } from "./LabState";
const UP = new THREE.Vector3(0, 1, 0);
/** Sculpted radial surface with an asymmetric dorsal keel, segmented flanks and tapered ends. */
function organicShape(
  width: number,
  height: number,
  length: number,
  segments: number,
  keel = 0,
) {
  const geo = new THREE.SphereGeometry(1, 32, 20),
    p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const rib = 1 + 0.045 * Math.cos((z + 1) * Math.PI * segments),
      taper = 1 - 0.15 * z;
    p.setXYZ(
      i,
      x * width * rib * taper,
      y * height * rib +
        (y > 0 ? keel * Math.pow(1 - Math.abs(x), 3) * (1 - z * z) : 0),
      z * length,
    );
  }
  geo.computeVertexNormals();
  return geo;
}
interface Limb {
  hip: THREE.Vector3;
  upper: THREE.Mesh;
  lower: THREE.Mesh;
  tip: THREE.Mesh;
  joint: THREE.Mesh;
  side: number;
  index: number;
  reach: number;
  height: number;
}
interface Rig {
  body: THREE.Group;
  limbs: Limb[];
  palps: THREE.Group[];
  plates: THREE.Group[];
  size: number;
}
export interface SpiderPose {
  phase: number;
  speed: number;
  time: number;
  reaction: number;
}
export function createSpiderAnatomy(m: LabModels, kind: SpiderKind) {
  const root = new THREE.Group(),
    body = new THREE.Group(),
    M = m.m;
  root.name = kind + " / articulated specimen";
  root.add(body);
  const boss = kind === "guardian",
    jump = kind === "jumper",
    size = boss ? 1 : jump ? 0.46 : 0.28;
  const armor = boss ? M.guardianSkin : jump ? M.jumperSkin : M.carapace;
  const sculpt = (
    p: number[],
    scale: number[],
    mat: THREE.Material,
    seg = 5,
    keel = 0,
  ) =>
    m.part(
      body,
      organicShape(scale[0], scale[1], scale[2], seg, keel),
      mat,
      p,
      [1, 1, 1],
    );
  const h = boss ? 0.95 : jump ? 0.45 : 0.25;
  const eye = (
    x: number,
    y: number,
    z: number,
    r: number,
    iris: THREE.Material,
  ) => {
    m.orb(body, x, y, z, r * 1.15, r * 1.15, r * 0.85, M.joint);
    m.orb(body, x, y, z + r * 0.25, r, r, r * 0.8, M.eyeLens);
    m.orb(body, x, y, z + r * 0.94, r * 0.38, r * 0.42, r * 0.18, iris);
  };

  if (boss) {
    sculpt([0, h, -0.5], [1.05, 0.65, 1.3], M.membrane, 8);
    // Individual overlapping dorsal plates, opened on exposure rather than scaled body clones.
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1]) {
        const plate = new THREE.Group();
        plate.position.set(side * 0.22, h + 0.16, -1.4 + i * 0.48);
        body.add(plate);
        m.part(
          plate,
          organicShape(0.72, 0.48, 0.42, 2, 0.1),
          armor,
          [side * 0.3, 0.12, 0],
          [1, 1, 1],
        );
        m.tube(
          plate,
          new THREE.Vector3(side * 0.55, 0.3, -0.05),
          new THREE.Vector3(side * 1, 0.48, -0.25),
          0.07,
          M.carapace,
        );
        plate.userData.side = side;
        plate.name = "dorsal-plate";
      }
    sculpt([0, 0.7, 1], [0.7, 0.43, 0.65], armor, 4, 0.18);
    for (let i = 0; i < 6; i++)
      eye(
        ((i % 3) - 1) * 0.27,
        1 + Math.floor(i / 3) * 0.22,
        1.53,
        0.075,
        M.red,
      );
    for (let i = 0; i < 4; i++)
      sculpt([0, 0.48, -1 + i * 0.48], [0.56, 0.13, 0.21], M.membrane, 3);
  } else if (jump) {
    sculpt([0, 0.56, -0.45], [0.38, 0.47, 0.64], M.abdomen, 7, 0.06);
    sculpt([0, 0.35, 0.22], [0.37, 0.26, 0.46], armor, 3, 0.1);
    for (const side of [-1, 1]) {
      sculpt([side * 0.34, 0.54, -0.42], [0.13, 0.28, 0.49], armor, 5);
      eye(side * 0.18, 0.55, 0.57, 0.105, M.eyeIris);
      for (let i = 0; i < 3; i++)
        m.orb(
          body,
          side * (0.24 + i * 0.035),
          0.33,
          0.55 - i * 0.08,
          0.032,
          0.035,
          0.03,
          M.red,
        );
    }
  } else {
    sculpt([0, 0.28, -0.22], [0.27, 0.23, 0.42], M.abdomen, 6, 0.045);
    sculpt([0, 0.23, 0.26], [0.24, 0.17, 0.28], armor, 3, 0.035);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        eye(
          side * (0.065 + i * 0.052),
          0.31 - i * 0.018,
          0.47 - i * 0.025,
          0.029,
          i ? M.red : M.eyeIris,
        );
    // Identification band is bonded to the shell, not a hovering label.
    const band = m.part(
      body,
      m.ring,
      M.white,
      [0, 0.28, -0.25],
      [0.277, 0.235, 0.025],
    );
    band.rotation.x = Math.PI / 2;
  }
  const palps: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const palp = new THREE.Group();
    palp.position.set(
      side * size * 0.36,
      h * 0.82,
      boss ? 1.48 : jump ? 0.54 : 0.45,
    );
    body.add(palp);
    palps.push(palp);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(),
      new THREE.Vector3(side * size * 0.35, -size * 0.22, size * 0.32),
      new THREE.Vector3(side * size * 0.12, -size * 0.5, size * 0.5),
    ]);
    m.part(
      palp,
      new THREE.TubeGeometry(curve, 10, size * 0.09, 6, false),
      M.joint,
      [0, 0, 0],
      [1, 1, 1],
    );
    m.orb(palp, 0, 0, 0, size * 0.15, size * 0.13, size * 0.14, armor);
  }
  const limbs: Limb[] = [];
  const upperGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(size * 0.1, -0.5),
      new THREE.Vector2(size * 0.16, -0.39),
      new THREE.Vector2(size * 0.14, -0.24),
      new THREE.Vector2(size * 0.085, 0.2),
      new THREE.Vector2(size * 0.11, 0.4),
      new THREE.Vector2(size * 0.07, 0.5),
    ],
    12,
  );
  const lowerGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(size * 0.025, -0.5),
      new THREE.Vector2(size * 0.04, -0.25),
      new THREE.Vector2(size * 0.065, 0.18),
      new THREE.Vector2(size * 0.11, 0.4),
      new THREE.Vector2(size * 0.075, 0.5),
    ],
    12,
  );
  const tipGeo = new THREE.ConeGeometry(size * 0.042, size * 0.5, 6);
  const spineGeo = new THREE.ConeGeometry(size * 0.06, size * 0.42, 5);
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const reach = boss ? 2.25 : jump ? (i >= 2 ? 1.22 : 1) : 0.68;
      const hip = new THREE.Vector3(
        side * size * 0.65,
        h * 0.9,
        (i - 1.5) * (boss ? 0.43 : jump ? 0.16 : 0.11),
      );
      const upper = m.part(body, upperGeo, armor, [0, 0, 0], [1, 1, 1]);
      const lower = m.part(body, lowerGeo, armor, [0, 0, 0], [1, 1, 1]);
      const tip = m.part(body, tipGeo, M.joint, [0, 0, 0], [1, 1, 1]);
      const joint = m.orb(
        body,
        0,
        0,
        0,
        size * 0.105,
        size * 0.105,
        size * 0.105,
        armor,
      );
      m.orb(
        body,
        hip.x,
        hip.y,
        hip.z,
        size * 0.18,
        size * 0.15,
        size * 0.18,
        armor,
      );
      limbs.push({
        hip,
        upper,
        lower,
        tip,
        joint,
        side,
        index: i,
        reach,
        height: h,
      });
      // Raised sensory spines add a species-specific silhouette at close range.
      if (jump || boss) {
        const spine = m.part(upper, spineGeo, armor, [0, 0.22, 0], [1, 1, 1]);
        spine.rotation.z = side * 0.8;
      }
    }
  const plates = body.children.filter(
    (o) => o.name === "dorsal-plate",
  ) as THREE.Group[];
  root.userData.rig = { body, limbs, palps, plates, size } satisfies Rig;
  poseSpider(root, { kind, mode: "sleep", hp: 1, time: 1 } as SpiderSave, {
    phase: 0,
    speed: 0,
    time: 0,
    reaction: 0,
  });
  return root;
}
function segment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
}
export function poseSpider(root: THREE.Group, e: SpiderSave, p: SpiderPose) {
  const r = root.userData.rig as Rig,
    boss = e.kind === "guardian",
    jump = e.kind === "jumper";
  const death = e.hp <= 0 ? THREE.MathUtils.smoothstep(e.time, 0, 1.15) : 0;
  const warning = e.mode.includes("warn"),
    airborne = ["jump", "ceiling", "exposed", "land"].includes(e.mode);
  const attack =
    e.kind === "sample" && e.mode === "chase" && e.time > 0.7
      ? Math.sin(((1 - e.time) * Math.PI) / 0.3)
      : 0;
  const crouch = warning ? 0.1 : 0,
    stride = Math.min(1, p.speed / (boss ? 1.35 : jump ? 1.8 : 2.2));
  r.body.position.y =
    Math.sin(p.time * 2.2) * r.size * 0.018 +
    Math.sin(p.phase * 2) * r.size * 0.04 * stride -
    crouch * r.size -
    death * r.size * 0.38;
  r.body.rotation.set(
    p.reaction * 0.13 + attack * 0.12,
    0,
    Math.sin(p.time * 42) * p.reaction * 0.1,
  );
  if (e.mode === "roar")
    r.body.rotation.x = -Math.sin(((2 - e.time) / 2) * Math.PI) * 0.25;
  if (e.mode === "jump")
    r.body.rotation.x = -Math.sin(((0.7 - e.time) / 0.7) * Math.PI) * 0.35;
  if (e.mode === "ceiling-warn")
    r.body.position.y -= THREE.MathUtils.smoothstep(1.1 - e.time, 0, 1) * 0.35;
  for (const limb of r.limbs) {
    const { side, index, reach, hip } = limb;
    // Alternating tetrapods: planted stance for 62% of the cycle, lifted return stroke.
    const cycle =
      (((p.phase / (Math.PI * 2) + (index % 2) * 0.5 + (side < 0 ? 0.5 : 0)) %
        1) +
        1) %
      1;
    const stance = cycle < 0.62,
      t = stance ? cycle / 0.62 : (cycle - 0.62) / 0.38;
    const sweep = (stance ? 0.5 - t : t - 0.5) * reach * 0.55 * stride;
    const lift = stance ? 0 : Math.sin(t * Math.PI) * reach * 0.22 * stride;
    const idle =
      Math.sin(p.time * 1.7 + index * 1.9 + side) *
      r.size *
      0.025 *
      (1 - stride);
    const curl = death * 0.75 + (airborne && e.mode !== "exposed" ? 0.25 : 0);
    const foot = new THREE.Vector3(
      side * reach * (1 - curl * 0.58),
      lift + idle + curl * r.size * 0.7,
      (index - 1.5) * reach * 0.55 + sweep,
    );
    const knee = new THREE.Vector3(
      side * reach * (0.59 - curl * 0.15),
      hip.y + reach * (jump && index >= 2 ? 0.6 : 0.38) + lift * 0.45,
      (hip.z + foot.z) * 0.5,
    );
    if (warning) {
      knee.y -= r.size * 0.12;
      foot.z -= r.size * 0.15;
    }
    if (boss && index === 0 && e.mode === "swipe-warn") {
      knee.y += 0.9 * (1 - e.time / 0.9);
      foot.y += 1.3 * (1 - e.time / 0.9);
      foot.z += 0.7;
    }
    segment(limb.upper, hip, knee);
    segment(limb.lower, knee, foot);
    limb.joint.position.copy(knee);
    limb.tip.position.copy(foot);
    limb.tip.rotation.z = side * 0.45;
    limb.tip.position.y += r.size * 0.12;
  }
  r.palps.forEach((palp, i) => {
    palp.rotation.y =
      (i ? 1 : -1) * (0.12 + attack * 0.6 + Math.sin(p.time * 3) * 0.04);
    palp.rotation.x = death * 0.6;
  });
  r.plates.forEach((plate) => {
    const target = e.mode === "exposed" ? 1 : e.mode === "ceiling" ? 0.55 : 0;
    plate.rotation.z =
      Number(plate.userData.side) *
      (target * 0.85 + Math.sin(p.time * 2) * 0.015);
  });
  root.updateMatrixWorld(true);
}

export function spiderRootHeight(e: SpiderSave) {
  return e.kind === "guardian" ? e.y * (5.85 / 3.2) : e.y;
}
export function spiderBodyPoint(e: SpiderSave) {
  const roll =
    e.kind === "guardian"
      ? Math.PI * THREE.MathUtils.clamp(e.y / 3.2, 0, 1)
      : 0;
  return new THREE.Vector3(
    e.x,
    spiderRootHeight(e) + (e.kind === "guardian" ? Math.cos(roll) * 0.9 : 0.35),
    e.z,
  );
}
