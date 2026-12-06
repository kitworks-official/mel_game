import * as THREE from 'three';
import { CollisionWorld, type Collider } from '../collision';
import { StaticBatch } from '../district/StaticBatch';
import { addMapSign } from '../district/InteriorSystem';
import { createBusModel } from './BusModel';
import { BusPhysics, type DrivingInput } from './BusPhysics';

/** One procedural Soviet-style short city bus; static shell is instanced, wheels stay movable. */
export class BusSystem {
  readonly physics: BusPhysics;
  readonly root = new THREE.Group();
  private wheels: { pivot: THREE.Group; wheel: THREE.Mesh; front: boolean }[] = [];
  private walkColliders: Collider[] = [];
  private steeringWheel = new THREE.Group();
  private ray = new THREE.Ray();
  private direction = new THREE.Vector3();
  constructor(scene: THREE.Scene, readonly world: CollisionWorld) {
    this.physics = new BusPhysics(world);
    this.root.name = 'Murino city bus'; scene.add(this.root);
    const mat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
    const glass = mat('#78968a', 0.26); glass.transparent = true; glass.opacity = 0.43; glass.depthWrite = false; glass.side = THREE.DoubleSide; glass.metalness = 0.12;
    const headlight = mat('#d1d5aa'); headlight.emissive.set('#a4ad81'); headlight.emissiveIntensity = 0.4;
    const tail = mat('#8c3e32'); tail.emissive.set('#7b241b'); tail.emissiveIntensity = 0.5;
    const materials = { paint: mat('#b6b9a0'), band: mat('#536e58'), metal: mat('#3b4a40'), glass, seat: mat('#667558'), floor: mat('#494f3f'), rust: mat('#77614c'), headlight, tail,
      rubber: mat('#26332e'), trim: mat('#9ca58e'), amber: mat('#a27a44'), mirror: mat('#879c96', 0.18) };
    const batch = new StaticBatch(this.root, materials);
    createBusModel().forEach(part => batch.box(part));
    // True open semicircular arches, rather than tires poking through solid side panels.
    const archGeometry = new THREE.RingGeometry(0.49, 0.59, 16, 1, 0, Math.PI).rotateY(Math.PI / 2);
    const archMaterial = materials.band.clone(); archMaterial.side = THREE.DoubleSide;
    const arches = new THREE.InstancedMesh(archGeometry, archMaterial, 4);
    const matrix = new THREE.Matrix4(); let index = 0;
    for (const x of [-1.326, 1.326]) for (const z of [-2.7, 2.65]) arches.setMatrixAt(index++, matrix.makeTranslation(x, 0.46, z));
    arches.castShadow = true; arches.receiveShadow = true; arches.name = 'wheel arch borders'; this.root.add(arches);
    batch.flush();
    this.root.traverse(object => { if (object instanceof THREE.InstancedMesh && object.material === glass) object.castShadow = false; });
    addMapSign(this.root, 'МУРИНО', 'ЖИЛОЙ КВАРТАЛ', 0, 2.73, -4.38, 1.3, Math.PI);
    addMapSign(this.root, 'МУРИНО', 'ГОРОДСКОЙ АВТОБУС', 0, 2.94, 4.315, 0.65);
    addMapSign(this.root, 'E', 'ВОДИТЕЛЬ', -1.38, 1.7, -2.65, 0.48, -Math.PI / 2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 16), materials.metal);
    this.steeringWheel.position.set(-0.68, 1.65, -3.42); this.steeringWheel.rotation.x = -0.55; this.steeringWheel.add(ring); this.root.add(this.steeringWheel);
    const tire = mat('#202d25'); const hub = mat('#89937d', 0.6);
    const wheelGeometry = new THREE.CylinderGeometry(0.44, 0.44, 0.27, 12).rotateZ(Math.PI / 2);
    const hubGeometry = new THREE.CylinderGeometry(0.23, 0.23, 0.29, 10).rotateZ(Math.PI / 2);
    for (const x of [-1.28, 1.28]) for (const z of [-2.7, 2.65]) {
      const pivot = new THREE.Group(); pivot.position.set(x, 0.46, z);
      const wheel = new THREE.Mesh(wheelGeometry, tire); wheel.castShadow = true;
      const cap = new THREE.Mesh(hubGeometry, hub); wheel.add(cap); pivot.add(wheel); this.root.add(pivot);
      this.wheels.push({ pivot, wheel, front: z < 0 });
    }
    for (let i = 0; i < 5; i++) {
      const collider = world.addBox(0, 1.6, 0, 2.65, 3.2, 1.72, 'bus body'); collider.owner = this.physics.owner; this.walkColliders.push(collider);
    }
    this.sync();
  }

  target(camera: THREE.Camera) {
    if (this.physics.occupied) return false;
    const point = new THREE.Vector3().copy(this.physics.localPoint(-1.48, 1.5, -2.7));
    camera.getWorldDirection(this.direction); this.ray.set(camera.position, this.direction);
    return camera.position.distanceTo(point) < 2.8 && point.clone().sub(camera.position).dot(this.direction) > 0
      && this.ray.distanceSqToPoint(point) < 0.9 ** 2 && this.world.hasLineOfSight(camera.position, point);
  }

  update(dt: number, input: DrivingInput) { this.physics.update(dt, input); this.sync(); }

  sync() {
    const p = this.physics;
    this.root.position.set(p.position.x, 0, p.position.z); this.root.rotation.set(0, p.yaw, Math.max(-0.018, Math.min(0.018, p.steering * p.speed * -0.003)));
    this.steeringWheel.rotation.z = -p.steering * 3;
    for (const { pivot, wheel, front } of this.wheels) { pivot.rotation.y = front ? p.steering : 0; wheel.rotation.x = p.wheelDistance / 0.44; }
    const cos = Math.abs(Math.cos(p.yaw)), sin = Math.abs(Math.sin(p.yaw));
    for (let i = 0; i < this.walkColliders.length; i++) {
      const center = p.localPoint(0, 1.6, (i - 2) * 1.72), c = this.walkColliders[i];
      const hx = (2.65 * cos + 1.72 * sin) / 2, hz = (2.65 * sin + 1.72 * cos) / 2;
      c.min = { x: center.x - hx, y: 0, z: center.z - hz }; c.max = { x: center.x + hx, y: 3.2, z: center.z + hz };
    }
  }

  seatCamera(camera: THREE.PerspectiveCamera, yaw: number, pitch: number) {
    camera.position.copy(this.physics.localPoint(-0.68, 2.08, -3.05));
    const relative = Math.atan2(Math.sin(yaw - this.physics.yaw), Math.cos(yaw - this.physics.yaw));
    camera.rotation.set(Math.max(-0.85, Math.min(0.8, pitch)), this.physics.yaw + Math.max(-1.4, Math.min(1.4, relative)), 0);
  }
}
