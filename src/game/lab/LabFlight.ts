import * as THREE from "three";
import { ASSETS } from "../assets";
import type { LabSave } from "./LabState";
import { beginFlightWave, finalWaveLaser } from "./LabFlightState";
export { beginFlightWave, clampTurret, TURRET } from "./LabFlightState";
export class LabFlight {
  readonly root = new THREE.Group();
  readonly ready: Promise<void>;
  readonly fogs: THREE.Mesh[] = [];
  readonly lasers: THREE.Line[] = [];
  held = false;
  private cooldown = 0;
  private glow: THREE.Mesh;
  private eyesPair = new THREE.Group();
  hitFlash = 0;
  retries = 0;
  constructor(
    readonly scene: THREE.Scene,
    readonly s: LabSave,
    readonly sound: (type: string) => void,
  ) {
    this.root.name = "Flight-only Fogs / beyond portholes";
    scene.add(this.root);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    this.ready = new THREE.TextureLoader().loadAsync(ASSETS.fog).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      material.map = t;
      material.needsUpdate = true;
      for (const mesh of this.fogs)
        mesh.scale.x = (4 * t.image.width) / t.image.height / 3;
    });
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), material);
      this.fogs.push(mesh);
      this.root.add(mesh);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(),
          new THREE.Vector3(),
        ]),
        new THREE.LineBasicMaterial({
          color: 0xff2310,
          transparent: true,
          opacity: 0.8,
        }),
      );
      this.lasers.push(line);
      scene.add(line);
    }
    this.glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xcfff45 }),
    );
    scene.add(this.glow);
    this.root.visible = false;
    this.glow.visible = false;
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xb8ff72,
          transparent: true,
          opacity: 0,
        }),
      );
      eye.position.set(side * 0.35, 0, 0);
      this.eyesPair.add(eye);
    }
    scene.add(this.eyesPair);
  }
  pause() {
    this.held = false;
  }
  update(dt: number, active: boolean, camera: THREE.Camera, ship: THREE.Group) {
    const s = this.s,
      on = s.stage === "turret";
    this.root.visible = on;
    this.lasers.forEach((l) => (l.visible = false));
    this.glow.visible = false;
    this.eyesPair.visible = s.stage === "eyes";
    this.eyesPair.position
      .copy(ship.position)
      .add(new THREE.Vector3(0, 2.5, -19));
    for (const eye of this.eyesPair.children)
      (
        eye as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
      ).material.opacity = THREE.MathUtils.smoothstep(s.stageTime, 1, 3);
    if (!on) return;
    const base = ship.position;
    this.root.position.copy(base);
    for (let i = 0; i < 4; i++) {
      const angle =
        (i - (s.flightHP.length - 1) / 2) * 0.38 +
        Math.sin(s.flightTime * 0.35 + i) * 0.09;
      this.fogs[i].position.set(
        Math.sin(angle) * 19,
        2.5 + Math.sin(s.flightTime * 0.8 + i) * 2,
        -19 - Math.cos(i) * 3,
      );
      this.fogs[i].visible = i < s.flightHP.length && s.flightHP[i] > 0;
      this.fogs[i].lookAt(camera.position);
    }
    if (!active) {
      this.held = false;
      return;
    }
    s.flightTime += dt;
    s.turretLock = Math.max(0, s.turretLock - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.held && s.turretLock <= 0) {
      s.turretHeat += dt / 3;
      this.glow.visible = true;
      const direction = new THREE.Vector3();
      camera.getWorldDirection(direction);
      this.glow.position.copy(camera.position).addScaledVector(direction, 1.1);
      if (this.cooldown <= 0) {
        this.cooldown = 0.12;
        this.sound("plasma");
        const ray = new THREE.Ray(camera.position, direction);
        let best = -1,
          distance = Infinity;
        for (let i = 0; i < s.flightHP.length; i++) {
          if (s.flightHP[i] <= 0) continue;
          const point = this.fogs[i].getWorldPosition(new THREE.Vector3()),
            hit = ray.intersectSphere(
              new THREE.Sphere(point, 1.6),
              new THREE.Vector3(),
            );
          if (hit && hit.distanceTo(camera.position) < distance) {
            distance = hit.distanceTo(camera.position);
            best = i;
          }
        }
        if (best >= 0) {
          s.flightHP[best] = Math.max(0, s.flightHP[best] - 10);
          if (s.flightWave === 1) s.flightTimers[best] = 2.3;
          this.hitFlash = 0.15;
          this.sound("hit");
        }
      }
      if (s.turretHeat >= 1) {
        s.turretHeat = 1;
        s.turretLock = 1.5;
        this.sound("warn");
      }
    } else
      s.turretHeat = Math.max(
        0,
        s.turretHeat - dt / (s.turretLock > 0 ? 1.5 : 2),
      );
    for (let i = 0; i < s.flightHP.length; i++) {
      if (s.flightHP[i] <= 0) continue;
      let warning: boolean, hit: boolean;
      if (s.flightWave === 2) {
        ({ warning, hit } = finalWaveLaser(i, s.flightTime - dt, s.flightTime));
      } else {
        s.flightTimers[i] -= dt;
        warning = s.flightTimers[i] <= 1;
        hit = s.flightTimers[i] <= 0;
        if (hit) s.flightTimers[i] = 2.7 + i * 0.1;
      }
      if (warning || hit) {
        const line = this.lasers[i],
          p = this.fogs[i].getWorldPosition(new THREE.Vector3());
        line.geometry.setFromPoints([p, camera.position]);
        line.visible = true;
        if (hit) {
          s.hull = Math.max(0, s.hull - 10);
          this.sound("laser");
        }
      }
    }
    if (s.hull <= 0) {
      this.retries++;
      beginFlightWave(s, s.flightWave);
      this.sound("alarm");
      return;
    }
    if (s.flightHP.every((h) => h <= 0) || s.flightTime >= 24) {
      if (s.flightWave < 2) {
        const hull = s.hull;
        beginFlightWave(s, s.flightWave + 1);
        s.hull = hull;
      } else {
        s.stage = "damage";
        s.stageTime = 0;
        this.sound("impact");
      }
    }
  }
}
