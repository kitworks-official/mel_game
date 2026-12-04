import * as THREE from 'three';
import { CollisionWorld, type Body } from './collision';
import { PlayerStats } from './PlayerStats';

export const SPAWN = { x: 2, y: 0.13, z: 24 };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight']);

export class FPSController {
  readonly body: Body = { position: { ...SPAWN }, radius: 0.32, height: 1.78, grounded: false };
  readonly velocity = new THREE.Vector3();
  readonly keys = new Set<string>();
  yaw = 0.34;
  pitch = -0.025;
  sprinting = false;
  distance = 0;
  private locked = false;
  private jumpQueued = false;
  private callbacks: (() => void)[] = [];
  onLand: (speed: number) => void = () => {};

  constructor(readonly camera: THREE.PerspectiveCamera, readonly element: HTMLElement, readonly world: CollisionWorld, readonly stats = new PlayerStats()) {
    camera.rotation.order = 'YXZ';
    const listen = <K extends keyof DocumentEventMap>(type: K, callback: (event: DocumentEventMap[K]) => void) => {
      document.addEventListener(type, callback);
      this.callbacks.push(() => document.removeEventListener(type, callback));
    };
    listen('keydown', event => {
      if (!this.locked || !MOVE_KEYS.has(event.code)) return;
      event.preventDefault();
      this.keys.add(event.code);
      if (event.code === 'Space' && !event.repeat) this.jumpQueued = true;
    });
    listen('keyup', event => { this.keys.delete(event.code); });
    listen('mousemove', event => {
      if (!this.locked) return;
      this.yaw -= event.movementX * 0.0018;
      this.pitch = THREE.MathUtils.clamp(this.pitch - event.movementY * 0.0018, -1.42, 1.42);
    });
    listen('pointerlockchange', () => {
      this.locked = document.pointerLockElement === element;
      if (!this.locked) this.clearInput();
    });
    const blur = () => this.clearInput();
    window.addEventListener('blur', blur);
    this.callbacks.push(() => window.removeEventListener('blur', blur));
    listen('visibilitychange', () => { if (document.hidden) this.clearInput(); });
    this.syncCamera();
  }

  private clearInput() {
    this.keys.clear();
    this.jumpQueued = false;
    this.velocity.set(0, 0, 0);
    this.sprinting = false;
  }

  update(dt: number) {
    if (!this.locked) { this.syncCamera(); return; }
    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'));
    const right = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const norm = Math.hypot(forward, right) || 1;
    const moving = !!(forward || right);
    const wantsSprint = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this.sprinting = this.stats.updateStamina(dt, wantsSprint);
    const speed = this.sprinting ? 6.2 : 3.35;
    const tx = (right * Math.cos(this.yaw) - forward * Math.sin(this.yaw)) / norm * speed;
    const tz = (-forward * Math.cos(this.yaw) - right * Math.sin(this.yaw)) / norm * speed;
    const damping = 1 - Math.exp(-(moving ? 13 : 17) * dt);
    this.velocity.x += (tx - this.velocity.x) * damping;
    this.velocity.z += (tz - this.velocity.z) * damping;
    if (this.jumpQueued && this.body.grounded) { this.velocity.y = 5.5; this.body.grounded = false; }
    this.jumpQueued = false;
    this.velocity.y -= 17 * dt;
    const wasGrounded = this.body.grounded;
    const impact = -this.velocity.y;
    const beforeX = this.body.position.x, beforeZ = this.body.position.z;
    const result = this.world.move(this.body, this.velocity.x * dt, this.velocity.y * dt, this.velocity.z * dt);
    if (result.hitX) this.velocity.x = 0;
    if (result.hitZ) this.velocity.z = 0;
    if (result.grounded || result.hitCeiling) this.velocity.y = 0;
    if (result.grounded && !wasGrounded && impact > 2) this.onLand(impact);
    this.distance += Math.hypot(this.body.position.x - beforeX, this.body.position.z - beforeZ);
    this.syncCamera();
  }

  private syncCamera() {
    const p = this.body.position;
    this.camera.position.set(p.x, p.y + 1.64, p.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  dispose() { this.callbacks.forEach(callback => callback()); this.clearInput(); }
}
