import { test, expect } from "@playwright/test";
async function setup(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/src/game/Game.ts*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        "constructor(container) {",
        "constructor(container) { window.__game=this;",
      ),
    });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__game?.campaign?.restored);
  await page
    .getByRole("button", { name: "Start campaign", exact: true })
    .click();
  await page.waitForFunction(() => !!document.pointerLockElement);
  await page.evaluate(async () => {
    const g = window.__game,
      c = g.campaign;
    cancelAnimationFrame(g.frame);
    c.state.phase = "lab";
    c.applyPhase();
    await c.lab.ready;
    c.lab.enter();
    g.renderer.setPixelRatio(0.65);
    g.resize();
    const f = c.lab;
    window.L = f;
    window.tick = (n = 0.1) => {
      for (let t = 0; t < n - 0.00001; t += 0.1) {
        g.stats.heal(100);
        f.update(Math.min(0.1, n - t), true, g.camera);
      }
    };
    window.aim = (x, z, tx, ty, tz, y = 0) => {
      c.setPose({ x, y, z });
      g.camera.lookAt(tx, ty, tz);
      g.controller.yaw = g.camera.rotation.y;
      g.controller.pitch = g.camera.rotation.x;
      g.camera.updateMatrixWorld();
      f.update(0, true, g.camera);
    };
    window.use = (x, z, tx, ty, tz, y = 0) => {
      window.aim(x, z, tx, ty, tz, y);
      const label = f.interaction(g.camera);
      if (!label)
        throw Error("No target at " + JSON.stringify([x, z, tx, ty, tz]));
      if (!f.interact(g.camera)) throw Error("Action rejected: " + label);
      return label;
    };
    window.tick(6.1);
  });
  return errors;
}
async function endRecording(page) {
  await page.evaluate(async () => {
    const f = window.L,
      a = f.dialogue.media;
    if (!a) throw Error("No recording");
    if (!Number.isFinite(a.duration))
      await new Promise((r) =>
        a.addEventListener("loadedmetadata", r, { once: true }),
      );
    await a.play();
    const ended = new Promise((r) =>
      a.addEventListener("ended", r, { once: true }),
    );
    a.currentTime = a.duration;
    await ended;
    window.tick(0.1);
  });
}
test("Scientific complex full accelerated route: twelve missions, real weapon hits, charging, ship, recordings, turret and ending", async ({
  page,
}) => {
  test.setTimeout(300000);
  const errors = await setup(page);
  await page.evaluate(() => {
    const f = window.L,
      s = f.s,
      use = window.use;
    use(-6, -4.1, -6, 1.2, -5.65);
    use(-5.3, -4.6, -5.3, 1.2, -6);
    use(0, -10.2, 0, 1.4, -11.8);
    window.tick(2);
    for (let i = 0; i < 3; i++) {
      for (const j of [
        [1, 0, 2],
        [2, 1, 0],
        [0, 2, 1],
      ][i])
        use(-2 + j * 2, -15.6 - i * 8, -2 + j * 2, 1.2, -16.68 - i * 8);
      window.tick(2);
    }
    window.aim(0, -42, 0, 1, -49);
    window.tick(2);
    // Actual combat damage, no setting enemy HP: reposition for finite crowbar contacts.
    window.kill = (group) => {
      f.equip("crowbar");
      let guard = 0;
      while (
        f.spiders.s.enemies.some((e) => e.group === group && e.hp > 0) &&
        guard++ < 180
      ) {
        window.tick(0.65);
        const e = f.spiders.active.find((e) => e.group === group);
        if (!e) {
          const far = s.enemies.find(
            (e) => e.group === group && e.hp > 0 && e.mode === "hibernate",
          );
          if (far) {
            const spot = [
              [0, 3],
              [3, 0],
              [-3, 0],
              [0, -3],
            ]
              .map(([dx, dz]) => ({ x: far.x + dx, y: 0, z: far.z + dz }))
              .find((p) => f.world.canStand(p));
            if (spot) window.aim(spot.x, spot.z, far.x, 0.4, far.z);
          }
          continue;
        }
        const spots = [
          [0, 1.8],
          [1.8, 0],
          [-1.8, 0],
          [0, -1.8],
        ]
          .map(([dx, dz]) => ({ x: e.x + dx, y: 0, z: e.z + dz }))
          .filter(
            (p) =>
              f.world.canStand(p) &&
              f.world.hasLineOfSight(
                { x: p.x, y: 1.64, z: p.z },
                { x: e.x, y: 0.6, z: e.z },
              ),
          );
        if (!spots.length) continue;
        const p = spots[0];
        window.aim(p.x, p.z, e.x, 0.4, e.z);
        f.press(0, true);
        f.press(0, false);
      }
      if (guard >= 180)
        throw Error(
          "Cannot defeat " +
            group +
            " " +
            JSON.stringify(
              s.enemies.filter((e) => e.group === group && e.hp > 0),
            ),
        );
    };
    window.kill("first");
    window.tick(0.2);
    if (!s.flags.includes("first-clear"))
      throw Error("First encounter incomplete");
    use(18, -46, 18, 1.6, -47.2);
    window.tick(2);
    use(18, -46.3, 18, 1.6, -47.8);
    f.equip("plasma");
    window.aim(24, -52.5, 24, 1.6, -55);
    f.press(0, true);
    window.tick(0.3);
    f.press(0, false);
    window.aim(28, -52.5, 28, 1.6, -55);
    f.press(2, true);
    window.tick(1.2);
    f.press(2, false);
    if (!s.flags.includes("target-auto") || !s.flags.includes("target-charge"))
      throw Error("Weapon targets not hit");
    window.tick(2);
    use(-24.5, -60, -25.4, 1.4, -61.5);
    use(-16, -66.5, -16, 1.3, -68);
    use(-14, -65.5, -14, 1.5, -67.3);
    window.tick(20.1);
    window.kill("station");
    if (!s.flags.includes("charged") || !s.cartridges.includes(40))
      throw Error("Charger incomplete");
    // Burn both webs from the physical entrance, before crossing the quiet-vivarium threshold.
    f.equip("plasma");
    for (const z of [-70, -81]) {
      window.aim(17.5, -67.5, 17.5, 1.7, z);
      f.press(2, true);
      window.tick(1.2);
      f.press(2, false);
      window.tick(0.3);
    }
    if (!s.webs.includes("insect-2")) throw Error("Second web not burned");
    window.aim(17.5, -74, 17.5, 1, -85);
    window.tick(0.1);
    window.aim(17.5, -85, 17.5, 1, -86);
    window.tick(0.1);
    window.aim(3, -86, 0, 1, -86);
    window.tick(0.1);
    if (s.quiet !== "done") throw Error("Quiet vivarium did not reward");
    window.kill("insect");
    window.kill("insect2");
    // A: manifold, B: field breaker, C: physical locks. Core collection order C, A, B.
    use(-25, -108.4, -25, 1.2, -110);
    window.kill("c");
    for (let i = 0; i < 4; i++) {
      window.aim(-18, -122.6, -18, 1, -124.1);
      f.equip("crowbar");
      window.tick(0.6);
      f.press(0, true);
      f.press(0, false);
    }
    window.tick(2);
    use(-18, -123.3, -18, 1.4, -124.6);
    use(-25, -82.5, -25, 1.2, -84);
    for (const j of [0, 2]) use(-22 + j * 2, -85.4, -22 + j * 2, 1.1, -86.9);
    use(-18, -95.5, -18, 1.4, -96.6);
    window.kill("a");
    use(24, -96.5, 24, 1.2, -98);
    use(26, -101, 27, 1.3, -102.5);
    window.tick(1);
    use(20, -107.6, 20, 1.4, -105.6);
    if (s.cores.length !== 3) throw Error("Missing cores");
    window.aim(0, -143, 0, 1, -151);
    window.tick(0.1);
    window.kill("boss");
    window.kill("guardian");
    window.tick(2);
    if (!s.flags.includes("guardian-dead")) throw Error("Guardian survived");
    for (let i = 0; i < 3; i++) {
      use(-4.2, -178 + i * 0.8, -2.8, 1.2, -178 + i * 0.8);
      window.tick(1.5);
    }
    use(-12, -182.3, -12, 1.2, -184);
    use(-11.1, -182.3, -11.1, 1.25, -183.7);
    use(4.2, -181, 2.7, 1.4, -181);
    window.tick(1.8);
    for (let i = 0; i < 2; i++) {
      use(8 + i * 1.5, -191.5, 8 + i * 1.5, 1, -193);
      if (f.o.controller.sprintAllowed) window.tick(0.1);
      use(4.6, -177, 3.1, 1.1, -177);
      window.tick(2.7);
    }
    use(0.8, -173, 0.8, 1.3, -174.8);
    window.tick(20);
    use(9, -174.5, 9, 1.2, -176);
  });
  await endRecording(page);
  await page.evaluate(() => {
    const f = window.L;
    window.tick(20);
    if (!f.s.courierAboard)
      throw Error(
        "Courier did not board " +
          JSON.stringify({
            pos: f.courier.position,
            index: f.courierPath?.index,
            said: f.s.said,
            voice: f.s.voice,
            stage: f.s.stage,
          }),
      );
    window.use(0, -171, 0, 1.3, -172.5);
    for (let i = 1; i <= 3; i++) {
      window.kill("warm" + i);
      window.tick(31);
    }
    if (!["boarding", "ascent", "departure"].includes(f.s.stage))
      throw Error("No boarding " + f.s.stage);
    if (f.s.stage !== "departure") window.tick(20);
  });
  await endRecording(page);
  await page.evaluate(() => window.tick(2.5));
  await endRecording(page);
  await page.evaluate(() => {
    const f = window.L,
      g = window.__game;
    if (!f.interact(g.camera) || f.s.stage !== "turret")
      throw Error("Turret interaction inaccessible");
    const s = f.s;
    f.flight.held = true;
    for (let guard = 0; guard < 2500 && s.stage === "turret"; guard++) {
      const i = s.flightHP.findIndex((h) => h > 0);
      if (i < 0) {
        window.tick(0.1);
        continue;
      }
      f.flight.update(0, false, g.camera, f.ship);
      const target = f.flight.fogs[i].getWorldPosition(
        new g.camera.position.constructor(),
      );
      g.camera.lookAt(target);
      g.controller.yaw = g.camera.rotation.y;
      g.controller.pitch = g.camera.rotation.x;
      f.flight.held = true;
      window.tick(0.1);
    }
    if (s.stage !== "damage") throw Error("Turret did not complete");
    window.tick(13);
    if (!s.completed || s.stage !== "epilogue") throw Error("No ending");
    window.tick(4);
    if (f.companion.root.parent !== f.scene || f.courier.parent !== f.scene)
      throw Error("Epilogue companions not in world");
    if (window.__game.campaign.state.phase !== "lab")
      throw Error("Campaign changed unexpectedly");
    g.campaign.save();
    g.renderer.render(f.scene, g.camera);
    g.publishStatus();
  });
  await page.screenshot({ path: "reports/lab/ending.png" });
  expect(errors).toEqual([]);
});
test("Scientific complex visual checkpoints and permanent props", async ({
  page,
}) => {
  const errors = await setup(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => {
    const g = window.__game;
    g.resize();
  });
  for (const [name, x, z, tx, ty, tz] of [
    ["lobby", 0, 3, -5, 1.8, -7],
    ["prototype", 14, -46, 19, 1.5, -49],
    ["insectarium", 17.5, -64, 17.5, 1.8, -78],
    ["laboratory-a", -8, -85, -22, 1.5, -94],
    ["guardian", 0, -141, 0, 1.5, -151],
    ["hangar", 0, -165, 0, 2, -180],
  ]) {
    await page.evaluate(
      (v) => {
        const g = window.__game;
        window.aim(v[0], v[1], v[2], v[3], v[4]);
        g.flashlight.setEnabled(true);
        g.flashlight.update(g.camera);
        g.renderer.render(window.L.scene, g.camera);
        g.publishStatus();
      },
      [x, z, tx, ty, tz],
    );
    await page.screenshot({ path: `reports/lab/${name}.png` });
  }
  await page.evaluate(() => {
    const g = window.__game,
      f = window.L;
    f.s.flags.push("plasma");
    f.s.cartridges = [40];
    f.equip("plasma");
    window.aim(20, -49, 24, 1.6, -55);
    g.flashlight.setEnabled(true);
    g.flashlight.update(g.camera);
    g.renderer.render(f.scene, g.camera);
    g.publishStatus();
  });
  await page.screenshot({ path: "reports/lab/fogoinator-first-person.png" });
  await page.evaluate(async () => {
    const g = window.__game,
      f = window.L,
      { beginFlightWave } = await import("/src/game/lab/LabFlightState.ts");
    f.s.stage = "turret";
    beginFlightWave(f.s, 2);
    g.controller.yaw = g.controller.pitch = 0;
    f.update(0, true, g.camera);
    g.renderer.render(f.scene, g.camera);
    g.publishStatus();
  });
  await page.screenshot({ path: "reports/lab/turret.png" });
  expect(errors).toEqual([]);
});

test("Connected physical routes, crouched secret ventilation, collisions, enemy cap and wave recovery", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = await setup(page);
  const result = await page.evaluate(async () => {
    const { CollisionNavigator } =
        await import("/src/game/campaign/CollisionNavigator.ts"),
      { labFlag } = await import("/src/game/lab/LabState.ts");
    const g = window.__game,
      f = window.L,
      s = f.s;
    for (const key of [
      "entry-open",
      "first-clear",
      "plasma",
      "target-auto",
      "target-charge",
      "charged",
      "insect-clear",
      "guardian-dead",
      "b-ready",
      "c-ready",
    ])
      labFlag(s, key);
    s.airlocks = 3;
    s.cores = ["A", "B", "C"];
    s.webs = ["insect-1", "insect-2", "secret"];
    s.hatch = true;
    for (const e of s.enemies) e.mode = "dormant";
    window.tick(3);
    const nav = new CollisionNavigator(f.world, 0.32, 1.78),
      position = new g.camera.position.constructor(0, 0, 6.1);
    const points = [
      [0, -8],
      [0, -16],
      [0, -24],
      [0, -32],
      [0, -43],
      [7, -49],
      [13, -49],
      [18, -46],
      [13, -49],
      [7, -49],
      [0, -55],
      [0, -64],
      [-11, -66],
      [-14, -65],
      [0, -66],
      [8, -64],
      [17.5, -65],
      [17.5, -75],
      [17.5, -85],
      [3, -86],
      [-3, -90],
      [-8, -90],
      [-18, -94],
      [-8, -90],
      [0, -92],
      [0, -103],
      [8, -103],
      [20, -102],
      [8, -103],
      [0, -103],
      [0, -118],
      [-8, -118],
      [-18, -119],
      [-8, -118],
      [0, -118],
      [0, -142],
      [0, -150],
      [0, -165],
      [0, -171],
      [0, -176],
      [0, -180],
    ];
    for (const [x, z] of points) {
      let arrived = false;
      for (let i = 0; i < 700 && !arrived; i++)
        arrived = nav.move(
          position,
          { x, y: f.world.surfaceHeight(x, z, 0.4), z },
          5,
          0.1,
        );
      if (!arrived)
        throw Error(
          "Physical route blocked toward " +
            [x, z] +
            " at " +
            JSON.stringify(position),
        );
    }
    // Actual low ceiling: standing body cannot occupy the tunnel; crouched body can traverse it.
    const ventStart = { x: -32, y: 0, z: -100 };
    if (f.world.canOccupy(ventStart, 0.32, 1.78))
      throw Error("Vent accepts standing player");
    if (!f.world.canOccupy(ventStart, 0.32, 0.9))
      throw Error("Vent rejects crouched player");
    const crawl = new CollisionNavigator(f.world, 0.32, 0.9),
      vp = new g.camera.position.constructor(-28, 0, -100);
    let arrived = false;
    for (let i = 0; i < 1200 && !arrived; i++)
      arrived = crawl.move(vp, { x: -32, y: 0, z: -128 }, 2, 0.1);
    if (!arrived) throw Error("Crawl disconnected " + JSON.stringify(vp));
    g.controller.body.height = 0.9;
    window.use(-32, -126.5, -32, 0.4, -128);
    if (!s.flags.includes("vent-secret")) throw Error("Vent reward missing");
    window.aim(0, -168, 0, 1, -179);
    for (const name of ["warm1", "warm2", "warm3"]) f.spiders.activate(name);
    window.tick(2);
    if (f.spiders.active.length > 12) throw Error("Spider cap exceeded");
    s.wave = 2;
    s.waveCheckpoint = 30;
    s.warmup = 44;
    s.cartridges = [0, 3];
    s.waveEnergy = [40, 21];
    labFlag(s, "warm-start");
    g.stats.damage(100);
    f.update(0.1, true, g.camera);
    if (s.warmup !== 30 || s.cartridges[0] !== 40 || s.wave !== 2)
      throw Error("Wave checkpoint lost");
    // No damage or simulation while paused.
    const hp = g.stats.health,
      time = s.warmup;
    f.update(2, false, g.camera);
    if (g.stats.health !== hp || s.warmup !== time)
      throw Error("Pause advanced gameplay");
    return {
      max: f.spiders.active.length,
      position: position.toArray(),
      vent: s.flags.includes("vent-secret"),
    };
  });
  expect(result.vent).toBe(true);
  expect(errors).toEqual([]);
});

test("Direct laboratory menu selection and ordinary reload keep cartridge, voice and ship state", async ({
  page,
}) => {
  test.setTimeout(300000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/src/game/Game.ts*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        "constructor(container) {",
        "constructor(container) { window.__game=this;",
      ),
    });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__game?.campaign?.restored);
  await page.evaluate(() => {
    const g = window.__game;
    g.renderer.setPixelRatio(0.5);
    g.resize();
  });
  await page.getByRole("button", { name: "Выбор этажа", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Начать этаж: Научный комплекс", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      window.__game?.campaign?.restored &&
      !window.__game.switchingFloor &&
      window.__game.campaign.state.phase === "lab",
  );
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign;
    cancelAnimationFrame(g.frame);
    const s = c.state.lab;
    s.arrival = 6;
    s.cartridges = [0, 19, 40];
    s.current = 1;
    s.stationSlot = 0;
    s.station = 9;
    s.cores = ["C", "A"];
    s.installed = ["C"];
    s.coolant = 1;
    s.flags.push("pass", "plasma", "station-power", "coolant-0");
    s.said = ["meet"];
    s.courierPosition = [5, 0, -172];
    s.courierPathIndex = 1;
    c.save();
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__game?.campaign?.restored);
  const state = await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign,
      s = c.state.lab;
    return {
      phase: c.state.phase,
      world: g.controller.world === c.lab.world,
      ammo: s.cartridges,
      station: s.station,
      slot: s.stationSlot,
      cores: s.cores,
      installed: s.installed,
      coolant: s.coolant,
      said: s.said,
      voice: c.lab.dialogue.active,
      pos: s.courierPosition,
    };
  });
  expect(state).toEqual({
    phase: "lab",
    world: true,
    ammo: [0, 19, 40],
    station: 9,
    slot: 0,
    cores: ["C", "A"],
    installed: ["C"],
    coolant: 1,
    said: ["meet"],
    voice: false,
    pos: [5, 0, -172],
  });
  expect(errors).toEqual([]);
});

test("Plasma cover/empty-energy recovery, guardian exposure and phase two, web secret and turret retry", async ({
  page,
}) => {
  const errors = await setup(page);
  await page.evaluate(async () => {
    const g = window.__game,
      f = window.L,
      s = f.s,
      { labFlag } = await import("/src/game/lab/LabState.ts"),
      { beginFlightWave } = await import("/src/game/lab/LabFlightState.ts");
    labFlag(s, "plasma");
    s.cartridges = [40, 0];
    f.equip("plasma");
    const sample = s.enemies.find((e) => e.kind === "sample");
    sample.mode = "chase";
    sample.x = 0;
    sample.z = -14;
    window.aim(0, -10, 0, 0.35, -14);
    const hp = sample.hp;
    f.press(0, true);
    window.tick(0.1);
    f.press(0, false);
    if (sample.hp !== hp) throw Error("Plasma penetrated airlock");
    sample.mode = "dormant";
    s.cartridges = [0, 0];
    window.tick(0.1);
    if (!s.flags.includes("service-recovery"))
      throw Error("Empty energy softlock before training");
    window.tick(3);
    if (f.layout.doors.find((d) => d.key === "ОБУЧЕНИЕ").collider.enabled)
      throw Error("Recovery route did not open");
    const boss = s.enemies.find((e) => e.id === "guardian");
    boss.mode = "chase";
    boss.hp = 400;
    const armoured = boss.hp;
    f.spiders.hit(boss, 80, true);
    if (armoured - boss.hp !== 20) throw Error("Guardian armour invalid");
    boss.mode = "exposed";
    boss.y = 3.2;
    f.spiders.hit(boss, 80, true);
    if (boss.hp !== 300) throw Error("Exposed belly did not take full damage");
    boss.hp = 200;
    window.aim(0, -144, 0, 3, -151);
    window.tick(0.1);
    if (!boss.phase2 || !s.flags.includes("spawn-guardian"))
      throw Error("Guardian phase two did not summon vents");
    if (
      s.enemies
        .filter((e) => e.group === "guardian")
        .some((e) => Math.abs(e.x) < 10)
    )
      throw Error("Adds did not emerge from physical side vents");
    s.cartridges = [40];
    s.current = 0;
    f.equip("plasma");
    window.aim(-18, -118.5, -18, 1.7, -121);
    f.press(2, true);
    window.tick(1.2);
    f.press(2, false);
    window.tick(1);
    window.use(-18, -122, -18, 0.32, -123);
    if (!s.flags.includes("web-secret") || g.inventory.counts.vkusnost < 1)
      throw Error("Secret food missing");
    s.stage = "turret";
    beginFlightWave(s, 1);
    s.hull = 10;
    s.flightTimers = [0.01, 0.1, 0.2];
    f.flight.update(0.02, true, g.camera, f.ship);
    if (s.hull !== 100 || s.flightWave !== 1 || s.flightHP.length !== 3)
      throw Error("Turret retries whole chapter instead of wave");
    f.ship.position.set(0, 70, -191);
    g.camera.position
      .copy(f.ship.position)
      .add(new g.camera.position.constructor(0, 1.85, -2));
    f.flight.update(0, false, g.camera, f.ship);
    const target = f.flight.fogs[0].getWorldPosition(
      new g.camera.position.constructor(),
    );
    g.camera.lookAt(target);
    s.flightTimers[0] = 0.8;
    f.flight.held = true;
    f.flight.update(0.05, true, g.camera, f.ship);
    if (s.flightHP[0] !== 30 || s.flightTimers[0] < 2)
      throw Error("Turret hit failed to interrupt laser charge");
    s.flightTimers.fill(100);
    g.camera.lookAt(
      g.camera.position.clone().add(new g.camera.position.constructor(1, 8, 0)),
    );
    f.flight.held = true;
    for (let i = 0; i < 30; i++) f.flight.update(0.1, true, g.camera, f.ship);
    if (s.turretLock < 1.3)
      throw Error("Turret did not overheat after three seconds");
  });
  expect(errors).toEqual([]);
});
