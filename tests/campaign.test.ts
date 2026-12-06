import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CampaignState, CAMPAIGN_TIMING as T, DESTINATIONS, SAVE_KEY, STARTER_IDS, freshCampaign, parseCampaign } from '../src/game/campaign/CampaignState';
import { FlashlightBattery } from '../src/game/FlashlightBattery';
import { createApartmentLayout, APARTMENT_SPAWN, STARTER_POSITIONS } from '../src/game/campaign/ApartmentLayout';
import { CollisionWorld, type Body } from '../src/game/collision';
import { InteractionTrigger } from '../src/game/campaign/InteractionTrigger';
import { Inventory } from '../src/game/Inventory';
import { PlayerStats } from '../src/game/PlayerStats';
import { BUILDINGS, createBuildingLayout } from '../src/game/district/layout';

function storage() {
  const map = new Map<string, string>();
  return { map, getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); }, removeItem: (key: string) => { map.delete(key); } };
}
function advance(c: CampaignState, seconds: number) { for (let t = 0; t < seconds + 0.001; t += 0.05) c.update(0.05); }

test('campaign progresses only through the requested train, awakening, apartment, elevator and chapter opening', () => {
  const c = new CampaignState(storage()); assert.equal(c.state.phase, 'train'); assert.equal(c.cinematic, true);
  advance(c, T.trainEnd); assert.equal(c.state.phase, 'awakening'); assert.equal(c.state.flags.trainCompleted, true);
  advance(c, T.awakeningEnd); assert.equal(c.state.phase, 'apartment'); assert.equal(c.state.flags.awakened, true); assert.equal(c.cinematic, false);
  assert.equal(c.selectDestination(() => 0), false);
  for (const id of STARTER_IDS) assert.equal(c.collect(id), true);
  assert.equal(c.collect('meat'), false); assert.equal(c.state.flags.equipmentCollected, true);
  assert.equal(c.selectDestination(() => 0.7), true); const chosen = c.state.destination;
  assert.equal(c.selectDestination(() => 0), false); assert.equal(c.state.destination, chosen);
  advance(c, T.closing + T.travel + T.opening); assert.equal(c.state.phase, 'chapter1'); assert.equal(c.state.flags.chapterEntered, true); assert.equal(c.cinematic, false);
});

test('campaign checkpoints, trip choice and completed cinematics survive reload and new game clears flags', () => {
  const s = storage(), c = new CampaignState(s); c.setPhase('apartment');
  for (const id of STARTER_IDS) c.collect(id);
  c.selectDestination(() => 0.99); c.update(0.1); c.persist();
  const reloaded = new CampaignState(s); assert.equal(reloaded.state.phase, 'elevator'); assert.equal(reloaded.state.destination, DESTINATIONS.at(-1)!.id);
  assert.equal(reloaded.state.elapsed, 0.1); assert.equal(reloaded.starterComplete, true);
  reloaded.setPhase('chapter1'); assert.equal(new CampaignState(s).state.phase, 'chapter1');
  reloaded.reset(); assert.equal(reloaded.state.phase, 'train'); assert.equal(reloaded.state.destination, null); assert.equal(reloaded.starterComplete, false); assert.equal(reloaded.state.player, null);
});

test('save parsing rejects corrupt/version-mismatched/missing-destination data and storage failures are nonfatal', () => {
  assert.equal(parseCampaign('{'), null); assert.equal(parseCampaign(null), null);
  assert.equal(parseCampaign(JSON.stringify({ ...freshCampaign(), version: 9 })), null);
  assert.equal(parseCampaign(JSON.stringify({ ...freshCampaign(), phase: 'elevator' })), null);
  assert.equal(parseCampaign(JSON.stringify({ ...freshCampaign(), destination: 'roof-1000' })), null);
  assert.equal(parseCampaign(JSON.stringify({ ...freshCampaign(), player: {} })), null);
  const c = new CampaignState({ getItem() { throw Error(); }, setItem() { throw Error(); }, removeItem() {} });
  assert.doesNotThrow(() => c.persist()); assert.match(c.saveError, /save|Saving/);
});

test('all six random destinations are real playable floors and have clear corridor positions', () => {
  assert.equal(DESTINATIONS.length, 6);
  for (const d of DESTINATIONS) {
    const b = BUILDINGS.find(b => b.id === d.building)!, layout = createBuildingLayout(b), world = new CollisionWorld();
    for (const p of [...layout.shell, ...layout.interior]) if (p.solid) world.addBox(p.x, p.y, p.z, p.w, p.h, p.d);
    assert.ok(d.floor >= 1 && d.floor <= 3);
    assert.equal(world.canOccupy(d), true);
    assert.equal(world.canOccupy({ x: d.x, y: d.y, z: b.z - 2 }), true);
    assert.equal(world.hasLineOfSight({ x: d.x, y: d.y + 1, z: b.z + 1 }, { x: d.x, y: d.y + 1, z: b.z - 2 }), true);
  }
});

test('flashlight has one charged installed cell, drains only while on, shuts off and replaces only depleted cells', () => {
  const b = new FlashlightBattery({ capacity: 100, drainPerSecond: 10, replacementCharge: 80 });
  b.update(2); assert.equal(b.charge, 100); assert.equal(b.toggle(), false);
  assert.equal(b.acquireFlashlight(), true); assert.equal(b.acquireFlashlight(), false);
  b.spares = 1; b.update(4); assert.equal(b.charge, 60); assert.equal(b.replace(), false);
  b.toggle(); b.update(100); assert.equal(b.charge, 60);
  b.toggle(); b.update(6); assert.equal(b.charge, 0); assert.equal(b.enabled, false); assert.equal(b.toggle(), false);
  assert.equal(b.replace(), true); assert.equal(b.charge, 80); assert.equal(b.spares, 0); assert.equal(b.enabled, true);
  b.update(8); assert.equal(b.replace(), false);
});

test('battery, separate can inventory and HP/stamina/exhaustion restore without refills or duplicate supplies', () => {
  const b = new FlashlightBattery(); b.acquireFlashlight(); b.spares = 1; b.update(10);
  const copy = new FlashlightBattery(); copy.restore(b.snapshot()); assert.deepEqual(copy.snapshot(), b.snapshot());
  const inv = new Inventory(); inv.collect('meat'); inv.collect('vkusnost');
  const stats = new PlayerStats(); stats.damage(20); stats.updateStamina(2, true);
  const restored = new PlayerStats(); restored.restore(stats.snapshot()); assert.deepEqual(restored.snapshot(), stats.snapshot());
  const other = new Inventory(); other.restore(inv.counts); assert.deepEqual(other.counts, { meat: 1, vkusnost: 1 });
  assert.equal(other.consume('vkusnost', restored, 1).success, true); assert.deepEqual(other.counts, { meat: 1, vkusnost: 0 });
});

test('reusable interaction triggers require aim, distance, visibility and enabled objective condition', () => {
  const world = new CollisionWorld(), camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.5, 2); camera.lookAt(0, 1, 0);
  let enabled = true, hits = 0; const t = new InteractionTrigger(new THREE.Vector3(0, 1, 0), 'equipment', () => { hits++; return true; }, () => enabled);
  assert.equal(t.target(camera, world), true); t.action(); assert.equal(hits, 1);
  enabled = false; assert.equal(t.target(camera, world), false); enabled = true;
  world.addBox(0, 1, 1, 2, 2, 0.1); assert.equal(t.target(camera, world), false);
});

test('apartment is furnished, contains embedded train wreckage, and has no furniture in the awakening spawn', () => {
  const layout = createApartmentLayout(), world = new CollisionWorld();
  for (const p of layout) if (p.solid) world.addBox(p.x, p.y, p.z, p.w, p.h, p.d);
  assert.equal(world.canOccupy(APARTMENT_SPAWN), true);
  for (const keyword of ['sofa', 'table', 'chair', 'wardrobe', 'cabinet', 'cupboard', 'sink', 'stove', 'window', 'ceiling', 'wreck', 'rubble']) assert.ok(layout.some(p => p.name?.includes(keyword)), keyword);
  assert.equal(Object.keys(STARTER_POSITIONS).length, 4);
  assert.ok(layout.every(p => !!p.material && p.w > 0 && p.h > 0 && p.d > 0));
});

test('walking can connect living room, hall, kitchen, apartment exit and lift while stairs are physically blocked', () => {
  const layout = createApartmentLayout(), world = new CollisionWorld();
  for (const p of layout) if (p.solid) world.addBox(p.x, p.y, p.z, p.w, p.h, p.d);
  const body: Body = { position: { ...APARTMENT_SPAWN }, height: 1.78, radius: 0.32, grounded: true };
  function walk(x: number, z: number) {
    for (let i = 0; i < 1000; i++) {
      const dx = x - body.position.x, dz = z - body.position.z, length = Math.hypot(dx, dz);
      if (length < 0.02) return;
      world.move(body, dx / length * Math.min(length, 0.025), -0.002, dz / length * Math.min(length, 0.025));
    }
    assert.fail(`blocked on route ${x}/${z}: ${JSON.stringify(body.position)}`);
  }
  walk(-3, 0.2); walk(-3, 3.4); walk(4.2, 3.4); walk(4.2, 1); walk(5.8, 1); walk(5.8, -3.2); walk(5.8, 1); walk(4.2, 1); walk(4.2, 4.5); walk(0, 4.5); walk(0, 8); walk(0, 15.7);
  assert.equal(world.canOccupy({ x: -5, y: 0.7, z: 11.7 }), false);
  assert.equal(world.canOccupy({ x: 5, y: 0.7, z: 11.7 }), false);
});

test('full player snapshot parses across reload, including real destination coordinates and bus/audio/equipment', () => {
  const s = freshCampaign(); s.phase = 'chapter1'; s.destination = DESTINATIONS[3].id;
  s.player = {
    position: { x: DESTINATIONS[3].x, y: DESTINATIONS[3].y, z: DESTINATIONS[3].z }, yaw: 0, pitch: 0,
    health: 80, stamina: 62, exhausted: false, regenDelay: 0.5, inventory: { meat: 1, vkusnost: 1 },
    equipment: { owned: true, enabled: true, charge: 73.25, spares: 1 }, items: ['apt-meat', 'apt-vkusnost'], doors: ['apt-exit'],
    bus: { position: { x: 0, y: 0, z: 31 }, yaw: Math.PI, speed: 0, occupied: false, engine: 'off' },
    audio: { musicVolume: 0.22, effectsVolume: 0.95, engineVolume: 0.42, muted: false },
  };
  assert.deepEqual(parseCampaign(JSON.stringify(s)), s);
  const broken = JSON.parse(JSON.stringify(s)); broken.player.position = {};
  assert.equal(parseCampaign(JSON.stringify(broken)), null);
  broken.player.position = { x: null, y: 0, z: 1 }; assert.equal(parseCampaign(JSON.stringify(broken)), null);
});
