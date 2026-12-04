import * as THREE from 'three';
import type { FPSController } from './FPSController';
import { randomSeed } from './textures';

export function addAtmosphere(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const fogColor = new THREE.Color('#35433e');
  scene.background = fogColor;
  // Dense enough to swallow the far slab, without losing the nearer courtyard edges.
  scene.fog = new THREE.FogExp2(fogColor, 0.024);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene.add(new THREE.HemisphereLight('#9aafa8', '#3b4435', 0.48));
  const sun = new THREE.DirectionalLight('#abbfb5', 0.32);
  sun.position.set(-24, 52, 20); sun.target.position.set(0, 0, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 125 });
  sun.shadow.normalBias = 0.065; sun.shadow.bias = -0.0002;
  scene.add(sun, sun.target);
  // Cache the static sun, while allowing the moving flashlight to refresh its own shadow.
  renderer.shadowMap.autoUpdate = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;

  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, '#202e2c'); gradient.addColorStop(0.5, '#35433e'); gradient.addColorStop(1, '#424e43');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 512);
  const clouds = document.createElement('canvas'); clouds.width = 1024; clouds.height = 512;
  const cloudCtx = clouds.getContext('2d')!;
  const random = randomSeed(7);
  for (let i = 0; i < 85; i++) {
    const x = random() * 1024, y = random() * 360, radius = 50 + random() * 120;
    // Wrap across the UV seam; fade to a uniform color at the dome's poles.
    for (const offset of [-1024, 0, 1024]) {
      const cloud = cloudCtx.createRadialGradient(x + offset, y, 0, x + offset, y, radius);
      cloud.addColorStop(0, 'rgba(145,164,148,0.04)'); cloud.addColorStop(1, 'rgba(212,218,210,0)');
      cloudCtx.fillStyle = cloud; cloudCtx.fillRect(0, 0, 1024, 512);
    }
  }
  cloudCtx.globalCompositeOperation = 'destination-in';
  const mask = cloudCtx.createLinearGradient(0, 0, 0, 512);
  mask.addColorStop(0, 'transparent'); mask.addColorStop(0.2, '#fff');
  mask.addColorStop(0.7, '#fff'); mask.addColorStop(1, 'transparent');
  cloudCtx.fillStyle = mask; cloudCtx.fillRect(0, 0, 1024, 512);
  ctx.drawImage(clouds, 0, 0);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);
}

/** Camera-only effects never alter the collision body's position or aim. */
export class CameraEffects {
  private phase = 0;
  private bob = 0;
  private landing = 0;
  private landingVelocity = 0;
  private sprintBlend = 0;

  constructor(private camera: THREE.PerspectiveCamera, private reducedMotion: boolean) {}

  land(speed: number) { if (!this.reducedMotion) this.landingVelocity = -Math.min(speed * 0.11, 0.85); }

  update(dt: number, controller: FPSController, active: boolean) {
    const speed = active && controller.body.grounded ? Math.hypot(controller.velocity.x, controller.velocity.z) : 0;
    this.phase += speed * dt * 2.6;
    const amplitude = this.reducedMotion ? 0 : Math.min(speed / 3.35, 1) * (controller.sprinting ? 0.036 : 0.021);
    this.bob = THREE.MathUtils.damp(this.bob, amplitude, 10, dt);
    // Damped spring, with tightly bounded displacement and no camera roll.
    this.landingVelocity += (-this.landing * 150 - this.landingVelocity * 20) * dt;
    this.landing = THREE.MathUtils.clamp(this.landing + this.landingVelocity * dt, -0.065, 0.025);
    this.camera.position.y += Math.sin(this.phase * 2) * this.bob + this.landing;
    this.camera.position.x += Math.cos(this.phase) * this.bob * 0.3;
    this.sprintBlend = THREE.MathUtils.damp(this.sprintBlend, active && controller.sprinting ? 1 : 0, 6, dt);
    const fov = 68 + (this.reducedMotion ? 0 : this.sprintBlend * 3);
    if (Math.abs(fov - this.camera.fov) > 0.001) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
}
