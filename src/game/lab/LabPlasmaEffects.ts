import * as THREE from "three";
export type PlasmaImpact = "surface" | "spider" | "guardian" | "web" | "metal";
interface Particle {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  duration: number;
  size: number;
  color: THREE.Color;
}
/** Fixed-capacity geometry pools; no new geometries, textures or lights per shot. */
export class LabPlasmaEffects {
  readonly root = new THREE.Group();
  private particles: Particle[] = [];
  private shards: THREE.InstancedMesh;
  private pulses: THREE.Mesh[] = [];
  private bolts: {
    group: THREE.Group;
    from: THREE.Vector3;
    to: THREE.Vector3;
    t: number;
    duration: number;
    charged: boolean;
    kind: PlasmaImpact;
    impact: boolean;
  }[] = [];
  private pulseTimes = new Map<THREE.Mesh, { t: number; charged: boolean }>();
  private light: THREE.PointLight;
  private flash = 0;
  readonly charge = new THREE.Group();
  private readonly matrix = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly sphere = new THREE.SphereGeometry(1, 8, 6);
  private readonly ring = new THREE.TorusGeometry(1, 0.055, 8, 40);
  private readonly boltGeo = new THREE.CapsuleGeometry(0.035, 0.23, 4, 8);
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: 0xeaffbe });
  private readonly haloMat = new THREE.MeshBasicMaterial({
    color: 0x96ff16,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  constructor(scene: THREE.Scene) {
    scene.add(this.root);
    this.root.name = "Pooled volumetric plasma / 192 sparks + 12 bolts";
    this.shards = new THREE.InstancedMesh(
      this.sphere,
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      192,
    );
    this.shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shards.frustumCulled = false;
    this.shards.count = 0;
    this.root.add(this.shards);
    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      group.visible = false;
      this.root.add(group);
      const core = new THREE.Mesh(this.boltGeo, this.coreMat),
        halo = new THREE.Mesh(this.boltGeo, this.haloMat);
      halo.scale.set(2.8, 1.2, 2.8);
      group.add(core, halo);
      const coil = new THREE.Mesh(this.ring, this.haloMat);
      coil.rotation.x = Math.PI / 2;
      coil.scale.setScalar(0.07);
      group.add(coil);
      this.bolts.push({
        group,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        t: 9,
        duration: 1,
        charged: false,
        kind: "surface",
        impact: false,
      });
    }
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(this.ring, this.haloMat.clone());
      p.visible = false;
      this.root.add(p);
      this.pulses.push(p);
    }
    this.light = new THREE.PointLight(0xb1ff45, 0, 3, 2);
    this.root.add(this.light);
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(this.ring, this.haloMat.clone());
      coil.scale.setScalar(0.045 + i * 0.014);
      coil.rotation.set(i * 0.7, i * 0.9, 0);
      this.charge.add(coil);
    }
    const nucleus = new THREE.Mesh(this.sphere, this.coreMat);
    nucleus.scale.setScalar(0.018);
    this.charge.add(nucleus);
    this.charge.visible = false;
    this.root.add(this.charge);
  }
  shot(
    from: THREE.Vector3,
    to: THREE.Vector3,
    charged: boolean,
    kind: PlasmaImpact,
    impact = true,
  ) {
    const b = this.bolts.find((b) => b.t >= b.duration) ?? this.bolts[0];
    b.from.copy(from);
    b.to.copy(to);
    b.t = 0;
    b.duration = THREE.MathUtils.clamp(from.distanceTo(to) / 160, 0.035, 0.18);
    b.charged = charged;
    b.kind = kind;
    b.impact = impact;
    b.group.visible = true;
    b.group.scale.setScalar(charged ? 2.6 : 1);
    b.group.position.copy(from);
    const direction = to.clone().sub(from).normalize();
    b.group.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction,
    );
    this.burst(from, "surface", false, 5, 0.22);
    this.light.position.copy(from);
    this.flash = charged ? 22 : 9;
  }
  burst(
    point: THREE.Vector3,
    kind: PlasmaImpact,
    charged: boolean,
    count?: number,
    scale = 1,
  ) {
    const boss = kind === "guardian",
      web = kind === "web",
      biological = kind === "spider" || boss;
    const n = count ?? (charged ? 32 : 12),
      size = (boss ? 1.35 : 1) * scale;
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= 192) this.particles.shift();
      const a = i * 2.39996,
        up = ((i + 0.5) / n) * 2 - 1,
        r = Math.sqrt(1 - up * up),
        speed = (charged ? 2.6 : 1.3) * size;
      this.particles.push({
        p: point.clone(),
        v: new THREE.Vector3(
          Math.cos(a) * r,
          up * 0.8 + 0.3,
          Math.sin(a) * r,
        ).multiplyScalar(speed * (0.4 + (i % 5) * 0.15)),
        life: 0,
        duration: web ? 0.85 : charged ? 0.48 : 0.27,
        size: (web ? 0.025 : biological ? 0.023 : 0.016) * size,
        color: new THREE.Color(
          web
            ? i % 2
              ? 0xff9b28
              : 0x5e4835
            : biological
              ? i % 3
                ? 0xa6ff5b
                : 0xe49ea2
              : i % 3
                ? 0xc2ff71
                : 0xf4ffe0,
        ),
      });
    }
    const pulse = this.pulses.find((p) => !p.visible);
    if (pulse) {
      pulse.visible = true;
      pulse.position.copy(point);
      pulse.rotation.set(0.4, 1.1, 0.2);
      this.pulseTimes.set(pulse, { t: 0, charged });
      const mat = pulse.material as THREE.MeshBasicMaterial;
      mat.color.set(web ? 0xffa135 : biological ? 0xa9ff78 : 0xc7ff51);
    }
  }
  update(dt: number, muzzle: THREE.Vector3, charge: number, active: boolean) {
    if (!active) dt = 0;
    this.flash = Math.max(0, this.flash - dt * 160);
    this.light.intensity = this.flash;
    this.charge.visible = charge > 0 && active;
    this.charge.position.copy(muzzle);
    this.charge.scale.setScalar(0.4 + (charge / 1.2) * 1.4);
    this.charge.rotation.x += dt * 6;
    this.charge.rotation.z += dt * 9;
    this.charge.children.forEach((o, i) => {
      if (
        o instanceof THREE.Mesh &&
        (o.material as THREE.MeshBasicMaterial).transparent
      )
        (o.material as THREE.MeshBasicMaterial).opacity =
          0.15 + charge * 0.35 + Math.sin(charge * 22 + i) * 0.08;
    });
    for (const b of this.bolts) {
      if (b.t >= b.duration) continue;
      b.t += dt;
      b.group.position.lerpVectors(b.from, b.to, Math.min(1, b.t / b.duration));
      if (b.t >= b.duration) {
        b.group.visible = false;
        if (b.impact) this.burst(b.to, b.kind, b.charged);
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.duration);
    this.shards.count = this.particles.length;
    this.particles.forEach((p, i) => {
      p.life += dt;
      p.p.addScaledVector(p.v, dt);
      p.v.y -= dt * 1.5;
      const t = Math.max(0, 1 - p.life / p.duration),
        s = p.size * t;
      this.matrix.compose(p.p, this.q, new THREE.Vector3(s, s * 1.8, s));
      this.shards.setMatrixAt(i, this.matrix);
      this.shards.setColorAt(i, p.color);
    });
    this.shards.instanceMatrix.needsUpdate = true;
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
    for (const [pulse, p] of this.pulseTimes) {
      p.t += dt;
      const t = p.t / (p.charged ? 0.38 : 0.19);
      pulse.scale.setScalar(0.025 + t * (p.charged ? 0.65 : 0.2));
      (pulse.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 1 - t) * 0.65;
      if (t >= 1) {
        pulse.visible = false;
        this.pulseTimes.delete(pulse);
      }
    }
  }
  dispose() {
    this.root.removeFromParent();
    this.sphere.dispose();
    this.ring.dispose();
    this.boltGeo.dispose();
    this.shards.dispose();
    (this.shards.material as THREE.Material).dispose();
    this.coreMat.dispose();
    this.haloMat.dispose();
    for (const p of this.pulses) (p.material as THREE.Material).dispose();
    for (const c of this.charge.children)
      if (c instanceof THREE.Mesh && c.material !== this.coreMat)
        (c.material as THREE.Material).dispose();
  }
}
