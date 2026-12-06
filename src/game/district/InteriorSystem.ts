import * as THREE from 'three';
import { SurfacePalette } from '../SurfaceMaterials';
import { CollisionWorld } from '../collision';
import { signTexture, groundTexture } from '../textures';
import { StaticBatch } from './StaticBatch';
import { BUILDINGS, createBuildingLayout, FLOOR_BASE, FLOOR_HEIGHT, type BuildingLayout } from './layout';
import { DoorSystem } from './DoorSystem';

export function addMapSign(root: THREE.Group, text: string, sub: string, x: number, y: number, z: number, width = 2.2, yaw = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 2), new THREE.MeshStandardMaterial({ map: signTexture(text, sub), roughness: 1 }));
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; root.add(mesh); return mesh;
}

export class InteriorSystem {
  readonly layouts = BUILDINGS.map(createBuildingLayout);
  private loaded = new Map<string, THREE.Group>();
  constructor(private scene: THREE.Scene, world: CollisionWorld, doors: DoorSystem) {
    for (const layout of this.layouts) {
      for (const box of layout.interior) if (box.solid) world.addBox(box.x, box.y, box.z, box.w, box.h, box.d, box.name);
      layout.doors.forEach(definition => doors.add(definition));
    }
  }

  private load(layout: BuildingLayout) {
    const group = new THREE.Group(); group.name = `${layout.definition.id} / three-floor interior`;
    const wallTexture = groundTexture('concrete'); wallTexture.repeat.set(2, 2);
    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
    const plaster = mat('#7a8070'); plaster.map = wallTexture;
    const surfaces = new SurfacePalette();
    const floor = surfaces.material('concrete', '#555d51');
    const batch = new StaticBatch(group, { plaster, floor, stairs: surfaces.material('concrete', '#7b8174'), band: mat('#3b594b'), wood: mat('#564a38'), fabric: mat('#48574a'), debris: mat('#777969') });
    layout.interior.forEach(spec => batch.box(spec));
    // Handrails trace the sloped flights. Their solid stair spine is in the blueprint.
    const { x, z, stairX } = layout.definition;
    for (let floor = 0; floor < 2; floor++) {
      const y = FLOOR_BASE + floor * FLOOR_HEIGHT;
      batch.beam(new THREE.Vector3(x + stairX - 2.45, y + 1, z - 8), new THREE.Vector3(x + stairX - 2.45, y + 2.6, z - 13.2), 0.055, 'band');
      batch.beam(new THREE.Vector3(x + stairX + 2.45, y + 2.6, z - 13.2), new THREE.Vector3(x + stairX + 2.45, y + 4.2, z - 8), 0.055, 'band');
    }
    batch.flush();
    // Feathered, low-intensity window-light patches; no extra shadowed lights or wall leaks.
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(143,168,145,0.16)'); gradient.addColorStop(1, 'rgba(143,168,145,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
    const washMap = new THREE.CanvasTexture(canvas); washMap.colorSpace = THREE.SRGBColorSpace;
    const wash = new THREE.MeshBasicMaterial({ map: washMap, transparent: true, depthWrite: false });
    for (let floor = 0; floor < 3; floor++) for (const offset of [-12, 12]) {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.4), wash);
      patch.rotation.x = -Math.PI / 2; patch.position.set(x + offset, FLOOR_BASE + floor * FLOOR_HEIGHT + 0.006, z - 20.2); group.add(patch);
    }
    for (const label of layout.labels) addMapSign(group, label.text, label.sub, label.x, label.y, label.z, label.text.startsWith('ЭТАЖ') ? 1.2 : 1.8);
    addMapSign(group, 'ПРОХОД ЗАКРЫТ', 'ЭТАЖИ 4 И ВЫШЕ', x + stairX - 1.25, 8.6, z - 10.47, 1.8);
    this.scene.add(group); this.loaded.set(layout.definition.id, group);
    return group;
  }

  update(position: THREE.Vector3) {
    for (const layout of this.layouts) {
      const distance = Math.hypot(position.x - layout.definition.x, position.z - (layout.definition.z - 11));
      let group = this.loaded.get(layout.definition.id);
      if (!group && distance < 66) group = this.load(layout);
      if (group) group.visible = distance < 80;
    }
  }

  location(position: THREE.Vector3) {
    const layout = this.layouts.find(({ definition: b }) => Math.abs(position.x - b.x) < 15 && position.z < b.z && position.z > b.z - 22);
    return layout ? `${layout.definition.id} / FLOOR ${Math.min(3, Math.max(1, Math.floor((position.y - 1.5) / FLOOR_HEIGHT) + 1))} OF 3` : null;
  }
}
