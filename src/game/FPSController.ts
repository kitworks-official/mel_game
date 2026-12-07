import * as THREE from 'three';
import { CollisionWorld, type Body } from './collision';
import { PlayerStats } from './PlayerStats';

export const SPAWN = { x: 2, y: 0.13, z: 24 };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight']);

export class FPSController {
  readonly body: Body = { position: { ...SPAWN }, radius: 0.32, height: 1.78, grounded: false };
  readonly velocity = new THREE.Vector3();
  readonly keys = new Set<string>();
  activityVersion=0;private lookActivity=0;
  readonly actionButtons=new Set<number>();
  noteActivity(){this.activityVersion++;}
  setActionHeld(button:number,held:boolean){if(held)this.actionButtons.add(button);else this.actionButtons.delete(button);this.noteActivity();}
  yaw = 0.34;
  pitch = -0.025;
  sprinting = false;
  speedMultiplier=1;
  sprintAllowed=true;
  crouchEnabled=false;
  distance = 0;
  private locked = false;
  private touchActive = false;
  setTouchActive(active: boolean) { this.touchActive = active; if (!active) this.clearInput(); }
  touchLook(dx: number, dy: number) {
    if (!this.touchActive || !this.lookEnabled) return;
    this.noteActivity();
    this.yaw -= dx * 0.004;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.42, 1.42);
  }
  movementEnabled = true;
  inputEnabled = true;
  lookEnabled = true;
  private jumpQueued = false;
  private callbacks: (() => void)[] = [];
  onLand: (speed: number) => void = () => {};

  constructor(readonly camera: THREE.PerspectiveCamera, readonly element: HTMLElement, public world: CollisionWorld, readonly stats = new PlayerStats()) {
    camera.rotation.order = 'YXZ';
    const listen = <K extends keyof DocumentEventMap>(type: K, callback: (event: DocumentEventMap[K]) => void) => {
      document.addEventListener(type, callback);
      this.callbacks.push(() => document.removeEventListener(type, callback));
    };
    listen('keydown', event => {
      if (!(this.locked || this.touchActive) || !this.inputEnabled || !(MOVE_KEYS.has(event.code)||(this.crouchEnabled&&['ControlLeft','ControlRight'].includes(event.code)))) return;
      event.preventDefault();
      this.noteActivity();this.keys.add(event.code);
      if (event.code === 'Space' && !event.repeat) this.jumpQueued = true;
    });
    listen('keyup', event => { this.keys.delete(event.code); });
    listen('mousemove', event => {
      if (!this.locked || !this.lookEnabled) return;
      this.lookActivity+=Math.hypot(event.movementX,event.movementY);
      if(this.lookActivity>=3){this.noteActivity();this.lookActivity=0;}
      this.yaw -= event.movementX * 0.0018;
      this.pitch = THREE.MathUtils.clamp(this.pitch - event.movementY * 0.0018, -1.42, 1.42);
    });
    listen('pointerlockchange', () => {
      this.locked = document.pointerLockElement === element;
      if (!(this.locked || this.touchActive)) this.clearInput();
    });
    const blur = () => this.clearInput();
    window.addEventListener('blur', blur);
    this.callbacks.push(() => window.removeEventListener('blur', blur));
    listen('visibilitychange', () => { if (document.hidden) this.clearInput(); });
    this.syncCamera();
  }

  private clearInput() {
    this.keys.clear();this.actionButtons.clear();
    this.jumpQueued = false;
    this.velocity.set(0, 0, 0);
    this.sprinting = false;
  }

  setMovementEnabled(enabled: boolean) {
    this.movementEnabled = enabled; this.clearInput();
  }

  setControlLocked(locked: boolean) {
    this.inputEnabled = this.lookEnabled = !locked; this.setMovementEnabled(!locked);
  }

  update(dt: number) {
    if (!(this.locked || this.touchActive)) { this.syncCamera(); return; }
    if (!this.movementEnabled) { this.jumpQueued = false; this.sprinting = false; this.stats.updateStamina(dt, false); return; }
    if(this.crouchEnabled){const crouch=this.keys.has('ControlLeft')||this.keys.has('ControlRight');if(crouch)this.body.height=.9;else if(this.world.canOccupy(this.body.position,this.body.radius,1.78))this.body.height=1.78;}
    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'));
    const right = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
    const norm = Math.hypot(forward, right) || 1;
    const moving = !!(forward || right);
    const wantsSprint = this.sprintAllowed && this.body.height>1 && moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this.sprinting = this.stats.updateStamina(dt, wantsSprint);
    const speed = (this.sprinting ? 6.2 : 3.35)*this.speedMultiplier*(this.body.height<1?.45:1);
    const tx = (right * Math.cos(this.yaw) - forward * Math.sin(this.yaw)) / norm * speed;
    const tz = (-forward * Math.cos(this.yaw) - right * Math.sin(this.yaw)) / norm * speed;
    const damping = 1 - Math.exp(-(moving ? 13 : 17) * dt);
    this.velocity.x += (tx - this.velocity.x) * damping;
    this.velocity.z += (tz - this.velocity.z) * damping;
    if (this.jumpQueued && this.body.grounded && (!this.stats.actionCostsEnabled || this.stats.spendStamina(12))) { this.velocity.y = 5.5; this.body.grounded = false; }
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
    this.camera.position.set(p.x, p.y + (this.body.height<1?.72:1.64), p.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  dispose() { this.callbacks.forEach(callback => callback()); this.clearInput(); }
}
