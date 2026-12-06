import * as THREE from 'three';
import { BillboardSystem } from './BillboardSystem';
import { CollisionWorld } from './collision';
import { Inventory, type ItemId } from './Inventory';

export const PICKUP_RANGE = 2.2; // eye-to-item distance in meters
export const PICKUP_AIM_RADIUS = 0.25; // forgiving spherical interaction bound for a small cutout
export const ITEM_PLACEMENTS: ReadonlyArray<{ id: ItemId; position: [number, number, number] }> = [
  { id: 'vkusnost', position: [0.1, 0.145, 18.8] },
  { id: 'meat', position: [1, 0.145, 17.9] },
  { id: 'vkusnost', position: [9.5, 0.145, 5] },
  { id: 'meat', position: [16.5, 0.145, 5] },
];
export interface ItemPlacement { id: ItemId; position: [number, number, number]; key?: string }
interface WorldItem { key: string; id: ItemId; mesh: THREE.Mesh; collected: boolean }

/** Small, non-solid items use a pickup sphere, not a player-blocking wall-sized collider. */
export class ItemSystem {
  private items: WorldItem[] = [];
  private direction = new THREE.Vector3();
  private toItem = new THREE.Vector3();
  private ray = new THREE.Ray();
  private disposed = false;
  readonly ready: Promise<void>;

  constructor(billboards: BillboardSystem, private world: CollisionWorld, readonly inventory: Inventory, urls: Record<ItemId, string>, placements: readonly ItemPlacement[] = ITEM_PLACEMENTS) {
    this.ready = Promise.all(placements.map(async (placement, index) => {
      const definition = inventory.definitions[placement.id];
      const mesh = await billboards.add({
        url: urls[placement.id], position: placement.position, height: definition.imageHeight, name: definition.name, tint: '#ffffff',
      });
      if (mesh && !this.disposed) this.items.push({ key: placement.key ?? `world-${index}`, id: placement.id, mesh, collected: false });
    })).then(() => {});
  }

  private findTarget(camera: THREE.Camera): WorldItem | undefined {
    camera.getWorldDirection(this.direction);
    this.ray.set(camera.position, this.direction);
    let target: WorldItem | undefined, nearest = PICKUP_RANGE;
    for (const item of this.items) {
      if (item.collected) continue;
      this.toItem.copy(item.mesh.position).sub(camera.position);
      const distance = this.toItem.length();
      if (distance > nearest || this.toItem.dot(this.direction) <= 0) continue;
      if (this.ray.distanceSqToPoint(item.mesh.position) > PICKUP_AIM_RADIUS ** 2) continue;
      if (!this.world.hasLineOfSight(camera.position, item.mesh.position)) continue;
      nearest = distance; target = item;
    }
    return target;
  }

  targetName(camera: THREE.Camera) { return this.findTarget(camera)?.id ?? null; }

  pickup(camera: THREE.Camera): ItemId | null {
    const item = this.findTarget(camera);
    if (!item) return null;
    item.collected = true; item.mesh.visible = false;
    this.inventory.collect(item.id);
    return item.id;
  }

  collectedKeys() { return this.items.filter(i => i.collected).map(i => i.key); }
  restoreCollected(keys: string[]) { for (const item of this.items) { item.collected = keys.includes(item.key); item.mesh.visible = !item.collected; } }

  // BillboardSystem owns GPU resources. Hide remaining instances during asynchronous teardown.
  dispose() { this.disposed = true; this.items.forEach(item => { item.mesh.visible = false; }); this.items = []; }
}
