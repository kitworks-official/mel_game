import test from "node:test";
import assert from "node:assert/strict";
import {
  DruunBehaviour,
  type DruunContext,
  type DruunExpression,
} from "../src/game/campaign/DruunBehaviour";
const context = (changes: Partial<DruunContext> = {}): DruunContext => ({
  active: true,
  free: true,
  boarding: false,
  voiceBusy: false,
  danger: false,
  imminent: false,
  nearby: true,
  activity: false,
  ...changes,
});
const ready = (_kind: DruunExpression) => true;
function tick(
  b: DruunBehaviour,
  n: number,
  c = context(),
  base = 0,
  moving = false,
) {
  for (let i = 0; i < Math.ceil(n * 10); i++)
    b.tick(0.1, c, base, moving, ready);
}
const noSmirk = () => 0.99;
const kind = (b: DruunBehaviour) => b.moment?.kind;
test("AFK needs two minutes of real controllable inactivity, not a short stop", () => {
  const b = new DruunBehaviour(noSmirk);
  tick(b, 119.9);
  assert.equal(b.moment, undefined);
  tick(b, 0.2);
  assert.equal(kind(b), "afk");
  assert.equal(b.afkCount, 1);
});
test("movement, looking, actions and held controls reset AFK and interrupt its bark", () => {
  const b = new DruunBehaviour(noSmirk);
  tick(b, 119);
  tick(b, 0.1, context({ activity: true }));
  assert.equal(b.idle, 0);
  tick(b, 119);
  assert.equal(b.moment, undefined);
  tick(b, 2);
  assert.equal(kind(b), "afk");
  tick(b, 0.1, context({ activity: true }));
  assert.equal(b.moment, undefined);
});
test("menus, recordings, loading/cinematics, danger, remote companion and busy audio cannot trigger AFK", () => {
  for (const changes of [
    { active: false },
    { free: false },
    { voiceBusy: true },
    { danger: true },
    { nearby: false },
  ]) {
    const b = new DruunBehaviour(noSmirk);
    tick(b, 400, context(changes));
    assert.notEqual(kind(b), "afk", JSON.stringify(changes));
  }
  const b = new DruunBehaviour(noSmirk);
  tick(b, 119);
  tick(b, 500, context({ free: false }));
  tick(b, 1);
  assert.ok(b.idle < 2);
});
test("AFK cannot repeat in one absence, requires active rearm, cooldown and has a session cap", () => {
  const b = new DruunBehaviour(noSmirk);
  tick(b, 121);
  b.finish();
  tick(b, 2000);
  assert.equal(b.afkCount, 1);
  tick(b, 30, context({ activity: true }));
  tick(b, 121);
  assert.equal(b.afkCount, 2);
  b.finish();
  tick(b, 700, context({ activity: true }));
  tick(b, 200);
  assert.equal(b.afkCount, 2);
});
test("hum only starts after actual shared travel delay, stops on arrival, no repeat or standing-cabin hum", () => {
  const b = new DruunBehaviour(() => 0);
  tick(b, 2, context({ free: false }));
  assert.equal(b.moment, undefined);
  const ride = { id: "ride", elapsed: 1.2, remaining: 3, bothInside: true };
  tick(b, 0.1, context({ free: false, ride }));
  assert.equal(b.moment, undefined);
  ride.elapsed = 1.4;
  tick(b, 0.1, context({ free: false, ride }));
  assert.equal(kind(b), "hum");
  tick(b, 0.1, context({ free: false }));
  assert.equal(b.moment, undefined);
  tick(b, 2, context({ free: false, ride }));
  assert.equal(b.moment, undefined);
});
test("a second ride respects global cooldown, absent passenger and short remaining travel", () => {
  const b = new DruunBehaviour(() => 0);
  const ride = { id: "one", elapsed: 1.4, remaining: 3, bothInside: true };
  tick(b, 0.1, context({ free: false, ride }));
  b.finish();
  tick(b, 0.1, context({ free: false, ride: { ...ride, id: "two" } }));
  assert.equal(b.moment, undefined);
  for (const r of [
    { ...ride, id: "three", bothInside: false },
    { ...ride, id: "four", remaining: 0.5 },
  ]) {
    tick(b, 181, context({ free: false, ride: r }));
    assert.equal(b.moment, undefined);
  }
});
test("idle smirk is occasional, silent policy and cancels for locomotion/attack without changing base", () => {
  const b = new DruunBehaviour(() => 0);
  tick(b, 41);
  assert.equal(kind(b), "smirk");
  b.tick(0.1, context(), 1, true, ready);
  assert.equal(b.moment, undefined);
  b.request("confused", "wrong");
  b.tick(0.1, context(), 3, false, ready);
  assert.equal(b.moment, undefined);
});
test("reactions are event-bound, one-shot, short-lived and never queue over a story recording", () => {
  const b = new DruunBehaviour(noSmirk);
  b.request("look", "boxes");
  tick(b, 4, context({ voiceBusy: true }));
  tick(b, 0.1);
  assert.equal(b.moment, undefined);
  b.request("look", "boxes");
  tick(b, 0.1);
  assert.equal(b.moment, undefined);
  b.request("confused", "valve");
  tick(b, 0.1);
  assert.equal(kind(b), "confused");
  b.tick(0.1, context(), 0, false, ready, true);
  assert.equal(b.moment, undefined);
  b.request("fear", "guardian");
  tick(b, 0.1);
  assert.equal(b.moment, undefined); // global reaction cooldown
});
test("ship cheer works only at stationary boarding, completes on media end, persists for the scene and yields to story", () => {
  const b = new DruunBehaviour(noSmirk);
  b.request("cheer", "ship-boarding");
  tick(b, 0.1, context({ free: false, boarding: true }), 1, true);
  assert.equal(b.moment, undefined);
  tick(b, 0.1, context({ free: false, boarding: true }));
  assert.equal(kind(b), "cheer");
  b.tick(0.1, context({ free: false, boarding: true }), 0, false, ready, true);
  assert.ok(b.completed.has("ship-boarding"));
  b.request("cheer", "ship-boarding");
  tick(b, 0.1, context({ free: false, boarding: true }));
  assert.equal(b.moment, undefined);
});
test("missing media cannot block gameplay; a stalled one-shot has a bounded watchdog", () => {
  const b = new DruunBehaviour(noSmirk);
  b.request("cheer", "ship");
  for (let i = 0; i < 90; i++)
    b.tick(
      0.1,
      context({ free: false, boarding: true }),
      0,
      false,
      () => false,
    );
  assert.equal(b.moment, undefined);
  assert.ok(b.completed.has("ship"));
  const c = new DruunBehaviour(noSmirk);
  c.request("cheer", "ship");
  tick(c, 10, context({ free: false, boarding: true }));
  assert.ok(c.completed.has("ship"));
});
