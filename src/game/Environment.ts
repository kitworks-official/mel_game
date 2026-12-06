import * as THREE from 'three';
import { CollisionWorld } from './collision';
import { facadeTexture, randomSeed, signTexture } from './textures';

import { SurfacePalette } from './SurfaceMaterials';

type Material = THREE.MeshStandardMaterial;

/** All visible map geometry is static. Repeated props share instanced draw calls. */
export function createEnvironment(scene: THREE.Scene, world: CollisionWorld) {
  const root = new THREE.Group(); root.name = 'Murino courtyard'; scene.add(root);
  const random = randomSeed(94);
  const mat = (color: string, roughness = 0.93) => new THREE.MeshStandardMaterial({ color, roughness });
  const surfaces = new SurfacePalette();
  const concrete = surfaces.material('concrete', '#929a94'), curb = surfaces.material('concrete', '#adb0a5'), darkConcrete = surfaces.material('concrete', '#616d6d');
  const metal = mat('#39494a', 0.75), rust = mat('#725449'), wood = mat('#665e4c');
  const mutedRed = mat('#815c50'), mutedBlue = mat('#4d747e'), glass = mat('#263e47', 0.36);
  const bark = mat('#534f46'), roof = mat('#626f71'), lamp = mat('#cfc39d');
  lamp.emissive.set('#d5bd80'); lamp.emissiveIntensity = 0.65;
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 7);
  const batches = new Map<THREE.Material, Map<THREE.BufferGeometry, THREE.Matrix4[]>>();
  const transform = new THREE.Object3D();
  function instance(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rotation?: THREE.Euler) {
    transform.position.set(x, y, z); transform.scale.set(w, h, d);
    transform.rotation.copy(rotation ?? new THREE.Euler()); transform.updateMatrix();
    if (!batches.has(material)) batches.set(material, new Map());
    const batch = batches.get(material)!;
    if (!batch.has(geometry)) batch.set(geometry, []);
    batch.get(geometry)!.push(transform.matrix.clone());
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, material: Material, solid = false, name?: string) {
    instance(cube, material, x, y, z, w, h, d);
    if (solid) world.addBox(x, y, z, w, h, d, name);
  }
  function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: Material) {
    const delta = b.clone().sub(a);
    transform.position.copy(a).add(b).multiplyScalar(0.5);
    transform.scale.set(radius, delta.length(), radius);
    transform.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); transform.updateMatrix();
    if (!batches.has(material)) batches.set(material, new Map());
    const batch = batches.get(material)!;
    if (!batch.has(cylinder)) batch.set(cylinder, []);
    batch.get(cylinder)!.push(transform.matrix.clone());
  }
  const asphalt = surfaces.material('asphalt', '#bbc3c3');
  box(0, -0.15, 0, 110, 0.3, 110, asphalt);
  const pavement = surfaces.material('concrete', '#b6beb6');
  // Apartment-side pavements and the raised inner courtyard.
  box(-35.6, 0.06, 0, 5, 0.12, 78, pavement, true, 'west sidewalk');
  box(35.6, 0.06, 0, 5, 0.12, 78, pavement, true, 'east sidewalk');
  box(0, 0.06, -31.8, 67, 0.12, 4, pavement, true, 'north sidewalk');
  box(0, 0.06, 34.5, 67, 0.12, 4, pavement, true, 'south sidewalk');
  box(0, 0.065, 0, 49, 0.13, 43, pavement, true, 'courtyard curb');
  const grass = surfaces.material('grass', '#a9af98');
  for (const x of [-13, 13]) for (const z of [-11.5, 11.5]) {
    box(x, 0.135, z, 21, 0.015, 17, grass);
  }
  // Broken white parking marks along the access roads.
  const roadPaint = surfaces.material('asphalt', '#a9aaa0', 4);
  for (let z = -24; z <= 24; z += 6) {
    box(-32.8, 0.012, z, 3.5, 0.014, 0.09, roadPaint);
    box(32.8, 0.012, z, 3.5, 0.014, 0.09, roadPaint);
  }
  for (let x = -22; x < 25; x += 8) box(x, 0.012, 29, 3.2, 0.013, 0.08, roadPaint);
  // Precast-panel apartment slabs: repeating textures keep the window count inexpensive.
  const facadeBase = facadeTexture();
  function building(x: number, z: number, width: number, depth: number, height: number) {
    const frontMap = facadeBase.clone(); frontMap.repeat.set(width / 12.6, height / 12.2);
    const sideMap = facadeBase.clone(); sideMap.repeat.set(depth / 12.6, height / 12.2);
    const front = mat('#c0c3bb'); front.map = frontMap;
    const side = mat('#adb7b2'); side.map = sideMap;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), [side, side, roof, darkConcrete, front, front]);
    mesh.position.set(x, height / 2, z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    world.addBox(x, height / 2, z, width, height, depth, 'apartment block');
    box(x, 0.42, z, width + 0.08, 0.84, depth + 0.08, darkConcrete);
    box(x, height + 0.23, z, width + 0.4, 0.46, depth + 0.4, roof);
    for (let k = -width / 2 + 7; k < width / 2; k += 13) {
      box(x + k, height + 1.1, z, 1.5, 1.5, 1.5, darkConcrete);
    }
  }
  building(0, -41, 94, 13, 36.6);
  building(-45, 0, 13, 72, 33.55);
  building(45, 0, 13, 72, 39.65);
  // Keep the southern slab, but open a real, bus-sized through-arch to the district.
  building(-27, 44, 40, 13, 30.5);
  building(27, 44, 40, 13, 30.5);
  const archFace = mat('#adb5a8'); archFace.map = facadeBase.clone(); archFace.map.repeat.set(14 / 12.6, 25.7 / 12.2);
  box(0, 17.65, 44, 14, 25.7, 13, archFace, true, 'southern arch overhead');

  // Front-facing entrance porches, building address plates and patchy balcony bands.
  function sign(text: string, sub: string, x: number, y: number, z: number, yaw = 0, w = 2.8, h = 1.4) {
    const texture = signTexture(text, sub);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    plane.position.set(x, y, z); plane.rotation.y = yaw; root.add(plane);
  }
  function entrance(x: number, z: number, yaw: number, number: number) {
    const origin = new THREE.Vector3(x, 0, z);
    const rotation = new THREE.Euler(0, yaw, 0);
    function part(lx: number, y: number, lz: number, w: number, h: number, d: number, material: Material, solid = false) {
      const p = new THREE.Vector3(lx, y, lz).applyEuler(rotation).add(origin);
      instance(cube, material, p.x, p.y, p.z, w, h, d, rotation);
      if (solid) world.addBox(p.x, p.y, p.z, yaw % Math.PI === 0 ? w : d, h, yaw % Math.PI === 0 ? d : w, 'entrance');
    }
    part(0, 1.35, 0.02, 2.35, 2.7, 0.24, darkConcrete);
    part(0, 1.25, 0.16, 1.35, 2.3, 0.12, metal);
    part(0, 1.8, 0.24, 0.84, 0.62, 0.04, glass);
    part(0.46, 1.12, 0.25, 0.06, 0.35, 0.07, curb);
    part(0, 2.9, 0.75, 3.5, 0.23, 2.1, darkConcrete, true);
    part(0, 0.09, 0.67, 3.2, 0.18, 1.7, concrete, true);
    part(0, 2.7, 0.3, 0.5, 0.08, 0.26, lamp);
    const p = new THREE.Vector3(2.25, 2.6, 0.13).applyEuler(rotation).add(origin);
    sign(String(number), 'ПОДЪЕЗД', p.x, p.y, p.z, yaw, 0.9, 0.46);
  }
  for (const x of [-30, -10, 10, 30]) entrance(x, -34.45, 0, (x + 50) / 20);
  for (const z of [-23, -2, 21]) {
    entrance(-38.45, z, Math.PI / 2, 2);
    entrance(38.45, z, -Math.PI / 2, 3);
  }
  sign('МУРИНО', 'УЛ. ШУВАЛОВА · 7', -20, 5, -34.43, 0, 4.4, 2.2);
  // Geometric enclosed balconies on the northern facade.
  for (const x of [-36, -23, -4, 17, 30]) for (const y of [7.8, 13.9, 20, 26.1]) {
    box(x, y, -34.08, 2.8, 1.2, 0.7, concrete);
    box(x, y + 1.1, -33.75, 2.75, 1.1, 0.06, glass);
    box(x, y + 1.7, -34.05, 3, 0.13, 0.9, curb);
    for (const off of [-1.34, 0, 1.34]) box(x + off, y + 1.1, -33.69, 0.065, 1.2, 0.09, curb);
  }
  // Fences define the courtyard, with generous openings at each main path.
  function fence(x: number, z: number, length: number, alongZ = false, height = 0.85) {
    for (let offset = -length / 2; offset <= length / 2 + 0.01; offset += 1.5) {
      box(x + (alongZ ? 0 : offset), 0.14 + height / 2, z + (alongZ ? offset : 0), 0.055, height, 0.055, metal);
    }
    for (const y of [0.35, height + 0.06]) box(x, y, z, alongZ ? 0.055 : length, 0.055, alongZ ? length : 0.055, metal);
    world.addBox(x, height / 2 + 0.1, z, alongZ ? 0.1 : length, height, alongZ ? length : 0.1, 'fence');
  }
  for (const x of [-13.5, 13.5]) for (const z of [-20.5, 20.5]) fence(x, z, 19);
  for (const x of [-23.5, 23.5]) for (const z of [-11.5, 11.5]) fence(x, z, 17, true);
  // Physical perimeter fences close the gaps between the blocks.
  for (const x of [-38, 38]) for (const z of [-35.5, 36.5]) fence(x, z, 4, true, 2.6);

  function bench(x: number, z: number, yaw = 0) {
    const rotation = new THREE.Euler(0, yaw, 0);
    const part = (lx: number, y: number, lz: number, w: number, h: number, d: number, material: Material) => {
      const p = new THREE.Vector3(lx, y, lz).applyEuler(rotation).add(new THREE.Vector3(x, 0.13, z));
      instance(cube, material, p.x, p.y, p.z, w, h, d, rotation);
    };
    for (const off of [-0.23, 0, 0.23]) part(0, 0.48, off, 2.5, 0.1, 0.19, wood);
    for (const y of [0.78, 1.04]) part(0, y, -0.29, 2.5, 0.19, 0.08, wood);
    for (const off of [-0.92, 0.92]) { part(off, 0.24, 0, 0.08, 0.48, 0.62, metal); part(off, 0.73, -0.3, 0.07, 0.7, 0.07, metal); }
    world.addBox(x, 0.7, z, yaw ? 0.76 : 2.5, 1.15, yaw ? 2.5 : 0.76, 'bench');
  }
  bench(10, 3.8); bench(17, 3.8); bench(-9, 4.4); bench(-20, -6, Math.PI / 2);
  // Bins and a small utility cabin.
  for (const [x, z] of [[6.9, 3.8], [-12, 4.4], [20, -4]]) {
    box(x, 0.57, z, 0.55, 0.88, 0.55, metal, true, 'litter bin');
    box(x, 1.02, z, 0.64, 0.08, 0.64, darkConcrete);
  }
  box(19, 1.55, -14.5, 4.5, 2.85, 4, darkConcrete, true, 'utility cabin');
  box(19, 3.04, -14.5, 4.8, 0.2, 4.3, roof);
  box(19, 1.3, -12.45, 1.1, 2.3, 0.08, metal);
  sign('220 В', 'НЕ ВЛЕЗАЙ', 19, 1.9, -12.39, 0, 0.64, 0.4);

  // A worn sandpit and static Soviet-style swing frame. No moving or interactive props.
  const sand = mat('#978c70');
  box(-10.5, 0.16, -10, 12, 0.055, 12, sand);
  for (const z of [-16, -4]) box(-10.5, 0.25, z, 12.4, 0.21, 0.22, wood, true, 'playground edging');
  for (const x of [-16.5, -4.5]) box(x, 0.25, -10, 0.22, 0.21, 12, wood, true, 'playground edging');
  for (const x of [-13, -8]) {
    rod(new THREE.Vector3(x, 0.18, -12), new THREE.Vector3(x, 3.2, -10.5), 0.07, mutedBlue);
    rod(new THREE.Vector3(x, 0.18, -9), new THREE.Vector3(x, 3.2, -10.5), 0.07, mutedBlue);
    world.addBox(x, 1.6, -10.5, 0.22, 3, 3, 'swing support');
  }
  rod(new THREE.Vector3(-13.2, 3.2, -10.5), new THREE.Vector3(-7.8, 3.2, -10.5), 0.075, mutedBlue);
  for (const x of [-11.8, -9.4]) {
    for (const off of [-0.35, 0.35]) rod(new THREE.Vector3(x + off, 3.15, -10.5), new THREE.Vector3(x + off, 0.77, -10.5), 0.016, metal);
    box(x, 0.72, -10.5, 0.88, 0.1, 0.48, wood, true, 'swing seat');
  }
  // Low blue and red climbing bars.
  for (const x of [-14, -11.8]) box(x, 0.85, -6, 0.09, 1.45, 0.09, mutedRed, true, 'play bar');
  box(-12.9, 1.56, -6, 2.3, 0.09, 0.09, mutedRed);

  function streetlight(x: number, z: number, facing: number) {
    box(x, 2.9, z, 0.14, 5.8, 0.14, metal, true, 'streetlight');
    box(x + facing * 0.5, 5.8, z, 1.12, 0.1, 0.1, metal);
    box(x + facing, 5.72, z, 0.72, 0.12, 0.34, darkConcrete);
    box(x + facing, 5.65, z, 0.61, 0.025, 0.27, lamp);
    box(x, 0.3, z, 0.35, 0.6, 0.35, concrete);
  }
  for (const z of [-24, 0, 25]) { streetlight(-27, z, 1); streetlight(27, z, -1); }
  // Bare trees, deterministically generated. Instanced branches, no foliage alpha overdraw.
  function tree(x: number, z: number, height: number) {
    const base = new THREE.Vector3(x, 0.14, z);
    const tip = new THREE.Vector3(x + 0.2, height, z - 0.1);
    rod(base, tip, 0.15, bark);
    world.addBox(x, height / 2, z, 0.42, height, 0.42, 'tree');
    for (let k = 0; k < 8; k++) {
      const angle = k * 2.4 + random();
      const start = new THREE.Vector3(x, height * (0.42 + k * 0.05), z);
      const end = new THREE.Vector3(x + Math.cos(angle) * (1.3 + random()), height * (0.8 + random() * 0.23), z + Math.sin(angle) * (1.3 + random()));
      rod(start, end, 0.045, bark);
      for (let j = 0; j < 2; j++) {
        const twig = end.clone().add(new THREE.Vector3((random() - 0.5) * 1.6, 0.6 + random(), (random() - 0.5) * 1.6));
        rod(start.clone().lerp(end, 0.7), twig, 0.018, bark);
      }
    }
  }
  for (const [x, z, h] of [[-19, 12, 7], [-12, 14, 6.2], [16, 12, 7.6], [20, -6, 6.5], [6, -16, 7], [-20, -18, 6], [-35, 27, 6.5], [35, -26, 7]]) tree(x, z, h);

  // Parked low-poly cars; collision is the full static body, not a driveable system.
  const tire = mat('#283235');
  function car(x: number, z: number, color: string) {
    const paint = mat(color, 0.67);
    box(x, 0.61, z, 1.8, 0.66, 4.15, paint, true, 'parked car');
    box(x, 1.15, z - 0.15, 1.58, 0.64, 2.15, paint, true, 'car roof');
    box(x, 1.22, z + 0.95, 1.38, 0.48, 0.025, glass);
    box(x, 1.23, z - 1.24, 1.36, 0.42, 0.025, glass);
    for (const side of [-1, 1]) {
      box(x + side * 0.795, 1.22, z - 0.1, 0.015, 0.42, 1.82, glass);
      box(x + side * 0.81, 1.22, z - 0.12, 0.022, 0.45, 0.09, paint);
      for (const axle of [-1.3, 1.3]) {
        instance(cylinder, tire, x + side * 0.88, 0.36, z + axle, 0.34, 0.22, 0.34, new THREE.Euler(0, 0, Math.PI / 2));
      }
    }
    for (const off of [-0.59, 0.59]) { box(x + off, 0.69, z + 2.085, 0.43, 0.19, 0.03, curb); box(x + off, 0.69, z - 2.085, 0.38, 0.18, 0.03, mutedRed); }
    box(x, 0.34, z + 2.12, 1.7, 0.13, 0.12, metal);
  }
  car(-31.3, -20, '#718082'); car(-31.3, -7, '#8c8c7a'); car(-31.3, 15, '#675851');
  car(31.3, -15, '#5c6a76'); car(31.3, 8, '#a5a59a'); car(31.3, 21, '#626b60');
  // A few concrete road barriers and a maintenance dumpster.
  for (const x of [-19, -13]) box(x, 0.37, 32, 2.4, 0.74, 0.65, concrete, true, 'road barrier');
  box(-34.7, 0.77, -29, 2.5, 1.4, 1.4, mutedBlue, true, 'dumpster');
  box(-34.7, 1.5, -29, 2.65, 0.1, 1.5, metal);
  // Grates and shallow dark puddles, without real-time reflections.
  const puddle = surfaces.material('asphalt', '#62777b', 4, 0.27);
  for (const [x, z, w, d] of [[-27.7, 16, 1.8, 4], [28, -9, 1.5, 3.5], [12, 27, 4, 0.8], [-15, -27, 3, 0.7]]) {
    box(x, 0.015, z, w, 0.015, d, puddle);
  }
  // Flush all repeated geometry in material/geometry batches.
  for (const [material, geometries] of batches) for (const [geometry, matrices] of geometries) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.castShadow = material !== asphalt && material !== grass && material !== pavement;
    mesh.receiveShadow = true; mesh.computeBoundingSphere(); root.add(mesh);
  }
  // The original is only a cloning source and never uploaded.
  facadeBase.dispose();
  return root;
}
