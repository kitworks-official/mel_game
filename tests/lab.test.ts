import test from "node:test";
import assert from "node:assert/strict";
import {
  freshLab,
  restoreLab,
  labDone,
  labQuests,
  labFlag,
  labTake,
  turnValve,
  LOCK_ORDERS,
  readyShip,
  advanceLabTracking,
} from "../src/game/lab/LabState";
import { PlasmaWeapon } from "../src/game/lab/PlasmaWeapon";
import {
  beginFlightWave,
  finalWaveLaser,
  clampTurret,
  TURRET,
} from "../src/game/lab/LabFlightState";
import { createFloorCheckpoint } from "../src/game/campaign/FloorSelection";
import { parseCampaign } from "../src/game/campaign/CampaignState";
test("lab has 12 canonical missions and four side quests with untouched starts", () => {
  const s = freshLab(),
    q = labQuests(s);
  assert.equal(q.length, 16);
  assert.equal(q.filter((q) => q.done).length, 0);
  assert.equal(q[0].title, "Мёртвый вестибюль");
  assert.equal(q[11].title, "Огонь по фогам");
  assert.equal(labDone(s).length, 12);
  assert.equal(q[0].goal, null);
});
test("three airlocks reject wrong order locally and never skip forward", () => {
  const s = freshLab();
  assert.equal(turnValve(s, 1, 0), false);
  assert.equal(turnValve(s, 0, 0), false);
  assert.equal(s.valves[0], 0);
  for (let i = 0; i < 3; i++)
    for (const v of LOCK_ORDERS[i]) assert.equal(turnValve(s, i, v), true);
  assert.equal(s.airlocks, 3);
  assert.equal(turnValve(s, 2, 1), false);
  assert.equal(restoreLab(s).airlocks, 3);
});
test("station and insectarium allow either order and laboratory core order is independent", () => {
  for (const order of [
    ["charged", "insect-clear"],
    ["insect-clear", "charged"],
  ]) {
    const s = freshLab();
    for (const flag of order) labFlag(s, flag);
    s.cores.push("C", "A", "B");
    assert.deepEqual(labDone(s).slice(4, 7), [true, true, true]);
  }
});
test("ship readiness requires all four independent systems, rewards are idempotent", () => {
  const s = freshLab();
  s.installed.push("A", "B", "C");
  s.nav = true;
  s.coolant = 2;
  assert.equal(readyShip(s), false);
  s.hatch = true;
  assert.equal(readyShip(s), true);
  assert.equal(labFlag(s, "reward"), true);
  assert.equal(labFlag(s, "reward"), false);
  assert.equal(labTake(s, "note"), true);
  assert.equal(labTake(s, "note"), false);
});
test("auto plasma cadence, energy and exact overheat lock are finite", () => {
  const s = freshLab();
  s.cartridges = [40];
  let hits = 0;
  const gun = new PlasmaWeapon(
    s,
    () => hits++,
    () => {},
  );
  gun.left = true;
  for (let i = 0; i < 40; i++) gun.update(0.1, true);
  assert.ok(hits >= 19 && hits <= 21);
  assert.equal(s.lock, 2);
  const before = hits;
  for (let i = 0; i < 19; i++) gun.update(0.1, true);
  assert.equal(hits, before);
  assert.ok(s.cartridges[0] >= 19);
});
test("charged plasma release enforces minimum, energy, full damage and pause clears banking", () => {
  const s = freshLab();
  s.cartridges = [40];
  const shots: number[] = [];
  const gun = new PlasmaWeapon(
    s,
    (n) => shots.push(n),
    () => {},
  );
  gun.right = true;
  gun.update(0.39, true);
  gun.release();
  assert.equal(shots.length, 0);
  gun.right = true;
  gun.update(1.2, true);
  gun.release();
  assert.deepEqual(shots, [80]);
  assert.equal(s.cartridges[0], 30);
  gun.right = true;
  gun.update(0.8, true);
  gun.update(0, false);
  gun.release();
  assert.equal(shots.length, 1);
});
test("charging slot cannot be fired, cartridge cycling skips it and empty slots", () => {
  const s = freshLab();
  s.cartridges = [0, 40, 40];
  s.stationSlot = 0;
  const gun = new PlasmaWeapon(
    s,
    () => assert.fail(),
    () => {},
  );
  assert.equal(gun.selectNext(), true);
  assert.equal(s.current, 1);
  s.stationSlot = 1;
  gun.left = true;
  gun.update(0.2, true);
  assert.equal(s.cartridges[1], 40);
});
test("lab saves validate finite state, reset held charge, retain voice checkpoint and finished events", () => {
  const s = freshLab();
  s.voice = "meet";
  s.voiceTime = 8;
  s.said = ["depart"];
  s.cores = ["B"];
  s.cartridges = [0, 40];
  s.stationSlot = 0;
  s.station = 11;
  s.carrying = 1;
  s.charge = 1;
  const r = restoreLab(JSON.parse(JSON.stringify(s)));
  assert.equal(r.voice, "meet");
  assert.equal(r.voiceTime, 8);
  assert.deepEqual(r.said, ["depart"]);
  assert.equal(r.station, 11);
  assert.equal(r.stationSlot, 0);
  assert.equal(r.carrying, 1);
  assert.equal(r.charge, 0);
  assert.deepEqual(
    restoreLab({ version: 1, cartridges: [NaN, -5, 800] }).cartridges,
    [0, 40],
  );
});
test("turret angle limits and wave restart restore only the current encounter", () => {
  const s = freshLab();
  assert.deepEqual(clampTurret(99, -99), {
    yaw: TURRET.yaw,
    pitch: -TURRET.pitch,
  });
  s.cores = ["A", "B", "C"];
  beginFlightWave(s, 2);
  assert.equal(s.flightHP.length, 4);
  assert.equal(s.hull, 100);
  s.hull = 0;
  s.flightHP[1] = 0;
  beginFlightWave(s, 2);
  assert.deepEqual(s.flightHP, [40, 40, 40, 40]);
  assert.deepEqual(s.cores, ["A", "B", "C"]);
});
test("new floor checkpoint is parseable and preserves prior equipment without completing laboratory quests", () => {
  const c = createFloorCheckpoint("lab", {
      musicVolume: 0.2,
      effectsVolume: 0.3,
      engineVolume: 0.4,
      muted: false,
    }),
    r = parseCampaign(JSON.stringify(c))!;
  assert.equal(r.phase, "lab");
  assert.ok(r.forest?.crowbar);
  assert.ok(r.store?.completed);
  assert.ok(labDone(r.lab!).every((x) => !x));
  assert.deepEqual(r.lab?.cartridges, []);
});
test("tracking advances through completed objectives without exposing search positions", () => {
  const s = freshLab();
  labFlag(s, "pass");
  s.notes = [0];
  advanceLabTracking(s);
  assert.equal(s.tracked, "lab-2");
  assert.equal(labQuests(s)[6].goal, null);
});

test("final flight wave alternates individual warnings then synchronizes only the last five seconds", () => {
  for (const [index, at] of [
    [0, 2],
    [1, 5],
    [2, 8],
    [3, 11],
    [0, 14],
    [1, 17],
  ]) {
    for (let i = 0; i < 4; i++) {
      assert.equal(finalWaveLaser(i, at - 0.6, at - 0.5).warning, i === index);
      assert.equal(finalWaveLaser(i, at - 0.01, at + 0.01).hit, i === index);
    }
  }
  for (let i = 0; i < 4; i++) {
    assert.equal(finalWaveLaser(i, 19.4, 19.5).warning, true);
    assert.equal(finalWaveLaser(i, 19.99, 20.01).hit, true);
    assert.equal(finalWaveLaser(i, 20.01, 20.02).hit, false);
  }
});

test("weapon wheel cycles only the available inventory, wrapping in both directions", async () => {
  const { cycleAvailableTool, availableLabTools } =
    await import("../src/game/lab/LabWeaponCycle");
  const s = freshLab();
  assert.deepEqual(availableLabTools(s), ["crowbar", "saw"]);
  assert.equal(
    cycleAvailableTool(availableLabTools(s), "crowbar", -120),
    "saw",
  );
  assert.equal(cycleAvailableTool(["crowbar"], "crowbar", -1), "crowbar");
  labFlag(s, "plasma");
  assert.equal(
    cycleAvailableTool(availableLabTools(s), "crowbar", 120),
    "plasma",
  );
  assert.equal(
    cycleAvailableTool(availableLabTools(s), "plasma", -120),
    "crowbar",
  );
  assert.equal(cycleAvailableTool(availableLabTools(s), "saw", 0), "saw");
});
test("layered laboratory guidance waits between instructions and respects pauses", async () => {
  const { LabGuidance, labInstruction } =
    await import("../src/game/lab/LabGuidance");
  const s = freshLab(),
    g = new LabGuidance(),
    p = { x: 0, z: 0 };
  g.update(s, 0.1, p, true);
  assert.ok(g.text.includes("карточка"));
  g.update(s, 10, p, true);
  assert.equal(g.text, "");
  g.update(s, 45, p, true);
  assert.ok(g.text);
  g.update(s, 1, p, false);
  assert.equal(g.text, "");
  assert.ok(
    labInstruction(s, { x: -20, z: -90 }).includes("II оставьте закрытым"),
  );
  s.cageHits = 2;
  assert.ok(labInstruction(s, { x: -18, z: -122 }).includes("2/4"));
  labFlag(s, "c-ready");
  assert.ok(labInstruction(s, { x: -18, z: -122 }).includes("открыта"));
});

test("guardian ceiling pose and combat aim share a continuous six-metre arena envelope", async () => {
  const { spiderRootHeight, spiderBodyPoint } =
    await import("../src/game/lab/LabSpiderVisuals");
  const e = {
    kind: "guardian",
    x: 0,
    y: 0,
    z: -151,
    mode: "ceiling",
    hp: 400,
    time: 1,
  } as import("../src/game/lab/LabState").SpiderSave;
  assert.equal(spiderRootHeight(e), 0);
  assert.equal(spiderBodyPoint(e).y, 0.9);
  e.y = 3.2;
  assert.equal(spiderRootHeight(e), 5.85);
  assert.ok(Math.abs(spiderBodyPoint(e).y - 4.95) < 0.001);
  const before = spiderBodyPoint(e).y;
  e.mode = "exposed";
  assert.equal(spiderBodyPoint(e).y, before);
});

test("lab partitions cover every owned boundary, preserve doorway lintels and keep tall walls next to the crawl duct", async () => {
  const { LAB_ROOMS, PORTALS, labWallUnits, labRoomHeight } =
    await import("../src/game/lab/LabLayout");
  const units = labWallUnits(),
    at = (x: number, z: number) =>
      LAB_ROOMS.find(
        (r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d,
      );
  const keys = units.map((u) => `${u.axis}:${u.x}:${u.z}`);
  assert.equal(
    new Set(keys).size,
    keys.length,
    "No duplicate/overlapping wall units",
  );
  for (const r of LAB_ROOMS)
    for (let x = r.x; x < r.x + r.w; x++)
      for (let z = r.z; z < r.z + r.d; z++) {
        if (at(x + 0.5, z + 0.5) !== r) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const n = at(x + 0.5 + dx, z + 0.5 + dz);
          if (n === r) continue;
          const px = x + 0.5 + dx * 0.5,
            pz = z + 0.5 + dz * 0.5;
          const wall = units.find(
            (u) => u.x === px && u.z === pz && u.axis === (dx ? "z" : "x"),
          );
          assert.ok(wall, `Missing boundary ${r.id} at ${px},${pz}`);
          assert.equal(
            wall.top,
            Math.max(labRoomHeight(r.id), n ? labRoomHeight(n.id) : 0),
          );
          const portal =
            n && PORTALS.find((p) => Math.hypot(p.x - px, p.z - pz) < p.r);
          assert.equal(
            wall.bottom,
            portal ? (portal.x === -30 ? 1.05 : 3.2) : 0,
          );
        }
      }
  assert.ok(
    units.some((u) => u.x === -30 && u.bottom === 1.05 && u.top === 4.4),
    "Crawl opening has a full-height laboratory lintel",
  );
});
