import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FPSController } from '../src/game/FPSController';
import { CollisionWorld } from '../src/game/collision';
import { CameraEffects } from '../src/game/VisualEffects';

function setup() {
  const doc = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, hidden: false });
  const win = new EventTarget();
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  const element = {} as HTMLElement;
  const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 200);
  const world = new CollisionWorld();
  const controller = new FPSController(camera, element, world);
  controller.body.position = { x: 0, y: 0, z: 0 }; controller.body.grounded = true;
  controller.yaw = controller.pitch = 0;
  function event(type: string, values = {}) { doc.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), values)); }
  doc.pointerLockElement = element; event('pointerlockchange');
  return {
    doc, camera, controller, world, event,
    tick: (count = 120) => { for (let i = 0; i < count; i++) controller.update(1 / 120); },
    dispose() {
      controller.dispose();
      if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument); else Reflect.deleteProperty(globalThis, 'document');
      if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow); else Reflect.deleteProperty(globalThis, 'window');
    },
  };
}

test('WASD moves relative to yaw; diagonal input is normalized', () => {
  const s = setup();
  try {
    s.event('keydown', { code: 'KeyW' }); s.tick();
    const straight = Math.hypot(s.controller.velocity.x, s.controller.velocity.z);
    assert.ok(s.controller.body.position.z < -3);
    assert.equal(s.controller.body.position.x, 0);
    s.event('keydown', { code: 'KeyD' }); s.tick();
    assert.ok(Math.abs(Math.hypot(s.controller.velocity.x, s.controller.velocity.z) - straight) < 0.01);
    s.controller.yaw = Math.PI / 2; s.event('keyup', { code: 'KeyD' }); s.tick();
    assert.ok(s.controller.velocity.x < -3.3);
  } finally { s.dispose(); }
});

test('shift increases speed and releasing input decelerates smoothly', () => {
  const s = setup();
  try {
    s.event('keydown', { code: 'KeyW' }); s.tick();
    assert.ok(Math.abs(s.controller.velocity.z + 3.35) < 0.01);
    s.event('keydown', { code: 'ShiftLeft' }); s.tick();
    assert.equal(s.controller.sprinting, true);
    assert.ok(Math.abs(s.controller.velocity.z + 6.2) < 0.01);
    s.event('keyup', { code: 'KeyW' }); s.event('keyup', { code: 'ShiftLeft' });
    const before = s.controller.body.position.z;
    s.tick(1); assert.ok(s.controller.velocity.z < -1);
    s.tick(120);
    assert.ok(Math.abs(s.controller.velocity.z) < 0.001);
    assert.ok(before - s.controller.body.position.z < 0.4);
    assert.equal(s.controller.sprinting, false);
  } finally { s.dispose(); }
});

test('space jumps once, cannot jump in midair, and calls landing feedback', () => {
  const s = setup();
  try {
    let landings = 0; s.controller.onLand = () => landings++;
    s.event('keydown', { code: 'Space', repeat: false }); s.tick(30);
    assert.ok(s.controller.body.position.y > 0.7);
    s.event('keydown', { code: 'Space', repeat: false }); s.tick(90);
    assert.equal(s.controller.body.position.y, 0);
    assert.equal(s.controller.body.grounded, true); assert.equal(landings, 1);
    s.event('keydown', { code: 'Space', repeat: true }); s.tick(30);
    assert.equal(s.controller.body.position.y, 0);
  } finally { s.dispose(); }
});

test('pointer unlock pauses the body and clears held keys', () => {
  const s = setup();
  try {
    s.event('keydown', { code: 'KeyW' }); s.tick(30);
    s.doc.pointerLockElement = null; s.event('pointerlockchange');
    const before = { ...s.controller.body.position }; s.tick();
    assert.deepEqual(s.controller.body.position, before);
    assert.equal(s.controller.keys.size, 0);
    assert.equal(s.controller.velocity.length(), 0);
    s.event('keydown', { code: 'KeyW' });
    assert.equal(s.controller.keys.size, 0);
  } finally { s.dispose(); }
});

test('mouse look stays upright with clamped pitch', () => {
  const s = setup();
  try {
    s.event('mousemove', { movementX: 100, movementY: 10000 }); s.tick(1);
    assert.ok(Math.abs(s.controller.yaw + 0.18) < 0.0001);
    assert.equal(s.controller.pitch, -1.42); assert.equal(s.camera.rotation.z, 0);
  } finally { s.dispose(); }
});

test('reduced-motion preference disables bob, landing displacement and sprint FOV', () => {
  const s = setup();
  try {
    const effects = new CameraEffects(s.camera, true);
    s.event('keydown', { code: 'KeyW' }); s.event('keydown', { code: 'ShiftLeft' }); s.tick();
    const baseline = s.camera.position.clone(); effects.land(10); effects.update(1 / 60, s.controller, true);
    assert.ok(s.camera.position.equals(baseline)); assert.equal(s.camera.fov, 68);
  } finally { s.dispose(); }
});

test('exhaustion limits the existing controller to walking, without replacing its inertia', () => {
  const s = setup();
  try {
    s.event('keydown', { code: 'KeyW' }); s.event('keydown', { code: 'ShiftLeft' });
    s.tick(672);
    assert.equal(s.controller.stats.isExhausted, true); assert.equal(s.controller.sprinting, false);
    // Velocity decays smoothly from sprint speed rather than snapping to walking speed.
    assert.ok(Math.abs(s.controller.velocity.z) > 3.35);
    s.tick(120);
    assert.ok(Math.abs(s.controller.velocity.z + 3.35) < 0.01);
    const before = s.controller.stats.stamina;
    s.doc.pointerLockElement = null; s.event('pointerlockchange'); s.tick(240);
    assert.equal(s.controller.stats.stamina, before);
  } finally { s.dispose(); }
});

test('seated vehicle mode preserves mouse input but suspends walking/jumping/sprint drain', () => {
  const s = setup();
  try {
    s.event('keydown', { code: 'KeyW' }); s.event('keydown', { code: 'Space', repeat: false });
    s.controller.setMovementEnabled(false);
    assert.equal(s.controller.keys.size, 0);
    const before = { ...s.controller.body.position };
    s.event('keydown', { code: 'KeyW' }); s.event('keydown', { code: 'ShiftLeft' });
    s.event('mousemove', { movementX: 100, movementY: 0 }); s.tick(120);
    assert.deepEqual(s.controller.body.position, before); assert.equal(s.controller.stats.stamina, 100);
    assert.ok(s.controller.yaw < 0); assert.equal(s.controller.sprinting, false);
    s.controller.setMovementEnabled(true); assert.equal(s.controller.keys.size, 0);
    s.tick(1); assert.equal(s.controller.body.position.y, 0);
  } finally { s.dispose(); }
});

test('cinematic control lock blocks mouse look, movement, jump and sprint, then reliably unlocks', () => {
  const s = setup();
  try {
    s.controller.setControlLocked(true);
    s.event('keydown', { code: 'KeyW' }); s.event('keydown', { code: 'ShiftLeft' }); s.event('keydown', { code: 'Space' });
    s.event('mousemove', { movementX: 600, movementY: 300 }); s.tick(120);
    assert.deepEqual(s.controller.body.position, { x: 0, y: 0, z: 0 });
    assert.equal(s.controller.yaw, 0); assert.equal(s.controller.pitch, 0); assert.equal(s.controller.keys.size, 0);
    assert.equal(s.controller.stats.stamina, 100);
    s.controller.setControlLocked(false); s.event('keydown', { code: 'KeyW' }); s.event('mousemove', { movementX: 100, movementY: 0 }); s.tick();
    assert.ok(s.controller.yaw < 0); assert.ok(s.controller.body.position.z < -2);
  } finally { s.dispose(); }
});
