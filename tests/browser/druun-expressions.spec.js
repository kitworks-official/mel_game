import { test, expect } from "@playwright/test";
async function boot(page, phase = "store") {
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
  await page.evaluate(async (phase) => {
    const g = window.__game,
      c = g.campaign;
    cancelAnimationFrame(g.frame);
    c.state.phase = phase;
    c.applyPhase();
    if (phase === "lab") {
      await c.lab.ready;
      c.lab.enter();
      c.lab.s.arrival = 6;
    } else c.store.enter();
    c.companion.expressions.behaviour.random = () => 0.99;
    c.setPose({ x: 0, y: 0, z: phase === "lab" ? -15 : -40 });
    c.companion.root.position.set(2, 0, phase === "lab" ? -15 : -40);
    window.step = (seconds) => {
      for (let i = 0; i < Math.ceil(seconds * 10); i++) {
        g.stats.heal(100);
        c.update(0.1, true);
      }
    };
    g.renderer.setPixelRatio(0.5);
    g.resize();
    window.step(0.1);
  }, phase);
  await page.waitForFunction(
    () =>
      window.__game.campaign.companion.videos.every((v) => v.readyState >= 2),
    {},
    { timeout: 60000 },
  );
  return errors;
}
async function pumpUntil(page, fn) {
  await page.waitForFunction(fn, {}, { polling: 50, timeout: 20000 });
}

test("Druun AFK: original voiced footage, actual input reset, pause exclusions, silent smirk and muted reaction tracks", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = await boot(page);
  await page.evaluate(() => window.step(119));
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(0);
  await page.keyboard.down("KeyW");
  await page.evaluate(() => window.step(1));
  await page.keyboard.up("KeyW");
  expect(
    await page.evaluate(
      () => window.__game.campaign.companion.expressions.behaviour.idle,
    ),
  ).toBeLessThan(0.2);
  await page.evaluate(() => {
    window.step(119);
    const c = window.__game.campaign;
    c.update(0.1, false);
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(
      () => window.__game.campaign.companion.expressions.behaviour.idle,
    ),
  ).toBeLessThan(0.2);
  await page.evaluate(() => window.step(121));

  await pumpUntil(page, () => {
    const c = window.__game.campaign;
    c.update(0.05, true);
    return c.companion.current === 4 && c.companion.videos[4].currentTime > 0.2;
  });
  expect(
    await page.evaluate(() => {
      const g = window.__game,
        c = g.campaign;
      return {
        muted: c.companion.videos[4].muted,
        locked: g.controller.inputEnabled,
        voice: g.audio.voiceBusy,
        url: decodeURI(c.companion.videos[4].src),
      };
    }),
  ).toMatchObject({ muted: false, locked: true, voice: true });
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign;
    g.camera.lookAt(2, 1.35, -40);
    g.camera.updateMatrixWorld();
    g.publishStatus();
    g.renderer.render(c.scene, g.camera);
  });
  await page.screenshot({ path: "reports/druun/afk.png" });
  await page.mouse.move(300, 200);
  await page.mouse.move(350, 210);
  await page.evaluate(() => window.__game.campaign.update(0.1, true));
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(0);
  await page.evaluate(() => {
    const c = window.__game.campaign,
      b = c.companion.expressions.behaviour;
    b.random = () => 0;
    b.nextSmirk = 0;
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => {
      const c = window.__game.campaign,
        e = c.companion.expressions;
      return {
        clip: c.companion.current,
        context: e.context,
        clock: e.behaviour.clock,
        next: e.behaviour.nextSmirk,
        moment: e.behaviour.moment,
        ready: c.companion.videos[9].readyState,
      };
    }),
  ).toMatchObject({ clip: 9 });
  expect(
    await page.evaluate(() =>
      [6, 7, 8, 9].map((i) => window.__game.campaign.companion.videos[i].muted),
    ),
  ).toEqual([true, true, true, true]);
  await page.evaluate(() => {
    const c = window.__game.campaign;
    c.companion.root.position.x += 0.1;
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).not.toBe(9);
  expect(errors).toEqual([]);
});

test("Druun lift hum follows actual shared travel delay and stops before opening", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors = await boot(page);
  await page.evaluate(() => {
    const c = window.__game.campaign;
    Object.assign(c.state, {
      phase: "elevator",
      elapsed: 0,
      destination: "forest",
    });
    c.state.forest.intro = true;
    c.state.forest.companion = "waiting";
    c.applyPhase();
    c.companion.expressions.behaviour.random = () => 0;
    window.step(1.4);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(0);
  await page.evaluate(() => window.step(1.1));
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(0);
  await page.evaluate(() => window.step(0.5));
  await pumpUntil(page, () => {
    const c = window.__game.campaign;
    c.update(0.025, true);
    return (
      c.companion.current === 2 && c.companion.videos[2].currentTime > 0.15
    );
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.videos[2].muted),
  ).toBe(false);
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign;
    g.camera.lookAt(
      c.companion.root.position.clone().add({ x: 0, y: 1.35, z: 0 }),
    );
    g.camera.updateMatrixWorld();
    g.publishStatus();
    g.renderer.render(c.scene, g.camera);
  });
  await page.screenshot({ path: "reports/druun/lift-hum.png" });
  await page.evaluate(() => {
    const c = window.__game.campaign;
    c.state.elapsed = 6.45;
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(0);
  expect(
    await page.evaluate(() => window.__game.campaign.companion.videos[2].muted),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("Druun physical valve error, event look/fear, silent tracks and voiced ship boarding before ascent", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = await boot(page, "lab");
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign,
      f = c.lab;
    c.setPose({ x: -2, y: 0, z: -15 });
    c.companion.root.position.set(1, 0, -15);
    g.camera.lookAt(-2, 1.2, -16.68);
    g.camera.updateMatrixWorld();
    c.update(0.1, true);
    for (let i = 0; i < 2; i++) {
      if (!f.interact(g.camera)) throw Error("No physical valve");
    }
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(6);
  expect(
    await page.evaluate(() => window.__game.campaign.companion.videos[6].muted),
  ).toBe(true);
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign,
      f = c.lab,
      e = c.companion.expressions;
    e.resetScene();
    e.behaviour.lastReaction = -180;
    c.setPose({ x: 0, y: 0, z: -165 });
    c.companion.root.position.set(1, 0, -166);
    g.camera.lookAt(1, 1.3, -166);
    g.camera.updateMatrixWorld();
    c.update(0.1, true);
    e.request("look", "test-visible-event", { x: 3, y: 1.3, z: -167 });
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(7);
  await page.evaluate(() => {
    const c = window.__game.campaign,
      e = c.companion.expressions;
    e.resetScene();
    e.behaviour.lastReaction = -180;
    e.request("fear", "test-danger");
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => window.__game.campaign.companion.current),
  ).toBe(8);
  await page.evaluate(() => {
    const c = window.__game.campaign,
      f = c.lab;
    f.s.stage = "boarding";
    f.s.stageTime = 4;
    f.s.courierAboard = true;
    c.companion.expressions.resetScene();
    c.companion.root.position.set(-1.3, 0.24, -177.5);
    c.setPose({ x: 0, y: 0, z: -172 });
    // The real authored path is already complete, as at a restored boarding checkpoint.
    f.druunBoarding = { update: () => true };
    c.update(0.1, true);
  });
  await pumpUntil(page, () => {
    const c = window.__game.campaign;
    c.update(0.05, true);
    return c.companion.current === 5 && c.companion.videos[5].currentTime > 0.3;
  });
  expect(
    await page.evaluate(() => ({
      stage: window.__game.campaign.lab.s.stage,
      muted: window.__game.campaign.companion.videos[5].muted,
    })),
  ).toEqual({ stage: "boarding", muted: false });
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign;
    g.camera.lookAt(
      c.companion.root.position.clone().add({ x: 0, y: 1.3, z: 0 }),
    );
    g.camera.updateMatrixWorld();
    g.publishStatus();
    g.renderer.render(c.scene, g.camera);
  });
  await page.screenshot({ path: "reports/druun/ship-cheer.png" });
  await pumpUntil(page, () => {
    const c = window.__game.campaign;
    c.update(0.05, true);
    return c.lab.s.stage === "ascent";
  });
  expect(
    await page.evaluate(() =>
      window.__game.campaign.lab.s.flags.includes("druun-ship-cheer"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() => window.__game.campaign.companion.videos[5].muted),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("Druun reacts to the real falling-box event and freight/store travel windows", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = await boot(page);
  await page.evaluate(() => {
    const g = window.__game,
      c = g.campaign;
    c.store.s.boxFall = 0;
    c.setPose({ x: -0.5, y: 0, z: -4 });
    c.companion.root.position.set(2, 0, -5);
    g.camera.lookAt(2, 1.3, -5);
    g.camera.updateMatrixWorld();
    c.update(0.1, true);
    c.update(0.1, true);
  });
  expect(
    await page.evaluate(() => ({
      box: window.__game.campaign.store.s.boxFall > 0,
      clip: window.__game.campaign.companion.current,
    })),
  ).toEqual({ box: true, clip: 7 });
  for (const phase of ["forest", "store"]) {
    await page.evaluate((phase) => {
      const g = window.__game,
        c = g.campaign;
      c.state.phase = phase;
      if (phase === "forest")
        Object.assign(c.state.forest, {
          arrival: 7,
          departure: 1.8,
          completed: false,
          companion: "departed",
        });
      else Object.assign(c.state.store, { departure: 1.5, completed: false });
      c.applyPhase();
      if (phase === "store") c.store.enter();
      else c.forest.enterGesture();
      c.companion.expressions.behaviour.lastHum = -180;
      c.companion.expressions.behaviour.random = () => 0;
      c.setPose({ x: 0, y: 0, z: phase === "forest" ? -75.4 : -105.4 });
      c.companion.root.position.set(
        phase === "forest" ? -0.7 : 0.7,
        0,
        phase === "forest" ? -75 : -105.5,
      );
      window.step(1.1);
    }, phase);
    expect(
      await page.evaluate(() => window.__game.campaign.companion.current),
    ).toBe(0);
    await page.evaluate(() => window.step(0.4));
    expect(
      await page.evaluate(() => window.__game.campaign.companion.current),
    ).toBe(2);
    expect(
      await page.evaluate(
        () => window.__game.campaign.companion.videos[2].muted,
      ),
    ).toBe(false);
  }
  expect(errors).toEqual([]);
});
