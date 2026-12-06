import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CollisionWorld, type Body } from '../src/game/collision';
import { BUILDINGS, createBuildingLayout, FLOOR_BASE, FLOOR_HEIGHT, ACCESSIBLE_FLOORS, DISTRICT_BOUNDS, isDistrictRoad } from '../src/game/district/layout';
import { DoorSystem } from '../src/game/district/DoorSystem';

function building(index: number, openDoors = true) {
  const layout = createBuildingLayout(BUILDINGS[index]), world = new CollisionWorld();
  for (const b of [...layout.shell, ...layout.interior]) if (b.solid) world.addBox(b.x, b.y, b.z, b.w, b.h, b.d, b.name);
  for (const d of layout.doors) {
    const collider = world.addBox(d.x, d.y + d.height / 2, d.z, d.width, d.height, 0.16, d.id);
    collider.enabled = d.locked || !openDoors;
  }
  const b = layout.definition;
  world.addBox(b.x, (b.height + 9.92) / 2, b.z - 11, 30.35, b.height - 9.92, 22.35, 'upper solid volume');
  const body: Body = { position: { x: b.x, y: 0, z: b.z + 2 }, height: 1.78, radius: 0.32, grounded: true };
  let vy = 0;
  function walk(x: number, z: number, limit = 1800) {
    for (let i = 0; i < limit; i++) {
      const dx = x - body.position.x, dz = z - body.position.z, distance = Math.hypot(dx, dz);
      if (distance < 0.015 && body.grounded) break;
      const length = Math.min(distance, 2.5 / 120);
      vy -= 17 / 120;
      const result = world.move(body, distance ? dx / distance * length : 0, vy / 120, distance ? dz / distance * length : 0);
      if (result.grounded || result.hitCeiling) vy = 0;
    }
  }
  return { layout, world, body, walk };
}

for (let index = 0; index < 2; index++) {
  test(`building ${index + 1}: walk continuously from outdoors to all three floors and back`, () => {
    const { layout, body, walk } = building(index);
    const b = layout.definition;
    const exploreRooms = () => {
      for (const side of [-11, 11]) {
        walk(b.x + side, b.z - 6); walk(b.x + side, b.z - 10);
        assert.ok(Math.abs(body.position.z - (b.z - 10)) < 0.02);
        if (Math.sign(side) === (b.stairX < 0 ? 1 : -1)) {
          const roomX = b.stairX < 0 ? 8 : -8;
          walk(b.x + roomX, b.z - 10); walk(b.x + roomX, b.z - 18);
          assert.ok(Math.abs(body.position.z - (b.z - 18)) < 0.02, 'accessible rear room');
          walk(b.x + roomX, b.z - 10); walk(b.x + side, b.z - 10);
        }
        walk(b.x + side, b.z - 6);
      }
    };
    walk(b.x, b.z - 6);
    assert.ok(Math.abs(body.position.y - FLOOR_BASE) < 0.001, 'entrance/lobby floor');
    exploreRooms();
    for (let floor = 1; floor < 3; floor++) {
      walk(b.x + b.stairX - 1.25, b.z - 6);
      walk(b.x + b.stairX - 1.25, b.z - 14.3);
      walk(b.x + b.stairX + 1.25, b.z - 14.3);
      walk(b.x + b.stairX + 1.25, b.z - 6);
      assert.ok(Math.abs(body.position.y - (FLOOR_BASE + floor * FLOOR_HEIGHT)) < 0.01, `floor ${floor + 1}: ${JSON.stringify(body.position)}`);
      exploreRooms();
    }
    // The next flight ends at an actual locked door/barricade, never a fourth floor.
    walk(b.x + b.stairX - 1.25, b.z - 6);
    walk(b.x + b.stairX - 1.25, b.z - 13, 700);
    assert.ok(body.position.z > b.z - 10.3);
    assert.ok(body.position.y < FLOOR_BASE + 3 * FLOOR_HEIGHT);
    walk(b.x + b.stairX - 1.25, b.z - 6);
    for (let floor = 2; floor > 0; floor--) {
      walk(b.x + b.stairX + 1.25, b.z - 6);
      walk(b.x + b.stairX + 1.25, b.z - 14.3);
      walk(b.x + b.stairX - 1.25, b.z - 14.3);
      walk(b.x + b.stairX - 1.25, b.z - 6);
      assert.ok(Math.abs(body.position.y - (FLOOR_BASE + (floor - 1) * FLOOR_HEIGHT)) < 0.02);
    }
    walk(b.x, b.z - 6); walk(b.x, b.z + 3);
    assert.ok(body.position.z > b.z + 2.9); assert.equal(body.position.y, 0);
  });
}

test('two distinct finite giant slabs have exactly three modeled floors, different stair sides and room partitions', () => {
  assert.equal(BUILDINGS.length, 2); assert.equal(ACCESSIBLE_FLOORS, 3);
  assert.ok(BUILDINGS.every(b => b.height >= 150));
  assert.notEqual(BUILDINGS[0].stairX, BUILDINGS[1].stairX);
  for (const b of BUILDINGS) {
    const layout = createBuildingLayout(b);
    assert.equal(layout.labels.filter(label => label.text.startsWith('ЭТАЖ')).length, 3);
    assert.equal(layout.doors.filter(door => door.locked).length, 1);
    assert.ok(layout.interior.length < 220, 'only three floors, not a complete giant tower');
  }
});

test('district is substantially larger and key connecting road centerlines are continuous', () => {
  assert.ok((DISTRICT_BOUNDS.maxX - DISTRICT_BOUNDS.minX) * (DISTRICT_BOUNDS.maxZ - DISTRICT_BOUNDS.minZ) > 7 * 110 ** 2);
  for (let z = 25; z < 190; z++) assert.equal(isDistrictRoad(0, z), true);
  for (const z of [64, 114, 158, -68]) for (let x = -135; x < 136; x++) assert.equal(isDistrictRoad(x, z), true);
});

test('doors block walking until opened, refuse locked interaction, and cannot open twice', () => {
  const world = new CollisionWorld(), doors = new DoorSystem(new THREE.Scene(), world);
  doors.add({ id: 'entry', label: 'Entry', x: 0, y: 0, z: 0, width: 1.8, height: 2.5 });
  const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.64, 1.8); camera.lookAt(0, 1.25, 0);
  assert.equal(world.canOccupy({ x: 0, y: 0, z: 0 }), false);
  assert.equal(doors.interact(camera), 'opened'); assert.equal(world.canOccupy({ x: 0, y: 0, z: 0 }), true);
  assert.equal(doors.interact(camera), 'none');
  doors.add({ id: 'upper', label: 'Locked', x: 0, y: 0, z: -0.5, width: 1.8, height: 2.5, locked: true });
  assert.equal(doors.interact(camera), 'locked'); assert.equal(world.canOccupy({ x: 0, y: 0, z: -0.5 }), false);
});

test('building exterior walls and upstairs windows block escaping through the shell', () => {
  const { world, layout } = building(0);
  const { x, z } = layout.definition;
  assert.equal(world.canOccupy({ x: x + 15, y: 3.34, z: z - 6 }), false);
  assert.equal(world.canOccupy({ x: x + 4, y: 4.5, z }), false);
});
