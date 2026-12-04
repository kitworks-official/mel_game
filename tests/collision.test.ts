import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld, type Body } from '../src/game/collision';

function player(x = 0, y = 0, z = 0): Body {
  return { position: { x, y, z }, radius: 0.32, height: 1.78, grounded: y === 0 };
}

test('ground prevents falling below y=0', () => {
  const world = new CollisionWorld(), body = player(0, 3);
  const result = world.move(body, 0, -8, 0);
  assert.equal(body.position.y, 0); assert.equal(result.grounded, true);
});

test('large horizontal displacement cannot tunnel through a thin fence', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(3, 1, 0, 0.08, 2, 20, 'fence');
  const result = world.move(body, 30, 0, 0);
  assert.equal(result.hitX, true);
  assert.ok(Math.abs(body.position.x - 2.64) < 0.001);
});

test('slides along a building instead of sticking to it', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(3, 10, 0, 2, 20, 30);
  world.move(body, 5, -0.01, 5);
  assert.ok(body.position.x <= 1.681); assert.ok(Math.abs(body.position.z - 5) < 0.001);
});

test('curbs can be stepped onto and support the player', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(3, 0.065, 0, 3, 0.13, 3);
  world.move(body, 3, -0.02, 0);
  assert.ok(Math.abs(body.position.x - 3) < 0.001);
  assert.equal(body.position.y, 0.13); assert.equal(body.grounded, true);
});

test('benches cannot be automatically stepped over', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(3, 0.5, 0, 2, 1, 4);
  world.move(body, 5, -0.01, 0);
  assert.ok(body.position.x <= 1.681); assert.equal(body.position.y, 0);
});

test('jump clears a low fence and gravity lands on a prop', () => {
  const world = new CollisionWorld(), body = player(0, 2, 0);
  world.addBox(2, 0.5, 0, 2, 1, 4);
  world.move(body, 2, 0, 0);
  assert.ok(Math.abs(body.position.x - 2) < 0.001);
  world.move(body, 0, -4, 0);
  assert.equal(body.position.y, 1); assert.equal(body.grounded, true);
});

test('ceiling collision prevents jumping through an entrance canopy', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(0, 2.9, 0, 4, 0.2, 4);
  const result = world.move(body, 0, 3, 0);
  assert.equal(result.hitCeiling, true);
  assert.ok(Math.abs(body.position.y - 1.02) < 0.001);
});

test('curb stepping cannot push the head into a low ceiling', () => {
  const world = new CollisionWorld(), body = player();
  world.addBox(2, 0.08, 0, 2, 0.16, 3);
  world.addBox(2, 1.94, 0, 2, 0.2, 3);
  world.move(body, 3, -0.01, 0);
  assert.ok(body.position.x <= 0.681); assert.equal(body.position.y, 0);
});

test('walking off a raised surface starts falling', () => {
  const world = new CollisionWorld(), body = player(0, 0.13);
  body.grounded = true;
  world.addBox(0, 0.065, 0, 2, 0.13, 2);
  world.move(body, 3, -0.02, 0);
  assert.ok(body.position.y < 0.13); assert.equal(body.grounded, false);
});

test('full jump arc returns to stable ground', () => {
  const world = new CollisionWorld(), body = player();
  let vy = 5.5, peak = 0;
  body.grounded = false;
  for (let i = 0; i < 240; i++) {
    vy -= 17 / 120;
    const result = world.move(body, 0, vy / 120, 0);
    peak = Math.max(peak, body.position.y);
    if (result.grounded) vy = 0;
  }
  assert.ok(peak > 0.8 && peak < 1);
  assert.equal(body.position.y, 0); assert.equal(body.grounded, true);
});
