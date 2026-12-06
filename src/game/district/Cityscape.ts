import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { StaticBatch } from './StaticBatch';

export interface ExteriorBlock {
  id: string; x: number; z: number; w: number; d: number; height: number;
  facing: 'north' | 'south' | 'east' | 'west'; tint: string; style: number;
}
/** Eight exterior-only blocks + four original complexes + two enterable = fourteen.
 * Footprints deliberately stay out of boulevards, arch route and entrance approaches.
 */
export const EXTERIOR_BLOCKS: readonly ExteriorBlock[] = [
  { id: '3', x: -140, z: 0, w: 14, d: 108, height: 79, facing: 'east', tint: '#9fa99a', style: 0 },
  { id: '4', x: 140, z: 0, w: 14, d: 108, height: 89, facing: 'west', tint: '#a8aa94', style: 1 },
  { id: '5', x: -112, z: -88, w: 48, d: 18, height: 72, facing: 'south', tint: '#a8b2a0', style: 2 },
  { id: '6', x: 111, z: -88, w: 48, d: 18, height: 148, facing: 'south', tint: '#aca590', style: 0 },
  { id: '11', x: -116, z: 90, w: 30, d: 24, height: 96, facing: 'south', tint: '#969f95', style: 1 },
  { id: '12', x: 116, z: 90, w: 30, d: 24, height: 118, facing: 'south', tint: '#aea991', style: 2 },
  { id: '15', x: -37, z: 184, w: 42, d: 18, height: 64, facing: 'north', tint: '#a3ab95', style: 2 },
  { id: '16', x: 37, z: 184, w: 42, d: 18, height: 110, facing: 'north', tint: '#97a69b', style: 1 },
];
export const DISTANT_BLOCKS = [
  { x: -188, z: 91, w: 22, d: 91, height: 132 },
  { x: 190, z: 100, w: 20, d: 104, height: 155 },
  { x: -71, z: 231, w: 85, d: 19, height: 101 },
  { x: 51, z: 242, w: 76, d: 22, height: 180 },
  { x: 0, z: -142, w: 102, d: 19, height: 120 },
] as const;

export function addCityscape(root: THREE.Group, batch: StaticBatch, world: CollisionWorld, facade: THREE.CanvasTexture, materials: Record<string, THREE.MeshStandardMaterial>) {
  const slab = (b: { x: number; z: number; w: number; d: number; height: number }, tint: string, style: number) => {
    const front = facade.clone(); front.repeat.set(b.w / 12.6, b.height / 12.8); front.offset.set(style * 0.25, 0);
    const side = facade.clone(); side.repeat.set(b.d / 12.6, b.height / 12.8); side.offset.set(0.25 + style * 0.25, 0.25);
    const f = new THREE.MeshStandardMaterial({ map: front, color: tint, roughness: 0.97 });
    const s = new THREE.MeshStandardMaterial({ map: side, color: tint, roughness: 0.97 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), [s, s, materials.patch, materials.patch, f, f]);
    mesh.position.set(b.x, b.height / 2, b.z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    return mesh;
  };
  for (const b of EXTERIOR_BLOCKS) {
    const mesh = slab(b, b.tint, b.style); mesh.name = `Residential block ${b.id} (exterior only)`;
    world.addBox(b.x, b.height / 2, b.z, b.w, b.height, b.d, `closed residential block ${b.id}`);
    const alongZ = b.facing === 'east' || b.facing === 'west';
    const nx = b.facing === 'east' ? 1 : b.facing === 'west' ? -1 : 0;
    const nz = b.facing === 'south' ? 1 : b.facing === 'north' ? -1 : 0;
    const length = alongZ ? b.d : b.w, depth = alongZ ? b.w : b.d;
    const part = (u: number, y: number, out: number, w: number, h: number, d: number, material: string) => batch.box({
      x: b.x + (alongZ ? 0 : u) + nx * (depth / 2 + out), y,
      z: b.z + (alongZ ? u : 0) + nz * (depth / 2 + out),
      w: alongZ ? d : w, h, d: alongZ ? w : d, material,
    });
    // Plinth and subtle painted repairs break up the lower floors, not the whole silhouette.
    part(0, 0.42, 0.055, length, 0.84, 0.11, 'curb');
    for (let u = -length / 2 + 6; u < length / 2 - 2; u += 14 + b.style * 2) {
      part(u, 1.3, 0.09, 1.35, 2.6, 0.18, 'metal');
      part(u, 2, 0.19, 0.72, 0.65, 0.04, 'glass');
      part(u, 2.91, 0.85, 3.1, 0.18, 2, b.style === 2 ? 'rust' : 'band');
      part(u, 0.08, 0.85, 3.2, 0.16, 1.9, 'pavement');
      part(u + 0.49, 1.21, 0.23, 0.07, 0.28, 0.07, 'trim');
      part(u + 2.1, 2.3, 0.08, 0.5, 0.35, 0.06, 'band');
    }
    for (let u = -length / 2 + 4; u < length / 2 - 2; u += 10 + b.style * 2) {
      const enclosed = (Math.round(u) + b.style) % 3 !== 0;
      for (let y = 5 + b.style * 0.25; y < Math.min(43, b.height - 3); y += 6.4) {
        part(u, y, 0.45, 2.6, 0.16, 1.05, 'curb');
        part(u, y + 0.55, 0.94, 2.6, 0.95, 0.09, enclosed ? 'band' : 'metal');
        if (enclosed) {
          part(u, y + 1.38, 0.94, 2.5, 0.72, 0.035, 'glass');
          part(u, y + 1.82, 0.45, 2.75, 0.12, 1.1, 'curb');
        }
        for (const edge of [-1.25, 0, 1.25]) part(u + edge, y + 1, 0.98, 0.055, enclosed ? 1.6 : 0.9, 0.06, 'trim');
      }
      part(u + 3.8, 5.1 + b.style * 3.2, 0.29, 0.78, 0.5, 0.5, 'trim');
      part(u + 3.8, 5.1 + b.style * 3.2, 0.55, 0.61, 0.32, 0.025, 'metal');
    }
    for (const u of [-length / 2 + 1.1, length / 2 - 1.1]) {
      part(u, 19, 0.16, 0.12, 38, 0.13, 'rust');
      part(u + 0.26, 0.65, 0.28, 0.48, 0.12, 0.25, 'rust');
      part(u + 0.3, 6, 0.012, 0.34, 10, 0.015, 'stain');
    }
    part(0, 4.0 + b.style * 0.12, 0.08, length, 0.035, 0.035, 'metal');
    // Narrow stairwell glazing stripe is a different color/width on each variant.
    for (let y = 4.8; y < 27; y += 3.2) part(b.style === 1 ? 2 : -2, y, 0.02, 0.64, 1.45, 0.03, 'glass');
  }
  for (const [i, b] of DISTANT_BLOCKS.entries()) {
    const mesh = slab(b, '#89968c', i % 3); mesh.name = 'Distant residential silhouette'; mesh.castShadow = false;
  }
}
