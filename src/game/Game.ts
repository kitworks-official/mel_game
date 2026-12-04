import * as THREE from 'three';
import { createEnvironment } from './Environment';
import { CollisionWorld } from './collision';
import { FPSController } from './FPSController';
import { BillboardSystem } from './BillboardSystem';
import { addAtmosphere, CameraEffects } from './VisualEffects';
import arturUrl from '../../assets/static/артур.png';
import mytyaUrl from '../../assets/static/мытя.png';

export interface GameStatus { distance: number; sprinting: boolean }

export class Game {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(68, 1, 0.08, 220);
  private renderer: THREE.WebGLRenderer;
  private controller: FPSController;
  private billboards: BillboardSystem;
  private effects: CameraEffects;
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
    this.controller = new FPSController(this.camera, this.renderer.domElement, world);
    this.effects = new CameraEffects(this.camera, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.controller.onLand = speed => this.effects.land(speed);
    this.billboards = new BillboardSystem(this.scene);
    this.ready = Promise.all([
      this.billboards.add({ url: arturUrl, position: [10, 0.15, 5.4], height: 2.35, name: 'Артур — static cutout' }),
      this.billboards.add({ url: mytyaUrl, position: [-19.5, 0.15, -1.7], height: 1.55, name: 'Мытя — static cutout' }),
    ]).then(() => {});
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.animate);
  }

  get canvas() { return this.renderer.domElement; }

  async enter() {
    if (!this.canvas.requestPointerLock) throw new Error('Pointer lock is unavailable. Please use a desktop browser with a mouse.');
    await this.canvas.requestPointerLock();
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
    this.renderer.render(this.scene, this.camera);
    if (time - this.lastStatus > 150) {
      this.onStatus({ distance: this.controller.distance, sprinting: active && this.controller.sprinting });
      this.lastStatus = time;
    }
    this.frame = requestAnimationFrame(this.animate);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame); this.resizeObserver.disconnect();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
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
