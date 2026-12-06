import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBusModel, BUS_BODY, SIDE_WINDOW_EDGES } from '../src/game/vehicle/BusModel';
import { configureWorldSurface } from '../src/game/SurfaceMaterials';
import { configureRadialFog } from '../src/game/VisualEffects';
import { EXTERIOR_BLOCKS, DISTANT_BLOCKS } from '../src/game/district/Cityscape';
import { BUILDINGS, DISTRICT_BOUNDS } from '../src/game/district/layout';
import { StaticBatch } from '../src/game/district/StaticBatch';
import { CollisionWorld } from '../src/game/collision';
import { BusPhysics } from '../src/game/vehicle/BusPhysics';

const parts = createBusModel();

test('bus glass is completely inside the body envelope and inset from its outer skin', () => {
  const glass = parts.filter(p => p.material === 'glass');
  assert.equal(glass.length, 18); // seven side panes per side + two front + two rear
  for (const p of glass) {
    assert.ok(Math.abs(p.x) + p.w / 2 < BUS_BODY.halfWidth, p.name);
    assert.ok(Math.abs(p.z) + p.d / 2 < BUS_BODY.halfLength, p.name);
    assert.ok(p.y - p.h / 2 > 1.55 && p.y + p.h / 2 < 2.88, p.name);
  }
});

test('side panes have bounded ordered sections and no overlap with the next pane or end pillar', () => {
  assert.equal(SIDE_WINDOW_EDGES[0], -4.1); assert.equal(SIDE_WINDOW_EDGES.at(-1), 4.1);
  for (const side of [-1, 1]) {
    const glass = parts.filter(p => p.name?.startsWith(`side glass ${side}/`));
    for (let i = 0; i < glass.length; i++) {
      const p = glass[i];
      assert.ok(p.z - p.d / 2 > SIDE_WINDOW_EDGES[i]);
      assert.ok(p.z + p.d / 2 < SIDE_WINDOW_EDGES[i + 1]);
      if (i) assert.ok(glass[i - 1].z + glass[i - 1].d / 2 < p.z - p.d / 2);
    }
  }
});

test('rear glazing matches front glazing and has headers, pillars, seals, lights, grille and bumper', () => {
  const front = parts.filter(p => p.name === 'windshield glass'), rear = parts.filter(p => p.name === 'rear glass');
  assert.equal(rear.length, 2); assert.equal(front.length, 2);
  for (let i = 0; i < 2; i++) {
    assert.equal(front[i].w, rear[i].w); assert.equal(front[i].h, rear[i].h); assert.equal(front[i].z, -rear[i].z);
  }
  for (const name of ['end window pillar', 'end rubber seal', 'end header', 'bumper', 'rear stop light', 'rear indicator', 'rear engine grille']) {
    assert.ok(parts.some(p => p.name === name && p.z > 4.2), name);
  }
});

test('bus wheel openings are not filled with lower side panels', () => {
  const skirts = parts.filter(p => p.name === 'skirt between wheel arches');
  for (const z of [-2.7, 2.65]) for (const p of skirts) assert.ok(Math.abs(p.z - z) >= p.d / 2 + 0.44);
  assert.ok(parts.filter(p => p.name === 'side waist').every(p => p.y - p.h / 2 >= 1.04));
});

test('all bus glazing moves rigidly with its bus root, including rear windows', () => {
  const root = new THREE.Group(), cameraPoint = new THREE.Vector3(-0.68, 2.08, -3.05);
  const local = parts.filter(p => p.material === 'glass').map(p => new THREE.Vector3(p.x, p.y, p.z));
  root.position.set(38, 0, 64); root.rotation.set(0, 1.1, -0.012); root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  for (const p of [...local, cameraPoint]) assert.ok(p.clone().applyMatrix4(root.matrixWorld).applyMatrix4(inverse).distanceTo(p) < 1e-12);
});

test('world-scale surfaces compose with radial fog and include instancing in texture coordinates', () => {
  const material = configureWorldSurface(new THREE.MeshStandardMaterial(), 4);
  configureRadialFog(material);
  const shader = {
    uniforms: {}, vertexShader: '#include <common>\n#include <fog_pars_vertex>\n#include <project_vertex>\n#include <fog_vertex>',
    fragmentShader: '#include <common>\n#include <fog_pars_fragment>\n#include <map_fragment>\n#include <fog_fragment>',
  } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  assert.equal(shader.uniforms.surfaceTileMeters.value, 4);
  assert.match(shader.vertexShader, /instanceMatrix \* surfacePosition/);
  assert.match(shader.fragmentShader, /texture2D\(map, surfaceUV \/ surfaceTileMeters\)/);
  assert.match(shader.fragmentShader, /length\(vMurinoFogPosition\)/);
  assert.match(material.customProgramCacheKey(), /world-surface.*radial-fog/);
});

test('invalid surface scales are rejected rather than producing blank shader samples', () => {
  for (const size of [0, -1, Infinity, NaN]) assert.throws(() => configureWorldSurface(new THREE.MeshStandardMaterial(), size));
});

test('fourteen residential complexes are distributed across the district with varied architecture', () => {
  assert.equal(4 + BUILDINGS.length + EXTERIOR_BLOCKS.length, 14);
  assert.equal(BUILDINGS.length, 2); assert.ok(DISTANT_BLOCKS.length >= 4);
  assert.ok(new Set(EXTERIOR_BLOCKS.map(b => b.height)).size >= 6);
  assert.ok(new Set(EXTERIOR_BLOCKS.map(b => b.style)).size >= 3);
  assert.ok(new Set(EXTERIOR_BLOCKS.map(b => b.facing)).size >= 3);
  for (const b of EXTERIOR_BLOCKS) {
    assert.ok(b.x - b.w / 2 >= DISTRICT_BOUNDS.minX && b.x + b.w / 2 <= DISTRICT_BOUNDS.maxX);
    assert.ok(b.z - b.d / 2 >= DISTRICT_BOUNDS.minZ && b.z + b.d / 2 <= DISTRICT_BOUNDS.maxZ);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) assert.ok(EXTERIOR_BLOCKS.some(b => b.x * sx > 0 && b.z * sz > 0));
});

test('new residential blocks preserve bus-width clearance along all connecting boulevards', () => {
  const world = new CollisionWorld();
  for (const b of EXTERIOR_BLOCKS) world.addBox(b.x, b.height / 2, b.z, b.w, b.height, b.d);
  const bus = new BusPhysics(world);
  for (const x of [-72, 0, 72]) for (let z = -85; z <= 188; z++) assert.equal(bus.collides({ x, y: 0, z }, 0), false, `${x}/${z}`);
  for (const z of [-68, 64, 114, 158]) for (let x = -130; x <= 130; x++) assert.equal(bus.collides({ x, y: 0, z }, Math.PI / 2), false, `${x}/${z}`);
});

test('decorative rotation is instanced correctly and any solid uses its rotated bounds', () => {
  const root = new THREE.Group(), world = new CollisionWorld();
  const batch = new StaticBatch(root, { prop: new THREE.MeshStandardMaterial() }, world);
  batch.box({ x: 0, y: 1, z: 0, w: 4, h: 2, d: 1, yaw: Math.PI / 2, material: 'prop', solid: true }); batch.flush();
  const collider = world.colliders[0];
  assert.ok(Math.abs(collider.max.x - collider.min.x - 1) < 1e-10);
  assert.ok(Math.abs(collider.max.z - collider.min.z - 4) < 1e-10);
  assert.ok(root.children[0] instanceof THREE.InstancedMesh);
});
