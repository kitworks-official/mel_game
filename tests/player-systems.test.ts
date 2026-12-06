import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerStats } from '../src/game/PlayerStats';
import { Inventory } from '../src/game/Inventory';

const advance = (stats: PlayerStats, seconds: number, sprint: boolean) => {
  for (let i = 0; i < Math.round(seconds * 120); i++) stats.updateStamina(1 / 120, sprint);
};

test('health starts at 100; damage and healing clamp and reject invalid values', () => {
  const stats = new PlayerStats();
  assert.equal(stats.health, 100); assert.equal(stats.maxHealth, 100);
  assert.equal(stats.damage(32), 32); assert.equal(stats.health, 68);
  assert.equal(stats.heal(50), 32); assert.equal(stats.health, 100);
  assert.equal(stats.damage(300), 100); assert.equal(stats.health, 0);
  for (const value of [-1, 0, NaN, Infinity]) {
    assert.equal(stats.damage(value), 0); assert.equal(stats.heal(value), 0);
    assert.equal(stats.restoreStamina(value), 0);
  }
  assert.equal(stats.health, 0);
});

test('sprinting drains stamina; walking does not; regeneration has a delay', () => {
  const stats = new PlayerStats();
  advance(stats, 1, false); assert.equal(stats.stamina, 100);
  advance(stats, 2, true); assert.ok(Math.abs(stats.stamina - 64) < 0.01);
  const before = stats.stamina;
  advance(stats, 1, false); assert.equal(stats.stamina, before);
  advance(stats, 1, false); assert.ok(Math.abs(stats.stamina - (before + 10.5)) < 0.01);
  advance(stats, 10, false); assert.equal(stats.stamina, 100);
});

test('exhaustion latches until recovery threshold, even if Shift remains held', () => {
  const stats = new PlayerStats();
  advance(stats, 5.56, true);
  assert.equal(stats.isExhausted, true); assert.equal(stats.canSprint, false);
  advance(stats, 2.5, true);
  assert.ok(stats.stamina > 15 && stats.stamina < 25); assert.equal(stats.canSprint, false);
  advance(stats, 0.6, false);
  assert.ok(stats.stamina >= 25); assert.equal(stats.canSprint, true);
  assert.equal(stats.updateStamina(1 / 120, true), true);
});

test('stamina restoration is bounded and can clear exhaustion', () => {
  const stats = new PlayerStats();
  advance(stats, 5.56, true);
  stats.restoreStamina(20); assert.equal(stats.canSprint, false);
  stats.restoreStamina(10); assert.equal(stats.canSprint, true);
  stats.restoreStamina(1000); assert.equal(stats.stamina, 100);
});

test('item counters are isolated and snapshots cannot mutate inventory', () => {
  const inventory = new Inventory();
  inventory.collect('vkusnost'); inventory.collect('vkusnost'); inventory.collect('meat');
  assert.deepEqual(inventory.counts, { vkusnost: 2, meat: 1 });
  inventory.counts.meat = 999;
  assert.equal(inventory.counts.meat, 1);
});

test('empty/full consumption never removes cans or stats and has no success event', () => {
  const inventory = new Inventory(), stats = new PlayerStats();
  assert.deepEqual(inventory.consume('vkusnost', stats, 0), { success: false, reason: 'empty' });
  inventory.collect('vkusnost'); inventory.collect('meat');
  assert.deepEqual(inventory.consume('vkusnost', stats, 0), { success: false, reason: 'full' });
  assert.deepEqual(inventory.consume('meat', stats, 0), { success: false, reason: 'full' });
  assert.deepEqual(inventory.counts, { vkusnost: 1, meat: 1 });
});

test('successful consumption changes only its configured stat and removes exactly one can', () => {
  const inventory = new Inventory(), stats = new PlayerStats();
  inventory.collect('vkusnost'); inventory.collect('meat');
  stats.damage(70); advance(stats, 3, true);
  const energy = stats.stamina;
  assert.deepEqual(inventory.consume('vkusnost', stats, 0), { success: true, restored: 35 });
  assert.equal(stats.health, 65); assert.equal(stats.stamina, energy);
  const result = inventory.consume('meat', stats, 1);
  assert.ok(result.success); if (result.success) assert.ok(Math.abs(result.restored - 45) < 0.01);
  assert.equal(stats.health, 65); assert.deepEqual(inventory.counts, { vkusnost: 0, meat: 0 });
});

test('global cooldown and voice-busy guard prevent rapid or overlapping consumption', () => {
  const inventory = new Inventory(), stats = new PlayerStats();
  for (let i = 0; i < 4; i++) inventory.collect('vkusnost');
  stats.damage(100);
  assert.equal(inventory.consume('vkusnost', stats, 0).success, true);
  assert.deepEqual(inventory.consume('vkusnost', stats, 0.1), { success: false, reason: 'busy' });
  assert.deepEqual(inventory.consume('vkusnost', stats, 1, true), { success: false, reason: 'busy' });
  assert.equal(inventory.counts.vkusnost, 3); assert.equal(stats.health, 35);
  assert.equal(inventory.consume('vkusnost', stats, 5).success, true);
});

test('the two restoration effects are independently configurable', () => {
  const inventory = new Inventory({
    vkusnost: { name: 'A', stat: 'health', amount: 12, imageHeight: 0.4, key: '1' },
    meat: { name: 'B', stat: 'stamina', amount: 7, imageHeight: 0.4, key: '2' },
  });
  const stats = new PlayerStats(); stats.damage(60); advance(stats, 2, true);
  inventory.collect('vkusnost'); inventory.collect('meat');
  assert.deepEqual(inventory.consume('vkusnost', stats, 0), { success: true, restored: 12 });
  const energy = stats.stamina;
  inventory.consume('meat', stats, 1);
  assert.ok(Math.abs(stats.stamina - energy - 7) < 0.001);
});
