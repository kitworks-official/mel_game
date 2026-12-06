import { CollisionWorld, type Vec3 } from '../collision';
import { isDistrictRoad } from '../district/layout';

export const BUS_CONFIG = {
  width: 2.65, length: 8.6, height: 3.2, wheelbase: 5.3,
  maxSpeed: 9, reverseSpeed: 3.2, acceleration: 1.9, braking: 4.8, handbrake: 9,
  exitSpeed: 0.4, startDuration: 2.516,
};
export interface DrivingInput { accelerate: boolean; brake: boolean; left: boolean; right: boolean; handbrake: boolean }
export const NO_DRIVING_INPUT: DrivingInput = { accelerate: false, brake: false, left: false, right: false, handbrake: false };
export type EngineState = 'off' | 'starting' | 'running';

/** Ground-constrained arcade bicycle model. OBB/AABB SAT, subdivided motion, no rigid-body launches. */
export class BusPhysics {
  position: Vec3 = { x: 0, y: 0, z: 31 };
  yaw = Math.PI;
  speed = 0;
  steering = 0;
  wheelDistance = 0;
  occupied = false;
  engineState: EngineState = 'off';
  private startTimer = 0;
  onEngineStart: () => void = () => {};
  onEngineRun: () => void = () => {};
  onEngineStop: () => void = () => {};
  constructor(readonly world: CollisionWorld, readonly owner = 'murino-bus') {}

  enter() {
    if (this.occupied) return false;
    this.occupied = true; this.startEngine(); return true;
  }
  startEngine() {
    if (!this.occupied || this.engineState !== 'off') return false;
    this.engineState = 'starting'; this.startTimer = BUS_CONFIG.startDuration; this.onEngineStart(); return true;
  }
  stopEngine() {
    if (this.engineState === 'off') return;
    this.engineState = 'off'; this.startTimer = 0; this.onEngineStop();
  }
  toggleEngine() {
    if (!this.occupied || Math.abs(this.speed) > BUS_CONFIG.exitSpeed) return false;
    if (this.engineState === 'off') this.startEngine(); else this.stopEngine();
    return true;
  }
  exit() {
    if (Math.abs(this.speed) > BUS_CONFIG.exitSpeed) return false;
    this.speed = 0; this.occupied = false; this.stopEngine(); return true;
  }

  localPoint(x: number, y: number, z: number): Vec3 {
    return { x: this.position.x + Math.cos(this.yaw) * x + Math.sin(this.yaw) * z, y,
      z: this.position.z - Math.sin(this.yaw) * x + Math.cos(this.yaw) * z };
  }

  collides(position: Vec3, yaw: number): boolean {
    const cos = Math.cos(yaw), sin = Math.sin(yaw), ac = Math.abs(cos), as = Math.abs(sin);
    const hw = BUS_CONFIG.width / 2, hl = BUS_CONFIG.length / 2;
    for (const c of this.world.colliders) {
      if (c.enabled === false || c.owner === this.owner || c.max.y <= 0.24 || c.min.y >= BUS_CONFIG.height) continue;
      const hx = (c.max.x - c.min.x) / 2, hz = (c.max.z - c.min.z) / 2;
      const dx = (c.max.x + c.min.x) / 2 - position.x, dz = (c.max.z + c.min.z) / 2 - position.z;
      if (Math.abs(dx) >= hx + ac * hw + as * hl || Math.abs(dz) >= hz + as * hw + ac * hl) continue;
      if (Math.abs(dx * cos - dz * sin) >= hw + hx * ac + hz * as) continue;
      if (Math.abs(dx * sin + dz * cos) >= hl + hx * as + hz * ac) continue;
      return true;
    }
    return false;
  }

  update(dt: number, input: DrivingInput) {
    if (dt <= 0 || !Number.isFinite(dt)) return;
    // More than one render-sized tick is safe too (test/replay callers).
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (this.engineState === 'starting') {
        this.startTimer -= h;
        if (this.startTimer <= 0) { this.engineState = 'running'; this.onEngineRun(); }
      }
      const canDrive = this.occupied && this.engineState === 'running';
      let acceleration = 0;
      if (canDrive && input.accelerate) acceleration = this.speed < -0.05 ? BUS_CONFIG.braking : BUS_CONFIG.acceleration;
      else if (canDrive && input.brake) acceleration = this.speed > 0.05 ? -BUS_CONFIG.braking : -BUS_CONFIG.acceleration * 0.7;
      else acceleration = -Math.sign(this.speed) * 0.38;
      if (input.handbrake || !this.occupied) acceleration = -Math.sign(this.speed) * BUS_CONFIG.handbrake;
      const before = this.speed;
      this.speed += acceleration * h;
      if ((input.handbrake || (!input.accelerate && !input.brake) || !this.occupied) && before * this.speed < 0) this.speed = 0;
      const max = isDistrictRoad(this.position.x, this.position.z) ? BUS_CONFIG.maxSpeed : 4;
      this.speed = Math.max(-BUS_CONFIG.reverseSpeed, Math.min(max, this.speed));
      const desiredSteering = (Number(input.left) - Number(input.right)) * 0.57 / (1 + Math.abs(this.speed) * 0.035);
      this.steering += (desiredSteering - this.steering) * (1 - Math.exp(-5 * h));
      const yaw = this.yaw + this.speed / BUS_CONFIG.wheelbase * Math.tan(this.steering) * h;
      const distance = this.speed * h;
      const position = { x: this.position.x - Math.sin(yaw) * distance, y: 0, z: this.position.z - Math.cos(yaw) * distance };
      if (this.collides(position, yaw)) { this.speed = 0; continue; }
      this.position = position; this.yaw = yaw; this.wheelDistance += distance;
    }
  }

  findExit(): Vec3 | null {
    if (Math.abs(this.speed) > BUS_CONFIG.exitSpeed) return null;
    for (const [x, z] of [[-2.5, -2.7], [2.5, -2.7], [-2.5, 2.3], [2.5, 2.3], [0, 5.6]]) {
      const point = this.localPoint(x, 0, z);
      point.y = this.world.surfaceHeight(point.x, point.z) + 0.002;
      if (this.world.canOccupy(point)) return point;
    }
    return null;
  }
}
