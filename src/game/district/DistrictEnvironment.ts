import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { facadeTexture } from '../textures';
import { addCityscape } from './Cityscape';
import { addDistrictDetails } from './DistrictDetails';
import { SurfacePalette } from '../SurfaceMaterials';
import { StaticBatch } from './StaticBatch';
import { addMapSign } from './InteriorSystem';
import { DISTRICT_BOUNDS, type BuildingLayout } from './layout';

export function createDistrict(scene: THREE.Scene, world: CollisionWorld, layouts: BuildingLayout[]) {
  const root = new THREE.Group(); root.name = 'Connected Murino district'; scene.add(root);
  const mat = (color: string, roughness = 0.97) => new THREE.MeshStandardMaterial({ color, roughness });
  const surfaces = new SurfacePalette();
  const asphalt = surfaces.material('asphalt', '#bbc3c3');
  const pavement = surfaces.material('concrete', '#a4ada0');
  const grass = surfaces.material('grass', '#929c7d');
  const lens = mat('#b9bb91'); lens.emissive.set('#adba89'); lens.emissiveIntensity = 0.35;
  const windowGlow = mat('#657259'); windowGlow.emissive.set('#677354'); windowGlow.emissiveIntensity = 0.18;
  const materials = { windowGlow,
    asphalt, pavement, grass, exterior: mat('#858f7f'), band: mat('#445f53'), glass: mat('#253d3b', 0.5),
    trim: mat('#8a9581'), metal: mat('#3f5149'), wood: mat('#655843'), dirt: surfaces.material('soil', '#85836c'), rust: mat('#765e49'),
    car: mat('#6d7971', 0.65), tire: mat('#26332e'), red: mat('#765147'), lens, patch: surfaces.material('asphalt', '#8a968d'), curb: surfaces.material('concrete', '#959d8e'),
    stain: mat('#4e5d4d'),
    puddle: surfaces.material('asphalt', '#637971', 4, 0.25), faded: surfaces.material('asphalt', '#b2b2a0'),
  };
  const batch = new StaticBatch(root, materials, world);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: keyof typeof materials, solid = false, name = 'district prop') => batch.box({ x, y, z, w, h, d, material, solid, name });
  // Fill OUTSIDE the original 110 m square; the original geometry and props remain intact.
  box(-103, -0.15, 0, 96, 0.3, 110, 'asphalt'); box(103, -0.15, 0, 96, 0.3, 110, 'asphalt');
  box(0, -0.15, -80, 302, 0.3, 50, 'asphalt'); box(0, -0.15, 128, 302, 0.3, 146, 'asphalt');
  // Main boulevards: 14 m clear road surfaces, with separate raised pavements.
  for (const z of [-68, 64, 114, 158]) {
    for (const side of [-1, 1]) box(0, 0.06, z + side * 9.2, 280, 0.12, 3.6, 'pavement', true, 'boulevard sidewalk');
    for (let x = -132; x <= 132; x += 9) if (Math.abs(x) > 10 && Math.abs(Math.abs(x) - 72) > 10) box(x, 0.012, z, 4, 0.02, 0.1, 'faded');
  }
  for (const x of [-72, 0, 72]) {
    for (const side of [-1, 1]) {
      // Crosswalk gaps in longitudinal sidewalks keep turning junctions clean.
      const ranges = x === 0 ? [[51, 54], [75, 104], [125, 148], [169, 190]] : [[-88, -79], [-57, 54], [75, 104], [125, 148], [169, 188]];
      for (const [a, b] of ranges) box(x + side * 9.2, 0.06, (a + b) / 2, 3.6, 0.12, b - a, 'pavement', true, 'avenue sidewalk');
    }
    for (let z = x === 0 ? 55 : -85; z < 187; z += 9) {
      if ([-68, 64, 114, 158].every(crossing => Math.abs(z - crossing) > 10)) box(x, 0.011, z, 0.1, 0.02, 4, 'faded');
    }
  }
  // Courtyards 02 and 03 flank the central avenue. Paths connect every entrance to a road.
  for (const x of [-37, 37]) {
    box(x, 0.06, 137, 45, 0.12, 24, 'pavement', true, 'new courtyard curb');
    box(x, 0.13, 137, 40, 0.015, 20, 'dirt'); box(x, 0.14, 137, 37, 0.015, 17, 'grass');
    box(x, 0.065, 106, 5, 0.13, 5, 'pavement', true, 'entry path');
    box(x, 0.15, 137, 2.8, 0.02, 24, 'pavement');
    box(x, 0.15, 137, 45, 0.02, 2.8, 'pavement');
  }
  // Outer older courtyards: broad bare yards, with residential bars on their far edges.
  for (const x of [-113, 113]) {
    box(x, 0.06, 1, 45, 0.12, 92, 'pavement', true, 'outer courtyard curb');
    box(x, 0.13, 1, 39, 0.02, 84, 'grass'); box(x, 0.15, 1, 3, 0.02, 92, 'pavement');
    box(x, 0.15, 1, 45, 0.02, 3, 'pavement');
  }

  const facade = facadeTexture();
  function slab(x: number, z: number, w: number, d: number, height: number, bottom = 0, tint = '#a9b09d') {
    const front = facade.clone(); front.repeat.set(w / 12.6, height / 12.8);
    const side = facade.clone(); side.repeat.set(d / 12.6, height / 12.8);
    const f = mat(tint); f.map = front; const s = mat(tint); s.map = side;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), [s, s, materials.patch, materials.patch, f, f]);
    mesh.position.set(x, bottom + height / 2, z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    world.addBox(x, bottom + height / 2, z, w, height, d, bottom ? 'inaccessible upper building' : 'closed residential slab');
  }
  for (const layout of layouts) {
    const b = layout.definition;
    layout.shell.forEach(spec => batch.box(spec));
    slab(b.x, b.z - 11, 30.35, 22.35, b.height - 9.92, 9.92, b.variant === 'panel' ? '#a7b2a0' : '#a89f8c');
    // Repeating small facade details stop in the fog; the rest is repeated panel texture.
    for (let y = 12.5; y < 58; y += 6.4) {
      for (const offset of b.variant === 'panel' ? [-11, -3, 9] : [-8, 4, 12]) {
        box(b.x + offset, y, b.z + 0.45, 2.7, 0.95, 0.9, b.variant === 'panel' ? 'band' : 'rust');
        box(b.x + offset, y + 1, b.z + 0.87, 2.6, 1.1, 0.06, 'glass');
        for (const edge of [-1.3, 0, 1.3]) box(b.x + offset + edge, y + 1, b.z + 0.92, 0.06, 1.2, 0.08, 'trim');
      }
      box(b.x, y - 1.2, b.z + 0.2, 30.4, 0.09, 0.08, 'band');
    }
    for (const offset of [-14, 13.5]) {
      box(b.x + offset, 27, b.z + 0.3, 0.12, 54, 0.14, 'rust');
      box(b.x + offset + 0.18, 1, b.z + 0.4, 0.45, 0.12, 0.2, 'rust');
    }
    for (const y of [4.8, 8, 11.2, 17.6]) for (const offset of [-9, 6]) {
      box(b.x + offset, y, b.z + 0.4, 0.8, 0.5, 0.5, 'trim');
      box(b.x + offset, y, b.z + 0.66, 0.6, 0.3, 0.025, 'metal');
    }
    for (const [offset, y] of [[8, 5.1], [-12, 8.3]]) box(b.x + offset, y, b.z + 0.23, 1.9, 1.4, 0.025, 'windowGlow');
    addMapSign(root, b.id, 'ТРИ ЭТАЖА ОТКРЫТЫ', b.x + 5, 3.6, b.z + 0.22, 3);
  }
  addCityscape(root, batch, world, facade, materials);

  function fence(x: number, z: number, length: number, alongZ = false, height = 0.95) {
    for (let o = -length / 2; o <= length / 2; o += 2) box(x + (alongZ ? 0 : o), height / 2, z + (alongZ ? o : 0), 0.07, height, 0.07, 'metal');
    for (const y of [0.3, height - 0.1]) box(x, y, z, alongZ ? 0.07 : length, 0.07, alongZ ? length : 0.07, 'metal');
    world.addBox(x, height / 2, z, alongZ ? 0.1 : length, height, alongZ ? length : 0.1, 'district fence');
  }
  for (const x of [-37, 37]) for (const offset of [-12, 12]) { fence(x + offset, 126, 18); fence(x + offset, 148, 18); }
  // Physical district boundary and visible end-of-road barriers (no invisible perimeter).
  fence(-151, 48, 306, true, 3); fence(151, 48, 306, true, 3);
  fence(0, -105, 302, false, 3); fence(0, 201, 302, false, 3);
  for (const z of [-92, 194]) for (const x of [-72, 0, 72]) box(x, 0.65, z, 12, 1.3, 1, 'patch', true, 'road closed barrier');
  for (const x of [-144, 144]) for (const z of [-68, 64, 114, 158]) box(x, 0.65, z, 1, 1.3, 12, 'patch', true, 'road end barrier');

  function bench(x: number, z: number) {
    for (const off of [-0.22, 0, 0.22]) box(x, 0.58, z + off, 2.5, 0.1, 0.18, 'wood');
    for (const y of [0.87, 1.1]) box(x, y, z - 0.27, 2.5, 0.16, 0.08, 'wood');
    for (const side of [-1, 1]) box(x + side, 0.3, z, 0.1, 0.6, 0.6, 'metal');
    world.addBox(x, 0.65, z, 2.5, 1.3, 0.7, 'district bench');
    box(x + 2, 0.52, z, 0.5, 0.9, 0.5, 'metal', true, 'district bin');
  }
  for (const x of [-47, -28, 27, 47]) { bench(x, 134); bench(x, 143); }
  for (const x of [-115, 112]) for (const z of [-30, 15, 38]) bench(x, z);
  function streetlight(x: number, z: number) {
    box(x, 3.2, z, 0.15, 6.4, 0.15, 'metal', true, 'district streetlight');
    box(x + 0.6, 6.35, z, 1.35, 0.1, 0.1, 'metal'); box(x + 1.2, 6.27, z, 0.75, 0.12, 0.34, 'lens');
  }
  for (const x of [-82, 10, 82]) for (let z = -50; z < 185; z += 32) if (Math.abs(x) > 50 || z > 56) streetlight(x, z);
  for (let x = -124; x < 130; x += 30) { streetlight(x, 54); streetlight(x, 168); }
  function car(x: number, z: number) {
    box(x, 0.58, z, 1.85, 0.7, 4.1, 'car', true, 'parked district car');
    box(x, 1.13, z, 1.55, 0.6, 2.1, 'car', true, 'parked car cabin');
    box(x, 1.18, z + 1.06, 1.37, 0.42, 0.02, 'glass');
    for (const side of [-1, 1]) {
      box(x + side * 0.79, 1.2, z, 0.02, 0.42, 1.8, 'glass');
      for (const axle of [-1.3, 1.3]) box(x + side * 0.85, 0.3, z + axle, 0.2, 0.55, 0.55, 'tire');
    }
    for (const side of [-1, 1]) box(x + side * 0.6, 0.65, z + 2.06, 0.4, 0.17, 0.03, 'trim');
  }
  for (const x of [-86, 86]) for (const z of [-42, -22, 4, 27, 84, 133, 173]) {
    car(x, z); box(x, 0.012, z + 3, 3.6, 0.02, 0.1, 'faded');
  }
  // New playgrounds and utility enclosures, arranged rather than randomly scattered.
  for (const x of [-48, 47]) {
    box(x, 0.18, 138, 6.5, 0.1, 5, 'dirt');
    for (const dx of [-2.5, 2.5]) {
      box(x + dx, 1.1, 138, 0.1, 2, 0.1, 'rust', true, 'climbing frame upright');
      box(x, 0.6, 138 + dx * 0.3, 5, 0.08, 0.08, 'band');
    }
    box(x, 2.1, 138, 5.1, 0.1, 0.1, 'rust');
  }
  for (const x of [-95, 97]) {
    box(x, 1.3, 97, 4, 2.6, 4, 'patch', true, 'utility substation');
    box(x, 1.05, 99.05, 1.1, 2.1, 0.1, 'metal'); box(x - 3.5, 0.7, 97, 2.5, 1.4, 1.6, 'band', true, 'waste container');
  }
  // Utility cables, worn road repairs, and sparse plaster debris.
  batch.beam(new THREE.Vector3(-51, 7, 45), new THREE.Vector3(-63, 6, 53), 0.045, 'metal');
  batch.beam(new THREE.Vector3(51, 7, 45), new THREE.Vector3(63, 6, 53), 0.045, 'metal');
  for (const [x, z, w, d] of [[-72, 24, 3, 5], [0, 80, 4, 6], [72, 143, 3, 4], [-30, 114, 5, 2], [112, 64, 4, 3]]) box(x, 0.016, z, w, 0.018, d, 'patch');
  for (const x of [-52, 52]) for (const z of [88, 99, 121]) box(x, 0.04, z, 0.7, 0.08, 0.4, 'trim');
  addMapSign(root, 'ДВОРЫ 02 / 03', 'ПРОЕЗД ПОД АРКОЙ', 7, 2.8, 36.9, 3, Math.PI);
  addMapSign(root, '7А  ←     →  9Б', 'МУРИНО / ЖИЛОЙ КВАРТАЛ', 4, 2.4, 76, 3.6);
  box(4, 1.1, 76, 0.1, 2.2, 0.1, 'metal', true, 'direction sign');
  addMapSign(root, 'АВТОБУС', 'E — МЕСТО ВОДИТЕЛЯ', 4.7, 2, 32, 2, -Math.PI / 2);
  box(4.7, 0.9, 32, 0.1, 1.8, 0.1, 'metal', true, 'bus stop');
  addDistrictDetails(root, batch, world, materials, surfaces);
  batch.flush(); facade.dispose();
  return { root, bounds: DISTRICT_BOUNDS };
}
