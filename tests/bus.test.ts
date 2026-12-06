import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../src/game/collision';
import { BusPhysics, BUS_CONFIG, NO_DRIVING_INPUT, type DrivingInput } from '../src/game/vehicle/BusPhysics';

const input = (values: Partial<DrivingInput> = {}): DrivingInput => ({ ...NO_DRIVING_INPUT, ...values });
function runningBus(world = new CollisionWorld()) {
  const bus = new BusPhysics(world); bus.enter(); bus.update(2.6, input()); return bus;
}

test('entering starts the engine once; accelerating does not retrigger ignition; exit stops it', () => {
  const bus = new BusPhysics(new CollisionWorld()); let starts = 0, runs = 0, stops = 0;
  bus.onEngineStart = () => starts++; bus.onEngineRun = () => runs++; bus.onEngineStop = () => stops++;
  assert.equal(bus.enter(), true); assert.equal(bus.engineState, 'starting');
  assert.equal(bus.enter(), false); assert.equal(bus.startEngine(), false);
  bus.update(2, input({ accelerate: true })); assert.equal(bus.speed, 0);
  bus.update(0.6, input({ accelerate: true })); assert.equal(bus.engineState, 'running');
  bus.update(1, input({ accelerate: true })); assert.ok(bus.speed > 1.5);
  assert.equal(starts, 1); assert.equal(runs, 1); assert.equal(bus.exit(), false);
  bus.update(1, input({ handbrake: true })); assert.equal(bus.speed, 0);
  assert.equal(bus.exit(), true); assert.equal(bus.engineState, 'off'); assert.equal(stops, 1);
});

test('acceleration, braking, reverse, speed limits and handbrake remain bounded and ground-stable', () => {
  const bus = runningBus(); bus.update(8, input({ accelerate: true }));
  assert.ok(bus.speed <= BUS_CONFIG.maxSpeed && bus.speed > 3);
  const forwardZ = bus.position.z;
  bus.update(4, input({ brake: true }));
  assert.ok(bus.speed < 0 && bus.speed >= -BUS_CONFIG.reverseSpeed);
  const reverseStart = bus.position.z; bus.update(1, input({ brake: true })); assert.ok(bus.position.z < reverseStart);
  bus.update(1, input({ handbrake: true })); assert.equal(bus.speed, 0);
  assert.equal(bus.position.y, 0); assert.ok(forwardZ > 31); assert.notEqual(bus.wheelDistance, 0);
});

test('steering turns the vehicle in forward and reverse, but not while stationary', () => {
  const bus = runningBus(); const startYaw = bus.yaw;
  bus.update(1, input({ left: true })); assert.equal(bus.yaw, startYaw);
  bus.update(4, input({ accelerate: true, left: true })); assert.ok(bus.yaw > startYaw);
  assert.ok(Math.abs(bus.position.x) > 1);
  bus.update(1, input({ handbrake: true })); const yaw = bus.yaw;
  bus.update(3, input({ brake: true, left: true })); assert.ok(bus.yaw < yaw);
});

test('OBB collision stops at a thin fence with no tunneling or launch; reverse can free the bus', () => {
  const world = new CollisionWorld(); world.addBox(0, 1, 46, 30, 2, 0.08, 'fence');
  const bus = runningBus(world); bus.update(15, input({ accelerate: true }));
  assert.ok(bus.position.z + BUS_CONFIG.length / 2 <= 45.961);
  assert.equal(bus.position.y, 0); assert.equal(bus.speed, 0);
  bus.update(2, input({ brake: true })); assert.ok(bus.speed < 0); assert.ok(bus.position.z < 40);
});

test('a rotated bus uses its whole body, not a point or tiny sphere, for collision', () => {
  const world = new CollisionWorld(), bus = new BusPhysics(world);
  world.addBox(4, 1, 30, 0.5, 2, 0.5);
  assert.equal(bus.collides({ x: 0, y: 0, z: 30 }, Math.PI / 2), true);
  assert.equal(bus.collides({ x: 0, y: 0, z: 30 }, 0), false);
});

test('bus fits the physical southern through-arch but not its solid piers', () => {
  const world = new CollisionWorld();
  world.addBox(0, 17.65, 44, 14, 25.7, 13, 'arch overhead');
  world.addBox(-27, 15.25, 44, 40, 30.5, 13); world.addBox(27, 15.25, 44, 40, 30.5, 13);
  const bus = runningBus(world); bus.update(8, input({ accelerate: true }));
  assert.ok(bus.position.z > 54); assert.equal(bus.position.y, 0);
  assert.equal(bus.collides({ x: 7, y: 0, z: 44 }, 0), true);
});

test('ignition cannot be spammed while starting or switched off at speed', () => {
  const bus = runningBus(); bus.update(2, input({ accelerate: true }));
  assert.equal(bus.toggleEngine(), false); assert.equal(bus.engineState, 'running');
  bus.update(1, input({ handbrake: true })); assert.equal(bus.toggleEngine(), true); assert.equal(bus.engineState, 'off');
  assert.equal(bus.toggleEngine(), true); assert.equal(bus.engineState, 'starting'); assert.equal(bus.startEngine(), false);
});

test('safe exits stay outside the bus, reject occupied space, and refuse moving exits', () => {
  const world = new CollisionWorld(), bus = runningBus(world);
  const exit = bus.findExit(); assert.ok(exit); assert.ok(Math.abs(exit.x - bus.position.x) > 2);
  bus.speed = 1; assert.equal(bus.findExit(), null); bus.speed = 0;
  world.addBox(0, 1.5, 31, 20, 3, 22); assert.equal(bus.findExit(), null);
});
