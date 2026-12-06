import * as THREE from "three";
import { buildFogoinator } from "./LabInstrumentModel";
import { buildTransport } from "./LabTransportModel";
import { LabMaterials } from "./LabMaterials";
const X = new THREE.Vector3(0, 1, 0);
export class LabModels {
  readonly cube = new THREE.BoxGeometry(1, 1, 1);
  readonly cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  readonly ball = new THREE.SphereGeometry(1, 14, 10);
  readonly ring = new THREE.TorusGeometry(1, 0.075, 8, 40);
  constructor(readonly m: LabMaterials) {}
  part(
    g: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    p: number[],
    scale: number[],
  ) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p[0], p[1], p[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }
  box(
    g: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = this.m.steel,
  ) {
    return this.part(g, this.cube, mat, [x, y, z], [w, h, d]);
  }
  cyl(
    g: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: THREE.Material = this.m.steel,
  ) {
    return this.part(g, this.cylinder, mat, [x, y, z], [r, h, r]);
  }
  orb(
    g: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material = this.m.shell,
  ) {
    return this.part(g, this.ball, mat, [x, y, z], [sx, sy, sz]);
  }
  tube(
    g: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r: number,
    mat: THREE.Material = this.m.steel,
  ) {
    const d = b.clone().sub(a),
      o = this.cyl(g, 0, 0, 0, r, d.length(), mat);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(X, d.normalize());
    return o;
  }
  label(
    g: THREE.Object3D,
    text: string,
    x: number,
    y: number,
    z: number,
    width = 1.6,
    height = 0.35,
    color = "#b9d2c8",
  ) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 192;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#132326";
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 752, 176);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${text.length > 25 ? 24 : 36}px monospace`;
    text
      .split("\n")
      .forEach((line, i, arr) =>
        ctx.fillText(line, 384, 96 + (i - (arr.length - 1) / 2) * 43),
      );
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: t,
        emissiveMap: t,
        emissive: 0xffffff,
        emissiveIntensity: 0.15,
        roughness: 0.7,
      }),
    );
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  }
  table(g: THREE.Object3D, x: number, z: number, type = "scope") {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    g.add(t);
    this.box(t, 0, 1, 0, 2.8, 0.12, 1.25, this.m.white);
    for (const a of [-1.22, 1.22])
      for (const b of [-0.48, 0.48]) this.box(t, a, 0.48, b, 0.07, 0.96, 0.07);
    this.box(t, -0.85, 0.64, 0, 0.6, 0.6, 1, this.m.plastic);
    for (let i = 0; i < 3; i++) {
      this.box(t, -0.85, 0.45 + i * 0.19, 0.52, 0.52, 0.02, 0.04, this.m.brass);
    }
    if (type === "scope") {
      this.cyl(t, 0.4, 1.12, 0, 0.23, 0.1, this.m.dark);
      this.tube(
        t,
        new THREE.Vector3(0.3, 1.13, 0),
        new THREE.Vector3(0.5, 1.65, -0.15),
        0.08,
      );
      const lens = this.cyl(t, 0.45, 1.62, 0.1, 0.07, 0.4, this.m.dark);
      lens.rotation.x = 0.5;
      this.box(t, 0.35, 1.36, 0.22, 0.35, 0.03, 0.28);
      for (let i = 0; i < 6; i++) {
        this.cyl(t, -0.2 + i * 0.13, 1.2, -0.32, 0.035, 0.28, this.m.glass);
        this.cyl(
          t,
          -0.2 + i * 0.13,
          1.1,
          -0.32,
          0.027,
          0.08,
          i % 2 ? this.m.cyan : this.m.flesh,
        );
      }
    } else if (type === "terminal") {
      this.box(t, 0.4, 1.43, -0.2, 0.9, 0.65, 0.18, this.m.dark);
      this.label(t, "ОБЪЕКТ 03\nСВЯЗЬ ПОТЕРЯНА", 0.4, 1.43, -0.1, 0.8, 0.5);
      this.box(t, 0.4, 1.1, 0.3, 0.8, 0.04, 0.3, this.m.rubber);
    } else {
      this.cyl(t, 0.3, 1.22, 0, 0.34, 0.32, this.m.white);
      this.cyl(t, 0.3, 1.4, 0, 0.3, 0.05, this.m.glass);
      for (let i = 0; i < 4; i++)
        this.cyl(
          t,
          0.3 + Math.cos((i * Math.PI) / 2) * 0.2,
          1.4,
          Math.sin((i * Math.PI) / 2) * 0.2,
          0.045,
          0.18,
          this.m.cyan,
        );
    }
    this.box(t, 1, 1.09, 0.25, 0.27, 0.035, 0.35, this.m.white);
    return t;
  }
  cabinet(g: THREE.Object3D, x: number, z: number) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    g.add(c);
    this.box(c, 0, 1.1, 0, 1.5, 2.2, 0.65, this.m.white);
    for (const a of [-0.37, 0.37]) {
      this.box(c, a, 1.35, 0.34, 0.68, 1.45, 0.03, this.m.glass);
      this.box(c, a * 0.3, 1.2, 0.39, 0.035, 0.3, 0.025, this.m.dark);
    }
    for (let i = 0; i < 3; i++) {
      this.box(c, 0, 0.55 + i * 0.55, 0.05, 1.4, 0.025, 0.5);
      for (let j = 0; j < 4; j++)
        this.cyl(
          c,
          -0.5 + j * 0.32,
          0.68 + i * 0.55,
          0.1,
          0.07,
          0.22,
          i % 2 ? this.m.plastic : this.m.brass,
        );
    }
    return c;
  }
  chamber(g: THREE.Object3D, x: number, z: number, cage = false) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    g.add(c);
    this.cyl(c, 0, 0.18, 0, 1, 0.36, this.m.dark);
    this.cyl(c, 0, 2.42, 0, 1, 0.15);
    if (!cage) this.cyl(c, 0, 1.3, 0, 0.92, 2.1, this.m.glass);
    for (let i = 0; i < (cage ? 14 : 4); i++) {
      const a = (i * Math.PI * 2) / (cage ? 14 : 4);
      this.cyl(c, Math.cos(a) * 0.93, 1.3, Math.sin(a) * 0.93, 0.025, 2.1);
    }
    this.orb(c, 0, 1.1, 0, 0.32, 0.7, 0.35, this.m.bio);
    this.cyl(c, 0, 2.6, 0, 0.1, 0.25, this.m.amber);
    return c;
  }
  vent(g: THREE.Object3D, x: number, z: number, ceiling = 4.4) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    g.add(c);
    // Suspended return-air plenum, physically joined to the ceiling, not a box
    // sitting on the floor. The open lower throat is also the spider exit.
    this.box(c, 0, 2.6, -0.24, 1.6, 0.9, 0.17, this.m.dark);
    for (const side of [-1, 1]) {
      this.box(c, side * 0.75, 2.6, 0, 0.1, 0.9, 0.65, this.m.steel);
      this.box(c, 0, 2.6 + side * 0.4, 0, 1.6, 0.1, 0.65, this.m.steel);
      this.box(
        c,
        side * 0.62,
        (3.05 + ceiling) / 2,
        0,
        0.045,
        ceiling - 3.05,
        0.045,
        this.m.brass,
      );
    }
    this.box(
      c,
      0,
      (3.05 + ceiling) / 2,
      0,
      0.9,
      ceiling - 3.05,
      0.58,
      this.m.steel,
    );
    for (let y = 3.15; y < ceiling; y += 0.55)
      this.box(c, 0, y, 0, 1, 0.06, 0.66, this.m.dark);
    for (let i = 0; i < 5; i++)
      this.box(c, 0, 2.3 + i * 0.14, 0.34, 1.38, 0.035, 0.07, this.m.steel);
    this.label(c, "ВЕНТИЛЯЦИЯ", 0, 3.17, 0.35, 1.6, 0.25);
    this.box(c, 0.65, 3.03, 0.35, 0.1, 0.04, 0.025, this.m.amber);
    return c;
  }
  core(index: number) {
    const g = new THREE.Group();
    g.name = `Ядро ${"ABC"[index]}`;
    this.cyl(g, 0, 0.28, 0, 0.3, 0.56, this.m.dark);
    if (index === 0) {
      for (let i = 0; i < 4; i++)
        this.cyl(g, 0, 0.12 + i * 0.12, 0, 0.34, 0.03, this.m.cyan);
      this.cyl(g, 0, 0.32, 0, 0.19, 0.45, this.m.cyan);
    } else if (index === 1) {
      this.orb(g, 0, 0.35, 0, 0.27, 0.27, 0.27, this.m.amber);
      for (const side of [-1, 1])
        this.box(g, side * 0.27, 0.35, 0, 0.06, 0.7, 0.45);
    } else {
      this.box(g, 0, 0.35, 0, 0.5, 0.5, 0.5, this.m.plastic);
      for (let i = 0; i < 3; i++)
        this.box(g, 0, 0.18 + i * 0.17, 0.26, 0.42, 0.04, 0.025, this.m.green);
    }
    return g;
  }
  cartridge() {
    const g = new THREE.Group();
    this.cyl(g, 0, 0.16, 0, 0.09, 0.32, this.m.dark);
    this.cyl(g, 0, 0.16, 0, 0.065, 0.24, this.m.green);
    for (const y of [0.03, 0.29])
      this.cyl(g, 0, y, 0, 0.095, 0.04, this.m.steel);
    return g;
  }
  coolant() {
    const g = new THREE.Group();
    this.cyl(g, 0, 0.55, 0, 0.23, 0.95, this.m.white);
    this.orb(g, 0, 1.01, 0, 0.23, 0.12, 0.23, this.m.white);
    this.cyl(g, 0, 1.14, 0, 0.05, 0.2, this.m.brass);
    this.box(g, 0, 1.2, 0, 0.3, 0.04, 0.07, this.m.cyan);
    this.cyl(g, 0, 0.43, 0, 0.235, 0.2, this.m.cyan);
    return g;
  }
  fogoinator() {
    return buildFogoinator(this);
  }
  ship() {
    return buildTransport(this);
  }
  /** Fold static detail into geometry/material batches, spatially per room. */
  batch(root: THREE.Group) {
    root.updateMatrixWorld(true);
    const groups = new Map<
      string,
      {
        geo: THREE.BufferGeometry;
        mat: THREE.Material;
        matrix: THREE.Matrix4;
      }[]
    >();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
      const key = o.geometry.uuid + o.material.uuid;
      const a = groups.get(key) ?? [];
      a.push({
        geo: o.geometry,
        mat: o.material,
        matrix: o.matrixWorld.clone(),
      });
      groups.set(key, a);
    });
    root.clear();
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    for (const parts of groups.values()) {
      const mesh = new THREE.InstancedMesh(
        parts[0].geo,
        parts[0].mat,
        parts.length,
      );
      parts.forEach((p, i) => mesh.setMatrixAt(i, p.matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      root.add(mesh);
    }
  }
}
