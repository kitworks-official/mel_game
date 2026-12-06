import * as THREE from 'three';
import { CollisionWorld, type Collider } from '../collision';
import type { DoorDefinition } from './layout';

interface Door { definition: DoorDefinition; pivot: THREE.Group; collider: Collider; opened: boolean; angle: number }
export class DoorSystem {
  private doors: Door[] = [];
  private ray = new THREE.Ray();
  private direction = new THREE.Vector3();
  private point = new THREE.Vector3();
  private root = new THREE.Group();
  constructor(scene: THREE.Scene, private world: CollisionWorld) { this.root.name = 'Interactive building doors'; scene.add(this.root); }

  add(definition: DoorDefinition) {
    const pivot = new THREE.Group(); pivot.position.set(definition.x - definition.width / 2, definition.y, definition.z);
    const material = new THREE.MeshStandardMaterial({ color: definition.locked ? '#515a55' : '#555345', roughness: 0.97 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(definition.width, definition.height, 0.12), material);
    leaf.position.set(definition.width / 2, definition.height / 2, 0); leaf.castShadow = leaf.receiveShadow = true; pivot.add(leaf);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.1), new THREE.MeshStandardMaterial({ color: '#959c8b', roughness: 0.55 }));
    handle.position.set(definition.width - 0.15, 1.15, 0.1); pivot.add(handle);
    this.root.add(pivot);
    const collider = this.world.addBox(definition.x, definition.y + definition.height / 2, definition.z, definition.width, definition.height, 0.16, `door ${definition.id}`);
    this.doors.push({ definition, pivot, collider, opened: false, angle: 0 });
  }

  target(camera: THREE.Camera): Door | undefined {
    camera.getWorldDirection(this.direction); this.ray.set(camera.position, this.direction);
    let nearest = 2.5, target: Door | undefined;
    for (const door of this.doors) {
      if (door.opened) continue;
      const d = door.definition;
      this.point.set(d.x, d.y + 1.25, d.z);
      const distance = camera.position.distanceTo(this.point);
      if (distance > nearest || this.point.clone().sub(camera.position).dot(this.direction) <= 0) continue;
      if (this.ray.distanceSqToPoint(this.point) > 0.8 ** 2) continue;
      if (!this.world.hasLineOfSight(camera.position, this.point, door.collider)) continue;
      nearest = distance; target = door;
    }
    return target;
  }

  interact(camera: THREE.Camera): 'opened' | 'locked' | 'none' {
    const door = this.target(camera);
    if (!door) return 'none';
    if (door.definition.locked) return 'locked';
    door.opened = true; door.collider.enabled = false;
    return 'opened';
  }

  openedIds() { return this.doors.filter(d => d.opened).map(d => d.definition.id); }
  openById(id: string, animate = false) {
    const door = this.doors.find(d => d.definition.id === id); if (!door || door.definition.locked) return false;
    door.opened = true; door.collider.enabled = false;
    if (!animate) { door.angle = -Math.PI / 2; door.pivot.rotation.y = door.angle; } return true;
  }
  resetOpened() { for(const door of this.doors){door.opened=false;door.angle=0;door.pivot.rotation.y=0;door.collider.enabled=true;} }
  restoreOpened(ids: string[]) { for (const id of ids) this.openById(id); }
  setLocked(id: string, locked: boolean) { const door = this.doors.find(d => d.definition.id === id); if (door && !door.opened) door.definition.locked = locked; }

  update(dt: number, position: THREE.Vector3): boolean {
    let moving = false;
    for (const door of this.doors) {
      door.pivot.visible = Math.hypot(position.x - door.definition.x, position.z - door.definition.z) < 70;
      if (door.opened && door.angle > -Math.PI / 2) {
        door.angle = Math.max(-Math.PI / 2, door.angle - dt * 3.8); door.pivot.rotation.y = door.angle; moving = true;
      }
    }
    return moving;
  }
}
