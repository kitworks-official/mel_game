import * as THREE from 'three';
import { createEnvironment } from './Environment';
import { CollisionWorld } from './collision';
import { FPSController } from './FPSController';
import { BillboardSystem } from './BillboardSystem';
import { addAtmosphere, CameraEffects } from './VisualEffects';
import { ASSETS } from './assets';
import { PlayerStats } from './PlayerStats';
import { Inventory, type ItemCounts, type ItemId } from './Inventory';
import { ItemSystem } from './ItemSystem';
import { Flashlight } from './Flashlight';
import { AudioManager, AUDIO_CONFIG, type AudioSettings, type AudioStatus } from './AudioManager';

export interface GameStatus {
  distance: number; sprinting: boolean;
  health: number; maxHealth: number; stamina: number; maxStamina: number; exhausted: boolean;
  flashlight: boolean; inventory: ItemCounts; target: ItemId | null; notice: string;
  audio: AudioSettings & { status: AudioStatus };
}
export const INITIAL_GAME_STATUS: GameStatus = {
  distance: 0, sprinting: false, health: 100, maxHealth: 100, stamina: 100, maxStamina: 100,
  exhausted: false, flashlight: true, inventory: { vkusnost: 0, meat: 0 }, target: null, notice: '',
  audio: { musicVolume: AUDIO_CONFIG.musicVolume, effectsVolume: AUDIO_CONFIG.effectsVolume, muted: false, status: 'idle' },
};

export class Game {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(68, 1, 0.08, 220);
  private renderer: THREE.WebGLRenderer;
  private controller: FPSController;
  private billboards: BillboardSystem;
  private effects: CameraEffects;
  readonly stats = new PlayerStats();
  readonly inventory = new Inventory();
  private items: ItemSystem;
  private flashlight: Flashlight;
  private audio = new AudioManager(ASSETS.audio);
  private notice = '';
  private noticeUntil = 0;
  private frame = 0;
  private lastTime = 0;
  private lastStatus = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  readonly ready: Promise<void>;
  onStatus: (status: GameStatus) => void = () => {};

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    this.renderer.domElement.setAttribute('aria-label', 'First-person view of the Murino courtyard');
    container.appendChild(this.renderer.domElement);
    addAtmosphere(this.scene, this.renderer);
    const world = new CollisionWorld();
    createEnvironment(this.scene, world);
    this.controller = new FPSController(this.camera, this.renderer.domElement, world, this.stats);
    this.effects = new CameraEffects(this.camera, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.controller.onLand = speed => this.effects.land(speed);
    this.billboards = new BillboardSystem(this.scene);
    this.items = new ItemSystem(this.billboards, world, this.inventory, ASSETS.items);
    this.flashlight = new Flashlight(this.scene);
    this.ready = Promise.all([
      this.billboards.add({ url: ASSETS.artur, position: [10, 0.15, 5.4], height: 2.35, name: 'Артур — static cutout' }),
      this.billboards.add({ url: ASSETS.mytya, position: [-19.5, 0.15, -1.7], height: 1.55, name: 'Мытя — static cutout' }),
      this.items.ready,
    ]).then(() => {});
    document.addEventListener('keydown', this.onAction);
    document.addEventListener('pointerlockchange', this.onPlayState);
    document.addEventListener('visibilitychange', this.onPlayState);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.animate);
  }

  get canvas() { return this.renderer.domElement; }

  async enter() {
    if (!this.canvas.requestPointerLock) throw new Error('Pointer lock is unavailable. Please use a desktop browser with a mouse.');
    void this.audio.unlock();
    await this.canvas.requestPointerLock();
  }

  setAudioSettings(settings: Partial<AudioSettings>) { this.audio.setSettings(settings); this.publishStatus(); }

  private onPlayState = () => { this.audio.setActive(document.pointerLockElement === this.canvas && !document.hidden); };

  private showNotice(message: string) { this.notice = message; this.noticeUntil = performance.now() + 2600; }

  private onAction = (event: KeyboardEvent) => {
    if (document.pointerLockElement !== this.canvas || event.repeat || event.ctrlKey || event.metaKey) return;
    if (!['KeyF', 'KeyE', 'Digit1', 'Digit2', 'KeyM'].includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyF') this.flashlight.toggle();
    else if (event.code === 'KeyM') this.audio.setSettings({ muted: !this.audio.values.muted });
    else if (event.code === 'KeyE') {
      const id = this.items.pickup(this.camera);
      if (id) this.showNotice(`${this.inventory.definitions[id].name} collected`);
    } else {
      const id: ItemId = event.code === 'Digit1' ? 'vkusnost' : 'meat';
      const result = this.inventory.consume(id, this.stats, performance.now() / 1000, this.audio.voiceBusy);
      const definition = this.inventory.definitions[id];
      if (result.success) {
        this.showNotice(`+${Math.round(result.restored)} ${definition.stat === 'health' ? 'HP' : 'stamina'}`);
        this.audio.playConsume();
      } else {
        this.showNotice(result.reason === 'full' ? `${definition.stat === 'health' ? 'Health' : 'Stamina'} is already full — can kept`
          : result.reason === 'empty' ? `No ${definition.name} collected` : 'One moment — finish the current can');
      }
    }
    this.publishStatus();
  };

  private publishStatus() {
    const active = document.pointerLockElement === this.canvas;
    this.onStatus({
      distance: this.controller.distance, sprinting: active && this.controller.sprinting,
      health: this.stats.health, maxHealth: this.stats.maxHealth, stamina: this.stats.stamina, maxStamina: this.stats.maxStamina,
      exhausted: this.stats.isExhausted, flashlight: this.flashlight.enabled, inventory: this.inventory.counts,
      target: active ? this.items.targetName(this.camera) : null,
      notice: performance.now() < this.noticeUntil ? this.notice : '',
      audio: { ...this.audio.values, status: this.audio.status },
    });
  }

  private resize() {
    const width = this.container.clientWidth, height = this.container.clientHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / Math.max(height, 1); this.camera.updateProjectionMatrix();
  }

  private animate = (time: number) => {
    if (this.disposed) return;
    const dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 1 / 60;
    this.lastTime = time;
    const active = document.pointerLockElement === this.canvas;
    // Fixed-size substeps make gravity and collisions stable at low frame rates.
    const steps = Math.ceil(dt / (1 / 120));
    for (let i = 0; i < steps; i++) this.controller.update(dt / steps);
    this.effects.update(dt, this.controller, active);
    this.billboards.update(this.camera);
    this.flashlight.update(this.camera);
    this.renderer.render(this.scene, this.camera);
    if (time - this.lastStatus > 150) {
      this.publishStatus();
      this.lastStatus = time;
    }
    this.frame = requestAnimationFrame(this.animate);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame); this.resizeObserver.disconnect();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    document.removeEventListener('keydown', this.onAction);
    document.removeEventListener('pointerlockchange', this.onPlayState);
    document.removeEventListener('visibilitychange', this.onPlayState);
    this.audio.dispose(); this.items.dispose(); this.flashlight.dispose();
    this.controller.dispose(); this.billboards.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    }
    textures.forEach(texture => texture.dispose()); geometries.forEach(geometry => geometry.dispose());
    this.scene.traverse(object => { if (object instanceof THREE.DirectionalLight) object.shadow.dispose(); });
    this.renderer.dispose(); this.canvas.remove(); this.scene.clear();
  }
}
