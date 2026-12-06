import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CollisionWorld } from '../src/game/collision';
import { ItemSystem, ITEM_PLACEMENTS } from '../src/game/ItemSystem';
import type { BillboardSystem, BillboardDefinition } from '../src/game/BillboardSystem';
import { Inventory } from '../src/game/Inventory';
import { Flashlight, FLASHLIGHT_CONFIG } from '../src/game/Flashlight';

const cameraAtCan = () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0.1, 1.64, 20.2); camera.lookAt(0.1, 0.365, 18.8);
  return camera;
};
async function items() {
  const world = new CollisionWorld(), inventory = new Inventory();
  const definitions: BillboardDefinition[] = [];
  const billboards = { add: async (definition: BillboardDefinition) => {
    definitions.push(definition);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.44), new THREE.MeshStandardMaterial());
    mesh.position.fromArray(definition.position); mesh.position.y += 0.22;
    return mesh;
  } } as unknown as BillboardSystem;
  const system = new ItemSystem(billboards, world, inventory, { vkusnost: 'original-a.png', meat: 'original-b.png' });
  await system.ready;
  return { system, world, inventory, definitions };
}

test('line of sight is blocked by walls but not by objects beyond the target', () => {
  const world = new CollisionWorld();
  const a = { x: 0, y: 1, z: 0 }, b = { x: 0, y: 1, z: -2 };
  world.addBox(0, 1, -4, 4, 3, 1); assert.equal(world.hasLineOfSight(a, b), true);
  world.addBox(0, 1, -1, 4, 3, 0.1); assert.equal(world.hasLineOfSight(a, b), false);
  assert.equal(world.hasLineOfSight(b, a), false);
});

test('parallel rays, height differences, and starting inside a box are handled', () => {
  const world = new CollisionWorld(); world.addBox(0, 0.5, 0, 1, 1, 1);
  assert.equal(world.hasLineOfSight({ x: 0, y: 2, z: 2 }, { x: 0, y: 2, z: -2 }), true);
  assert.equal(world.hasLineOfSight({ x: 0, y: 0.5, z: 0 }, { x: 0, y: 0.5, z: 4 }), false);
  assert.equal(world.hasLineOfSight({ x: 2, y: 0.5, z: 2 }, { x: 2, y: 0.5, z: -2 }), true);
});

test('items preserve supplied URLs and sub-meter source-image scale', async () => {
  const { definitions } = await items();
  assert.equal(definitions.length, ITEM_PLACEMENTS.length);
  assert.deepEqual(new Set(definitions.map(def => def.url)), new Set(['original-a.png', 'original-b.png']));
  assert.ok(definitions.every(def => def.height === 0.44 && def.tint === '#ffffff'));
});

test('looking at a nearby can permits one pickup only', async () => {
  const { system, inventory } = await items(); const camera = cameraAtCan();
  assert.equal(system.targetName(camera), 'vkusnost');
  assert.equal(system.pickup(camera), 'vkusnost');
  assert.equal(system.pickup(camera), null);
  assert.equal(inventory.counts.vkusnost, 1);
});

test('distance, aim, and wall occlusion all gate pickup', async () => {
  const { system, world, inventory } = await items(); const camera = cameraAtCan();
  camera.position.z = 24;
  assert.equal(system.pickup(camera), null);
  camera.position.z = 20.2; camera.lookAt(10, 1.64, 20.2);
  assert.equal(system.pickup(camera), null);
  camera.lookAt(0.1, 0.365, 18.8);
  world.addBox(0.1, 1, 19.5, 2, 3, 0.1);
  assert.equal(system.targetName(camera), null); assert.equal(system.pickup(camera), null);
  assert.equal(inventory.counts.vkusnost, 0);
});

test('flashlight follows camera, casts a bounded shadow, toggles, and cleans up', () => {
  const scene = new THREE.Scene(), light = new Flashlight(scene);
  const camera = new THREE.PerspectiveCamera(); camera.position.set(3, 1.64, 8); camera.lookAt(0, 1, 0);
  light.update(camera);
  const expected = camera.getWorldDirection(new THREE.Vector3());
  const actual = light.light.target.position.clone().sub(light.light.position).normalize();
  assert.ok(actual.dot(expected) > 0.9999);
  assert.ok(light.light.position.distanceTo(camera.position) < 0.15);
  assert.equal(light.light.castShadow, true); assert.equal(light.light.shadow.autoUpdate, false); assert.equal(light.light.shadow.needsUpdate, true);
  assert.equal(light.light.distance, FLASHLIGHT_CONFIG.distance);
  light.toggle(); assert.equal(light.enabled, false); assert.equal(light.light.visible, false);
  light.toggle(); assert.equal(light.light.visible, true);
  light.dispose(); assert.equal(scene.children.length, 0);
});
