import * as THREE from 'three';
import { CollisionWorld } from '../collision';
import { randomSeed } from '../textures';
import { SurfacePalette } from '../SurfaceMaterials';
import { StaticBatch } from './StaticBatch';
import { addMapSign } from './InteriorSystem';

/** Deliberate sidewalk/garden/service clusters. All positions keep the driving lanes open.
 * Tiny litter, vegetation, grilles and puddles have no collision or dynamic lights.
 */
export function addDistrictDetails(root: THREE.Group, batch: StaticBatch, world: CollisionWorld,
  materials: Record<string, THREE.MeshStandardMaterial>, surfaces: SurfacePalette) {
  const random = randomSeed(304);
  materials.bark = new THREE.MeshStandardMaterial({ color: '#58604c', roughness: 1 });
  materials.leaf = new THREE.MeshStandardMaterial({ color: '#505e42', roughness: 1 });
  materials.leafDry = new THREE.MeshStandardMaterial({ color: '#60684d', roughness: 1 });
  materials.woodOld = new THREE.MeshStandardMaterial({ color: '#77715a', roughness: 1 });
  materials.paper = new THREE.MeshStandardMaterial({ color: '#8b907b', roughness: 1 });
  materials.sand = surfaces.material('soil', '#b0a18a', 3);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: string, yaw = 0) => batch.box({ x, y, z, w, h, d, material, yaw });
  const circles = new Map<string, THREE.Matrix4[]>(), shrubs = new Map<string, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  const round = (target: Map<string, THREE.Matrix4[]>, material: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => {
    transform.position.set(x, y, z); transform.scale.set(w, h, d); transform.rotation.set(0, yaw, 0); transform.updateMatrix();
    if (!target.has(material)) target.set(material, []);
    target.get(material)!.push(transform.matrix.clone());
  };
  // Drainage follows the gutter line; manholes follow buried services, not random lawns.
  for (const roadX of [-72, 0, 72]) for (const z of [80, 139, 179]) {
    round(circles, 'metal', roadX + 1.5, 0.024, z, 0.53, 0.018, 0.53);
    round(circles, 'patch', roadX + 1.5, 0.035, z, 0.43, 0.006, 0.43);
    for (const dx of [-0.2, 0, 0.2]) box(roadX + 1.5 + dx, 0.041, z, 0.025, 0.008, 0.65, 'metal');
    for (const side of [-1, 1]) {
      const x = roadX + side * 6.8;
      box(x, 0.023, z + 5, 0.55, 0.02, 0.85, 'metal');
      for (let dz = -0.33; dz < 0.4; dz += 0.12) box(x, 0.036, z + 5 + dz, 0.47, 0.01, 0.045, 'patch');
    }
  }
  for (const [x, z] of [[-28, 8], [28, -21], [-72, -32], [72, 25], [113, 64], [-114, -68]]) {
    round(circles, 'metal', x, 0.025, z, 0.48, 0.025, 0.48);
    box(x, 0.043, z, 0.58, 0.008, 0.06, 'patch', 0.3);
  }
  // Worn repairs, oil-darkened patches and shallow irregular puddles near gutters/parking.
  for (const [x, z] of [[-76, -39], [76, 19], [3, 96], [-3, 172], [-92, 65], [109, 158], [-28, 25], [28, 12]]) {
    const yaw = random() * 0.5 - 0.25;
    box(x, 0.018, z, 1.7 + random(), 0.018, 3 + random() * 2, 'patch', yaw);
    box(x + 0.7, 0.020, z + 1.1, 1.5, 0.014, 1.7, 'patch', yaw + 0.08);
    round(circles, 'puddle', x + 0.4, 0.033, z + 1, 0.8, 0.008, 1.5, yaw);
  }
  // Curbstones are individually divided only at focal entrances/corners, not thousands of meshes.
  for (const x of [-37, 37]) for (const side of [-1, 1]) for (let dz = -2; dz <= 2; dz++) {
    box(x + side * 2.4, 0.14, 106 + dz * 0.96, 0.15, 0.16, 0.90, 'curb');
  }
  for (const z of [64, 158]) for (const roadX of [-72, 0, 72]) {
    for (let i = -2; i <= 2; i++) box(roadX + i * 0.86, 0.026, z - 5.4, 0.46, 0.014, 1.7, 'faded');
  }

  function tree(x: number, z: number, height: number, ground = 0.15) {
    round(circles, 'dirt', x, ground + 0.012, z, 1.2, 0.015, 0.95, random());
    box(x, ground + height * 0.42, z, 0.17, height * 0.84, 0.19, 'bark', random());
    world.addBox(x, ground + 1.7, z, 0.22, 3.4, 0.22, 'district tree trunk');
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.6 + random() * 0.7;
      const start = new THREE.Vector3(x, ground + height * (0.43 + i * 0.08), z);
      const end = new THREE.Vector3(x + Math.cos(angle) * 1.25, ground + height * (0.78 + i * 0.035), z + Math.sin(angle) * 1.25);
      batch.beam(start, end, 0.065, 'bark');
      batch.beam(end, end.clone().add(new THREE.Vector3(Math.sin(angle) * 0.6, height * 0.12, Math.cos(angle) * 0.6)), 0.027, 'bark');
    }
  }
  function bush(x: number, z: number, size: number, ground = 0.15) {
    round(shrubs, random() > 0.5 ? 'leafDry' : 'leaf', x, ground + size * 0.42, z, size, size * 0.6, size * 0.8, random() * 3);
  }
  for (const x of [-102, 102, -123, 123]) for (const z of [-37, -3, 33]) tree(x, z, 5 + random() * 2.4);
  for (const x of [-53, -23, 23, 53]) tree(x, 140 + (x % 3), 5.5 + random());
  for (const x of [-37, 37]) for (const dx of [-12, 10]) {
    bush(x + dx, 130, 0.8); bush(x + dx + 1.2, 130.2, 0.65); bush(x + dx, 145, 0.9);
  }
  for (const x of [-123, 123]) for (const z of [-20, 19, 39]) { bush(x, z, 1); bush(x + 1, z + 0.5, 0.65); }

  function seatCluster(x: number, z: number, yaw: number, old: boolean) {
    const part = (lx: number, y: number, lz: number, w: number, h: number, d: number, material: string) => box(
      x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, w, h, d, material, yaw);
    for (const off of [-0.22, 0, 0.22]) part(0, 0.62, off, old && off === 0 ? 1.9 : 2.4, 0.09, 0.18, old ? 'woodOld' : 'wood');
    for (const y of [0.94, 1.16]) part(0, y, -0.28, 2.4, 0.16, 0.08, old ? 'woodOld' : 'wood');
    for (const side of [-1, 1]) part(side * 0.92, 0.36, 0, 0.08, 0.55, 0.63, 'metal');
    // Approximate rotated solid remains on the pavement edge, outside walking/road centerlines.
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    world.addBox(x, 0.75, z, 2.4 * c + 0.65 * s, 1.2, 0.65 * c + 2.4 * s, 'polished district bench');
    part(1.9, 0.58, 0, 0.45, 0.75, 0.45, 'metal');
    part(1.9, 0.98, 0, 0.54, 0.07, 0.54, 'rust');
    for (let i = 0; i < 5; i++) part(1.7 + random(), 0.17, 0.4 + random() * 0.7, 0.08 + random() * 0.13, 0.012, 0.1, i % 2 ? 'paper' : 'rust');
  }
  seatCluster(-106, -21, -Math.PI / 2, true); seatCluster(106, 26, Math.PI / 2, false);
  seatCluster(-47, 171.7, Math.PI, true); seatCluster(46, 172, Math.PI + 0.05, false);
  seatCluster(-98, 42, 0.04, false); seatCluster(99, -40, Math.PI - 0.06, true);
  // Two intentionally different old play areas in the outer yards.
  round(circles, 'sand', -113, 0.158, -10, 4.6, 0.026, 3.5);
  for (const dx of [-2, 2]) for (const dz of [-1, 1]) {
    batch.beam(new THREE.Vector3(-113 + dx, 0.16, -10 + dz), new THREE.Vector3(-113 + dx, 2.8, -10), 0.09, 'rust');
  }
  box(-113, 2.8, -10, 4.2, 0.09, 0.09, 'band');
  for (const x of [-114, -112]) {
    for (const dx of [-0.3, 0.3]) batch.beam(new THREE.Vector3(x + dx, 2.75, -10), new THREE.Vector3(x + dx, 0.7, -9.85), 0.025, 'metal');
    box(x, 0.7, -9.85, 0.8, 0.07, 0.36, 'woodOld', 0.025);
  }
  round(circles, 'sand', 113, 0.158, -11, 4.7, 0.026, 3.7);
  box(113, 0.8, -11, 0.28, 1.3, 0.28, 'metal');
  box(113, 1.05, -11, 4.6, 0.13, 0.38, 'woodOld', 0.08);
  for (const side of [-1, 1]) {
    box(113 + side * 1.8, 1.3, -11.03, 0.06, 0.65, 0.06, 'rust');
    box(113 + side * 1.8, 1.62, -11.03, 0.45, 0.06, 0.06, 'rust');
  }
  // Service clusters accompany existing substations rather than blocking the open street.
  for (const x of [-95, 97]) {
    box(x, 2.68, 97, 4.25, 0.15, 4.2, 'metal');
    for (let i = 0; i < 6; i++) box(x + 1.1, 1.7 + i * 0.08, 99.055, 0.55, 0.035, 0.025, 'metal');
    for (let i = 0; i < 3; i++) box(x - 2.6, 0.22 + i * 0.13, 101.3, 1.4, 0.11, 0.9, i % 2 ? 'woodOld' : 'wood', 0.08);
    box(x + 2.5, 0.65, 98.6, 0.6, 1.1, 0.4, 'band');
    addMapSign(root, '220 В', 'НЕ ВЛЕЗАЙ', x - 0.95, 1.8, 99.066, 0.6);
  }
  for (const [x, z] of [[-83, 107], [83, 150], [-11, 72], [11, 170]]) {
    box(x, 1.6, z, 0.07, 3.2, 0.07, 'metal');
    addMapSign(root, '20', 'ЖИЛАЯ ЗОНА', x, 2.9, z, 0.7, x < 0 ? Math.PI : 0);
  }
  // Thin cables connect real poles only; no extra dynamic lights/shadows.
  for (const x of [-90, 90]) for (const z of [-51, 36]) {
    box(x, 3.6, z, 0.18, 7.2, 0.18, 'woodOld');
    box(x, 6.8, z, 1.1, 0.08, 0.08, 'metal');
    const end = z + 30;
    box(x, 3.6, end, 0.18, 7.2, 0.18, 'woodOld');
    batch.beam(new THREE.Vector3(x, 6.9, z), new THREE.Vector3(x, 6.3, z + 15), 0.025, 'metal');
    batch.beam(new THREE.Vector3(x, 6.3, z + 15), new THREE.Vector3(x, 6.9, end), 0.025, 'metal');
  }
  const flush = (groups: Map<string, THREE.Matrix4[]>, geometry: THREE.BufferGeometry, shadows: boolean) => {
    for (const [name, matrices] of groups) {
      const mesh = new THREE.InstancedMesh(geometry, materials[name], matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.castShadow = shadows; mesh.receiveShadow = true;
      mesh.name = `District ${name} detail instances`; mesh.computeBoundingSphere(); root.add(mesh);
    }
  };
  flush(circles, new THREE.CylinderGeometry(1, 1, 1, 16), false);
  flush(shrubs, new THREE.IcosahedronGeometry(1, 0), true);
}
