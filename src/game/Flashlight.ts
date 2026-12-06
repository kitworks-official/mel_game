import * as THREE from 'three';

export const FLASHLIGHT_CONFIG = {
  intensity: 180,
  distance: 28,
  angle: Math.PI / 7,
  penumbra: 0.68,
  shadowMapSize: 1024,
};

/** A real light, not a bright screen overlay. Its depth shadow blocks light at walls/props. */
export class Flashlight {
  readonly light = new THREE.SpotLight('#d8e3cf', FLASHLIGHT_CONFIG.intensity, FLASHLIGHT_CONFIG.distance,
    FLASHLIGHT_CONFIG.angle, FLASHLIGHT_CONFIG.penumbra, 2);
  enabled = true;
  private direction = new THREE.Vector3();
  private offset = new THREE.Vector3();
  private previousPosition = new THREE.Vector3(Infinity, Infinity, Infinity);
  private previousTarget = new THREE.Vector3(Infinity, Infinity, Infinity);
  constructor(private scene: THREE.Scene) {
    this.light.name = 'Player flashlight';
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(FLASHLIGHT_CONFIG.shadowMapSize);
    this.light.shadow.camera.near = 0.05;
    this.light.shadow.camera.far = FLASHLIGHT_CONFIG.distance;
    this.light.shadow.normalBias = 0.012;
    this.light.shadow.bias = -0.000025;
    this.light.shadow.autoUpdate = false;
    this.light.shadow.needsUpdate = true;
    scene.add(this.light, this.light.target);
  }

  attach(scene: THREE.Scene) { this.scene = scene; scene.add(this.light, this.light.target); this.light.shadow.needsUpdate = true; }
  setEnabled(enabled: boolean) { if (this.enabled !== enabled) this.toggle(); }

  toggle() {
    this.enabled = !this.enabled; this.light.visible = this.enabled;
    if (this.enabled) this.light.shadow.needsUpdate = true;
  }

  update(camera: THREE.Camera) {
    camera.getWorldDirection(this.direction);
    // Keep the origin near the eye to avoid poking the light through a nearby wall.
    this.offset.set(0.08, -0.08, -0.06).applyQuaternion(camera.quaternion);
    this.light.position.copy(camera.position).add(this.offset);
    this.light.target.position.copy(this.light.position).addScaledVector(this.direction, 12);
    if (this.enabled && (this.previousPosition.distanceToSquared(this.light.position) > 1e-8
      || this.previousTarget.distanceToSquared(this.light.target.position) > 1e-8)) {
      this.light.shadow.needsUpdate = true;
      this.previousPosition.copy(this.light.position); this.previousTarget.copy(this.light.target.position);
    }
  }

  dispose() { this.scene.remove(this.light, this.light.target); this.light.shadow.dispose(); }
}
